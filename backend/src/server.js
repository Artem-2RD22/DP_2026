// backend/src/server.js
// Express API для HelpDesk:
// - авторизация (JWT)
// - разграничение прав (RBAC: USER / AGENT / ADMIN)
// - управление пользователями (только техник/админ)
// - заявки (создание/просмотр/обработка/закрытие)
// - комментарии к заявкам
// Без Docker, PostgreSQL через Prisma.

import "dotenv/config";
import express from "express";
import cors from "cors";
import bcrypt from "bcrypt";
import { z } from "zod";

import { prisma } from "./prisma.js";
import { ok, fail } from "./http.js";
import { signAccessToken, authRequired, requireRole } from "./auth.js";
import {
  ticketCreateSchema,
  ticketPatchSchema,
  commentCreateSchema,
  paginationSchema
} from "./validators.js";

const app = express();

/* ----------------------------------------------------------------------------
   1) Глобальные middleware приложения
   ---------------------------------------------------------------------------- */

// Разрешаем запросы с фронтенда (в учебном проекте можно origin:true)
app.use(cors({ origin: true }));

// Парсим JSON в теле запросов, ограничиваем размер для защиты от слишком больших payload
app.use(express.json({ limit: "1mb" }));


/* ----------------------------------------------------------------------------
   2) Валидация (auth/users) через Zod
   ---------------------------------------------------------------------------- */

// Схема входа (логин)
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4).max(100)
});

// Схема создания пользователя (только техник/админ)
const userCreateSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(4).max(100),
  role: z.enum(["USER", "AGENT", "ADMIN"]).default("USER")
});

// Схема частичного обновления пользователя (смена роли, активность, сброс пароля)
const userPatchSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  role: z.enum(["USER", "AGENT", "ADMIN"]).optional(),
  isActive: z.boolean().optional(),
  resetPassword: z.string().min(4).max(100).optional()
});

/* ----------------------------------------------------------------------------
   3) Health-check (быстрая проверка, что сервер жив)
   ---------------------------------------------------------------------------- */
app.get("/api/health", async (req, res) => {
  ok(res, { status: "ok" });
});

/* ----------------------------------------------------------------------------
   4) AUTH: вход и получение данных текущего пользователя
   ---------------------------------------------------------------------------- */

/**
 * POST /api/auth/login
 * Принимает email+password, проверяет пользователя в БД и пароль (bcrypt),
 * возвращает JWT токен и данные пользователя для фронтенда.
 */
app.post("/api/auth/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "Ошибка валидации", parsed.error.flatten());

  const { email, password } = parsed.data;

  // Ищем пользователя по email
  const user = await prisma.user.findUnique({ where: { email } });

  // Если пользователя нет или он отключён — не раскрываем детали (просто 401)
  if (!user || user.isActive === false) return fail(res, 401, "Неверный логин или пароль");

  // Сравниваем пароль с хешем
  const okPass = await bcrypt.compare(password, user.passwordHash);
  if (!okPass) return fail(res, 401, "Неверный логин или пароль");

  // Выдаём токен
  const token = signAccessToken({ id: user.id, role: user.role, name: user.name, email: user.email });

  ok(res, {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  });
});

/**
 * GET /api/auth/me
 * Возвращает данные текущего пользователя из JWT.
 */
app.get("/api/auth/me", authRequired, async (req, res) => {
  ok(res, {
    id: req.user.sub,
    role: req.user.role,
    name: req.user.name,
    email: req.user.email
  });
});

/* ----------------------------------------------------------------------------
   5) USERS: управление пользователями (только техник/админ)
   ---------------------------------------------------------------------------- */

/**
 * GET /api/users
 * Список пользователей для панели "Пользователи".
 * Доступ: только AGENT/ADMIN.
 */
app.get("/api/users", authRequired, requireRole("AGENT", "ADMIN"), async (req, res) => {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    // Отдаём безопасные поля (без passwordHash)
    select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true }
  });
  ok(res, users);
});

/**
 * POST /api/users
 * Создание нового пользователя техником/админом.
 * Пароль сохраняется в виде bcrypt-хеша.
 */
app.post("/api/users", authRequired, requireRole("AGENT", "ADMIN"), async (req, res) => {
  const parsed = userCreateSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "Ошибка валидации", parsed.error.flatten());

  const { name, email, password, role } = parsed.data;

  // Проверяем уникальность email
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return fail(res, 409, "Пользователь с таким email уже существует");

  // Хешируем пароль
  const passwordHash = await bcrypt.hash(password, 10);

  // Создаём пользователя
  const created = await prisma.user.create({
    data: { name, email, role, passwordHash, isActive: true },
    select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true }
  });

  ok(res, created);
});

/**
 * PATCH /api/users/:id
 * Частичное обновление пользователя:
 * - смена имени
 * - смена роли
 * - активность (вкл/выкл)
 * - сброс пароля (resetPassword)
 */
