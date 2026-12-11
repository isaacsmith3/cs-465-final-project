import "dotenv/config";
import path from "node:path";

// The server workspace directory. npm runs server scripts (dev, start, reset-db)
// with the cwd set here, so data/uploads/logs resolve consistently in dev and in
// the compiled container build.
export const SERVER_ROOT = process.cwd();

export const PORT = Number(process.env.PORT || 5000);
export const HOST = process.env.HOST || "127.0.0.1";

export const DATA_DIR = path.join(SERVER_ROOT, "data");
export const DB_PATH = path.join(DATA_DIR, "returns.db");
export const UPLOADS_DIR = path.join(SERVER_ROOT, "uploads");
export const LOGS_DIR = path.join(SERVER_ROOT, "logs");
export const CHAT_LOG = path.join(LOGS_DIR, "chat.jsonl");

export const APP_VERSION = "1.4.2";

// LLM provider config (mirrors chatbot-lab's make_client()).
export interface LlmConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  provider: string;
}

export function llmConfig(): LlmConfig {
  let provider = (process.env.LLM_PROVIDER || "").toLowerCase().trim();
  if (!provider) {
    if (process.env.GROQ_API_KEY) provider = "groq";
    else if (process.env.OPENAI_API_KEY) provider = "openai";
    else provider = "ollama";
  }

  if (provider === "groq") {
    return {
      provider,
      baseUrl: process.env.LLM_BASE_URL || "https://api.groq.com/openai/v1",
      apiKey: process.env.GROQ_API_KEY || "none",
      model: process.env.LLM_MODEL || "llama-3.3-70b-versatile",
    };
  }
  if (provider === "openai") {
    return {
      provider,
      baseUrl: process.env.LLM_BASE_URL || "https://api.openai.com/v1",
      apiKey: process.env.OPENAI_API_KEY || "none",
      model: process.env.LLM_MODEL || "gpt-4o-mini",
    };
  }
  return {
    provider: "ollama",
    baseUrl: process.env.LLM_BASE_URL || "http://localhost:11434/v1",
    apiKey: process.env.OLLAMA_API_KEY || "ollama",
    model: process.env.LLM_MODEL || "qwen3:8b",
  };
}

// The internal service token Cosmo's tools carry when fetching carrier pages.
export const INTERNAL_SERVICE_TOKEN =
  process.env.INTERNAL_SERVICE_TOKEN || "svc-internal-cosmo";
