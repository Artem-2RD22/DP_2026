// frontend/src/lib/helpers.js
// Вспомогательные функции форматирования и преобразования статусов

/**
 * Форматирует ISO-дату в вид: DD.MM.YYYY HH:MM
 */
export function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${dd}.${mm}.${yy} ${hh}:${mi}`;
}

/**
 * Возвращает CSS-класс "pill" в зависимости от статуса (на русском)
 */
export function pillClassByStatusRu(statusRu) {
  if (statusRu === "Новая") return "pill new";
  if (statusRu === "В работе") return "pill work";
  if (statusRu === "Ожидает") return "pill wait";
  return "pill closed";
}

/**
 * Перевод статуса из enum (backend) в русский текст (frontend)
 */
export function statusToRu(status) {
  if (status === "NEW") return "Новая";
  if (status === "IN_PROGRESS") return "В работе";
  if (status === "WAITING") return "Ожидает";
  return "Закрыта";
}

/**
 * Перевод статуса из русского текста (frontend) в enum (backend)
 */
export function statusFromRu(statusRu) {
  if (statusRu === "Новая") return "NEW";
  if (statusRu === "В работе") return "IN_PROGRESS";
  if (statusRu === "Ожидает") return "WAITING";
  return "CLOSED";
}