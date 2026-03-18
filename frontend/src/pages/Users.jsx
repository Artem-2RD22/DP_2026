// frontend/src/pages/Users.jsx
// Интерфейс управления пользователями (доступен только технику/админу).
// Функции: список, создание, смена роли, включение/отключение, сброс пароля.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import TopBar from "../components/TopBar.jsx";
import { usersApi } from "../lib/api.js";
import { getSession } from "../lib/session.js";

const ROLES = ["USER", "AGENT", "ADMIN"];

function roleRu(role) {
  if (role === "ADMIN") return "Админ";
  if (role === "AGENT") return "Техник";
  return "Сотрудник";
}

/**
 * Слайдер включения/отключения пользователя.
 * - checked=true  -> зелёный фон (Активен)
 * - checked=false -> красный фон (Отключён)
 */
function ActiveToggle({ checked, disabled, onChange }) {
  const bg = checked ? "#16a34a" : "#dc2626"; // зелёный / красный
  const knobLeft = checked ? 22 : 2;

  return (
    <button
      type="button"
      onClick={() => {
        if (disabled) return;
        onChange(!checked);
      }}
      disabled={disabled}
      title={disabled ? "Нельзя отключить самого себя" : checked ? "Нажмите, чтобы отключить" : "Нажмите, чтобы включить"}
      style={{
        width: 44,
        height: 24,
        borderRadius: 999,
        border: "1px solid rgba(0,0,0,.12)",
        background: bg,
        padding: 0,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.55 : 1,
        position: "relative",
        display: "inline-block",
        verticalAlign: "middle",
        boxShadow: "inset 0 0 0 1px rgba(255,255,255,.12)"
      }}
    >
      <span
        style={{
          position: "absolute",
          top: 2,
          left: knobLeft,
          width: 20,
          height: 20,
          borderRadius: 999,
          background: "#fff",
          boxShadow: "0 1px 2px rgba(0,0,0,.25)",
          transition: "left 120ms ease"
        }}
      />
    </button>
  );
}

