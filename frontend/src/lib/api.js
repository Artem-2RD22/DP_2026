// frontend/src/lib/api.js
// HTTP-клиент для HelpDesk API.
// Добавляет JWT-токен, обрабатывает ошибки backend и возвращает data.

const API_BASE = "http://localhost:3000/api";

// ----- работа с токеном -----
function getToken() {
  return localStorage.getItem("hd_token") || "";
}

export function setToken(token) {
  // сохраняем токен после успешного входа
  if (token) localStorage.setItem("hd_token", token);
}

export function clearToken() {
  // очищаем токен при выходе
  localStorage.removeItem("hd_token");
}

// ----- базовый запрос -----
async function request(path, options = {}) {
  const token = getToken();

  // добавляем заголовки и токен (если есть)
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    },
    ...options
  });

  // пытаемся прочитать JSON-ответ
  let json = null;
  try {
    json = await res.json();
  } catch {
    // ответ может быть не JSON
  }

  // единая обработка ошибок API
  if (!res.ok || !json || json.ok === false) {
    const message = json?.error?.message || json?.message || `HTTP ${res.status}`;

    const details = json?.error?.details;
    const err = new Error(message);
    err.details = details;
    err.status = res.status;

    throw err;
  }

  // backend возвращает { ok:true, data: ... }
  return json.data;
}

// =====================
// AUTH
// =====================

export const authApi = {
  // вход: получает token + user
  login: (payload) =>
    request("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  // текущий пользователь по токену
  me: () => request("/auth/me")
};

// =====================
// USERS (только AGENT/ADMIN)
// =====================

export const usersApi = {
  // список пользователей
  list: () => request("/users"),

  // создание пользователя
  create: (payload) =>
    request("/users", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  // частичное обновление пользователя
  update: (id, payload) =>
    request(`/users/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload)
    })
};

// =====================
// TICKETS
// =====================

export const ticketsApi = {
  // список заявок с query-параметрами (page, filters, search)
  list: (params = {}) => {
    const usp = new URLSearchParams();

    Object.entries(params).forEach(([k, v]) => {
      // не отправляем пустые/не заданные параметры
      if (v === undefined || v === null || v === "") return;
      usp.set(k, String(v));
    });

    const qs = usp.toString() ? `?${usp.toString()}` : "";
    return request(`/tickets${qs}`);
  },

  // получить заявку по id
  get: (id) => request(`/tickets/${encodeURIComponent(id)}`),

  // создать заявку
  create: (payload) =>
    request("/tickets", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  // обновить заявку
  update: (id, payload) =>
    request(`/tickets/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload)
    })
};

// =====================
// COMMENTS
// =====================

export const commentsApi = {
  // список комментариев по заявке
  list: (ticketId) => request(`/tickets/${encodeURIComponent(ticketId)}/comments`),

  // добавить комментарий к заявке
  create: (ticketId, payload) =>
    request(`/tickets/${encodeURIComponent(ticketId)}/comments`, {
      method: "POST",
      body: JSON.stringify(payload)
    })
};

// =====================
// legacy alias (если где-то ещё используется api.*)
// =====================

export const api = {
  // auth
  login: authApi.login,
  me: authApi.me,

  // users
  users: usersApi.list,
  createUser: usersApi.create,
  patchUser: usersApi.update,

  // tickets
  tickets: ticketsApi.list,
  ticketById: ticketsApi.get,
  createTicket: ticketsApi.create,
  patchTicket: ticketsApi.update,

  // comments
  comments: commentsApi.list,
  addComment: commentsApi.create
};