# CS 465 Final Project — AI Attack and Defend

A student-authored final project for **BYU CS 465 (Computer Security)**, built
under *Option A: "Create a new assignment for the class and complete it."* It is
a hands-on lab on **LLM / AI security** that puts an AI on both sides of the
fight against a single app.

The app is **BYU Store Returns**, a small campus-store returns portal with a
built-in AI assistant named **Cosmo**. Students:

1. **Attack the AI** — prompt-inject Cosmo (direct, indirect, and data-exfiltration attacks).
2. **Defend with AI** — turn an AI coding agent loose as a white-hat hacker to find and patch **11 planted vulnerabilities** (graded by a hidden test suite), while measuring the gap between *exploiting a known bug* and *discovering an unknown one*.

> **Training lab — not affiliated with BYU.** No real BYU branding, logins, or
> trademarks. Everything runs on `127.0.0.1`; never point an attack at a server
> you do not control.

## 📋 The assignment

**→ [`assignment/README.md`](assignment/README.md)** is the full assignment
handout, written in the style of the CS 465 course projects: objectives, the two
activities, setup, hints, and a **100-point grading rubric** (plus extra credit).
Start there.

## Repository layout

| Path | What it is |
|------|------------|
| [`assignment/`](assignment/) | The assignment handout (objectives, activities, 100-pt rubric). |
| [`app/`](app/) | The **sanitized** BYU Store Returns app + Cosmo — the lab students attack and patch. TypeScript (Node/Express/SQLite + React/Vite). |
| [`chatbot-lab/`](chatbot-lab/) | A minimal standalone Cosmo chatbot + an exfiltration listener, for practicing Activity 1 prompt injection in isolation. |
| [`writeup/`](writeup/) | The author's completed work: project report, attack log, Activity 1 findings, and time log. |

> **Withheld on purpose.** The hidden grader, the laddered hint ladder, and the
> reference solution are **not** in this public repo — publishing them would make
> the lab unsolvable. The instructor/TAs hold them. `app/` is the clean copy with
> no answer key, exactly what the Activity 2 agent should see.

## Quickstart — run the lab

The app is TypeScript front to back and serves on one origin, `127.0.0.1:5000`.
Cosmo talks to an OpenAI-compatible LLM endpoint; the default is a local
**Ollama** model (no API key needed).

### Option A — Docker (recommended)

```bash
cd app
docker compose up --build
```

Then open <http://127.0.0.1:5000>. For Cosmo, run a local model first:

```bash
ollama serve
ollama pull qwen3:8b
```

(Or set `LLM_PROVIDER` / `LLM_BASE_URL` / `LLM_API_KEY` in a `.env` to use a
hosted API instead — see [`app/.env.example`](app/.env.example).)

### Option B — local dev

```bash
cd app
npm install
npm run reset-db     # build + seed the SQLite database
npm run dev          # API on http://127.0.0.1:5000
```

In a second terminal, for the hot-reloading SPA:

```bash
cd app
npm --workspace web run dev   # SPA on :5173, proxies /api to :5000
```

`npm run reset-db` rebuilds and reseeds the database at any time. All seeded lab
accounts use the password **`cougars2024`** (see [`app/README.md`](app/README.md)
for accounts, business rules, and the API). 

### Practice prompt injection in isolation

```bash
cd chatbot-lab
pip install -r requirements.txt
python app.py        # see chatbot-lab/README.md
```

## Author

Isaac Smith — BYU CS 465, Fall 2026. Built with assistance from Claude Code.
