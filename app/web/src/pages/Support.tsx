import { useEffect, useState } from "react";
import { api } from "../api";

interface TicketSummary {
  id: number;
  subject: string;
  status: string;
  created_at: string;
}

interface Message {
  id: number;
  author_role: string;
  body: string;
  created_at: string;
}

interface TicketDetail extends TicketSummary {
  body: string;
  messages: Message[];
}

export function Support() {
  const [tickets, setTickets] = useState<TicketSummary[]>([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [selected, setSelected] = useState<TicketDetail | null>(null);
  const [reply, setReply] = useState("");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  function load() {
    api.get<TicketSummary[]>("/support").then(setTickets).catch((e) => setErr(e.message));
  }
  useEffect(load, []);

  async function open(id: number) {
    setErr("");
    try {
      setSelected(await api.get<TicketDetail>(`/support/${id}`));
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  async function createTicket(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      await api.post("/support", { subject, body });
      setSubject("");
      setBody("");
      setMsg("Ticket submitted.");
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setErr("");
    try {
      await api.post(`/support/${selected.id}/messages`, { body: reply });
      setReply("");
      open(selected.id);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div>
      <h2>Support</h2>
      {err && <p className="err">{err}</p>}
      {msg && <p className="ok">{msg}</p>}

      <div className="card">
        <h3>New ticket</h3>
        <form onSubmit={createTicket}>
          <label>Subject</label>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} />
          <label>Message</label>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} />
          <button type="submit">Submit</button>
        </form>
      </div>

      <h3>My tickets</h3>
      {tickets.length === 0 && <p className="muted">No tickets yet.</p>}
      {tickets.map((t) => (
        <div className="card" key={t.id}>
          <strong>{t.subject}</strong> <span className="badge">{t.status}</span>
          <div className="muted">{new Date(t.created_at).toLocaleString()}</div>
          <button onClick={() => open(t.id)}>View thread</button>
        </div>
      ))}

      {selected && (
        <div className="card">
          <h3>{selected.subject}</h3>
          <div className="chat-log">
            {selected.messages.map((m) => (
              <div className="chat-msg" key={m.id}>
                <strong>{m.author_role}:</strong> {m.body}
              </div>
            ))}
          </div>
          <form onSubmit={sendReply}>
            <label>Reply</label>
            <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={3} />
            <button type="submit">Send</button>
          </form>
        </div>
      )}
    </div>
  );
}
