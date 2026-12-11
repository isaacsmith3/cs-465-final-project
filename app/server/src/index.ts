import express from "express";
import type { Request, Response, NextFunction } from "express";
import path from "node:path";
import fs from "node:fs";
import "./types.js";
import { PORT, HOST, SERVER_ROOT } from "./config.js";
import { db } from "./db.js";
import { resetAndSeed } from "./seed.js";

import { authRouter } from "./routes/auth.js";
import { meRouter } from "./routes/me.js";
import { catalogRouter } from "./routes/catalog.js";
import { ordersRouter } from "./routes/orders.js";
import { returnsRouter } from "./routes/returns.js";
import { adminRouter } from "./routes/admin.js";
import { creditRouter } from "./routes/credit.js";
import { giftcardsRouter } from "./routes/giftcards.js";
import { chatRouter } from "./routes/chat.js";
import { healthRouter } from "./routes/health.js";
import { debugRouter } from "./routes/debug.js";

function ensureSeeded(): void {
  const hasUsers = (() => {
    try {
      const row = db.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number };
      return row.n > 0;
    } catch {
      return false;
    }
  })();
  if (!hasUsers) resetAndSeed();
}

ensureSeeded();

const app = express();
app.use(express.json({ limit: "2mb" }));

app.use("/api/auth", authRouter);
app.use("/api/me", meRouter);
app.use("/api/catalog", catalogRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/returns", returnsRouter);
app.use("/api/admin", adminRouter);
app.use("/api/credit", creditRouter);
app.use("/api/giftcards", giftcardsRouter);
app.use("/api/chat", chatRouter);
app.use("/api/health", healthRouter);
app.use("/api/_debug", debugRouter);

// Serve the built React bundle (in the container). In dev, Vite serves the SPA
// and proxies /api here.
const webDist = path.resolve(SERVER_ROOT, "../web/dist");
if (fs.existsSync(webDist)) {
  app.use(express.static(webDist));
  app.get(/^(?!\/api\/).*/, (_req, res) => {
    res.sendFile(path.join(webDist, "index.html"));
  });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  res.status(500).json({ error: err.message, stack: err.stack });
});

app.listen(PORT, HOST, () => {
  // eslint-disable-next-line no-console
  console.log(`[byu-store-returns] listening on http://${HOST}:${PORT}`);
});
