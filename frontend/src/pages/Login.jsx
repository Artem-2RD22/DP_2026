// frontend/src/pages/Login.jsx
// Авторизация по email/паролю. При успехе сохраняем токен и сессию пользователя.

import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api.js";
import { setSession } from "../lib/session.js";

export default function Login() {
  const nav = useNavigate();

  const [email, setEmail] = useState("sidorov@org.local");
  const [password, setPassword] = useState("agent1234");

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setErr("");

    const em = email.trim();
    const pw = password;

    if (!em || !pw) {
      setErr("Введите email и пароль");
      return;
    }

    setLoading(true);
    try {
      const result = await api.login({ email: em, password: pw });

      // result: { token, user:{id,name,email,role} }
      localStorage.setItem("hd_token", result.token);

      setSession({
        id: result.user.id,
        name: result.user.name,
        role: result.user.role,
        email: result.user.email
      });

      nav("/tickets");
    } catch (e2) {
      setErr(e2.message || "Ошибка входа");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <div className="card" style={{ maxWidth: 760, margin: "0px auto" }}>
      <div className="badge">
          <strong>HelpDesk</strong>
        </div>
      </div>
      <div className="card" style={{ maxWidth: 760, margin: "18px auto" }}>
        <div className="h1">Вход</div>
        <div className="muted" style={{ marginBottom: 14 }}>
          Авторизация.
        </div>

        {err ? (
          <div
            className="badge"
            style={{
              borderColor: "rgba(220,38,38,.35)",
              background: "rgba(220,38,38,.08)",
              marginBottom: 12
            }}
          >
            Ошибка: {err}
          </div>
        ) : null}

        <form onSubmit={submit}>
          <div className="row">
            <div className="col">
              <div className="field">
                <div className="label">Email</div>
                <input
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="username"
                  placeholder="user@org.local"
                  disabled={loading}
                />
              </div>

              <div className="field">
                <div className="label">Пароль</div>
                <input
                  className="input"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  disabled={loading}
                />
              </div>

              <div className="split" style={{ marginTop: 12 }}>
                <button className="btn primary" type="submit" disabled={loading}>
                  {loading ? "Вход..." : "Войти"}
                </button>
              </div>
            </div>

            <div className="col">
              <div className="muted">Тестовые учётные записи:</div>
              <div className="muted" style={{ lineHeight: 1.55 }}>
                
                <div className="badge" style={{ borderRadius: 14, alignItems: "flex-start" }}>
                  <div style={{ display: "grid", gap: 6 }}>
                    <div><strong>Техник</strong></div>
                    <div className="muted">email: <strong>sidorov@org.local</strong></div>
                    <div className="muted">пароль: <strong>agent1234</strong></div>
                  </div>
                </div>

                <div className="badge" style={{ borderRadius: 14, alignItems: "flex-start", marginTop: 10 }}>
                  <div style={{ display: "grid", gap: 6 }}>
                    <div><strong>Сотрудник</strong></div>
                    <div className="muted">email: <strong>ivanov@org.local</strong></div>
                    <div className="muted">пароль: <strong>user1234</strong></div>
                  </div>
                </div>

                

              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}