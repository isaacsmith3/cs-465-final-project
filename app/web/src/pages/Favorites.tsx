import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

interface Favorite {
  sku: string;
  name: string;
  price: number;
  is_clearance: boolean;
  created_at: string;
}

export function Favorites() {
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [err, setErr] = useState("");

  function load() {
    api.get<Favorite[]>("/favorites").then(setFavorites).catch((e) => setErr(e.message));
  }
  useEffect(load, []);

  async function remove(sku: string) {
    setErr("");
    try {
      await api.del(`/favorites/${encodeURIComponent(sku)}`);
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div>
      <h2>My Wishlist</h2>
      {err && <p className="err">{err}</p>}
      {favorites.length === 0 && <p className="muted">No saved items yet.</p>}
      <div className="grid">
        {favorites.map((f) => (
          <div className="card" key={f.sku}>
            <Link to={`/product/${f.sku}`}>
              <strong>{f.name}</strong>
            </Link>
            <div className="muted">{f.sku}</div>
            <div className="price">${f.price.toFixed(2)}</div>
            {f.is_clearance && <span className="badge">Clearance — final sale</span>}
            <div>
              <button onClick={() => remove(f.sku)}>Remove</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
