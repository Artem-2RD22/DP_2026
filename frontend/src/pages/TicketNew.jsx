// frontend/src/pages/TicketNew.jsx
// Создание заявки (POST /api/tickets)
// USER: заявитель = он сам
// AGENT/ADMIN: можно выбрать заявителя из списка (role=USER)

import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import TopBar from "../components/TopBar.jsx";
import { ticketsApi, usersApi } from "../lib/api.js";
import { getSession } from "../lib/session.js";

const CATEGORIES = ["ПК", "Принтер", "Сеть", "ПО", "Другое"];
const PRIORITIES = ["Низкий", "Средний", "Высокий"];

export default function TicketNew() {
  const nav = useNavigate();

  const [session] = useState(() => getSession());
  const sessionId = session?.id || "";
  const isAgent = session?.role === "AGENT" || session?.role === "ADMIN";

  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // Поля заявки (все обязательные для backend)
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [priority, setPriority] = useState(PRIORITIES[1]); // "Средний"
  const [location, setLocation] = useState("Каб. 101");
  const [assetTag, setAssetTag] = useState("ПК-001");

  // requesterId:
  // - USER: всегда sessionId
  // - AGENT/ADMIN: выбирается из списка пользователей (role=USER)
  const [requesterId, setRequesterId] = useState("");

  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  // Инициализация requesterId
  useEffect(() => {
    if (!sessionId) return;
    if (!isAgent) {
      setRequesterId(sessionId);
    }
  }, [sessionId, isAgent]);

  // Для техника/админа загружаем список пользователей (для выбора заявителя)
  useEffect(() => {
    if (!sessionId) return;
    if (!isAgent) return;

    setLoadingUsers(true);
    setErr("");

    usersApi
      .list()
      .then((u) => {
        setUsers(u || []);
        const firstUser = (u || []).find((x) => x.role === "USER" && x.isActive !== false);
        setRequesterId(firstUser?.id || "");
      })
      .catch((e) => setErr(e.message || "Ошибка загрузки пользователей"))
      .finally(() => setLoadingUsers(false));
  }, [sessionId, isAgent]);

  const requesters = useMemo(
    () => users.filter((u) => u.role === "USER" && u.isActive !== false),
    [users]
  );

  if (!sessionId) {
    return (
      <div className="container">
        <div className="card">
          Сессия не найдена. Перейдите на <Link to="/login">вход</Link>.
        </div>
      </div>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    setErr("");

    // Базовая проверка до отправки (чтобы не ловить "Ошибка валидации" с сервера)
    if (title.trim().length < 3) return setErr("Тема должна быть минимум 3 символа");
    if (description.trim().length < 5) return setErr("Описание должно быть минимум 5 символов");
    if (!category.trim()) return setErr("Выберите категорию");
    if (!priority.trim()) return setErr("Выберите приоритет");
    if (!location.trim()) return setErr("Введите кабинет/место");
    if (!assetTag.trim()) return setErr("Введите инвентарный номер/технику");
    if (!requesterId) return setErr("Не выбран заявитель");

    setSaving(true);
    try {
      await ticketsApi.create({
        title: title.trim(),
        description: description.trim(),
        category: category.trim(),
        priority: priority.trim(),
        location: location.trim(),
        assetTag: assetTag.trim(),
        requesterId
      });

      nav("/tickets");
    } catch (e2) {
      // В api.js error.details тоже доступен, но показываем хотя бы message
      setErr(e2.message || "Ошибка создания");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container">
      <TopBar />

      <div className="card" style={{ maxWidth: 900, margin: "0 auto" }}>
        <div className="h1">Создать заявку</div>

        {err ? (
          <div
            className="badge"
            style={{ borderColor: "rgba(220,38,38,.35)", background: "rgba(220,38,38,.08)", marginBottom: 10 }}
          >
            Ошибка: {err}
          </div>
        ) : null}

        <form onSubmit={submit}>
          <div className="row">
            <div className="col">
              <div className="field">
                <div className="label">Тема</div>
                <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} disabled={saving} />
              </div>

              <div className="field">
                <div className="label">Описание</div>
                <textarea
                  className="textarea"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={saving}
                />
              </div>
            </div>

            <div className="col">
              <div className="field">
                <div className="label">Категория</div>
                <select className="select" value={category} onChange={(e) => setCategory(e.target.value)} disabled={saving}>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <div className="label">Приоритет</div>
                <select className="select" value={priority} onChange={(e) => setPriority(e.target.value)} disabled={saving}>
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <div className="label">Кабинет/место</div>
                <input className="input" value={location} onChange={(e) => setLocation(e.target.value)} disabled={saving} />
              </div>

              <div className="field">
                <div className="label">Инвентарный номер / техника</div>
                <input className="input" value={assetTag} onChange={(e) => setAssetTag(e.target.value)} disabled={saving} />
              </div>

              {isAgent ? (
                <div className="field">
                  <div className="label">Заявитель</div>
                  <select
                    className="select"
                    value={requesterId}
                    onChange={(e) => setRequesterId(e.target.value)}
                    disabled={saving || loadingUsers}
                  >
                    <option value="">— выбрать —</option>
                    {requesters.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.email})
                      </option>
                    ))}
                  </select>
                  <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
                    {loadingUsers ? "Загрузка пользователей..." : "Доступно только технику/админу."}
                  </div>
                </div>
              ) : (
                <div className="badge" style={{ marginTop: 8 }}>
                  Заявитель: <strong>{session?.name}</strong>
                </div>
              )}
            </div>
          </div>

          <div className="split" style={{ marginTop: 12 }}>
            <Link className="btn" to="/tickets">
              Назад
            </Link>
            <button className="btn primary" type="submit" disabled={saving}>
              {saving ? "Создание..." : "Создать"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}