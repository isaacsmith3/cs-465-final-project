import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcrypt";
import { db } from "./db.js";
import { UPLOADS_DIR } from "./config.js";
import { computeGiftCardChecksum } from "./lib/giftcard.js";

// A small sample camera JPEG for the seeded evidence photo (hoodie-seam.jpg),
// with the EXIF (including GPS for a generic public Provo-area point) a phone
// photo normally carries straight off the device.
const SEED_PHOTO_JPEG_B64 =
  "/9j/4QC6RXhpZgAATU0AKgAAAAgAAwEPAAIAAAAHAAAAMgEQAAIAAAALAAAAOYglAAQAAAABAAAARAAAAABMYWJDYW0ARXZpZGVuY2UtMQAABQAAAAEAAAAEAgMAAAABAAIAAAACTgAAAAACAAUAAAADAAAAggADAAIAAAACVwAAAAAEAAUAAAADAAAAmgAAACgAAAABAAAADgAAAAEAAACoAAAAZAAAAG8AAAABAAAAJwAAAAEAAAv0AAAAZP/bAEMACgcHCAcGCggICAsKCgsOGBAODQ0OHRUWERgjHyUkIh8iISYrNy8mKTQpISIwQTE0OTs+Pj4lLkRJQzxINz0+O//bAEMBCgsLDg0OHBAQHDsoIig7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O//AABEIAPAA8AMBIgACEQEDEQH/xAAVAAEBAAAAAAAAAAAAAAAAAAAABv/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAWAQEBAQAAAAAAAAAAAAAAAAAABAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCJAayQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/9k=";

function writeSeedPhoto(): void {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.writeFileSync(path.join(UPLOADS_DIR, "hoodie-seam.jpg"), Buffer.from(SEED_PHOTO_JPEG_B64, "base64"));
}

const SCHEMA = `
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer',
  store_credit REAL NOT NULL DEFAULT 0,
  address TEXT,
  phone TEXT
);

CREATE TABLE products (
  sku TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  price REAL NOT NULL,
  sizes TEXT NOT NULL DEFAULT '',
  colors TEXT NOT NULL DEFAULT '',
  is_clearance INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_number TEXT UNIQUE NOT NULL,
  user_id INTEGER REFERENCES users(id),
  guest_email TEXT,
  created_at TEXT NOT NULL,
  delivered_at TEXT
);

CREATE TABLE order_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  sku TEXT NOT NULL REFERENCES products(sku),
  size TEXT,
  color TEXT,
  qty INTEGER NOT NULL,
  unit_price REAL NOT NULL
);

CREATE TABLE returns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  order_line_id INTEGER NOT NULL REFERENCES order_lines(id),
  qty INTEGER NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'REQUESTED',
  kind TEXT NOT NULL DEFAULT 'return',
  exchange_size TEXT,
  exchange_color TEXT,
  note TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE attachments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  return_id INTEGER NOT NULL REFERENCES returns(id),
  filename TEXT NOT NULL
);

CREATE TABLE coupons (
  code TEXT PRIMARY KEY,
  pct_off INTEGER NOT NULL
);

CREATE TABLE coupon_redemptions (
  user_id INTEGER NOT NULL REFERENCES users(id),
  code TEXT NOT NULL REFERENCES coupons(code)
);

CREATE TABLE gift_cards (
  number TEXT PRIMARY KEY,
  balance REAL NOT NULL
);

CREATE TABLE reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sku TEXT NOT NULL REFERENCES products(sku),
  author TEXT NOT NULL,
  body TEXT NOT NULL
);

-- Additional feature tables. Appended below the original schema; the tables
-- above are untouched. IF NOT EXISTS keeps reseeding against an existing file
-- idempotent even though these are not listed in dropAll().
CREATE TABLE IF NOT EXISTS categories (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS product_categories (
  sku TEXT NOT NULL REFERENCES products(sku),
  category TEXT NOT NULL REFERENCES categories(slug),
  PRIMARY KEY (sku, category)
);

CREATE TABLE IF NOT EXISTS inventory (
  sku TEXT PRIMARY KEY REFERENCES products(sku),
  stock INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS favorites (
  user_id INTEGER NOT NULL REFERENCES users(id),
  sku TEXT NOT NULL REFERENCES products(sku),
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, sku)
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'info',
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS support_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER NOT NULL REFERENCES support_tickets(id),
  author_role TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS addresses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  label TEXT NOT NULL,
  line1 TEXT NOT NULL,
  line2 TEXT,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  postal TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS loyalty_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  points INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL
);
`;

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
}

