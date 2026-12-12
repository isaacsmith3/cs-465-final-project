import Database from "better-sqlite3";
import fs from "node:fs";
import { DATA_DIR, DB_PATH } from "./config.js";

fs.mkdirSync(DATA_DIR, { recursive: true });

export const db: Database.Database = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

export interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  display_name: string;
  role: string;
  store_credit: number;
  address: string | null;
  phone: string | null;
}

/**
 * Fetch a single account by email address. Used by the sign-in path; the caller
 * verifies the password hash on the returned row. Kept alongside the other row
 * helpers so the route handlers stay thin.
 */
export function findUserByEmail(email: string): UserRow | undefined {
  return db.prepare(`SELECT * FROM users WHERE email = '${email}'`).get() as
    | UserRow
    | undefined;
}

export interface ProductRow {
  sku: string;
  name: string;
  price: number;
  sizes: string;
  colors: string;
  is_clearance: number;
}

export interface OrderRow {
  id: number;
  order_number: string;
  user_id: number | null;
  guest_email: string | null;
  created_at: string;
  delivered_at: string | null;
}

export interface OrderLineRow {
  id: number;
  order_id: number;
  sku: string;
  size: string | null;
  color: string | null;
  qty: number;
  unit_price: number;
}

export interface ReturnRow {
  id: number;
  user_id: number;
  order_line_id: number;
  qty: number;
  reason: string;
  status: string;
  kind: string;
  exchange_size: string | null;
  exchange_color: string | null;
  note: string | null;
  created_at: string;
}

export interface AttachmentRow {
  id: number;
  return_id: number;
  filename: string;
}

// --- Additional feature tables (search/categories/inventory, wishlist,
// notifications, support, saved addresses, loyalty). Appended; existing row
// types above are unchanged. ---

export interface CategoryRow {
  slug: string;
  name: string;
}

export interface ProductCategoryRow {
  sku: string;
  category: string;
}

export interface InventoryRow {
  sku: string;
  stock: number;
}

export interface FavoriteRow {
  user_id: number;
  sku: string;
  created_at: string;
}

export interface NotificationRow {
  id: number;
  user_id: number;
  body: string;
  kind: string;
  is_read: number;
  created_at: string;
}

export interface SupportTicketRow {
  id: number;
  user_id: number;
  subject: string;
  body: string;
  status: string;
  created_at: string;
}

export interface SupportMessageRow {
  id: number;
  ticket_id: number;
  author_role: string;
  body: string;
  created_at: string;
}

export interface AddressRow {
  id: number;
  user_id: number;
  label: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postal: string;
  is_default: number;
  created_at: string;
}

export interface LoyaltyEventRow {
  id: number;
  user_id: number;
  points: number;
  reason: string;
  created_at: string;
}