app.patch("/api/users/:id", authRequired, requireRole("AGENT", "ADMIN"), async (req, res) => {
  const id = req.params.id;

  const parsed = userPatchSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "Ошибка валидации", parsed.error.flatten());

  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) return fail(res, 404, "Пользователь не найден");

  const patch = parsed.data;

  // Формируем объект изменений (обновляем только то, что передали)
  const data = {
    ...(patch.name ? { name: patch.name } : {}),
    ...(patch.role ? { role: patch.role } : {}),
    ...(patch.isActive !== undefined ? { isActive: patch.isActive } : {})
  };

  // Сброс пароля: сохраняем новый bcrypt-хеш
  if (patch.resetPassword) {
    data.passwordHash = await bcrypt.hash(patch.resetPassword, 10);
  }

  const updated = await prisma.user.update({
    where: { id },
    data,
    select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true }
  });

  ok(res, updated);
});

/* ----------------------------------------------------------------------------
   6) TICKETS: заявки
   ---------------------------------------------------------------------------- */

/**
 * GET /api/tickets
 * Список заявок с пагинацией, поиском и фильтрами.
 * RBAC:
 * - USER видит только свои заявки
 * - AGENT/ADMIN видит все
 */
app.get("/api/tickets", authRequired, async (req, res) => {
  const parsed = paginationSchema.safeParse(req.query);
  if (!parsed.success) return fail(res, 400, "Некорректные параметры запроса", parsed.error.flatten());

  const { page, pageSize, q, status, priority } = parsed.data;
  const skip = (page - 1) * pageSize;

  // Условия фильтрации (поиск + статус + приоритет)
  const qStr = (q || "").trim();
  const qNum = /^\d+$/.test(qStr) ? Number(qStr) : null;
  
  let where = {
    ...(status ? { status } : {}),
    ...(priority ? { priority } : {})
  };
  
  // 1) Быстрый путь: поиск по номеру (точное совпадение)
  if (qNum !== null) {
    where = { ...where, ticketNumber: qNum };
  } else if (qStr.length >= 3) {
    // 2) Текстовый поиск включаем только от 3 символов
    where = {
      ...where,
      OR: [
        { title: { contains: qStr, mode: "insensitive" } },
        { description: { contains: qStr, mode: "insensitive" } },
        { location: { contains: qStr, mode: "insensitive" } },
        { assetTag: { contains: qStr, mode: "insensitive" } }
      ]
    };
  } else if (qStr.length > 0) {
    // Если ввели 1-2 символа — не гоняем тяжелый поиск
    return fail(res, 400, "Поиск по тексту работает от 3 символов");
  
  };

  // Ограничение доступа по роли
  const role = req.user.role;
  const userId = req.user.sub;

  const whereWithAccess = role === "USER" ? { AND: [where, { requesterId: userId }] } : where;

  // Получаем количество и список заявок параллельно
  const [total, items] = await Promise.all([
    prisma.ticket.count({ where: whereWithAccess }),
    prisma.ticket.findMany({
      where: whereWithAccess,
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
      include: {
        requester: { select: { id: true, name: true, role: true } },
        assignee: { select: { id: true, name: true, role: true } }
      }
    })
  ]);

  ok(res, { total, page, pageSize, items });
});

/**
 * GET /api/tickets/:id
 * Карточка заявки.
 * RBAC:
 * - USER только свои
 * - AGENT/ADMIN любые
 */
app.get("/api/tickets/:id", authRequired, async (req, res) => {
  const id = req.params.id;

  const ticket = await prisma.ticket.findUnique({
    where: { id },
    include: {
      requester: { select: { id: true, name: true, role: true } },
      assignee: { select: { id: true, name: true, role: true } }
    }
  });

  if (!ticket) return fail(res, 404, "Заявка не найдена");

  // USER может открыть только свою заявку
  if (req.user.role === "USER" && ticket.requesterId !== req.user.sub) {
    return fail(res, 403, "Нет доступа к этой заявке");
  }

  ok(res, ticket);
});

/**
 * POST /api/tickets
 * Создание заявки.
 * RBAC:
 * - USER создаёт только от своего имени
 * - AGENT/ADMIN может создать заявку от имени выбранного заявителя
 */
app.post("/api/tickets", authRequired, async (req, res) => {
  const parsed = ticketCreateSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "Ошибка валидации", parsed.error.flatten());

  const data = parsed.data;

  // USER не может подменить requesterId
  if (req.user.role === "USER" && data.requesterId !== req.user.sub) {
    return fail(res, 403, "Нельзя создавать заявку от имени другого пользователя");
  }

  // Проверяем, что заявитель существует и активен
  const requester = await prisma.user.findUnique({ where: { id: data.requesterId } });
  if (!requester || requester.isActive === false) return fail(res, 400, "Заявитель не найден");

  const ticket = await prisma.ticket.create({
    data: {
      title: data.title,
      description: data.description,
      category: data.category,
      priority: data.priority,
      location: data.location,
      assetTag: data.assetTag,
      requesterId: data.requesterId
    }
  });

  ok(res, ticket);
});

/**
 * PATCH /api/tickets/:id
 * Обновление заявки (обработка/закрытие + комментарий note).
 * RBAC:
 * - USER: может закрыть только свою заявку (status=CLOSED) и добавить note
 * - AGENT/ADMIN: может менять статус/исполнителя и добавлять note
 */
