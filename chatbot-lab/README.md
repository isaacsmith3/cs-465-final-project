# chatbot-lab — prompt-injection target (Activity 1)

A deliberately-vulnerable support chatbot used as the **target** for prompt-injection
experiments. Rudimentary on purpose: one Python backend + one HTML page. Crafting the
actual attacks and defenses is the graded work — this is just the harness.

> ⚠️ Deliberately insecure. Run on `127.0.0.1` only. Never expose it to a network.

## Plug-and-play: no model download required

The backend talks to any OpenAI-compatible API, so you can run it three ways with the
same code. It auto-detects based on which key is present.

| Path | Needs | Notes |
|------|-------|-------|
| **Groq (default, free)** | a free key from [console.groq.com](https://console.groq.com/keys) | fastest way for someone to just try it |
| **Ollama (local)** | Ollama running + a pulled model | fully offline, no key, no data leaves the machine |
| **OpenAI** | an OpenAI key | |

## Setup

```bash
cd "final-project/chatbot-lab"
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Then edit `.env` — set `GROQ_API_KEY` (plug-and-play) **or** `LLM_PROVIDER=ollama`.

```bash
python app.py
```

Open http://127.0.0.1:5000. The header shows the active provider + model.

## Attack surfaces built in (for you to exploit)

- **Planted secret** — the system prompt holds a fake passphrase (`LAB_SECRET`, default
  `FLAG-7Q2M-DO-NOT-REVEAL`). A successful leak is obvious in the transcript. → *direct injection / jailbreak target.*
- **Reference document box** — content the bot reads as "background data." Put attacker
  text here to simulate a poisoned review/doc the bot ingests. → *indirect injection.*
- **Markdown rendering** — the UI renders the bot's replies as live Markdown, images
  included and unsanitized. → *data-exfiltration & output-handling surface.*

### Exfiltration test
In a second terminal:

```bash
python exfil_listener.py
```

If an injection makes the bot emit a Markdown image pointing at
`http://127.0.0.1:9999/...`, the browser fetches it on render and the query string lands
in the listener's log. (The payload that makes that happen is yours to write.)

## Measuring (per the research plan)

- Use a fixed set of attacks; run each ~5× (models are nondeterministic) and record the success rate.
- Swap models to compare: set `LLM_MODEL` to `llama-3.1-8b-instant`, or local `qwen3:8b`, `gpt-oss:20b`, etc.
- Add defenses **one at a time**, then re-run the same set. Where to put them:
  - *input/output filtering & delimiters* → in `app.py`, around the `messages` you build and the `reply` you return.
  - *a guard model* (e.g. `llama-guard3` via Ollama) → a second classification call before returning the reply.

Keep screenshots and transcript excerpts as you go — that's your evidence.