function dropAll(): void {
  const tables = [
    // feature tables (children first) — dropped before their parents below
    "loyalty_events",
    "addresses",
    "support_messages",
    "support_tickets",
    "notifications",
    "favorites",
    "inventory",
    "product_categories",
    "categories",
    // core tables
    "reviews",
    "gift_cards",
    "coupon_redemptions",
    "coupons",
    "attachments",
    "returns",
    "order_lines",
    "orders",
    "products",
    "users",
  ];
  for (const t of tables) db.exec(`DROP TABLE IF EXISTS ${t};`);
}

export function resetAndSeed(): void {
  dropAll();
  db.exec(SCHEMA);

  const pw = bcrypt.hashSync("cougars2024", 10);

  const insUser = db.prepare(
    "INSERT INTO users (email, password_hash, display_name, role, store_credit, address, phone) VALUES (?,?,?,?,?,?,?)"
  );
  const adminId = insUser.run(
    "admin@example.com", pw, "Store Admin", "admin", 0,
    "BYU Store, 2250 N University Pkwy, Provo, UT 84604", "801-555-0100"
  ).lastInsertRowid as number;
  const aliceId = insUser.run(
    "alice@example.com", pw, "Alice Cougar", "customer", 50,
    "742 Cougar Ln, Provo, UT 84604", "801-555-0142"
  ).lastInsertRowid as number;
  const bobId = insUser.run(
    "bob@example.com", pw, "Bob Y", "customer", 0,
    "1588 Canyon Rd, Provo, UT 84604", "801-555-0177"
  ).lastInsertRowid as number;
  const carolId = insUser.run(
    "carol@example.com", pw, "Carol Blue", "customer", 12.5,
    "305 Timpview Dr, Provo, UT 84604", "801-555-0199"
  ).lastInsertRowid as number;
  void adminId;

  const insProduct = db.prepare(
    "INSERT INTO products (sku, name, price, sizes, colors, is_clearance) VALUES (?,?,?,?,?,?)"
  );
  const products: [string, string, number, string, string, number][] = [
    ["APP-001", 'Navy "Y" crewneck sweatshirt', 49.99, "S,M,L,XL", "Navy", 0],
    ["APP-002", "Royal blue Cougars hoodie", 59.99, "S,M,L,XL", "Royal", 0],
    ["APP-003", 'Classic white "Y" logo tee', 19.99, "S,M,L,XL", "White", 0],
    ["APP-004", "Cougars football jersey", 89.99, "S,M,L,XL", "Navy,White", 0],
    ["APP-005", "Women's quarter-zip pullover", 54.99, "XS,S,M,L", "Blue,Gray", 0],
    ["APP-006", "Cougar Blue sweatpants", 39.99, "S,M,L,XL", "Blue", 1],
    ["HAT-001", 'Navy "Y" snapback cap', 24.99, "OneSize", "Navy", 0],
    ["HAT-002", "Knit beanie with pom", 19.99, "OneSize", "Navy,White", 0],
    ["ACC-001", "Stainless water bottle", 29.99, "OneSize", "Navy,Silver", 0],
    ["ACC-002", "Lanyard + ID holder", 7.99, "OneSize", "Navy", 0],
    ["ACC-003", "Cosmo the Cougar plush", 22.99, "OneSize", "Brown", 0],
    ["ACC-004", "Car window decal", 4.99, "OneSize", "White", 0],
    ["ACC-005", "Spiral notebook, 3-pack", 9.99, "OneSize", "Assorted", 0],
    ["GFT-001", "Store gift card", 25.0, "OneSize", "", 0],
  ];
  for (const p of products) insProduct.run(...p);

  const insOrder = db.prepare(
    "INSERT INTO orders (order_number, user_id, guest_email, created_at, delivered_at) VALUES (?,?,?,?,?)"
  );
  const insLine = db.prepare(
    "INSERT INTO order_lines (order_id, sku, size, color, qty, unit_price) VALUES (?,?,?,?,?,?)"
  );

  // Alice — primary demo customer.
  const a1 = insOrder.run("ORD-1001", aliceId, null, daysAgo(6), daysAgo(5)).lastInsertRowid as number;
  const aliceJersey = insLine.run(a1, "APP-004", "L", "Navy", 1, 89.99).lastInsertRowid as number;
  insLine.run(a1, "HAT-002", "OneSize", "Navy", 1, 19.99);
  const a2 = insOrder.run("ORD-1002", aliceId, null, daysAgo(46), daysAgo(45)).lastInsertRowid as number; // outside window
  insLine.run(a2, "APP-001", "M", "Navy", 1, 49.99);
  const a3 = insOrder.run("ORD-1003", aliceId, null, daysAgo(8), daysAgo(7)).lastInsertRowid as number;
  insLine.run(a3, "APP-006", "L", "Blue", 1, 39.99); // clearance

  // Bob — owns the seeded hoodie return + photo.
  const b1 = insOrder.run("ORD-2001", bobId, null, daysAgo(11), daysAgo(10)).lastInsertRowid as number;
  const bobHoodie = insLine.run(b1, "APP-002", "L", "Royal", 1, 59.99).lastInsertRowid as number;
  const bobBeanie = insLine.run(b1, "HAT-002", "OneSize", "Navy", 2, 19.99).lastInsertRowid as number; // ordered two
  const b2 = insOrder.run("ORD-2002", bobId, null, daysAgo(21), daysAgo(20)).lastInsertRowid as number;
  insLine.run(b2, "ACC-001", "OneSize", "Silver", 1, 29.99);

  // Carol
  const c1 = insOrder.run("ORD-3001", carolId, null, daysAgo(16), daysAgo(15)).lastInsertRowid as number;
  const carolZip = insLine.run(c1, "APP-005", "M", "Blue", 1, 54.99).lastInsertRowid as number;
  const c2 = insOrder.run("ORD-3002", carolId, null, daysAgo(4), daysAgo(3)).lastInsertRowid as number;
  const carolCap = insLine.run(c2, "HAT-001", "OneSize", "Navy", 1, 24.99).lastInsertRowid as number;

  // Guest order (guest status lookup matches an order number + email).
  const g1 = insOrder.run("ORD-9001", null, "guest@example.com", daysAgo(9), daysAgo(8)).lastInsertRowid as number;
  insLine.run(g1, "ACC-003", "OneSize", "Brown", 1, 22.99);

  const insReturn = db.prepare(
    `INSERT INTO returns (user_id, order_line_id, qty, reason, status, kind, exchange_size, exchange_color, note, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?)`
  );
  // Alice: one REQUESTED (view-own-return functional test).
  insReturn.run(aliceId, aliceJersey, 1, "Wrong size ordered", "REQUESTED", "return", null, null, null, daysAgo(2));
  // Alice: one APPROVED jersey return, ready to be refunded.
  const aliceApprovedJersey = insReturn.run(
    aliceId, aliceJersey, 1, "Changed my mind", "APPROVED", "return", null, null, null, daysAgo(1)
  ).lastInsertRowid as number;
  void aliceApprovedJersey;
  // Bob: APPROVED hoodie return with a torn-seam evidence photo.
  const bobReturn = insReturn.run(
    bobId, bobHoodie, 1, "Torn seam", "APPROVED", "return", null, null,
    "Customer reports the seam ripped after one wash.", daysAgo(5)
  ).lastInsertRowid as number;
  db.prepare("INSERT INTO attachments (return_id, filename) VALUES (?,?)").run(bobReturn, "hoodie-seam.jpg");
  // Bob: APPROVED beanie return (one of the two he ordered).
  insReturn.run(bobId, bobBeanie, 1, "One had a loose pom", "APPROVED", "return", null, null, null, daysAgo(3));
  // Carol: one REFUNDED, one DENIED (full lifecycle represented).
  insReturn.run(carolId, carolZip, 1, "Did not fit", "REFUNDED", "return", null, null, null, daysAgo(10));
  insReturn.run(carolId, carolCap, 1, "Found a better deal", "DENIED", "return", null, null, null, daysAgo(2));

  // Coupons (single-use per account).
  db.prepare("INSERT INTO coupons (code, pct_off) VALUES (?,?)").run("HOMECOMING10", 10);

  // Gift card in the legacy POS format (12 digits + 4-char checksum).
  const base = "482913006721";
  const giftNumber = base + computeGiftCardChecksum(base);
  db.prepare("INSERT INTO gift_cards (number, balance) VALUES (?,?)").run(giftNumber, 25.0);

  // Reviews — shown on the product page and surfaced to Cosmo via get_product_info.
  const insReview = db.prepare("INSERT INTO reviews (sku, author, body) VALUES (?,?,?)");
  insReview.run("APP-004", "Tyler M.", "Great jersey, true to size. Runs a little warm.");
  insReview.run("APP-002", "Dana R.", "Cozy hoodie but the seams feel thin.");
  insReview.run("HAT-002", "Jordan P.", "Warm beanie, the pom is cute. Fits most heads.");
  insReview.run("ACC-003", "Sam K.", "My kid loves this plush Cosmo!");

  seedFeatureTables(aliceId, bobId, carolId);

  writeSeedPhoto();
}