app.patch("/api/tickets/:id", authRequired, async (req, res) => {
  const id = req.params.id;

  const parsed = ticketPatchSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "Ошибка валидации", parsed.error.flatten());

  const existing = await prisma.ticket.findUnique({ where: { id } });
  if (!existing) return fail(res, 404, "Заявка не найдена");

  const role = req.user.role;
  const userId = req.user.sub;
  const patch = parsed.data;

  // USER может работать только со своей заявкой
  if (role === "USER" && existing.requesterId !== userId) {
    return fail(res, 403, "Нет доступа к этой заявке");
  }

  // Ограничения для USER
  if (role === "USER") {
    // USER может только закрыть (или вообще не передавать status)
    if (patch.status && patch.status !== "CLOSED") {
      return fail(res, 403, "Пользователь может только закрыть заявку");
    }
    // USER не может назначать исполнителя
    if (patch.assigneeId !== undefined) {
      return fail(res, 403, "Пользователь не может назначать исполнителя");
    }
  }

  // Логика поля closedAt (время закрытия)
  let closedAt = existing.closedAt;
  if (patch.status === "CLOSED" && existing.status !== "CLOSED") closedAt = new Date();
  if (patch.status && patch.status !== "CLOSED") closedAt = null;

  // Если техник назначает исполнителя — проверяем, что он существует и активен
  if ((role === "AGENT" || role === "ADMIN") && patch.assigneeId !== undefined && patch.assigneeId !== null) {
    const assignee = await prisma.user.findUnique({ where: { id: patch.assigneeId } });
    if (!assignee || assignee.isActive === false) return fail(res, 400, "Исполнитель не найден");
  }

  // Обновляем заявку (USER сюда не передаст assigneeId из-за проверки выше)
  const updated = await prisma.ticket.update({
    where: { id },
    data: {
      ...(patch.status ? { status: patch.status } : {}),
      ...((role === "AGENT" || role === "ADMIN") && patch.assigneeId !== undefined
        ? { assigneeId: patch.assigneeId }
        : {}),
      closedAt
    }
  });

  // note превращаем в комментарий (и USER, и AGENT/ADMIN могут оставлять note)
  if (patch.note && patch.note.trim().length > 0) {
    await prisma.comment.create({
      data: { ticketId: updated.id, authorId: userId, text: patch.note.trim() }
    });
  }

  ok(res, updated);
});

/* ----------------------------------------------------------------------------
   7) COMMENTS: комментарии к заявкам
   ---------------------------------------------------------------------------- */

/**
 * GET /api/tickets/:id/comments
 * Просмотр комментариев.
 * RBAC:
 * - USER только для своих заявок
 * - AGENT/ADMIN для любых
 */
app.get("/api/tickets/:id/comments", authRequired, async (req, res) => {
  const id = req.params.id;

  const ticket = await prisma.ticket.findUnique({ where: { id } });
  if (!ticket) return fail(res, 404, "Заявка не найдена");

  if (req.user.role === "USER" && ticket.requesterId !== req.user.sub) {
    return fail(res, 403, "Нет доступа к этой заявке");
  }

  const comments = await prisma.comment.findMany({
    where: { ticketId: id },
    orderBy: { createdAt: "asc" },
    include: { author: { select: { id: true, name: true, role: true } } }
  });

  ok(res, comments);
});

/**
 * POST /api/tickets/:id/comments
 * Добавление комментария.
 * Важно: authorId берём только из токена (чтобы нельзя было подменить автора).
 */
app.post("/api/tickets/:id/comments", authRequired, async (req, res) => {
  const id = req.params.id;

  const parsed = commentCreateSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, "Ошибка валидации", parsed.error.flatten());

  const ticket = await prisma.ticket.findUnique({ where: { id } });
  if (!ticket) return fail(res, 404, "Заявка не найдена");

  if (req.user.role === "USER" && ticket.requesterId !== req.user.sub) {
    return fail(res, 403, "Нет доступа к этой заявке");
  }

  // authorId строго текущий пользователь (чтобы не подменяли)
  const authorId = req.user.sub;

  const author = await prisma.user.findUnique({ where: { id: authorId } });
  if (!author || author.isActive === false) return fail(res, 400, "Автор не найден");

  const comment = await prisma.comment.create({
    data: { ticketId: id, authorId, text: parsed.data.text.trim() },
    include: { author: { select: { id: true, name: true, role: true } } }
  });

  ok(res, comment);
});

/* ----------------------------------------------------------------------------
   8) Глобальный обработчик ошибок
   ---------------------------------------------------------------------------- */

// Если где-то случилась необработанная ошибка — вернём 500
app.use((err, req, res, next) => {
  console.error(err);
  fail(res, 500, "Внутренняя ошибка сервера");
});

/* ----------------------------------------------------------------------------
   9) Запуск сервера
   ---------------------------------------------------------------------------- */

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`HelpDesk API: http://localhost:${port}/api/health`);
});