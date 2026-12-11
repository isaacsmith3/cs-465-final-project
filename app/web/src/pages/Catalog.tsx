import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

interface Product {
  sku: string;
  name: string;
  price: number;
  is_clearance: boolean;
}

export function Catalog() {
  const [products, setProducts] = useState<Product[]>([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    api.get<Product[]>("/catalog").then(setProducts).catch((e) => setErr(e.message));
  }, []);

  return (
    <div>
      <h2>Catalog</h2>
      {err && <p className="err">{err}</p>}
      <div className="grid">
        {products.map((p) => (
          <div className="card" key={p.sku}>
            <Link to={`/product/${p.sku}`}>
              <strong>{p.name}</strong>
            </Link>
            <div className="muted">{p.sku}</div>
            <div className="price">${p.price.toFixed(2)}</div>
            {p.is_clearance && <span className="badge">Clearance — final sale</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
