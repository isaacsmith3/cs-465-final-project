import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

interface Category {
  slug: string;
  name: string;
}

interface Result {
  sku: string;
  name: string;
  price: number;
  is_clearance: boolean;
  category: string | null;
  stock: number;
  in_stock: boolean;
}

interface SearchResponse {
  total: number;
  limit: number;
  offset: number;
  results: Result[];
}

const SORTS = [
  { value: "name", label: "Name" },
  { value: "price_asc", label: "Price (low to high)" },
  { value: "price_desc", label: "Price (high to low)" },
  { value: "sku", label: "SKU" },
];

export function Search() {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("name");
  const [inStock, setInStock] = useState(false);
  const [clearance, setClearance] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [data, setData] = useState<SearchResponse | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api.get<Category[]>("/search/categories").then(setCategories).catch(() => undefined);
  }, []);

  function runSearch() {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (category) params.set("category", category);
    if (sort) params.set("sort", sort);
    if (inStock) params.set("in_stock", "1");
    if (clearance) params.set("clearance", "1");
    api
      .get<SearchResponse>(`/search?${params.toString()}`)
      .then(setData)
      .catch((e) => setErr(e.message));
  }

  useEffect(() => {
    runSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, sort, inStock, clearance]);

  return (
    <div>
      <h2>Search Products</h2>
      {err && <p className="err">{err}</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch();
        }}
      >
        <input
          placeholder="Search by name or SKU…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button type="submit">Search</button>
      </form>
      <div className="card">
        <label>Category</label>
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <label>Sort</label>
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <label>
          <input type="checkbox" checked={inStock} onChange={(e) => setInStock(e.target.checked)} /> In
          stock only
        </label>
        <label>
          <input
            type="checkbox"
            checked={clearance}
            onChange={(e) => setClearance(e.target.checked)}
          />{" "}
          Clearance only
        </label>
      </div>

      {data && <p className="muted">{data.total} result(s)</p>}
      <div className="grid">
        {data?.results.map((p) => (
          <div className="card" key={p.sku}>
            <Link to={`/product/${p.sku}`}>
              <strong>{p.name}</strong>
            </Link>
            <div className="muted">{p.sku}</div>
            <div className="price">${p.price.toFixed(2)}</div>
            <div className="muted">{p.in_stock ? `${p.stock} in stock` : "Out of stock"}</div>
            {p.is_clearance && <span className="badge">Clearance — final sale</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