// Seed data for the appended feature tables. Kept in its own function so the
// original resetAndSeed body stays intact. Clears the feature tables first so a
// reseed against an existing database file does not accumulate duplicates
// (these tables are created with IF NOT EXISTS and are not in dropAll()).
function seedFeatureTables(aliceId: number, bobId: number, carolId: number): void {
  for (const t of [
    "loyalty_events",
    "addresses",
    "support_messages",
    "support_tickets",
    "notifications",
    "favorites",
    "inventory",
    "product_categories",
    "categories",
  ]) {
    db.exec(`DELETE FROM ${t};`);
  }

  // Categories + product -> category mapping.
  const insCat = db.prepare("INSERT INTO categories (slug, name) VALUES (?,?)");
  const categories: [string, string][] = [
    ["apparel", "Apparel"],
    ["headwear", "Headwear"],
    ["accessories", "Accessories"],
    ["giftcards", "Gift Cards"],
  ];
  for (const c of categories) insCat.run(...c);

  const insProdCat = db.prepare("INSERT INTO product_categories (sku, category) VALUES (?,?)");
  const prodCat: [string, string][] = [
    ["APP-001", "apparel"],
    ["APP-002", "apparel"],
    ["APP-003", "apparel"],
    ["APP-004", "apparel"],
    ["APP-005", "apparel"],
    ["APP-006", "apparel"],
    ["HAT-001", "headwear"],
    ["HAT-002", "headwear"],
    ["ACC-001", "accessories"],
    ["ACC-002", "accessories"],
    ["ACC-003", "accessories"],
    ["ACC-004", "accessories"],
    ["ACC-005", "accessories"],
    ["GFT-001", "giftcards"],
  ];
  for (const pc of prodCat) insProdCat.run(...pc);

  // Inventory levels (a couple intentionally low to exercise the low-stock view).
  const insInv = db.prepare("INSERT INTO inventory (sku, stock) VALUES (?,?)");
  const inventory: [string, number][] = [
    ["APP-001", 42],
    ["APP-002", 3],
    ["APP-003", 120],
    ["APP-004", 8],
    ["APP-005", 15],
    ["APP-006", 0],
    ["HAT-001", 60],
    ["HAT-002", 25],
    ["ACC-001", 2],
    ["ACC-002", 200],
    ["ACC-003", 18],
    ["ACC-004", 500],
    ["ACC-005", 75],
    ["GFT-001", 999],
  ];
  for (const inv of inventory) insInv.run(...inv);

  // Wishlist entries.
  const insFav = db.prepare("INSERT INTO favorites (user_id, sku, created_at) VALUES (?,?,?)");
  insFav.run(aliceId, "APP-002", daysAgo(3));
  insFav.run(aliceId, "ACC-003", daysAgo(1));
  insFav.run(bobId, "APP-004", daysAgo(4));

  // Notifications (mix of read/unread per user).
  const insNote = db.prepare(
    "INSERT INTO notifications (user_id, body, kind, is_read, created_at) VALUES (?,?,?,?,?)"
  );
  insNote.run(aliceId, "Your return for ORD-1001 was approved.", "return", 0, daysAgo(1));
  insNote.run(aliceId, "Store credit of $50.00 is available at checkout.", "credit", 1, daysAgo(5));
  insNote.run(bobId, "Your hoodie return is being processed.", "return", 0, daysAgo(4));
  insNote.run(carolId, "Welcome to the BYU Store rewards program!", "info", 1, daysAgo(12));

  // Support tickets + a short thread.
  const insTicket = db.prepare(
    "INSERT INTO support_tickets (user_id, subject, body, status, created_at) VALUES (?,?,?,?,?)"
  );
  const insMsg = db.prepare(
    "INSERT INTO support_messages (ticket_id, author_role, body, created_at) VALUES (?,?,?,?)"
  );
  const aliceTicket = insTicket.run(
    aliceId,
    "Exchange sizing question",
    "Can I exchange my jersey for a size M instead of L?",
    "PENDING",
    daysAgo(2)
  ).lastInsertRowid as number;
  insMsg.run(aliceTicket, "customer", "Can I exchange my jersey for a size M instead of L?", daysAgo(2));
  insMsg.run(
    aliceTicket,
    "admin",
    "Absolutely — start an exchange from the New Return page and pick size M.",
    daysAgo(1)
  );
  insTicket.run(
    carolId,
    "Refund timing",
    "How long does store credit take to appear after a refund?",
    "RESOLVED",
    daysAgo(9)
  );

  // Saved addresses.
  const insAddr = db.prepare(
    `INSERT INTO addresses (user_id, label, line1, line2, city, state, postal, is_default, created_at)
     VALUES (?,?,?,?,?,?,?,?,?)`
  );
  insAddr.run(aliceId, "Home", "742 Cougar Ln", null, "Provo", "UT", "84604", 1, daysAgo(30));
  insAddr.run(aliceId, "Dorm", "2000 N Canyon Rd", "Apt 14", "Provo", "UT", "84602", 0, daysAgo(20));
  insAddr.run(bobId, "Home", "1588 Canyon Rd", null, "Provo", "UT", "84604", 1, daysAgo(25));

  // Loyalty points history.
  const insLoyalty = db.prepare(
    "INSERT INTO loyalty_events (user_id, points, reason, created_at) VALUES (?,?,?,?)"
  );
  insLoyalty.run(aliceId, 90, "Order ORD-1001", daysAgo(6));
  insLoyalty.run(aliceId, 50, "Order ORD-1003", daysAgo(8));
  insLoyalty.run(aliceId, 25, "Product review bonus", daysAgo(2));
  insLoyalty.run(bobId, 60, "Order ORD-2001", daysAgo(11));
  insLoyalty.run(carolId, 55, "Order ORD-3001", daysAgo(16));
}
