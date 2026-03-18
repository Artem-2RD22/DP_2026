// frontend/src/pages/Tickets.jsx
// Список заявок + фильтры + автообновление по чекбоксу + пагинация (средний уровень)
// page хранится в URL: /tickets?page=2
// pageSize фиксированный: 50

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import TopBar from "../components/TopBar.jsx";
import { api } from "../lib/api.js";
import { getSession } from "../lib/session.js";
import { formatDate, pillClassByStatusRu, statusToRu } from "../lib/helpers.js";

const STATUS_RU_TO_ENUM = {
  Все: undefined,
  "Новая": "NEW",
  "В работе": "IN_PROGRESS",
  "Ожидает": "WAITING",
  "Закрыта": "CLOSED"
};

const AUTO_REFRESH_MS = 30000; // 30 секунд
const PAGE_SIZE = 4; // фиксированный размер страницы

function loadBool(key, def) {
  try {
    const v = localStorage.getItem(key);
    if (v === null) return def;
    return v === "1";
  } catch {
    return def;
  }
}

function saveBool(key, val) {
  try {
    localStorage.setItem(key, val ? "1" : "0");
  } catch {
    // ignore
  }
}

function clampPage(n) {
  const x = Number(n);
  if (!Number.isFinite(x)) return 1;
  if (x < 1) return 1;
  return Math.floor(x);
}

function buildPageWindow(page, totalPages, radius = 2) {
  const tp = Math.max(1, totalPages);
  const p = Math.min(Math.max(1, page), tp);

  const start = Math.max(1, p - radius);
  const end = Math.min(tp, p + radius);

  const pages = [];
  for (let i = start; i <= end; i++) pages.push(i);

  return { page: p, totalPages: tp, pages, start, end };
}

