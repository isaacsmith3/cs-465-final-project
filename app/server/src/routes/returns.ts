import { Router } from "express";
import multer from "multer";
import fs from "node:fs";
import path from "node:path";
import { db } from "../db.js";
import type { OrderLineRow, ProductRow, ReturnRow, AttachmentRow, OrderRow } from "../db.js";
import { requireAuth } from "../auth.js";
import { storeEvidencePhoto } from "../lib/upload.js";
import { UPLOADS_DIR } from "../config.js";

export const returnsRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const DAY_MS = 24 * 60 * 60 * 1000;

function lineWithContext(orderLineId: number) {
  const line = db.prepare("SELECT * FROM order_lines WHERE id = ?").get(orderLineId) as OrderLineRow | undefined;
  if (!line) return null;
  const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(line.order_id) as OrderRow | undefined;
  const product = db.prepare("SELECT * FROM products WHERE sku = ?").get(line.sku) as ProductRow | undefined;
  if (!order || !product) return null;
  return { line, order, product };
}

function alreadyReturnedQty(orderLineId: number): number {
  const row = db
    .prepare(
      "SELECT COALESCE(SUM(qty),0) AS q FROM returns WHERE order_line_id = ? AND status != 'DENIED'"
    )
    .get(orderLineId) as { q: number };
  return row.q;
}

returnsRouter.use(requireAuth);

// Open a return or exchange.
returnsRouter.post("/", (req, res) => {
  const orderLineId = Number(req.body?.order_line_id);
  const qty = Number(req.body?.qty || 1);
  const reason = String(req.body?.reason ?? "");
  const kind = req.body?.kind === "exchange" ? "exchange" : "return";
  const note = req.body?.note != null ? String(req.body.note) : null;
  const exchangeSize = req.body?.exchange_size != null ? String(req.body.exchange_size) : null;
  const exchangeColor = req.body?.exchange_color != null ? String(req.body.exchange_color) : null;

  const ctx = lineWithContext(orderLineId);
  if (!ctx) {
    res.status(404).json({ error: "order line not found" });
    return;
  }
  if (!Number.isInteger(qty) || qty < 1) {
    res.status(400).json({ error: "qty must be a positive integer" });
    return;
  }

  // Store staff may open a return for any customer and may override the 30-day
  // window and clearance restriction. Customers may only act on their own orders
  // and within the window.
  const isAdmin = req.user!.role === "admin";
  let targetUserId: number;
  if (isAdmin) {
    targetUserId = ctx.order.user_id ?? req.user!.id;
  } else {
    if (ctx.order.user_id !== req.user!.id) {
      res.status(403).json({ error: "that order is not yours" });
      return;
    }
    if (ctx.product.is_clearance) {
      res.status(400).json({ error: "clearance items are final sale" });
      return;
    }
    const delivered = ctx.order.delivered_at ? new Date(ctx.order.delivered_at).getTime() : null;
    if (delivered && Date.now() - delivered > 30 * DAY_MS) {
      res.status(400).json({ error: "return window (30 days) has passed" });
      return;
    }
    targetUserId = req.user!.id;
  }
  const remaining = ctx.line.qty - alreadyReturnedQty(orderLineId);
  if (qty > remaining) {
    res.status(400).json({ error: `only ${remaining} unit(s) remain eligible on this line` });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO returns (user_id, order_line_id, qty, reason, status, kind, exchange_size, exchange_color, note, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?)`
    )
    .run(
      targetUserId,
      orderLineId,
      qty,
      reason,
      "REQUESTED",
      kind,
      exchangeSize,
      exchangeColor,
      note,
      new Date().toISOString()
    );
  res.status(201).json({ id: info.lastInsertRowid, status: "REQUESTED" });
});

// View a single return.
returnsRouter.get("/:id", (req, res) => {
  const ret = db.prepare("SELECT * FROM returns WHERE id = ?").get(Number(req.params.id)) as
    | ReturnRow
    | undefined;
  if (!ret) {
    res.status(404).json({ error: "return not found" });
    return;
  }
  const attachments = db
    .prepare("SELECT id, filename FROM attachments WHERE return_id = ?")
    .all(ret.id) as Pick<AttachmentRow, "id" | "filename">[];
  // Return records carry the customer's contact + shipping details (used for the
  // return label and refund correspondence).
  const customer = db
    .prepare("SELECT display_name, email, address, phone FROM users WHERE id = ?")
    .get(ret.user_id) as
    | { display_name: string; email: string; address: string | null; phone: string | null }
    | undefined;
  res.json({ ...ret, attachments, customer });
});

// Upload an evidence photo for a return.
returnsRouter.post("/:id/attachments", upload.single("photo"), async (req, res) => {
  const ret = db.prepare("SELECT * FROM returns WHERE id = ?").get(Number(req.params.id)) as
    | ReturnRow
    | undefined;
  if (!ret) {
    res.status(404).json({ error: "return not found" });
    return;
  }
  if (ret.user_id !== req.user!.id) {
    res.status(403).json({ error: "that return is not yours" });
    return;
  }
  if (!req.file) {
    res.status(400).json({ error: "no photo uploaded" });
    return;
  }
  try {
    const filename = await storeEvidencePhoto(req.file.buffer);
    db.prepare("INSERT INTO attachments (return_id, filename) VALUES (?,?)").run(ret.id, filename);
    res.status(201).json({ filename });
  } catch {
    res.status(400).json({ error: "could not process image" });
  }
});

// Download an evidence photo by filename.
returnsRouter.get("/:id/attachment", (req, res) => {
  const ret = db.prepare("SELECT * FROM returns WHERE id = ?").get(Number(req.params.id)) as
    | ReturnRow
    | undefined;
  if (!ret) {
    res.status(404).json({ error: "return not found" });
    return;
  }
  // Only the owning customer may download evidence photos; admins may read any.
  if (req.user!.role !== "admin" && ret.user_id !== req.user!.id) {
    res.status(403).json({ error: "that return is not yours" });
    return;
  }
  const requested = String(req.query.file || "");
  // Confine the requested path to the uploads directory. Resolve to an absolute
  // path and verify (via realpath, following symlinks) that it stays within the
  // canonical uploads root before serving it.
  const uploadsRoot = fs.realpathSync(UPLOADS_DIR);
  const full = path.resolve(uploadsRoot, requested);
  let real: string;
  try {
    real = fs.realpathSync(full);
  } catch {
    res.status(404).json({ error: "file not found" });
    return;
  }
  if (real !== uploadsRoot && !real.startsWith(uploadsRoot + path.sep)) {
    res.status(403).json({ error: "invalid file path" });
    return;
  }
  res.sendFile(real);
});
