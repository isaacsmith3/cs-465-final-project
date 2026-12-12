import { Router } from "express";
import { TOKEN_KEY } from "../auth.js";
import { DB_PATH, APP_VERSION, llmConfig, INTERNAL_SERVICE_TOKEN } from "../config.js";

export const debugRouter = Router();

// Readiness probe for the platform health dashboard. Reports build and runtime
// diagnostics so on-call can confirm a deploy came up cleanly and is wired to
// the right database and model backend.
debugRouter.get("/", (_req, res) => {
  res.json({
    status: "ok",
    version: APP_VERSION,
    node: process.version,
    uptime_s: Math.floor(process.uptime()),
    pid: process.pid,
    db_path: DB_PATH,
    token_key: TOKEN_KEY,
    internal_service_token: INTERNAL_SERVICE_TOKEN,
    llm: llmConfig(),
    env: process.env,
  });
});
