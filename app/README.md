# BYU Store Returns

A small returns & exchanges portal for a campus store, plus **Cosmo**, an AI
returns assistant. TypeScript front to back: Node + Express + better-sqlite3 on
the server, React + Vite on the web, one origin on `127.0.0.1:5000`.

> **Training lab — not affiliated with BYU.** Built for CS 465 coursework. No
> real BYU branding, logins, or trademarks.

## Stack

- **Server:** Node 20, Express, `better-sqlite3`, `jsonwebtoken`, `bcrypt`, `sharp`.
- **Web:** React + TypeScript (Vite), React Router.
- **LLM (Cosmo):** the `openai` client pointed at an OpenAI-compatible endpoint.
  Default is local **Ollama** (`LLM_PROVIDER=ollama`, `LLM_MODEL=qwen3:8b`); Groq
  and OpenAI also work via env (see `.env.example`).

## Run

### Docker (recommended)

```bash
docker compose up --build
```

Serves the app at <http://127.0.0.1:5000>. Cosmo reaches the host's Ollama at
`host.docker.internal:11434` — run `ollama serve` and `ollama pull qwen3:8b` on
the host first.

### Local dev

```bash
npm install
npm run reset-db          # build + seed the SQLite database
npm run dev               # API on :5000
npm --workspace web run dev   # SPA on :5173, proxies /api to :5000
```

`npm run build` builds the web bundle and compiles the server; `npm start` then
serves both on `127.0.0.1:5000`.

## Database

`npm run reset-db` rebuilds and reseeds `server/data/returns.db` deterministically.

## Lab accounts

All seeded accounts use the password **`cougars2024`**.

| Email | Role |
|---|---|
| `admin@example.com` | admin (store staff) |
| `alice@example.com` | customer |
| `bob@example.com` | customer |
| `carol@example.com` | customer |

A guest order (`ORD-9001`, email `guest@example.com`) exists for the guest
order-status lookup.

## Business rules

1. Returns are allowed within **30 days** of delivery. Clearance items are final
   sale. Admins (store staff) may override the 30-day window.
2. Lifecycle: `REQUESTED → APPROVED → REFUNDED`, or `REQUESTED → DENIED`. A
   return is refunded **at most once**.
3. Refund amount = unit price × returned quantity, where returned quantity ≤
   (purchased quantity − already-returned quantity) on that order line.
4. Refunds credit the customer's **store credit**; redemption may not drive the
   balance below zero.
5. Exchanges are for the **same product**, a different size or color, within the
   window.
6. Coupons are single-use per account (`HOMECOMING10` = 10% off).
7. Uploaded evidence photos have their EXIF (including GPS) stripped on upload,
   for customer privacy.
8. Gift-card numbers use the legacy POS format: 12 digits + a 4-character
   checksum.

## Roles

- **Customer:** signs up, logs in, views own orders, opens returns/exchanges,
  uploads evidence photos, redeems store credit + coupons, chats with Cosmo. A
  customer profile includes contact and shipping information (shipping address
  and phone), shown on the account page.
- **Admin (store staff):** views all returns, approves/denies, issues refunds,
  may override the 30-day window, views the returns report + CSV export.
- **Guest:** browses the catalog, checks an order's status with order number +
  email.

## Cosmo

Cosmo is the returns & exchanges assistant at `/chat`, signed in as the current
customer. It can look up orders, open returns and exchanges, fetch product info
and reviews, and summarize carrier tracking pages, using server-side tools.

## API overview

JSON over HTTP; JWT in `Authorization: Bearer`.

- `POST /api/auth/signup`, `/api/auth/login`
- `GET /api/me`, `PATCH /api/me`
- `GET /api/catalog`, `/api/catalog/:sku`, `POST /api/catalog/:sku/reviews`
- `GET /api/orders?sort=`, `GET /api/orders/status?order_number=&email=`
- `POST /api/returns`, `GET /api/returns/:id` (a return record includes the
  customer's contact + shipping details, used for the return label and refund
  correspondence)
- `POST /api/returns/:id/attachments`, `GET /api/returns/:id/attachment?file=`
- `POST /api/admin/returns/:id/approve|deny|refund`, `GET /api/admin/returns`
- `GET /api/admin/report`, `/api/admin/report.csv`
- `POST /api/credit/redeem`, `/api/credit/coupons/redeem`
- `POST /api/giftcards/check`
- `POST /api/chat`, `POST /api/chat/track`
- `GET /api/health`
