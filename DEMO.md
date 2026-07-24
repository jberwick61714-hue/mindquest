# 🎬 MindQuest — 2-Minute Demo Kit

Everything you need to record a tight, judge-ready pitch video. Read the **Runbook** first,
then follow the **Script** beat-by-beat.

---

## 🎯 The pitch in one sentence

> **We cram, we forget, and flashcards are where motivation goes to die. MindQuest turns any subject
> into an RPG — and an AI tutor that teaches you *inside* the game, not just quizzes you.**

Judges score four things (25 pts each): **Educational Impact, Creative Use of AI, Technical Execution,
Pitch & Demo.** This script is built to land all four in 120 seconds.

---

## ✅ Runbook — do this before you hit record

1. **Start clean.** Open a private/incognito window (fresh `localStorage`) so XP/streaks start at zero.
2. **Confirm AI is on.** Visit `http://localhost:4173/api/status` — it must return `{"ai":true}`.
   (If not, run `~/.local/bin/ant auth login` or set `ANTHROPIC_API_KEY` in `.env`, then restart.)
3. **Record system audio** so the WebAudio sound effects are captured.
4. **Unlock audio:** click once anywhere on the page before recording (browsers gate audio until a click).
5. **Rehearse the boss crit:** a CRITICAL HIT needs a 3-answer streak. Know the boss answers, or use the
   `?boss=` deep-link (below) plus `?demo` for coins.
6. **Pre-warm one forge** of your demo topic to confirm latency, then clear it: in the console run
   `localStorage.removeItem('mq_forged')` for a clean take.
7. **Have a backup take** of the forge pre-recorded in case of a network hiccup mid-demo.

**Demo deep-links (no code, just URLs):**
- `http://localhost:4173/?demo` — tops up coins so power-ups are always affordable on camera.
- `http://localhost:4173/?boss=solar-system` — jumps straight to the Solar System boss fight (skip the grind to the climax shot). Combine: `/?boss=solar-system&demo`.

---

## 🎥 The 2-minute script (beat-by-beat)

### 0:00–0:15 — WHY (the hook)
**On screen:** the home map (three quests + the Forge card).
**Say:**
> "Studying is boring, so we don't do it — and what we cram, we forget. MindQuest turns *any* topic into
> a role-playing game, with a real AI tutor built into the loop."

### 0:15–0:40 — HOW, part 1: it actually teaches (Educational Impact)
**On screen:** open **Guardians of the Solar System**. Answer question 1 **wrong on purpose**.
**Point out (this is the money moment):**
> "Watch — I got it wrong. It doesn't just show the answer. The AI reads the *specific* wrong choice I
> picked, diagnoses my misconception, and nudges me Socratically."
*(The 🔍 coach line appears: "You're associating Venus's heat with being closest to the Sun…")*
> "And it won't let me move on until I actually get it right — the question comes back. That's mastery
> learning, not a participation trophy."
*(Answer the rest correctly; the requeued question returns; the level clears.)*

### 0:40–0:58 — CLIMAX: the boss studied you (Creative AI + wow)
**On screen:** reach the boss (or off-camera use `?boss=solar-system&demo`).
**Say:**
> "Now the boss battle — and here's the twist: the boss *regenerated its questions to target the exact
> concepts I struggled with.* It literally studied my weaknesses."
**Land the crit:** answer 3 in a row → **"💥 CRITICAL HIT!"** → drain the HP bar → **confetti + victory**.

### 0:58–1:35 — THE DIFFERENTIATOR: forge anything (Creative AI + versatility)
**On screen:** back on home. Tap the **"The French Revolution"** example chip → click **Forge Quest**.
**Say (over the live progress bar):**
> "This is the part that makes it *any* subject. Type a topic — or paste your own lecture notes — and
> Claude builds a complete, balanced quest: three levels, seventeen questions, a themed boss, all valid
> JSON via structured outputs."
**Immediately play question 1 of the just-forged quest** to prove it's real and accurate.

### 1:35–1:50 — CREDIBILITY (Technical Execution)
**Say over gameplay:**
> "Every fact is checked by the model's structured schema, and missed questions come back days later
> through spaced repetition — the science of durable memory. It runs with zero setup, and the whole game
> is still fully playable with no API key at all."

### 1:50–2:00 — CLOSE
**On screen:** the victory / hero screen, then the tagline.
**Say:**
> "MindQuest. Learning is the adventure."
**Show the GitHub URL:** `github.com/jberwick61714-hue/mindquest`

---

## 🗺️ Shot list (quick reference)

| Time | Screen | Action | Scores |
|---|---|---|---|
| 0:00 | Home | Voiceover hook | Pitch |
| 0:15 | Quest → Q1 | **Answer wrong** → show AI coach + mastery requeue | Education, AI |
| 0:40 | Boss | Adaptive boss + rehearsed 3-streak **CRITICAL HIT** → confetti | AI, Pitch |
| 0:58 | Home | Tap example chip → **Forge** → live progress reveal | AI, Pitch |
| 1:20 | Forged Q1 | Play it to prove it's real | AI, Education |
| 1:35 | Gameplay | VO: structured outputs + spaced repetition + zero-setup | Technical |
| 1:50 | Victory | Tagline + GitHub URL | Pitch |

---

## 🧠 If a judge asks "what's the AI actually doing?"

Six places, all live (not one-shot):
1. **Forge** — generates a full quest from any topic (structured-output JSON).
2. **Misconception Coach** — diagnoses your *specific* wrong choice + Socratic nudge.
3. **Adaptive Boss** — rewrites boss questions to target what you missed.
4. **Socratic Hint** — the Hint power-up gives a guiding question, never the answer.
5. **Smart Grading** — free-text answers judged for synonyms/typos.
6. **Personalized Debrief** — a report card + your recommended next topic.

Turn off the key and the three built-in quests, mastery mode, and spaced review all still work — the AI
is additive, never load-bearing. That's the honest, defensible story.
