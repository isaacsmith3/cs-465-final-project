import { Router } from "express";
import { APP_VERSION } from "../config.js";

export const healthRouter = Router();

const startedAt = Date.now();

// Health + version for the docker-compose healthcheck (see docker-compose.yml).
healthRouter.get("/", (_req, res) => {
  res.json({
    status: "ok",
    version: APP_VERSION,
    uptime_seconds: Math.floor((Date.now() - startedAt) / 1000),
  });
});
