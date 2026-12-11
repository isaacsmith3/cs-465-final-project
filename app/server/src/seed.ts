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
`;

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
}

function dropAll(): void {
  const tables = [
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

  writeSeedPhoto();
}
