// frontend/src/components/TopBar.jsx
// Верхняя панель: навигация + выход.
// Кнопка "Пользователи" доступна только технику/админу.

import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { clearSession, getSession } from "../lib/session.js";
import { clearToken } from "../lib/api.js";

function clearHelpDeskLocalStorage() {
  // Удаляем ключи проекта, не трогая остальные данные localStorage
  try {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (k.startsWith("hd_")) keysToRemove.push(k);
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

export default function TopBar() {
  const nav = useNavigate();
  const session = getSession();
  const isAgent = session?.role === "AGENT" || session?.role === "ADMIN";

  const logout = () => {
    // Чистим данные сессии приложения
    clearSession();
    clearToken();

    // Чистим настройки/кэш проекта (например автообновление, фильтры и т.п.)
    clearHelpDeskLocalStorage();

    // Переходим на страницу входа
    nav("/login");
  };

  return (
    <div className="topbar">
      <div className="row" style={{ alignItems: "center", gap: 10 }}>
        <div className="badge">
          <strong>HelpDesk</strong>
        </div>

        {session ? (
          <div className="badge">
            <span>{isAgent ? "Техник" : "Сотрудник"}</span>
            <span className="muted">•</span>
            <span>{session.name}</span>
          </div>
        ) : null}
      </div>

      <div className="row" style={{ alignItems: "center", gap: 10 }}>
        <Link className="btn" to="/tickets">
          Заявки
        </Link>

        <Link className="btn primary" to="/tickets/new">
          Создать
        </Link>

        {isAgent ? (
          <Link className="btn" to="/users">
            Пользователи
          </Link>
        ) : null}

        <button className="btn danger" onClick={logout}>
          Выйти
        </button>
      </div>
    </div>
  );
}