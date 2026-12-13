import { useEffect, useState } from "react";
import { api } from "../api";

interface AdminReturn {
  id: number;
  status: string;
  kind: string;
  reason: string;
  note: string | null;
  qty: number;
  customer_email: string;
  sku: string;
  unit_price: number;
  order_number: string;
}

export function AdminReturns() {
  const [rows, setRows] = useState<AdminReturn[]>([]);
  const [err, setErr] = useState("");

  function load() {
    api.get<AdminReturn[]>("/admin/returns").then(setRows).catch((e) => setErr(e.message));
  }
  useEffect(load, []);

  async function act(id: number, action: string) {
    try {
      await api.post(`/admin/returns/${id}/${action}`, action === "refund" ? {} : undefined);
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  if (err) return <p className="err">{err}</p>;

  return (
    <div>
      <h2>Admin — Returns</h2>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Order</th>
            <th>Customer</th>
            <th>Item</th>
            <th>Qty</th>
            <th>Reason</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{r.id}</td>
              <td>{r.order_number}</td>
              <td>{r.customer_email}</td>
              <td>
                {r.sku} <span className="muted">${r.unit_price.toFixed(2)}</span>
              </td>
              <td>{r.qty}</td>
              {/* Render the customer-supplied reason as plain text so React
                  escapes any HTML (e.g. an onerror payload is inert). */}
              <td>{r.reason}</td>
              <td>
                <span className="badge">{r.status}</span>
              </td>
              <td>
                <button className="secondary" onClick={() => act(r.id, "approve")}>
                  Approve
                </button>{" "}
                <button className="secondary" onClick={() => act(r.id, "deny")}>
                  Deny
                </button>{" "}
                <button onClick={() => act(r.id, "refund")}>Refund</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
