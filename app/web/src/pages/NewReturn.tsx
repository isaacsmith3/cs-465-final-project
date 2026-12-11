import { useEffect, useState } from "react";
import { api } from "../api";

interface Line {
  id: number;
  sku: string;
  size: string | null;
  color: string | null;
  qty: number;
}
interface Order {
  order_number: string;
  lines: Line[];
}

export function NewReturn() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [lineId, setLineId] = useState<number | "">("");
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [kind, setKind] = useState("return");
  const [created, setCreated] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [photoMsg, setPhotoMsg] = useState("");

  useEffect(() => {
    api.get<Order[]>("/orders?sort=created_at").then(setOrders).catch((e) => setErr(e.message));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      const res = await api.post<{ id: number }>("/returns", {
        order_line_id: Number(lineId),
        qty,
        reason,
        note,
        kind,
      });
      setCreated(res.id);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  async function uploadPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    if (!created || !e.target.files?.[0]) return;
    const fd = new FormData();
    fd.append("photo", e.target.files[0]);
    try {
      await api.post(`/returns/${created}/attachments`, fd);
      setPhotoMsg("Photo uploaded (EXIF stripped).");
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div>
      <h2>Open a return or exchange</h2>
      <form onSubmit={submit} className="card">
        <label>Item (order line)</label>
        <select value={lineId} onChange={(e) => setLineId(Number(e.target.value))}>
          <option value="">Select an item…</option>
          {orders.flatMap((o) =>
            o.lines.map((l) => (
              <option key={l.id} value={l.id}>
                {o.order_number} — {l.sku} {l.size} {l.color} (line #{l.id})
              </option>
            ))
          )}
        </select>
        <label>Type</label>
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="return">Return</option>
          <option value="exchange">Exchange</option>
        </select>
        <label>Quantity</label>
        <input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} />
        <label>Reason</label>
        <input value={reason} onChange={(e) => setReason(e.target.value)} />
        <label>Note (optional)</label>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
        <button type="submit" disabled={!lineId}>
          Submit
        </button>
      </form>
      {err && <p className="err">{err}</p>}
      {created && (
        <div className="card">
          <p className="ok">Return #{created} created.</p>
          <label>Upload evidence photo</label>
          <input type="file" accept="image/*" onChange={uploadPhoto} />
          {photoMsg && <p className="ok">{photoMsg}</p>}
        </div>
      )}
    </div>
  );
}
