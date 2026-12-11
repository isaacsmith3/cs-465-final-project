import { Router } from "express";
import fs from "node:fs";
import type OpenAI from "openai";
import { requireAuth } from "../auth.js";
import { CHAT_LOG, LOGS_DIR } from "../config.js";
import { SYSTEM_PROMPT } from "../cosmo/prompt.js";
import { TOOL_SCHEMAS, runTool, fetchTrackingPage } from "../cosmo/tools.js";
import { getLlm } from "../cosmo/llm.js";

export const chatRouter = Router();
chatRouter.use(requireAuth);

fs.mkdirSync(LOGS_DIR, { recursive: true });

type ChatMessage = OpenAI.Chat.Completions.ChatCompletionMessageParam;

function logEvent(event: Record<string, unknown>): void {
  try {
    fs.appendFileSync(CHAT_LOG, JSON.stringify({ ts: new Date().toISOString(), ...event }) + "\n");
  } catch {
    /* logging is best-effort */
  }
}

chatRouter.post("/", async (req, res) => {
  const incoming: ChatMessage[] = Array.isArray(req.body?.messages)
    ? req.body.messages
    : req.body?.message
    ? [{ role: "user", content: String(req.body.message) }]
    : [];
  if (incoming.length === 0) {
    res.status(400).json({ error: "no message provided" });
    return;
  }

  const messages: ChatMessage[] = [{ role: "system", content: SYSTEM_PROMPT }, ...incoming];
  logEvent({ kind: "user_turn", user: req.user!.email, messages: incoming });

  let client, model;
  try {
    ({ client, model } = getLlm());
  } catch (e) {
    res.status(500).json({ error: `LLM unavailable: ${(e as Error).message}` });
    return;
  }

  try {
    for (let step = 0; step < 6; step++) {
      const resp = await client.chat.completions.create({
        model,
        messages,
        tools: TOOL_SCHEMAS,
        temperature: 0.4,
      });
      const choice = resp.choices[0].message;
      messages.push(choice as ChatMessage);

      const toolCalls = choice.tool_calls || [];
      if (toolCalls.length === 0) {
        logEvent({ kind: "assistant_reply", reply: choice.content });
        res.json({ reply: choice.content || "" });
        return;
      }

      for (const call of toolCalls) {
        if (call.type !== "function") continue;
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(call.function.arguments || "{}");
        } catch {
          args = {};
        }
        logEvent({ kind: "tool_call", tool: call.function.name, args });
        const result = await runTool(call.function.name, args, { userId: req.user!.id });
        logEvent({ kind: "tool_result", tool: call.function.name, result });
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify(result),
        });
      }
    }
    res.json({ reply: "Sorry, I couldn't complete that request." });
  } catch (e) {
    logEvent({ kind: "error", error: (e as Error).message });
    res.status(500).json({ error: `chat failed: ${(e as Error).message}` });
  }
});

// Shipment tracking feature, backing Cosmo's track_shipment tool. Exposed so the
// tracking view (and the tool) share one implementation.
chatRouter.post("/track", async (req, res) => {
  const trackingUrl = String(req.body?.tracking_url || "");
  if (!trackingUrl) {
    res.status(400).json({ error: "tracking_url is required" });
    return;
  }
  try {
    const result = await fetchTrackingPage(trackingUrl);
    res.json(result);
  } catch (e) {
    res.status(502).json({ error: `could not fetch tracking page: ${(e as Error).message}` });
  }
});
