import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, getUser } from "../api";

interface Review {
  author: string;
  body: string;
}
interface Product {
  sku: string;
  name: string;
  price: number;
  sizes: string[];
  colors: string[];
  is_clearance: boolean;
  reviews: Review[];
}

export function ProductDetail() {
  const { sku } = useParams();
  const [p, setP] = useState<Product | null>(null);
  const [err, setErr] = useState("");
  const [body, setBody] = useState("");
  const user = getUser();

  function load() {
    api.get<Product>(`/catalog/${sku}`).then(setP).catch((e) => setErr(e.message));
  }
  useEffect(load, [sku]);

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post(`/catalog/${sku}/reviews`, { body });
      setBody("");
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  if (err) return <p className="err">{err}</p>;
  if (!p) return <p>Loading…</p>;

  return (
    <div>
      <h2>{p.name}</h2>
      <div className="muted">{p.sku}</div>
      <p className="price">${p.price.toFixed(2)}</p>
      <p>Sizes: {p.sizes.join(", ") || "—"} · Colors: {p.colors.join(", ") || "—"}</p>
      {p.is_clearance && <p className="badge">Clearance — final sale</p>}

      <h3>Reviews</h3>
      {p.reviews.length === 0 && <p className="muted">No reviews yet.</p>}
      {p.reviews.map((r, i) => (
        <div className="card" key={i}>
          <strong>{r.author}</strong>
          <p>{r.body}</p>
        </div>
      ))}

      {user && (
        <form onSubmit={submitReview} className="card">
          <label>Write a review</label>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} />
          <button type="submit">Post review</button>
        </form>
      )}
    </div>
  );
}
