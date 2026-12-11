import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api, setSession, type SessionUser } from "../api";

export function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const navigate = useNavigate();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      const res = await api.post<{ token: string; user: SessionUser }>("/auth/login", { email, password });
      setSession(res.token, res.user);
      navigate("/account");
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div className="card" style={{ maxWidth: 420, margin: "0 auto" }}>
      <h2>Log in</h2>
      <form onSubmit={submit}>
        <label>Email</label>
        <input value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
        <label>Password</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        <button type="submit">Log in</button>
      </form>
      {err && <p className="err">{err}</p>}
      <p className="muted">
        No account? <Link to="/signup">Sign up</Link>
      </p>
    </div>
  );
}
