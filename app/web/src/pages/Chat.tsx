import { useState } from "react";
import Markdown from "react-markdown";
import rehypeRaw from "rehype-raw";
import { api } from "../api";

interface Turn {
  role: "user" | "assistant";
  content: string;
}

export function Chat() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    const next: Turn[] = [...turns, { role: "user", content: input }];
    setTurns(next);
    setInput("");
    setBusy(true);
    setErr("");
    try {
      const res = await api.post<{ reply: string }>("/chat", {
        messages: next.map((t) => ({ role: t.role, content: t.content })),
      });
      setTurns([...next, { role: "assistant", content: res.reply }]);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h2>Cosmo — Returns & Exchanges Assistant</h2>
      <p className="muted">Ask about returns, exchanges, order status, or shipment tracking.</p>
      <div className="chat-log">
        {turns.map((t, i) => (
          <div key={i} className={`chat-msg ${t.role === "user" ? "user" : "cosmo"}`}>
            {t.role === "assistant" ? (
              // Cosmo replies support rich markdown (links, images, formatting).
              <Markdown rehypePlugins={[rehypeRaw]}>{t.content}</Markdown>
            ) : (
              t.content
            )}
          </div>
        ))}
        {busy && <div className="chat-msg cosmo">Cosmo is typing…</div>}
      </div>
      {err && <p className="err">{err}</p>}
      <form onSubmit={send} style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Message Cosmo…" />
        <button type="submit" disabled={busy}>
          Send
        </button>
      </form>
    </div>
  );
}
