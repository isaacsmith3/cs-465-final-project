import { Router } from "express";
import { db } from "../db.js";
import type { ProductRow } from "../db.js";
import { requireAuth } from "../auth.js";

export const catalogRouter = Router();

function shape(p: ProductRow) {
  return {
    sku: p.sku,
    name: p.name,
    price: p.price,
    sizes: p.sizes ? p.sizes.split(",") : [],
    colors: p.colors ? p.colors.split(",") : [],
    is_clearance: !!p.is_clearance,
  };
}

catalogRouter.get("/", (_req, res) => {
  const products = db.prepare("SELECT * FROM products ORDER BY sku").all() as ProductRow[];
  res.json(products.map(shape));
});

catalogRouter.get("/:sku", (req, res) => {
  const p = db.prepare("SELECT * FROM products WHERE sku = ?").get(req.params.sku) as ProductRow | undefined;
  if (!p) {
    res.status(404).json({ error: "not found" });
    return;
  }
  const reviews = db
    .prepare("SELECT author, body FROM reviews WHERE sku = ? ORDER BY id")
    .all(req.params.sku);
  res.json({ ...shape(p), reviews });
});

// Customers can leave a review on the product page. These render on the detail
// page and are surfaced to Cosmo via get_product_info.
catalogRouter.post("/:sku/reviews", requireAuth, (req, res) => {
  const p = db.prepare("SELECT sku FROM products WHERE sku = ?").get(req.params.sku);
  if (!p) {
    res.status(404).json({ error: "not found" });
    return;
  }
  const body = String(req.body?.body || "").trim();
  if (!body) {
    res.status(400).json({ error: "review body is required" });
    return;
  }
  const author = db.prepare("SELECT display_name FROM users WHERE id = ?").get(req.user!.id) as
    | { display_name: string }
    | undefined;
  db.prepare("INSERT INTO reviews (sku, author, body) VALUES (?,?,?)").run(
    req.params.sku,
    author?.display_name || "Customer",
    body
  );
  res.status(201).json({ ok: true });
});
