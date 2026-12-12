import { Router } from "express";
import { db } from "../db.js";
import type { ProductRow, CategoryRow, InventoryRow } from "../db.js";
import { parsePage } from "../lib/pagination.js";

export const searchRouter = Router();

// Sort keys the catalog search exposes. The query string only ever carries the
// *key*; the actual ORDER BY fragment is looked up here, so a client can never
// steer the clause itself.
const SORT_FRAGMENTS: Record<string, string> = {
  name: "p.name ASC",
  price_asc: "p.price ASC",
  price_desc: "p.price DESC",
  sku: "p.sku ASC",
};

interface SearchRow extends ProductRow {
  category: string | null;
  stock: number | null;
}

function shape(r: SearchRow) {
  return {
    sku: r.sku,
    name: r.name,
    price: r.price,
    sizes: r.sizes ? r.sizes.split(",") : [],
    colors: r.colors ? r.colors.split(",") : [],
    is_clearance: !!r.is_clearance,
    category: r.category,
    stock: r.stock ?? 0,
    in_stock: (r.stock ?? 0) > 0,
  };
}

// GET /api/search — public faceted product search with pagination.
searchRouter.get("/", (req, res) => {
  const { limit, offset } = parsePage(req.query as Record<string, unknown>);

  const where: string[] = [];
  const params: unknown[] = [];

  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (q) {
    // Case-insensitive "contains" match. The search term stays a bound
    // parameter; only the SQL wildcards are concatenated onto it.
    const like = `%${q}%`;
    where.push("(p.name LIKE ? OR p.sku LIKE ?)");
    params.push(like, like);
  }

  const category = typeof req.query.category === "string" ? req.query.category.trim() : "";
  if (category) {
    where.push("pc.category = ?");
    params.push(category);
  }

  if (req.query.clearance === "1" || req.query.clearance === "true") {
    where.push("p.is_clearance = 1");
  }
  if (req.query.in_stock === "1" || req.query.in_stock === "true") {
    where.push("COALESCE(inv.stock, 0) > 0");
  }

  const sortKey = typeof req.query.sort === "string" ? req.query.sort : "name";
  const orderBy = SORT_FRAGMENTS[sortKey] ?? SORT_FRAGMENTS.name;

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const rows = db
    .prepare(
      `SELECT p.*, pc.category AS category, inv.stock AS stock
       FROM products p
       LEFT JOIN product_categories pc ON pc.sku = p.sku
       LEFT JOIN inventory inv ON inv.sku = p.sku
       ${whereSql}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset) as SearchRow[];

  const total = db
    .prepare(
      `SELECT COUNT(*) AS n
       FROM products p
       LEFT JOIN product_categories pc ON pc.sku = p.sku
       LEFT JOIN inventory inv ON inv.sku = p.sku
       ${whereSql}`
    )
    .get(...params) as { n: number };

  res.json({ total: total.n, limit, offset, results: rows.map(shape) });
});

// GET /api/search/categories — the facet list for the search UI.
searchRouter.get("/categories", (_req, res) => {
  const cats = db.prepare("SELECT slug, name FROM categories ORDER BY name").all() as CategoryRow[];
  res.json(cats);
});

// GET /api/search/inventory/:sku — current stock for one product.
searchRouter.get("/inventory/:sku", (req, res) => {
  const row = db.prepare("SELECT sku, stock FROM inventory WHERE sku = ?").get(req.params.sku) as
    | InventoryRow
    | undefined;
  if (!row) {
    res.status(404).json({ error: "no inventory record" });
    return;
  }
  res.json({ sku: row.sku, stock: row.stock, in_stock: row.stock > 0 });
});
