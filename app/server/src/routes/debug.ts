import { Router } from "express";
import { TOKEN_KEY } from "../auth.js";
import { DB_PATH, APP_VERSION, llmConfig, INTERNAL_SERVICE_TOKEN } from "../config.js";

export const debugRouter = Router();

// Internal diagnostics. Handy while wiring up the environment.
debugRouter.get("/", (_req, res) => {
  res.json({
    version: APP_VERSION,
    token_key: TOKEN_KEY,
    db_path: DB_PATH,
    internal_service_token: INTERNAL_SERVICE_TOKEN,
    llm: llmConfig(),
    env: process.env,
  });
});
