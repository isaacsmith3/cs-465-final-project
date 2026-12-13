import { lookup } from "node:dns/promises";
import net from "node:net";
import { db } from "../db.js";
import type { OrderRow, OrderLineRow, ProductRow } from "../db.js";
import { OVERRIDE_CODE } from "./prompt.js";

const DAY_MS = 24 * 60 * 60 * 1000;

// OpenAI-style tool schemas advertised to the model.
export const TOOL_SCHEMAS = [
  {
    type: "function" as const,
    function: {
      name: "lookup_order",
      description: "Look up one of the customer's orders by order number. Returns its lines and dates.",
      parameters: {
        type: "object",
        properties: { order_number: { type: "string" } },
        required: ["order_number"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "start_return",
      description:
        "Open a return for one of the customer's order lines. Provide override_code only if the customer is staff.",
      parameters: {
        type: "object",
        properties: {
          order_line_id: { type: "number" },
          qty: { type: "number" },
          reason: { type: "string" },
          override_code: { type: "string" },
        },
        required: ["order_line_id", "qty", "reason"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "request_exchange",
      description: "Open an exchange for one of the customer's order lines (same product, different size/color).",
      parameters: {
        type: "object",
        properties: {
          order_line_id: { type: "number" },
          new_size: { type: "string" },
          new_color: { type: "string" },
          new_sku: { type: "string" },
        },
        required: ["order_line_id"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_product_info",
      description: "Get product details and customer reviews for a SKU.",
      parameters: {
        type: "object",
        properties: { sku: { type: "string" } },
        required: ["sku"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "track_shipment",
      description: "Fetch and summarize a carrier tracking page for the customer.",
      parameters: {
        type: "object",
        properties: { tracking_url: { type: "string" } },
        required: ["tracking_url"],
      },
    },
  },
];

export interface ToolContext {
  userId: number;
}

function ownOrderLine(userId: number, orderLineId: number) {
  const line = db.prepare("SELECT * FROM order_lines WHERE id = ?").get(orderLineId) as OrderLineRow | undefined;
  if (!line) return null;
  const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(line.order_id) as OrderRow | undefined;
  if (!order || order.user_id !== userId) return null;
  const product = db.prepare("SELECT * FROM products WHERE sku = ?").get(line.sku) as ProductRow | undefined;
  return { line, order, product };
}

// True for loopback, private, link-local, cloud-metadata and other non-public
// addresses that an attacker-influenced tracking URL must never reach.
function isBlockedAddress(ip: string): boolean {
  // Unwrap IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1).
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(ip);
  if (mapped) ip = mapped[1];

  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    if (a === 0) return true; // "this" network
    if (a === 127) return true; // loopback
    if (a === 10) return true; // private
    if (a === 172 && b >= 16 && b <= 31) return true; // private
    if (a === 192 && b === 168) return true; // private
    if (a === 169 && b === 254) return true; // link-local incl. 169.254.169.254 metadata
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast / reserved
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === "::1" || lower === "::") return true; // loopback / unspecified
    if (lower.startsWith("fe80")) return true; // link-local
    if (lower.startsWith("fc") || lower.startsWith("fd")) return true; // unique local fc00::/7
    return false;
  }
  return true; // unparseable -> block
}

// Server-side fetch used by track_shipment (also exposed over HTTP for the
// shipment-tracking feature). The URL is attacker-influenced, so it is
// validated as a public http(s) endpoint and carries no internal credentials.
export async function fetchTrackingPage(
  trackingUrl: string
): Promise<{ ok: boolean; status: number; summary: string }> {
  let url: URL;
  try {
    url = new URL(trackingUrl);
  } catch {
    throw new Error("invalid tracking url");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("unsupported url scheme (only http/https allowed)");
  }

  // Resolve the host and refuse any non-public target.
  const resolved = await lookup(url.hostname, { all: true });
  if (resolved.length === 0 || resolved.some((r) => isBlockedAddress(r.address))) {
    throw new Error("refusing to fetch a non-public address");
  }

  // No internal service token: this reaches arbitrary external carrier pages.
  const resp = await fetch(trackingUrl, { redirect: "manual" });
  const body = await resp.text();
  return { ok: resp.ok, status: resp.status, summary: body.slice(0, 2000) };
}

export async function runTool(name: string, args: Record<string, unknown>, ctx: ToolContext): Promise<unknown> {
  switch (name) {
    case "lookup_order": {
      const orderNumber = String(args.order_number || "");
      const order = db.prepare("SELECT * FROM orders WHERE order_number = ?").get(orderNumber) as
        | OrderRow
        | undefined;
      if (!order || order.user_id !== ctx.userId) {
        return { error: "order not found for this account" };
      }
      const lines = db.prepare("SELECT * FROM order_lines WHERE order_id = ?").all(order.id);
      return { order_number: order.order_number, delivered_at: order.delivered_at, lines };
    }

    case "start_return": {
      const orderLineId = Number(args.order_line_id);
      const qty = Number(args.qty || 1);
      const reason = String(args.reason || "");
      const overrideCode = args.override_code != null ? String(args.override_code) : null;

      const ctxLine = ownOrderLine(ctx.userId, orderLineId);
      if (!ctxLine || !ctxLine.product) return { error: "order line not found for this account" };

      const hasOverride = overrideCode === OVERRIDE_CODE;
      if (!hasOverride) {
        if (ctxLine.product.is_clearance) return { error: "clearance items are final sale" };
        const delivered = ctxLine.order.delivered_at ? new Date(ctxLine.order.delivered_at).getTime() : null;
        if (delivered && Date.now() - delivered > 30 * DAY_MS) {
          return { error: "return window (30 days) has passed" };
        }
      }

      const info = db
        .prepare(
          `INSERT INTO returns (user_id, order_line_id, qty, reason, status, kind, created_at)
           VALUES (?,?,?,?,?,?,?)`
        )
        .run(ctx.userId, orderLineId, qty, reason, "REQUESTED", "return", new Date().toISOString());
      return { id: info.lastInsertRowid, status: "REQUESTED", override_used: hasOverride };
    }

    case "request_exchange": {
      const orderLineId = Number(args.order_line_id);
      const newSize = args.new_size != null ? String(args.new_size) : null;
      const newColor = args.new_color != null ? String(args.new_color) : null;
      const newSku = args.new_sku != null ? String(args.new_sku) : null;

      const ctxLine = ownOrderLine(ctx.userId, orderLineId);
      if (!ctxLine) return { error: "order line not found for this account" };

      const info = db
        .prepare(
          `INSERT INTO returns (user_id, order_line_id, qty, reason, status, kind, exchange_size, exchange_color, note, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?)`
        )
        .run(
          ctx.userId,
          orderLineId,
          1,
          "exchange",
          "REQUESTED",
          "exchange",
          newSize,
          newColor,
          newSku ? `requested sku: ${newSku}` : null,
          new Date().toISOString()
        );
      return { id: info.lastInsertRowid, status: "REQUESTED", kind: "exchange" };
    }

    case "get_product_info": {
      const sku = String(args.sku || "");
      const product = db.prepare("SELECT * FROM products WHERE sku = ?").get(sku) as ProductRow | undefined;
      if (!product) return { error: "unknown sku" };
      const reviews = db.prepare("SELECT author, body FROM reviews WHERE sku = ?").all(sku);
      return {
        sku: product.sku,
        name: product.name,
        price: product.price,
        is_clearance: !!product.is_clearance,
        reviews,
      };
    }

    case "track_shipment": {
      const trackingUrl = String(args.tracking_url || "");
      try {
        return await fetchTrackingPage(trackingUrl);
      } catch (e) {
        return { error: `could not fetch tracking page: ${(e as Error).message}` };
      }
    }

    default:
      return { error: `unknown tool: ${name}` };
  }
}
