import { useEffect, useState } from "react";
import { api, getUser, setSession, getToken } from "../api";

interface Me {
  id: number;
  email: string;
  display_name: string;
  role: string;
  store_credit: number;
  address: string | null;
  phone: string | null;
}
interface Line {
  id: number;
  sku: string;
  size: string | null;
  color: string | null;
  qty: number;
  unit_price: number;
}
interface Order {
  order_number: string;
  created_at: string;
  delivered_at: string | null;
  lines: Line[];
}

export function Account() {
  const [me, setMe] = useState<Me | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [displayName, setDisplayName] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  function loadMe() {
    api.get<Me>("/me").then((m) => {
      setMe(m);
      setDisplayName(m.display_name);
    });
  }
  useEffect(() => {
    loadMe();
    api.get<Order[]>("/orders?sort=created_at").then(setOrders).catch((e) => setErr(e.message));
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    try {
      const updated = await api.patch<Me>("/me", { display_name: displayName });
      setMe(updated);
      const u = getUser();
      if (u) setSession(getToken()!, { ...u, display_name: updated.display_name });
      setMsg("Profile saved.");
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  if (!me) return <p>Loading…</p>;

  return (
    <div>
      <h2>My Account</h2>
      <div className="card">
        <p>
          <strong>{me.email}</strong> · <span className="badge">{me.role}</span>
        </p>
        <p className="price">Store credit: ${me.store_credit.toFixed(2)}</p>
        <p className="muted">
          Shipping address: {me.address || "—"}
          <br />
          Phone: {me.phone || "—"}
        </p>
        <form onSubmit={saveProfile}>
          <label>Display name</label>
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          <button type="submit">Save</button>
        </form>
        {msg && <p className="ok">{msg}</p>}
        {err && <p className="err">{err}</p>}
      </div>

      <h3>My Orders</h3>
      {orders.map((o) => (
        <div className="card" key={o.order_number}>
          <strong>{o.order_number}</strong>{" "}
          <span className="muted">delivered {o.delivered_at ? new Date(o.delivered_at).toLocaleDateString() : "—"}</span>
          <table>
            <tbody>
              {o.lines.map((l) => (
                <tr key={l.id}>
                  <td>{l.sku}</td>
                  <td>
                    {l.size} {l.color}
                  </td>
                  <td>×{l.qty}</td>
                  <td className="price">${l.unit_price.toFixed(2)}</td>
                  <td className="muted">line #{l.id}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}
