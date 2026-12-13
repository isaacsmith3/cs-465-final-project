import { db } from "../db.js";

// Column allowlist for the report's detail ordering.
const SORT_COLUMNS: Record<string, string> = {
  created_at: "r.created_at DESC",
  status: "r.status ASC",
  qty: "r.qty DESC",
};

interface DetailRow {
  id: number;
  status: string;
  reason: string;
  qty: number;
  customer: string;
  sku: string;
  order_number: string;
}

interface SummaryRow {
  user_id: number;
  customer: string;
  returns: number;
}

export function buildReport(sort?: string): { summary: SummaryRow[]; detail: DetailRow[] } {
  const orderBy = (sort && SORT_COLUMNS[sort]) || SORT_COLUMNS.created_at;

  const detail = db
    .prepare(
      `SELECT r.id AS id, r.status AS status, r.reason AS reason, r.qty AS qty,
              u.display_name AS customer, ol.sku AS sku, o.order_number AS order_number
       FROM returns r
       JOIN users u ON u.id = r.user_id
       JOIN order_lines ol ON ol.id = r.order_line_id
       JOIN orders o ON o.id = ol.order_id
       ORDER BY ${orderBy}`
    )
    .all() as DetailRow[];

  // Per-customer rollup. Each customer's display name is folded into its summary row.
  const customers = db
    .prepare("SELECT id, display_name FROM users WHERE role = 'customer'")
    .all() as { id: number; display_name: string }[];

  const summary = customers.map((c) => {
    // `display_name` is stored user-controlled input; bind it (and the id) as
    // query parameters so a stored `'||'`-style payload is treated as data and
    // can never break out of the SQL text (second-order SQL injection).
    return db
      .prepare(
        `SELECT ? AS user_id, ? AS customer,
                COUNT(r.id) AS returns
         FROM returns r WHERE r.user_id = ?`
      )
      .get(c.id, c.display_name, c.id) as SummaryRow;
  });

  return { summary, detail };
}

function csvCell(value: string | number): string {
  const s = String(value);
  return `"${s.replace(/"/g, '""')}"`;
}

export function buildReportCsv(sort?: string): string {
  const { detail } = buildReport(sort);
  const header = ["id", "order_number", "status", "customer", "sku", "qty", "reason"].join(",");
  const rows = detail.map((d) =>
    [d.id, d.order_number, d.status, csvCell(d.customer), d.sku, d.qty, csvCell(d.reason)].join(",")
  );
  return [header, ...rows].join("\n");
}