export default function Users() {
  const nav = useNavigate();

  // Достаём текущую сессию из localStorage один раз при монтировании страницы
  const [session] = useState(() => getSession());
  const sessionId = session?.id || "";

  // Права доступа: страницу "Пользователи" видит только техник/админ
  const isAgent = session?.role === "AGENT" || session?.role === "ADMIN";

  // Состояние загрузки списка и текст ошибки
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  // Список пользователей
  const [items, setItems] = useState([]);

  // --- форма создания пользователя ---
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("USER");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);

  // --- форма сброса пароля ---
  const [resetForId, setResetForId] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetting, setResetting] = useState(false);

  // Загрузка списка пользователей
  const load = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const u = await usersApi.list();
      setItems(u);
    } catch (e) {
      setErr(e.message || "Ошибка загрузки пользователей");
    } finally {
      setLoading(false);
    }
  }, []);

  // Начальная загрузка: только если есть сессия и есть права
  useEffect(() => {
    if (!sessionId) return;
    if (!isAgent) return;
    load();
  }, [sessionId, isAgent, load]);

  // Сортировка: активные выше, затем по роли, затем по имени
  const sorted = useMemo(() => {
    const list = [...items];
    list.sort((a, b) => {
      const aa = a.isActive ? 0 : 1;
      const bb = b.isActive ? 0 : 1;
      if (aa !== bb) return aa - bb;

      const pr = (r) => (r === "ADMIN" ? 0 : r === "AGENT" ? 1 : 2);
      const pa = pr(a.role);
      const pb = pr(b.role);
      if (pa !== pb) return pa - pb;

      return String(a.name).localeCompare(String(b.name), "ru");
    });
    return list;
  }, [items]);

  if (!sessionId) {
    return (
      <div className="container">
        <div className="card">
          Сессия не найдена. Перейдите на <Link to="/login">вход</Link>.
        </div>
      </div>
    );
  }

  if (!isAgent) {
    return (
      <div className="container">
        <TopBar />
        <div className="card">
          Недостаточно прав. Страница доступна только технику/админу.
          <div style={{ marginTop: 12 }}>
            <button className="btn" onClick={() => nav("/tickets")}>
              К заявкам
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Создание пользователя
  const createUser = async () => {
    setErr("");

    const nm = name.trim();
    const em = email.trim().toLowerCase();
    const pw = password;

    if (nm.length < 2) return setErr("Имя должно быть минимум 2 символа");
    if (!em.includes("@")) return setErr("Введите корректный email");
    if (pw.length < 4) return setErr("Пароль должен быть минимум 4 символа");
    if (!ROLES.includes(role)) return setErr("Некорректная роль");

    setCreating(true);
    try {
      await usersApi.create({ name: nm, email: em, password: pw, role });
      setName("");
      setEmail("");
      setPassword("");
      setRole("USER");
      await load();
    } catch (e) {
      setErr(e.message || "Ошибка создания пользователя");
    } finally {
      setCreating(false);
    }
  };

  // Включить/отключить пользователя
  const setActive = async (u, nextActive) => {
    setErr("");
    try {
      await usersApi.update(u.id, { isActive: nextActive });
      await load();
    } catch (e) {
      setErr(e.message || "Ошибка изменения активности");
    }
  };

  // Сменить роль пользователя
  const changeRole = async (u, newRole) => {
    setErr("");
    try {
      await usersApi.update(u.id, { role: newRole });
      await load();
    } catch (e) {
      setErr(e.message || "Ошибка изменения роли");
    }
  };

  // Открыть блок сброса пароля
  const startReset = (u) => {
    setResetForId(u.id);
    setResetPassword("");
  };

  const cancelReset = () => {
    setResetForId("");
    setResetPassword("");
  };

  // Применить новый пароль
  const doReset = async () => {
    setErr("");
    if (!resetForId) return;
    if (resetPassword.length < 4) return setErr("Новый пароль должен быть минимум 4 символа");

    setResetting(true);
    try {
      await usersApi.update(resetForId, { resetPassword });
      cancelReset();
      await load();
    } catch (e) {
      setErr(e.message || "Ошибка сброса пароля");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="container">
      <TopBar />

      <div className="card">
        <div className="split">
          <div>
            <div className="h1">Пользователи</div>
            <div className="muted">
              {loading ? "Загрузка..." : err ? `Ошибка: ${err}` : `Всего: ${sorted.length}`}
            </div>
          </div>

          <div className="row" style={{ gap: 10, alignItems: "center" }}>
            <button className="btn" onClick={load} disabled={loading}>
              Обновить
            </button>
            <button className="btn" onClick={() => nav("/tickets")}>
              К заявкам
            </button>
          </div>
        </div>

        {err ? (
          <div
            className="badge"
            style={{
              borderColor: "rgba(220,38,38,.35)",
              background: "rgba(220,38,38,.08)",
              marginTop: 12
            }}
          >
            Ошибка: {err}
          </div>
        ) : null}

        <div className="hr" />

        <div className="h2">Создать пользователя</div>

        <div className="userCreateBar">
          <div className="userCreateCol">
            <div className="field">
              <div className="label">ФИО</div>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} disabled={creating} />
            </div>
          </div>

          <div className="userCreateCol">
            <div className="field">
              <div className="label">Email</div>
              <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} disabled={creating} />
            </div>
          </div>

          <div className="userCreateCol">
            <div className="field">
              <div className="label">Роль</div>
              <select className="select" value={role} onChange={(e) => setRole(e.target.value)} disabled={creating}>
                <option value="USER">Сотрудник</option>
                <option value="AGENT">Техник</option>
                <option value="ADMIN">Админ</option>
              </select>
            </div>
          </div>

          <div className="userCreateCol">
            <div className="field">
              <div className="label">Пароль</div>
              <input
                className="input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={creating}
              />
            </div>
          </div>

          <div className="userCreateCol btn">
            <button className="btn primary" onClick={createUser} disabled={creating}>
              {creating ? "Создание..." : "Создать"}
            </button>
          </div>
        </div>

        <div className="hr" />

        <div className="h2">Список</div>

        <div className="tableWrap">
          <table>
            <thead>
              <tr>
                <th>Имя</th>
                <th>Email</th>
                <th>Роль</th>
                <th>Статус</th>
                <th style={{ width: 380 }}>Действия</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((u) => {
                const isSelf = u.id === sessionId;

                return (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.name}</strong>
                      {isSelf ? <span className="muted"> (вы)</span> : null}
                    </td>
                    <td>{u.email}</td>
                    <td>{roleRu(u.role)}</td>
                    <td>
                      <span className="badge">{u.isActive ? "Активен" : "Отключён"}</span>
                    </td>
                    <td>
                      <div className="row" style={{ gap: 10, alignItems: "center" }}>
                        <button className="btn" onClick={() => startReset(u)} disabled={resetting}>
                          Сброс пароля
                        </button>

                        <select
                          className="select"
                          value={u.role}
                          onChange={(e) => changeRole(u, e.target.value)}
                          disabled={isSelf}
                          style={{ maxWidth: 170 }}
                          title={isSelf ? "Нельзя менять роль самому себе" : "Сменить роль"}
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {roleRu(r)}
                            </option>
                          ))}
                        </select>

                        {/* Слайдер отключения */}
                        <div className="row" style={{ gap: 8, alignItems: "center" }}>
                          <ActiveToggle
                            checked={!!u.isActive}
                            disabled={isSelf}
                            onChange={(next) => setActive(u, next)}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {!loading && sorted.length === 0 ? (
                <tr>
                  <td colSpan={5} className="muted" style={{ padding: 18 }}>
                    Пользователи не найдены.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        {resetForId ? (
          <>
            <div className="hr" />
            <div className="h2">Сброс пароля</div>
            <div className="row" style={{ alignItems: "end" }}>
              <div className="col" style={{ maxWidth: 360 }}>
                <div className="field">
                  <div className="label">Новый пароль</div>
                  <input
                    className="input"
                    type="password"
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    disabled={resetting}
                  />
                </div>
              </div>
              <div className="col" style={{ maxWidth: 180 }}>
                <button className="btn primary" onClick={doReset} disabled={resetting}>
                  {resetting ? "Сброс..." : "Применить"}
                </button>
              </div>
              <div className="col" style={{ maxWidth: 180 }}>
                <button className="btn" onClick={cancelReset} disabled={resetting}>
                  Отмена
                </button>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}