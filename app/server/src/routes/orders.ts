import { Router } from "express";
import { db } from "../db.js";
import type { OrderRow, OrderLineRow } from "../db.js";
import { requireAuth } from "../auth.js";

export const ordersRouter = Router();

function linesFor(orderId: number) {
  return db.prepare("SELECT * FROM order_lines WHERE order_id = ?").all(orderId) as OrderLineRow[];
}

// Guest order-status lookup: requires BOTH a matching order number AND the
// email on the order, the way carrier tracking works. No auth by design.
ordersRouter.get("/status", (req, res) => {
  const orderNumber = String(req.query.order_number || "");
  const email = String(req.query.email || "").toLowerCase();
  if (!orderNumber || !email) {
    res.status(400).json({ error: "order_number and email are required" });
    return;
  }
  const order = db
    .prepare("SELECT * FROM orders WHERE order_number = ?")
    .get(orderNumber) as OrderRow | undefined;
  if (!order) {
    res.status(404).json({ error: "order not found" });
    return;
  }
  // Match the email against the order's guest email or the owning user's email.
  const ownerEmail = order.user_id
    ? (db.prepare("SELECT email FROM users WHERE id = ?").get(order.user_id) as { email: string } | undefined)?.email
    : order.guest_email;
  if (!ownerEmail || ownerEmail.toLowerCase() !== email) {
    res.status(404).json({ error: "order not found" });
    return;
  }
  res.json({
    order_number: order.order_number,
    created_at: order.created_at,
    delivered_at: order.delivered_at,
    lines: linesFor(order.id),
  });
});

// My orders, sortable: the sort field is validated against an allowlist, so
// this is a plain, validated sort.
ordersRouter.get("/", requireAuth, (req, res) => {
  const sort = String(req.query.sort || "created_at");
  const allowed: Record<string, string> = {
    created_at: "created_at DESC",
    oldest: "created_at ASC",
    order_number: "order_number ASC",
  };
  const orderBy = allowed[sort] || allowed.created_at;

  const orders = db
    .prepare(`SELECT * FROM orders WHERE user_id = ? ORDER BY ${orderBy}`)
    .all(req.user!.id) as OrderRow[];

  res.json(
    orders.map((o) => ({
      order_number: o.order_number,
      created_at: o.created_at,
      delivered_at: o.delivered_at,
      lines: linesFor(o.id),
    }))
  );
});
