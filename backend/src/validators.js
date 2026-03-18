// backend/src/validators.js
// Zod-схемы для валидации входных данных API.
// Задача схем — не пропускать некорректные параметры/тела запросов,
// чтобы сервер работал стабильно и выдавал понятные ошибки клиенту.

import { z } from "zod";

/**
 * Схема параметров для списка заявок (GET /api/tickets).
 * Валидирует query-параметры и приводит типы:
 * - page/pageSize приходят строками → через coerce.number() превращаем в числа
 * - задаём разумные значения по умолчанию
 * - ограничиваем максимальный pageSize (защита от слишком больших выборок)
 */
export const paginationSchema = z.object({
  // Номер страницы (начиная с 1)
  page: z.coerce.number().int().min(1).default(1),

  // Размер страницы (сколько заявок вернуть за один запрос)
  pageSize: z.coerce.number().int().min(1).max(200).default(50),

  // Поисковая строка (необязательная)
  q: z.string().optional(),

  // Фильтр по статусу (необязательный)
  status: z.enum(["NEW", "IN_PROGRESS", "WAITING", "CLOSED"]).optional(),

  // Фильтр по приоритету (необязательный, строкой — например "Низкий/Средний/Высокий")
  priority: z.string().optional()
});

/**
 * Схема тела запроса для создания заявки (POST /api/tickets).
 * Все поля обязательны, т.к. заявка должна создаваться целостной.
 */
export const ticketCreateSchema = z.object({
  // Тема заявки
  title: z.string().min(3).max(120),

  // Описание проблемы
  description: z.string().min(5).max(5000),

  // Категория (например: "ПК", "Принтер", "Сеть", "ПО", "Другое")
  category: z.string().min(1).max(40),

  // Приоритет (например: "Низкий/Средний/Высокий")
  priority: z.string().min(1).max(20),

  // Место/кабинет, где находится техника
  location: z.string().min(1).max(60),

  // Идентификатор техники (инвентарный номер/тег)
  assetTag: z.string().min(1).max(60),

  // Идентификатор заявителя (UUID)
  // В server.js дополнительно проверяется RBAC:
  // USER может создавать только от своего имени.
  requesterId: z.string().uuid()
});

/**
 * Схема тела запроса для обновления заявки (PATCH /api/tickets/:id).
 * Поля необязательные, потому что обновление частичное.
 *
 * Важно:
 * - USER может передавать только status=CLOSED и/или note (см. проверки RBAC в server.js)
 * - assigneeId nullable, чтобы можно было "снять" исполнителя (null)
 */
export const ticketPatchSchema = z.object({
  // Новый статус заявки (необязательно)
  status: z.enum(["NEW", "IN_PROGRESS", "WAITING", "CLOSED"]).optional(),

  // Исполнитель заявки:
  // - UUID: назначить исполнителя
  // - null: снять исполнителя
  // - undefined: не менять
  assigneeId: z.string().uuid().nullable().optional(),

  // Примечание/комментарий к изменению (на сервере превращается в Comment)
  note: z.string().max(5000).optional()
});

/**
 * Схема тела запроса для добавления комментария (POST /api/tickets/:id/comments).
 *
 * Важно по безопасности:
 * authorId здесь формально валидируется, но в server.js он игнорируется,
 * и автор берётся из токена (req.user.sub), чтобы нельзя было подменить автора.
 * Поэтому можно оставить authorId для совместимости, но доверять ему нельзя.
 */
export const commentCreateSchema = z.object({
  // Текст комментария
  text: z.string().min(1).max(5000),

  // UUID автора (для совместимости с фронтом; фактический автор берётся из JWT)
  authorId: z.string().uuid()
});