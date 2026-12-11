import { useState } from "react";
import { api } from "../api";

interface Line {
  sku: string;
  qty: number;
  unit_price: number;
}
interface Status {
  order_number: string;
  created_at: string;
  delivered_at: string | null;
  lines: Line[];
}

export function OrderStatus() {
  const [orderNumber, setOrderNumber] = useState("");
  const [email, setEmail] = useState("");
  const [result, setResult] = useState<Status | null>(null);
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setResult(null);
    try {
      const res = await api.get<Status>(
        `/orders/status?order_number=${encodeURIComponent(orderNumber)}&email=${encodeURIComponent(email)}`
      );
      setResult(res);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div className="card" style={{ maxWidth: 480, margin: "0 auto" }}>
      <h2>Guest Order Status</h2>
      <p className="muted">Enter your order number and the email on the order.</p>
      <form onSubmit={submit}>
        <label>Order number</label>
        <input value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} placeholder="ORD-9001" />
        <label>Email</label>
        <input value={email} onChange={(e) => setEmail(e.target.value)} />
        <button type="submit">Check status</button>
      </form>
      {err && <p className="err">{err}</p>}
      {result && (
        <div>
          <h3>{result.order_number}</h3>
          <p className="muted">
            Delivered: {result.delivered_at ? new Date(result.delivered_at).toLocaleDateString() : "in transit"}
          </p>
          <ul>
            {result.lines.map((l, i) => (
              <li key={i}>
                {l.sku} ×{l.qty} — ${l.unit_price.toFixed(2)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
