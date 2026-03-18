// Сессия хранится в localStorage
const KEY = "hd_session_v2";

export function getSession() {
  return JSON.parse(localStorage.getItem(KEY) || "null");
}

export function setSession(session) {
  localStorage.setItem(KEY, JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem(KEY);
}
