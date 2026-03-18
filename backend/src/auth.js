// backend/src/auth.js
// Модуль аутентификации и авторизации:
// - создание JWT access-токена
// - middleware проверки токена
// - middleware проверки ролей (RBAC)

import jwt from "jsonwebtoken";
import { fail } from "./http.js";

/**
 * Секрет для подписи JWT.
 * Берётся из переменной окружения .env
 */
const JWT_SECRET = process.env.JWT_SECRET || "helpdesk_secret";

/**
 * Время жизни access-токена.
 * Пользователь остаётся авторизованным 8 часов после входа.
 */
const ACCESS_TTL = "8h";

/**
 * Создание access-токена для пользователя.
 * В токен кладём минимально необходимые данные:
 *  - sub  → id пользователя (subject)
 *  - role → роль (USER / AGENT / ADMIN)
 *  - name → имя (для UI)
 *  - email → почта
 */
export function signAccessToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      name: user.name,
      email: user.email
    },
    JWT_SECRET,
    { expiresIn: ACCESS_TTL }
  );
}


/* Обработка авторизации.
 * Проверяет заголовок Authorization: Bearer <token>
 * Если токен верный — записывает payload в req.user
 * Иначе возвращает 401.
 */
export function authRequired(req, res, next) {
  const header = req.headers.authorization || "";
  const [type, token] = header.split(" ");

  // Проверка наличия Bearer-токена
  if (type !== "Bearer" || !token) {
    return fail(res, 401, "Нет токена авторизации");
  }

  try {
    // Проверка подписи и срока действия токена
    const payload = jwt.verify(token, JWT_SECRET);

    req.user = payload;

    next();
  } catch {
    return fail(res, 401, "Неверный или просроченный токен");
  }
}

/* Обработка проверка роли (RBAC).
 * Использование:
 *   app.get("/admin", authRequired, requireRole("ADMIN"), handler)
 * Разрешает доступ только пользователям с указанными ролями.
 */
export function requireRole(...roles) {
  return (req, res, next) => {
    const role = req.user?.role;

    // Если authRequired не отработал или токена нет
    if (!role) {
      return fail(res, 401, "Нет данных пользователя");
    }

    // Проверка, входит ли роль пользователя в разрешённые
    if (!roles.includes(role)) {
      return fail(res, 403, "Недостаточно прав");
    }

    next();
  };
}