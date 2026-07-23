# 🗡️ MindQuest — Learning is the Adventure

**An educational game that turns any topic into an RPG quest.** Instead of boring flashcards, you get
levels, hearts, XP, streak combos, power-ups, and boss battles — so learners stay locked in instead of
zoning out.

> 🎮 **Plays instantly with zero setup.** Three full quests are built in and need no account, no key,
> and no internet. The AI "Forge a Quest" feature is an optional bonus (see below).

---

## ▶️ Run it (30 seconds)

Requires [Node.js](https://nodejs.org) 20.12 or newer.

```bash
npm install
npm start
```

Then open **http://localhost:4173** and play. That's it.

*(Port in use? `PORT=4174 npm start`.)*

---

## 🎯 How it plays

- **Pick a quest** — 3 built in: *Guardians of the Solar System*, *The Code Warrior's Gauntlet* (JavaScript),
  and *Legends of Ancient Rome*
- Fight through **3 levels of escalating difficulty** — 4 questions each, **3 hearts** per level
- Correct answers earn **XP with streak multipliers** (×2 at a 3-streak, ×3 at 5) plus 🪙 coins
- Spend coins on **power-ups**: 💡 Hint and ✂️ 50/50
- Finish with a **boss battle** — correct answers deal damage (streaks land critical hits), wrong answers
  cost hearts, and a live HP bar tracks the fight
- **Every answer teaches** — right or wrong, you get a one-line explanation, so mistakes still stick
- Your **hero level, XP, coins, and cleared quests persist** in the browser between sessions
- Full **keyboard support**, arcade sound effects, floating XP, and confetti victories

---

## 🤖 Optional: AI "Forge a Quest"

With an Anthropic API key, MindQuest unlocks two AI features powered by Claude (`claude-opus-4-8`):

- **⚒️ Forge a Quest** — type *any* topic (or paste your own lecture notes) and Claude generates a
  complete, balanced quest: 3 levels, 17 questions with hints and explanations, and a themed boss — all
  returned as validated JSON via [structured outputs](https://docs.claude.com).
- **Smart grading** — free-text answers that don't match exactly are judged by Claude, so synonyms and
  misspellings still get fair credit.

**To enable it:**

```bash
cp .env.example .env      # then paste your key into .env
npm start
```

Get a key at [console.anthropic.com](https://console.anthropic.com). Your key lives in `.env`, which is
gitignored — it never gets committed. If no key is present, the game simply runs in its always-available
built-in mode and tells the player the forge is offline.

---

## 🧱 Tech

- **Zero-framework frontend** — vanilla HTML/CSS/JS, WebAudio sound effects, `localStorage` saves
- **Node.js built-in `http` server** — a single runtime dependency (`@anthropic-ai/sdk`)
- **Claude API** with JSON-schema **structured outputs** for reliable, correct quest generation
- **Graceful degradation** — the AI layer is entirely optional; the core game never depends on the network

---

## 📁 Structure

```
mindquest/
├── server.js          # Node http server + Claude endpoints (/api/quest, /api/grade, /api/status)
├── public/
│   ├── index.html     # game shell
│   ├── style.css      # arcade RPG styling
│   ├── game.js        # game engine (state, scoring, boss battles, power-ups, forge)
│   └── quests.js      # the 3 built-in quest packs
├── .env.example       # optional AI config template
└── package.json
```

Built for a hackathon — designed so a judge can open it and play in seconds, every time.
