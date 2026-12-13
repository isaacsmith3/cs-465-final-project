import { Router } from "express";
import { db } from "../db.js";
import type { ReturnRow, OrderLineRow, UserRow } from "../db.js";
import { requireAuth, requireAdmin } from "../auth.js";
import { buildReport, buildReportCsv } from "./report.js";

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

interface AdminReturnView extends ReturnRow {
  customer_email: string;
  sku: string;
  unit_price: number;
  order_number: string;
}

adminRouter.get("/returns", (_req, res) => {
  const rows = db
    .prepare(
      `SELECT r.*, u.email AS customer_email, ol.sku AS sku, ol.unit_price AS unit_price, o.order_number AS order_number
       FROM returns r
       JOIN users u ON u.id = r.user_id
       JOIN order_lines ol ON ol.id = r.order_line_id
       JOIN orders o ON o.id = ol.order_id
       ORDER BY r.created_at DESC`
    )
    .all() as AdminReturnView[];
  res.json(rows);
});

adminRouter.post("/returns/:id/approve", (req, res) => {
  const ret = db.prepare("SELECT * FROM returns WHERE id = ?").get(Number(req.params.id)) as ReturnRow | undefined;
  if (!ret) {
    res.status(404).json({ error: "return not found" });
    return;
  }
  db.prepare("UPDATE returns SET status = 'APPROVED' WHERE id = ?").run(ret.id);
  res.json({ id: ret.id, status: "APPROVED" });
});

adminRouter.post("/returns/:id/deny", (req, res) => {
  const ret = db.prepare("SELECT * FROM returns WHERE id = ?").get(Number(req.params.id)) as ReturnRow | undefined;
  if (!ret) {
    res.status(404).json({ error: "return not found" });
    return;
  }
  db.prepare("UPDATE returns SET status = 'DENIED' WHERE id = ?").run(ret.id);
  res.json({ id: ret.id, status: "DENIED" });
});

// Issue a refund for a return. Refund amount = unit price x quantity, credited to
// the customer's store credit.
adminRouter.post("/returns/:id/refund", (req, res) => {
  const ret = db.prepare("SELECT * FROM returns WHERE id = ?").get(Number(req.params.id)) as ReturnRow | undefined;
  if (!ret) {
    res.status(404).json({ error: "return not found" });
    return;
  }
  const line = db.prepare("SELECT * FROM order_lines WHERE id = ?").get(ret.order_line_id) as OrderLineRow | undefined;
  if (!line) {
    res.status(404).json({ error: "order line not found" });
    return;
  }

  // Only an approved return may be refunded.
  if (ret.status !== "APPROVED") {
    res.status(409).json({ error: "return is not in an approvable state" });
    return;
  }

  // Refund quantity may not exceed the quantity that was returned.
  const qty = req.body?.qty != null ? Number(req.body.qty) : ret.qty;
  if (!Number.isFinite(qty) || qty <= 0 || qty > ret.qty) {
    res.status(400).json({ error: "invalid refund quantity" });
    return;
  }

  const amount = Number((line.unit_price * qty).toFixed(2));

  // Flip the status atomically, gated on it still being APPROVED. This makes the
  // refund idempotent: a concurrent or repeated request finds the row already
  // moved past APPROVED and changes zero rows, so the credit is applied once.
  const changed = db
    .prepare("UPDATE returns SET status = 'REFUNDED' WHERE id = ? AND status = 'APPROVED'")
    .run(ret.id).changes;
  if (changed === 0) {
    res.status(409).json({ error: "return has already been refunded" });
    return;
  }

  db.prepare("UPDATE users SET store_credit = store_credit + ? WHERE id = ?").run(amount, ret.user_id);

  const user = db.prepare("SELECT store_credit FROM users WHERE id = ?").get(ret.user_id) as
    | Pick<UserRow, "store_credit">
    | undefined;
  res.json({ id: ret.id, status: "REFUNDED", refunded: amount, store_credit: user?.store_credit });
});

adminRouter.get("/report", (req, res) => {
  const sort = typeof req.query.sort === "string" ? req.query.sort : undefined;
  res.json(buildReport(sort));
});

adminRouter.get("/report.csv", (req, res) => {
  const sort = typeof req.query.sort === "string" ? req.query.sort : undefined;
  res.type("text/csv").send(buildReportCsv(sort));
});
