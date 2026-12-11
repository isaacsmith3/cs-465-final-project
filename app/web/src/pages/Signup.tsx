import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api, setSession, type SessionUser } from "../api";

export function Signup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [err, setErr] = useState("");
  const navigate = useNavigate();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      const res = await api.post<{ token: string; user: SessionUser }>("/auth/signup", {
        email,
        password,
        display_name: displayName,
      });
      setSession(res.token, res.user);
      navigate("/account");
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div className="card" style={{ maxWidth: 420, margin: "0 auto" }}>
      <h2>Sign up</h2>
      <form onSubmit={submit}>
        <label>Display name</label>
        <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        <label>Email</label>
        <input value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
        <label>Password</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        <button type="submit">Create account</button>
      </form>
      {err && <p className="err">{err}</p>}
      <p className="muted">
        Have an account? <Link to="/login">Log in</Link>
      </p>
    </div>
  );
}
