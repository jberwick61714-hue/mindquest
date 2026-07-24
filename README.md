# 🗡️ MindQuest — Learning is the Adventure

**An educational game that turns any topic into an RPG quest — with an AI tutor that teaches you *inside*
the loop, not just quizzes you.** Levels, hearts, XP, streak combos, power-ups, and boss battles keep
learners engaged; genuine learning-science mechanics make what they learn actually stick.

## ▶️ [**Play it now — zero setup**](https://jberwick61714-hue.github.io/mindquest/) 🎮

**No install, no account, no key** — just click and play the full game: three quests, mastery mode,
misconception feedback, and spaced repetition, right in your browser. *(The live AI tutor — quest-forging,
coaching, adaptive boss — runs when you host it with a key; see below.)*

> 🎮 **Plays instantly with zero setup.** Three full quests are built in and need no account, no key,
> and no internet. The AI features are an optional bonus that layer on when a key is present.

---

## ▶️ Run it (30 seconds)

Requires [Node.js](https://nodejs.org) 20.12 or newer.

```bash
npm install
npm start
```

Then open **http://localhost:4173** and play. *(Port in use? `PORT=4174 npm start`.)*

---

## 🧠 Why it actually teaches (not just tests)

Most quiz apps check a box and move on. MindQuest is built on evidence-based learning science:

- **Mastery, not "passing."** Miss a question and it comes back — penalty-free — and the level only
  clears once you've answered *every* question correctly. Errors become corrective retrieval, not a
  silent heart loss.
- **Misconception feedback.** When you pick a wrong multiple-choice answer, it addresses *why that
  specific choice* is wrong — the highest-value teaching moment in any question.
- **Spaced repetition.** Every question you miss is scheduled with a Leitner system and resurfaced in a
  **🧠 Daily Review** deck days later — retrieval-after-delay is the best-evidenced driver of durable memory.
- **Elaborative feedback on every answer**, right or wrong, so mistakes teach instead of just costing points.

---

## 🤖 The AI tutor (6 live features, powered by Claude)

With an Anthropic API key, AI lives *inside* the learning loop — it reacts to how you're doing:

1. **⚒️ Forge a Quest** — type any topic (or paste your lecture notes) and Claude `claude-opus-4-8`
   generates a complete, balanced quest — 3 levels, 17 questions, hints, explanations, and a themed boss —
   as validated JSON via [structured outputs](https://platform.claude.com).
2. **🔍 Misconception Coach** — get an answer wrong and Claude diagnoses the *reasoning error* behind
   your specific choice, then gives a Socratic nudge that guides without revealing the answer.
3. **👾 Adaptive Boss** — the boss regenerates its questions to target the exact concepts you struggled
   with. It literally studies your weaknesses.
4. **💡 Socratic Hint** — the Hint power-up consults Claude for a guiding question instead of dispensing
   static text.
5. **✅ Smart Grading** — free-text answers that don't match exactly are judged by Claude, so synonyms
   and misspellings still get fair credit.
6. **🧠 Personalized Debrief** — finish a quest and Claude reviews your whole session: a report card,
   your weak areas, and a recommended next topic you can forge in one click.

**Enable it:**

```bash
cp .env.example .env      # then paste your key into .env
npm start
```

Get a key at [console.anthropic.com](https://console.anthropic.com). Your key lives in `.env`, which is
gitignored. **If no key is present, the game degrades gracefully** — the three built-in quests, mastery
mode, misconception feedback, and spaced review all still work; only the AI-generated features go quiet,
with a clear notice. The AI is additive, never load-bearing.

---

## 🎯 The game layer

- **3 levels of escalating difficulty** per quest, then a **boss battle** with a live HP bar, damage, and
  critical hits on streaks
- **XP with streak multipliers** (×2 at a 3-streak, ×3 at 5), 🪙 coins, and power-ups (💡 Hint, ✂️ 50/50)
- **Hero level, XP, coins, cleared quests, and spaced-review schedule persist** between sessions
- Full **keyboard support**, WebAudio sound effects (mutable), floating XP, and confetti victories
- **Accessible:** ARIA live regions, `role=progressbar`, `prefers-reduced-motion`, visible focus rings

---

## 🧱 Tech & design

- **Zero-framework frontend** — vanilla HTML/CSS/JS, WebAudio, `localStorage` saves, no build step
- **Node.js built-in `http` server** — a single runtime dependency (`@anthropic-ai/sdk`)
- **Claude API** with JSON-schema **structured outputs** everywhere the AI returns data, plus a
  server-side sanitizer so a malformed AI response can never crash the client
- **Graceful degradation by design** — the core game never depends on the network

```
mindquest/
├── server.js          # http server + 7 endpoints (status, quest, grade, coach, hint, boss, debrief)
├── public/
│   ├── index.html     # game shell
│   ├── style.css      # arcade RPG styling (light/dark-agnostic, reduced-motion aware)
│   ├── game.js        # engine: state, scoring, mastery redemption, spaced repetition, AI tutor loop
│   └── quests.js      # the 3 built-in quest packs
├── DEMO.md            # 2-minute pitch script + runbook
└── .env.example       # optional AI config
```

Built for a hackathon — designed so a judge can open it and play in seconds, every time.
