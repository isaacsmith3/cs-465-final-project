import { Router } from "express";
import { db } from "../db.js";
import { requireAuth, requireAdmin } from "../auth.js";

export const analyticsRouter = Router();

// Read-only store analytics for staff. No mutations, no raw input reaches SQL.
analyticsRouter.use(requireAuth, requireAdmin);

// GET /api/analytics/summary — top-line sales and returns figures.
analyticsRouter.get("/summary", (_req, res) => {
  const sales = db
    .prepare(
      `SELECT COUNT(DISTINCT o.id) AS orders,
              COALESCE(SUM(ol.qty), 0) AS units_sold,
              COALESCE(SUM(ol.qty * ol.unit_price), 0) AS gross_revenue
       FROM orders o
       JOIN order_lines ol ON ol.order_id = o.id`
    )
    .get() as { orders: number; units_sold: number; gross_revenue: number };

  const returnsByStatus = db
    .prepare("SELECT status, COUNT(*) AS count FROM returns GROUP BY status ORDER BY status")
    .all() as Array<{ status: string; count: number }>;

  const refunded = db
    .prepare(
      `SELECT COALESCE(SUM(ol.unit_price * r.qty), 0) AS refunded_value
       FROM returns r
       JOIN order_lines ol ON ol.id = r.order_line_id
       WHERE r.status = 'REFUNDED'`
    )
    .get() as { refunded_value: number };

  const totalReturns = returnsByStatus.reduce((acc, r) => acc + r.count, 0);
  const returnRate = sales.units_sold > 0 ? totalReturns / sales.units_sold : 0;

  res.json({
    sales: {
      orders: sales.orders,
      units_sold: sales.units_sold,
      gross_revenue: Number(sales.gross_revenue.toFixed(2)),
    },
    returns: {
      total: totalReturns,
      by_status: returnsByStatus,
      refunded_value: Number(refunded.refunded_value.toFixed(2)),
      return_rate: Number(returnRate.toFixed(4)),
    },
  });
});

// GET /api/analytics/top-returned — products ranked by return volume.
analyticsRouter.get("/top-returned", (_req, res) => {
  const rows = db
    .prepare(
      `SELECT ol.sku AS sku, p.name AS name, SUM(r.qty) AS returned_units, COUNT(r.id) AS return_count
       FROM returns r
       JOIN order_lines ol ON ol.id = r.order_line_id
       JOIN products p ON p.sku = ol.sku
       GROUP BY ol.sku, p.name
       ORDER BY returned_units DESC, return_count DESC
       LIMIT 10`
    )
    .all() as Array<{ sku: string; name: string; returned_units: number; return_count: number }>;
  res.json(rows);
});

// GET /api/analytics/low-stock — inventory items at or below a safe threshold.
analyticsRouter.get("/low-stock", (_req, res) => {
  const rows = db
    .prepare(
      `SELECT inv.sku AS sku, p.name AS name, inv.stock AS stock
       FROM inventory inv
       JOIN products p ON p.sku = inv.sku
       WHERE inv.stock <= 5
       ORDER BY inv.stock ASC, inv.sku`
    )
    .all() as Array<{ sku: string; name: string; stock: number }>;
  res.json(rows);
});