export default function Tickets() {
  const nav = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // фиксируем session один раз (важно для отсутствия бесконечных запросов)
  const [session] = useState(() => getSession());
  const sessionId = session?.id || "";
  const sessionRole = session?.role || "";

  // Единственный источник "текущей страницы" — URL
  const pageFromUrl = clampPage(searchParams.get("page") || 1);
  const page = pageFromUrl;

  const [q, setQ] = useState("");
  const [status, setStatus] = useState("Все");
  const [priority, setPriority] = useState("Все");

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const [items, setItems] = useState([]); // элементы текущей страницы
  const [total, setTotal] = useState(0);  // всего элементов по фильтрам

  const [autoRefresh, setAutoRefresh] = useState(() => loadBool("hd_auto_refresh", false));

  // защита от параллельных запросов
  const inFlightRef = useRef(false);

  // чтобы не сбрасывать page при первом открытии (или вводе page вручную)
  const prevFiltersRef = useRef(null);

  // При изменении фильтров — сбрасываем страницу на 1 (но НЕ на первом рендере)
  useEffect(() => {
    if (!sessionId) return;

    const current = {
      q: q.trim(),
      status,
      priority
    };

    if (prevFiltersRef.current === null) {
      prevFiltersRef.current = current;
      return;
    }

    const prev = prevFiltersRef.current;
    const changed = prev.q !== current.q || prev.status !== current.status || prev.priority !== current.priority;

    prevFiltersRef.current = current;

    if (changed && pageFromUrl !== 1) {
      setSearchParams((prevSp) => {
        const next = new URLSearchParams(prevSp);
        next.set("page", "1");
        return next;
      });
    }
  }, [q, status, priority, sessionId, pageFromUrl, setSearchParams]);

  /**
   * Загрузка текущей страницы заявок.
   * silent=true — не включает "Загрузка..." (для автообновления без мигания).
   */
  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!sessionId) return;
      if (inFlightRef.current) return;

      inFlightRef.current = true;
      setErr("");

      if (!silent) setLoading(true);

      const params = {
        page: pageFromUrl,
        pageSize: PAGE_SIZE,
        q: q.trim() ? q.trim() : undefined,
        status: STATUS_RU_TO_ENUM[status],
        priority: priority === "Все" ? undefined : priority
      };

      try {
        const r = await api.tickets(params);

        setItems(r.items || []);
        setTotal(Number(r.total) || 0);

        // если пользователь ввёл слишком большую страницу — корректируем на последнюю
        const tp = Math.max(1, Math.ceil((Number(r.total) || 0) / PAGE_SIZE));
        if (pageFromUrl > tp) {
          setSearchParams((prevSp) => {
            const next = new URLSearchParams(prevSp);
            next.set("page", String(tp));
            return next;
          });
        }
      } catch (e) {
        setErr(e.message || "Ошибка загрузки");
      } finally {
        if (!silent) setLoading(false);
        inFlightRef.current = false;
      }
    },
    [sessionId, q, status, priority, pageFromUrl, setSearchParams]
  );

  // загрузка при входе и при смене страницы в URL
  useEffect(() => {
    if (!sessionId) return;
    load({ silent: false });
  }, [sessionId, pageFromUrl, load]);

  // автообновление по чекбоксу (обновляем текущую страницу)
  useEffect(() => {
    saveBool("hd_auto_refresh", autoRefresh);

    if (!sessionId) return;
    if (!autoRefresh) return;

    const timer = setInterval(() => {
      load({ silent: true });
    }, AUTO_REFRESH_MS);

    return () => clearInterval(timer);
  }, [autoRefresh, sessionId, load]);

  // visible: backend уже фильтрует, здесь оставим только защиту для USER
  const visible = useMemo(() => {
    if (!sessionId) return [];
    let list = [...items];

    if (sessionRole === "USER") {
      list = list.filter((t) => t.requesterId === sessionId);
    }

    return list;
  }, [items, sessionId, sessionRole]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const { pages } = buildPageWindow(page, totalPages, 2);

  const goToPage = (p) => {
    const nextPage = clampPage(p);
    setSearchParams((prevSp) => {
      const next = new URLSearchParams(prevSp);
      next.set("page", String(nextPage));
      return next;
    });
  };

  if (!sessionId) {
    return (
      <div className="container">
        <div className="card">
          Сессия не найдена. Перейдите на <Link to="/login">вход</Link>.
        </div>
      </div>
    );
  }

  const title = sessionRole === "USER" ? "Мои заявки" : "Все заявки";
  const shownFrom = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const shownTo = Math.min(page * PAGE_SIZE, total);

  return (
    <div className="container">
      <TopBar />

      <div className="card">
        <div className="split">
          <div>
            <div className="h1">{title}</div>
            <div className="muted">
              {loading ? "Загрузка..." : err ? `Ошибка: ${err}` : `Показано: ${shownFrom}–${shownTo} из ${total}`}
            </div>
          </div>

          <div className="row" style={{ gap: 10, alignItems: "center" }}>
            <label className="badge" style={{ cursor: "pointer", userSelect: "none" }}>
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                style={{ marginRight: 8 }}
              />
              Автообновление
              <span className="muted" style={{ marginLeft: 8 }}>
                {AUTO_REFRESH_MS / 1000} сек
              </span>
            </label>

            <button className="btn" onClick={() => load({ silent: false })} disabled={loading}>
              Обновить
            </button>

            <button className="btn primary" onClick={() => nav("/tickets/new")}>
              + Новая заявка
            </button>
          </div>
        </div>

        <div className="hr" />

        {/* Фильтры */}
        <div className="filtersBar">
          <div className="filtersCol search">
            <div className="field">
              <div className="label">Поиск</div>
              <input
                className="input"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Номер, тема, кабинет, инв. номер..."
              />
            </div>
          </div>

          <div className="filtersCol">
            <div className="field">
              <div className="label">Статус</div>
              <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option>Все</option>
                <option>Новая</option>
                <option>В работе</option>
                <option>Ожидает</option>
                <option>Закрыта</option>
              </select>
            </div>
          </div>

          <div className="filtersCol">
            <div className="field">
              <div className="label">Приоритет</div>
              <select className="select" value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option>Все</option>
                <option>Низкий</option>
                <option>Средний</option>
                <option>Высокий</option>
              </select>
            </div>
          </div>

          <div className="filtersCol btn">
            <button className="btn primary" onClick={() => load({ silent: false })} disabled={loading}>
              Применить
            </button>
          </div>
        </div>

        <div className="tableWrap" style={{ marginTop: 8 }}>
          <table>
            <thead>
              <tr>
                <th>Номер</th>
                <th>Тема</th>
                <th>Категория</th>
                <th>Приоритет</th>
                <th>Статус</th>
                <th>Кабинет</th>
                <th>Техника</th>
                <th>Заявитель</th>
                <th>Исполнитель</th>
                <th>Создана</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((t) => {
                const ruStatus = statusToRu(t.status);
                const num = t.ticketNumber != null ? String(t.ticketNumber).padStart(6, "0") : "—";
                return (
                  <tr key={t.id} style={{ cursor: "pointer" }} onClick={() => nav(`/tickets/${encodeURIComponent(t.id)}`)}>
                    <td><strong>{num}</strong></td>
                    <td>{t.title}</td>
                    <td>{t.category}</td>
                    <td>{t.priority}</td>
                    <td><span className={pillClassByStatusRu(ruStatus)}>{ruStatus}</span></td>
                    <td>{t.location}</td>
                    <td>{t.assetTag}</td>
                    <td>{t.requester?.name || "—"}</td>
                    <td>{t.assignee?.name || "—"}</td>
                    <td>{formatDate(t.createdAt)}</td>
                  </tr>
                );
              })}

              {!loading && visible.length === 0 ? (
                <tr>
                  <td colSpan={10} className="muted" style={{ padding: 18 }}>
                    Ничего не найдено.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        {/* Пагинация */}
        <div className="row" style={{ justifyContent: "space-between", alignItems: "center", marginTop: 12, gap: 10 }}>
          <div className="row" style={{ gap: 8, alignItems: "center" }}>
            <button className="btn" disabled={page <= 1 || loading} onClick={() => goToPage(page - 1)}>
              ← Назад
            </button>

            {pages[0] > 1 ? (
              <>
                <button className="btn" disabled={loading} onClick={() => goToPage(1)}>
                  1
                </button>
                {pages[0] > 2 ? <span className="muted">…</span> : null}
              </>
            ) : null}

            {pages.map((p) => (
              <button
                key={p}
                className={p === page ? "btn primary" : "btn"}
                disabled={loading}
                onClick={() => goToPage(p)}
                title={p === page ? "Текущая страница" : `Перейти на страницу ${p}`}
              >
                {p}
              </button>
            ))}

            {pages[pages.length - 1] < totalPages ? (
              <>
                {pages[pages.length - 1] < totalPages - 1 ? <span className="muted">…</span> : null}
                <button className="btn" disabled={loading} onClick={() => goToPage(totalPages)}>
                  {totalPages}
                </button>
              </>
            ) : null}

            <button className="btn" disabled={page >= totalPages || loading} onClick={() => goToPage(page + 1)}>
              Вперёд →
            </button>
          </div>

          <div className="muted" style={{ fontSize: 12 }}>
            Страница {page} из {totalPages} • по {PAGE_SIZE} на странице
          </div>
        </div>
      </div>
    </div>
  );
}