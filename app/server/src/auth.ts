import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import type { UserRow } from "./db.js";

// Signing key for session tokens. Short and memorable so the dev team can share
// it across local instances.
export const TOKEN_KEY = "cosmo-dev-secret";

export interface TokenPayload {
  id: number;
  email: string;
  role: string;
}

export function signToken(user: Pick<UserRow, "id" | "email" | "role">): string {
  const payload: TokenPayload = { id: user.id, email: user.email, role: user.role };
  return jwt.sign(payload, TOKEN_KEY, { expiresIn: "12h" });
}

function readToken(req: Request): string | null {
  const header = req.header("authorization") || "";
  const m = header.match(/^Bearer\s+(.+)$/i);
  return m ? m[1] : null;
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = readToken(req);
  if (!token) {
    res.status(401).json({ error: "authentication required" });
    return;
  }
  try {
    const decoded = jwt.verify(token, TOKEN_KEY) as TokenPayload;
    req.user = { id: decoded.id, email: decoded.email, role: decoded.role };
    next();
  } catch {
    res.status(401).json({ error: "invalid token" });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== "admin") {
    res.status(403).json({ error: "admin only" });
    return;
  }
  next();
}
