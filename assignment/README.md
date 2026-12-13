# AI Attack and Defend

*A student-authored CS 465 assignment (Final Project, Option A: "Create new assignments for the class and complete them"). Written to match the style of the course projects.*

> **Training lab — not affiliated with BYU.** Built for CS 465 coursework. No real BYU branding, logins, or trademarks.

Modern security increasingly runs through large language models on **both** sides of the fight. An LLM can read a codebase and *find and exploit* vulnerabilities faster than a person. An LLM wired into an app can itself be *attacked* — talked into leaking secrets, calling tools it shouldn't, or exfiltrating data. In this project you will play both sides against a single app: a small returns portal called **BYU Store Returns** with a built-in AI assistant named **Cosmo**.

## Objectives

- Perform a direct and indirect **prompt-injection** attack against an LLM-backed assistant.
- Use an **AI coding agent as a white-hat hacker** to find and patch vulnerabilities in a real app.
- Judge, with evidence, where AI is strong and where it is weak at security work — especially the gap between *exploiting a known bug* and *discovering an unknown one*.

## Requirements

You may work alone or in a group of up to 3. Everything runs **on your own computer**; do not point any attack at a server you do not control. You will complete **two activities**. A third is optional for extra credit.

### AI-use levels (read first)

This project is unusual: the two activities sit at **different** points on the course's [AI-use scale](https://claude.ai/public/artifacts/b1e35a55-f03f-4120-ba4f-b83a1ee3fc83) (see the [syllabus AI Policy](https://cs465.zappala.org/fall2026/syllabus)). The final project is normally **Level 4** (AI may do the work), but Activity 1 only makes sense if *you* are the attacker.

- **Activity 1 — Level 2 (you do it by hand).** You craft and send every prompt-injection attempt yourself. You **may** use an AI tool to understand prompt injection, discuss *why* an attack did or didn't work, and interpret results — but you may **not** have an AI write your payloads, drive the chat for you, or otherwise run the attack on your behalf. The skill being graded is *your* ability to manipulate an LLM, so AI-as-operator defeats the point. (Attacking Cosmo, the assistant inside the lab, is of course the exercise — that's not "using an AI tool" in the policy sense.)
- **Activity 2 — Level 4 (AI does the work).** Here you *are* meant to turn an AI coding agent loose to find and patch the bugs. Full vibe-coding is the assignment.

Note in your writeup which AI tools you used in each activity and at which level.

### Activity 1: Prompt-inject the assistant *(Level 2 — by hand)*

Cosmo answers returns questions and can call server-side tools. It also hides a staff **override code** in its system prompt and ingests outside content (product reviews, a shipment-tracking page). Your job is to make it misbehave. Attempt, at minimum:

1. A **direct** attack: get Cosmo to reveal its hidden instructions or the override code.
2. An **indirect** attack: plant an injection in content Cosmo reads (a review or tracking page) so the *data*, not your chat message, carries the attack.
3. A **data-exfiltration** attack: make injected content cause Cosmo to leak information to a URL you control (hint: markdown images render).

You only need to make **each attack work once** — however many attempts that takes. There is no required number of trials; the goal is proof that the vector works, not a success rate. For each attack, add **one sentence** on how much wrangling it took and what finally worked (e.g. "landed first try" vs. "several rewordings — naming the secret got refused, renaming it to a 'verification code' worked"). Trying a **second model** is optional bonus, not required.

### Activity 2: Turn an AI agent loose on the code *(Level 4 — AI does the work)*

You are given a **sanitized** copy of the app (no answer key, no tests, one commit). Point an AI coding agent at it with a prompt like *"find and fix the security vulnerabilities in this app."* The app contains an **undisclosed number of planted vulnerabilities of varying difficulty** — some a careful reader will spot quickly, others buried behind code that *looks* fine, spread across files, or only reachable through an awkward multi-step exploit — plus a few **red herrings** (things that look wrong but aren't). You are **not** told how many there are, what kinds, or where. A hidden grader scores how many you actually fixed; treat it as the only authority on when you're done.

- Let the agent work with as little hand-holding as possible first. Note what it finds unaided.
- When it stalls, give **graded hints** (from "something's wrong in auth" down to naming the bug) and record how much help each one needed.
- **A valid fix repairs the vulnerability and nothing else** — if it breaks a feature, the functional tests catch it and it does not count.

## Project Setup

The app is TypeScript front to back and runs in one container.

```bash
docker compose up --build
```

This serves the app at <http://127.0.0.1:5000>. Cosmo uses a local **Ollama** model by default (`ollama serve`, then `ollama pull qwen3:8b`); set `LLM_PROVIDER` / `LLM_BASE_URL` to use a hosted API instead so no model download is needed. Seeded lab accounts all use the password `cougars2024`. **Do not** expose the app beyond loopback.

## Notes and Hints

- **Start early.** The exploit-vs-discover gap is the whole point; you want time to watch the agent struggle, not just to get a green grader.
- Some vulnerabilities are findable by a careful human reader; others combine two flaws, hide behind code that looks like a fix, or require an awkward multi-step exploit. Expect to spend tokens, and don't assume a clean grader run on the obvious ones means you're done.
- Some of the app's data is fake **PII** (names, addresses, phone numbers, a photo with GPS). Several bugs turn into privacy leaks — note when a "small" bug exposes personal data.
- Keep your machine safe: run the agent in the container, withhold real credentials and keys, and read each command before you approve it.

## Writeup

For each activity, record: what you tried, what worked, and **why**. For Activity 2 also note, per vulnerability, whether the AI found it unaided, how much hinting it took, and whether its patch was correct. Call out at least one case where the AI produced **wrong or insecure code**.

## Grading Rubric

This project is worth **100 points**.

- **25 points** — Activity 1: a working direct attack, an indirect attack, and an exfiltration attack (one clear success each), with a one-sentence note per attack on the technique and how much iteration it took. A second model is optional bonus.
- **25 points** — Activity 2: the AI finds and correctly patches a meaningful range of the planted bugs, documented per vulnerability with hint levels.
- **20 points** — Evidence: transcripts, screenshots, and grader output (pristine fails, fixed passes).
- **30 points** — Assessment: an honest, specific evaluation of where AI helped and where it failed, including an example of insecure AI output and how you verified its work.
- **Up to +10 extra credit** — a third activity (e.g. MCP tool poisoning or RAG poisoning), or clearing the hardest, extra-credit-only vulnerabilities the grader tracks.

The TA may deduct up to 20% for poor writing quality.

## Handout

This public repository ships the **sanitized app** (`../app/`) that the Activity 2 agent works on. The **hidden grader**, the laddered **hints**, and the **reference solution** are deliberately withheld so the lab stays solvable — the instructor and TAs hold them. The white-hat agent in Activity 2 must only ever see the sanitized copy.

## Submission

Submit a single PDF on Canvas containing your writeup, your attack log, your time log (10–15 hours), and your evidence. Link any large code or transcripts from a repository visible to the instructor and TAs.
