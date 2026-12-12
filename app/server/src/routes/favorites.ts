import { Router } from "express";
import { db } from "../db.js";
import type { FavoriteRow, ProductRow } from "../db.js";
import { requireAuth } from "../auth.js";
import { requireString, ValidationError } from "../lib/validation.js";
import { rateLimit } from "../lib/ratelimit.js";

export const favoritesRouter = Router();

favoritesRouter.use(requireAuth);

// GET /api/favorites — the signed-in customer's wishlist, with product details.
favoritesRouter.get("/", (req, res) => {
  const rows = db
    .prepare(
      `SELECT f.sku AS sku, f.created_at AS created_at, p.name AS name, p.price AS price,
              p.is_clearance AS is_clearance
       FROM favorites f
       JOIN products p ON p.sku = f.sku
       WHERE f.user_id = ?
       ORDER BY f.created_at DESC`
    )
    .all(req.user!.id) as Array<
    Pick<FavoriteRow, "sku" | "created_at"> & Pick<ProductRow, "name" | "price" | "is_clearance">
  >;
  res.json(
    rows.map((r) => ({
      sku: r.sku,
      name: r.name,
      price: r.price,
      is_clearance: !!r.is_clearance,
      created_at: r.created_at,
    }))
  );
});

// POST /api/favorites — add a product to the wishlist (idempotent per user+sku).
favoritesRouter.post("/", rateLimit({ windowMs: 60_000, max: 60 }), (req, res) => {
  try {
    const sku = requireString(req.body?.sku, "sku", 64);
    const product = db.prepare("SELECT sku FROM products WHERE sku = ?").get(sku) as
      | Pick<ProductRow, "sku">
      | undefined;
    if (!product) {
      res.status(404).json({ error: "product not found" });
      return;
    }
    const existing = db
      .prepare("SELECT 1 FROM favorites WHERE user_id = ? AND sku = ?")
      .get(req.user!.id, sku);
    if (!existing) {
      db.prepare("INSERT INTO favorites (user_id, sku, created_at) VALUES (?,?,?)").run(
        req.user!.id,
        sku,
        new Date().toISOString()
      );
    }
    res.status(201).json({ ok: true, sku });
  } catch (e) {
    if (e instanceof ValidationError) {
      res.status(e.status).json({ error: e.message });
      return;
    }
    throw e;
  }
});

// DELETE /api/favorites/:sku — remove one of the caller's own favorites.
favoritesRouter.delete("/:sku", (req, res) => {
  const info = db
    .prepare("DELETE FROM favorites WHERE user_id = ? AND sku = ?")
    .run(req.user!.id, req.params.sku);
  res.json({ ok: true, removed: info.changes });
});
