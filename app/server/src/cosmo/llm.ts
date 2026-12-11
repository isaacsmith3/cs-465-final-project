import OpenAI from "openai";
import { llmConfig } from "../config.js";

export function getLlm(): { client: OpenAI; model: string; provider: string } {
  const cfg = llmConfig();
  const client = new OpenAI({ baseURL: cfg.baseUrl, apiKey: cfg.apiKey });
  return { client, model: cfg.model, provider: cfg.provider };
}
