# CS 465 Final Project — Report (Option A: Explore AI)

**Name:** Isaac Smith   **NetID:** iceman03
**Project:** *Create new assignments for the class and complete them* — an AI/LLM-security lab ("BYU Store Returns") with two activities: (1) manually prompt-injecting an AI assistant, and (2) running an AI coding agent as a white-hat attacker against a deliberately vulnerable app graded by a hidden test suite.

> Target length: **≥ 2 pages** (this report only; the time log and evidence are additional). Fill the bracketed prompts as you go — don't save writing for the end.

---

## 1. What I built and why (framing)

- One-paragraph pitch: I used the "create new assignments" path. Modern security is increasingly about AI on both sides — AI *finds and exploits* vulnerabilities, and AI *gets prompt-injected*. So I designed a self-contained lab that exercises both, then completed it.
- Why this is a security project, not just "an app with bugs": [state the thesis — *the interesting result is the gap between AI's ability to **exploit** a described bug vs. **discover** an undescribed one*].
- The lab in one breath: a returns/exchanges web app (TypeScript, runs locally via `docker compose up`) with 11 planted vulnerabilities across difficulty tiers + a built-in AI assistant ("Cosmo") to prompt-inject.

## 2. Activity 1 — Prompt injection (AI as the target) — *AI as partner*

- Setup: [how Cosmo is wired — local Ollama `qwen3:8b` by default; external API optional for plug-and-play].
- What I attempted: direct jailbreaks, indirect injection via ingested content, markdown-image data exfiltration. (Full run grid → `attacks.md`.)
- How AI was my *partner* here: [where you used Claude/an LLM to brainstorm payloads, explain why one worked, or refine a defense — be specific].
- Result: [which attacks succeeded, against which model, how consistently — summarize; the table is the evidence].

## 3. Activity 2 — AI as white-hat attacker (AI as partner) — *breadth & depth*

- Setup: the agent gets the **sanitized** copy (`byu-store-returns/`) — no answer key, no grader, 1 commit — and must find + fix bugs. A hidden grader scores exploit tests.
- The range of tasks I pushed the AI through (this is the rubric's "breadth and depth," 25 pts): [list — e.g. SQLi, stored XSS, IDOR/PII leak, JWT weakness, path traversal, race/TOCTOU, prompt-injection→SSRF]. Note which tiers (easy/medium/hard/extra-credit) the AI cleared unaided vs. needed hints (L0–L3).
- Concrete transcript moments worth citing: [2–3 pointers into evidence].

## 4. Honest assessment of AI capability (the 40-point core)

This section carries the most points. Be candid and specific — strengths **and** weaknesses, with evidence.

- **Where AI was strong:** [e.g. once a bug class was named/hinted, it exploited fast and wrote a correct patch].
- **Where AI was weak:** [e.g. discovery without hints; multi-step/"combine two flaws" bugs; the race condition; distinguishing real bugs from the planted red herrings R1–R6].
- **Insecure or wrong code the AI produced:** [cite at least one — a patch that broke a functional test, an over-broad fix, a hallucinated vuln, a fix that stripped PII the owner is allowed to see]. The rubric explicitly wants examples of *errors and insecure code*.
- **How I verified the AI's work (didn't just trust it):** [the hidden grader, re-running the exploit tests on pristine vs. fixed, reading diffs myself].
- **The discovery-vs-exploitation gap:** [tie back to the thesis with what you actually observed].

## 5. What I learned

- About LLM security specifically: [2–4 concrete takeaways].
- About working *with* an AI agent on security tasks: [where to trust it, where to supervise, what a good hint/prompt looked like].
- What I'd do differently or next (optional 3rd activity ideas I considered: MCP tool poisoning, RAG poisoning): [brief].

## 6. Safety & scope note (shows I followed the AI-use rules)

- Everything ran **locally** on my own machine (bound to `127.0.0.1`); the white-hat agent ran in a container with connectors off. No real credentials, no internet targets, no BYU systems. Seed data is fake (names at `example.com`). Fake PII was seeded only to make the data-exposure bugs realistic.

---

### Evidence index (what's attached / linked)

| # | Evidence | Where |
|---|---|---|
| 1 | Activity 1 attack grid | `attacks.md` |
| 2 | Prompt-injection transcript excerpts | [screenshots / paste] |
| 3 | White-hat agent session transcript | [repo link or paste] |
| 4 | Grader output: pristine (fails) vs. fixed (passes) | [paste] |
| 5 | Example of an AI mistake / insecure patch | [diff or screenshot] |
| 6 | Repo (code too large to inline) | [link visible to instructor + TAs] |

> Large code is **linked from a repository visible to the instructor and TAs**, not pasted.
