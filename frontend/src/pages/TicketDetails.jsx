// Карточка заявки и обработка (GET/PATCH + комментарии)
// USER: может просматривать только свои, добавлять комментарии, закрывать свою заявку
// AGENT/ADMIN: может менять статус/исполнителя, добавлять комментарии, закрывать

import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import TopBar from "../components/TopBar.jsx";
import { api } from "../lib/api.js";
import { getSession } from "../lib/session.js";
import { formatDate, pillClassByStatusRu, statusFromRu, statusToRu } from "../lib/helpers.js";

const STATUS_RU = ["Новая", "В работе", "Ожидает", "Закрыта"];

export default function TicketDetails() {
  const nav = useNavigate();
  const { id } = useParams();

  // фиксируем session один раз
  const [session] = useState(() => getSession());
  const sessionId = session?.id || "";
  const isAgent = session?.role === "AGENT" || session?.role === "ADMIN";

  const [ticket, setTicket] = useState(null);
  const [comments, setComments] = useState([]);
  const [users, setUsers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const [statusRu, setStatusRu] = useState("Новая");
  const [assigneeId, setAssigneeId] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setErr("");
    try {
      const tPromise = api.ticketById(id);
      const cPromise = api.comments(id);
  
      // USER не имеет доступа к /api/users — поэтому запрашиваем только для техника
      const uPromise = isAgent ? api.users() : Promise.resolve([]);
  
      const [t, c, u] = await Promise.all([tPromise, cPromise, uPromise]);
  
      setTicket(t);
      setComments(c);
      setUsers(u);
  
      setStatusRu(statusToRu(t.status));
      setAssigneeId(t.assigneeId || "");
      setNote("");
    } catch (e) {
      setErr(e.message || "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!sessionId) return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, id]);

  const canSee = useMemo(() => {
    if (!sessionId || !ticket) return false;
    if (isAgent) return true;
    return ticket.requesterId === sessionId;
  }, [sessionId, ticket, isAgent]);

  if (!sessionId) {
    return (
      <div className="container">
        <div className="card">
          Сессия не найдена. Перейдите на <Link to="/login">вход</Link>.
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="container">
        <TopBar />
        <div className="card">Загрузка...</div>
      </div>
    );
  }

  if (err) {
    return (
      <div className="container">
        <TopBar />
        <div className="card">
          Ошибка: {err}. <Link to="/tickets">Вернуться к списку</Link>
        </div>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="container">
        <TopBar />
        <div className="card">
          Заявка не найдена. <Link to="/tickets">Вернуться к списку</Link>
        </div>
      </div>
    );
  }

  if (!canSee) {
    return (
      <div className="container">
        <TopBar />
        <div className="card">
          Нет доступа к этой заявке. <Link to="/tickets">Вернуться к списку</Link>
        </div>
      </div>
    );
  }

  // Сохранение обработки (только AGENT/ADMIN)
  const saveAgent = async () => {
    setSaving(true);
    setErr("");
    try {
      await api.patchTicket(ticket.id, {
        status: statusFromRu(statusRu),
        assigneeId: assigneeId ? assigneeId : null,
        note: note.trim() ? note.trim() : undefined
      });
      await load();
      nav("/tickets");
    } catch (e) {
      setErr(e.message || "Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  };

  // Закрытие заявки пользователем (USER) — только CLOSED + optional note
  const closeByUser = async () => {
    setSaving(true);
    setErr("");
    try {
      await api.patchTicket(ticket.id, {
        status: "CLOSED",
        note: note.trim() ? note.trim() : undefined
      });
      setNote("");
      await load();
      // можно не уводить на список, но часто удобнее вернуться
      nav("/tickets");
    } catch (e) {
      setErr(e.message || "Ошибка закрытия");
    } finally {
      setSaving(false);
    }
  };

  const takeToMe = () => {
    if (!isAgent) return;
    setAssigneeId(sessionId);
    setStatusRu("В работе");
  };

  // Комментарий может писать и USER, и AGENT/ADMIN
  const addMyComment = async () => {
    const text = note.trim();
    if (!text) return;
    setSaving(true);
    setErr("");
    try {
      await api.addComment(ticket.id, { text, authorId: sessionId });
      setNote("");
      const c = await api.comments(ticket.id);
      setComments(c);
    } catch (e) {
      setErr(e.message || "Ошибка добавления комментария");
    } finally {
      setSaving(false);
    }
  };

  const ruStatus = statusToRu(ticket.status);
  const agents = users.filter((u) => u.role === "AGENT" || u.role === "ADMIN");

  return (
    <div className="container">
      <TopBar />

      <div className="card">
        <div className="split">
          <div>
            <div className="h1">
              {ticket.ticketNumber != null ? String(ticket.ticketNumber).padStart(6, "0") : ticket.id.slice(0, 8)}:{" "}
              {ticket.title}
            </div>
            <div className="row" style={{ gap: 10 }}>
              <span className={pillClassByStatusRu(ruStatus)}>{ruStatus}</span>
              <span className="badge">
                <span className="muted">Приоритет:</span> <strong>{ticket.priority}</strong>
              </span>
              <span className="badge">
                <span className="muted">Категория:</span> <strong>{ticket.category}</strong>
              </span>
            </div>
          </div>

          <div className="row" style={{ gap: 10 }}>
            <Link className="btn" to="/tickets">
              Назад
            </Link>

            {isAgent ? (
              <>
                <button className="btn" onClick={takeToMe}>
                  Взять в работу
                </button>
                <button className="btn primary" onClick={saveAgent} disabled={saving}>
                  {saving ? "Сохранение..." : "Сохранить"}
                </button>
              </>
            ) : ticket.status !== "CLOSED" ? (
              <button className="btn primary" onClick={closeByUser} disabled={saving}>
                {saving ? "Закрытие..." : "Проблема решилась — закрыть"}
              </button>
            ) : null}
          </div>
        </div>

        {err ? (
          <div
            className="badge"
            style={{ borderColor: "rgba(220,38,38,.35)", background: "rgba(220,38,38,.08)", marginTop: 10 }}
          >
            Ошибка: {err}
          </div>
        ) : null}

        <div className="hr" />

        <div className="row">
          <div className="col">
            <div className="h2">Описание</div>
            <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.55 }}>{ticket.description}</div>

            <div className="hr" />

            <div className="h2">Детали</div>
            <div className="row">
              <div className="badge">
                <span className="muted">Заявитель:</span> <strong>{ticket.requester?.name || "—"}</strong>
              </div>
              <div className="badge">
                <span className="muted">Кабинет:</span> <strong>{ticket.location}</strong>
              </div>
              <div className="badge">
                <span className="muted">Техника:</span> <strong>{ticket.assetTag}</strong>
              </div>
              <div className="badge">
                <span className="muted">Создана:</span> <strong>{formatDate(ticket.createdAt)}</strong>
              </div>
              <div className="badge">
                <span className="muted">Закрыта:</span> <strong>{formatDate(ticket.closedAt)}</strong>
              </div>
              <div className="badge">
                <span className="muted">Исполнитель:</span> <strong>{ticket.assignee?.name || "—"}</strong>
              </div>
            </div>

            <div className="hr" />

            <div className="h2">Комментарии</div>
            {comments.length ? (
              <div style={{ display: "grid", gap: 10 }}>
                {comments.map((c) => (
                  <div key={c.id} className="badge" style={{ borderRadius: 14, alignItems: "flex-start" }}>
                    <div style={{ display: "grid", gap: 4 }}>
                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <strong>{c.author?.name || "—"}</strong>
                        <span className="muted">{formatDate(c.createdAt)}</span>
                      </div>
                      <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.45 }}>{c.text}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="muted">Комментариев нет.</div>
            )}
          </div>

          <div className="col">
            <div className="h2">Действия</div>

            <div className="field">
              <div className="label">Статус</div>
              <select className="select" value={statusRu} onChange={(e) => setStatusRu(e.target.value)} disabled={!isAgent}>
                {STATUS_RU.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <div className="label">Исполнитель</div>
              <select className="select" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} disabled={!isAgent}>
                <option value="">—</option>
                {agents.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <div className="label">Комментарий</div>
              <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} disabled={saving} />
            </div>

            <div className="split">
              <button className="btn" onClick={load} disabled={saving}>
                Обновить
              </button>
              <button className="btn primary" onClick={addMyComment} disabled={saving || !note.trim()}>
                Добавить комментарий
              </button>
            </div>

            {!isAgent ? (
              <div className="muted" style={{ fontSize: 12, lineHeight: 1.45, marginTop: 10 }}>
                Пользователь может оставлять комментарии и закрывать свою заявку.
              </div>
            ) : (
              <div className="muted" style={{ fontSize: 12, lineHeight: 1.45, marginTop: 10 }}>
                Техник может менять статус/исполнителя и закрывать заявку.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}