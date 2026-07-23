/* ===== MindQuest game engine ===== */

// ---------- persistent state ----------
const store = {
  get xp() { return +localStorage.getItem("mq_xp") || 0; },
  set xp(v) { localStorage.setItem("mq_xp", v); },
  get coins() { return localStorage.getItem("mq_coins") == null ? 40 : +localStorage.getItem("mq_coins"); },
  set coins(v) { localStorage.setItem("mq_coins", v); },
  get done() { return JSON.parse(localStorage.getItem("mq_done") || "[]"); },
  set done(v) { localStorage.setItem("mq_done", JSON.stringify(v)); },
  get forged() { return JSON.parse(localStorage.getItem("mq_forged") || "[]"); },
  set forged(v) { localStorage.setItem("mq_forged", JSON.stringify(v)); },
};
const playerLevel = (xp) => Math.floor(Math.sqrt(xp / 50)) + 1;

// ---------- game session state ----------
const G = {
  quest: null, mode: "level", levelIdx: 0, qIdx: 0,
  hearts: 3, streak: 0, sessionXp: 0, correct: 0, answered: 0,
  bossHp: 100, bossQueue: [], usedHint: false, usedFifty: false,
  locked: false, aiAvailable: false,
};

// ---------- helpers ----------
const $ = (id) => document.getElementById(id);
const show = (id) => {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $(id).classList.add("active");
};
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const norm = (s) => s.toLowerCase().trim().replace(/[.,!?'"’]/g, "").replace(/\s+/g, " ");

// ---------- sound (WebAudio bleeps) ----------
let audioCtx;
function beep(freqs, dur = 0.09, type = "square", gain = 0.06) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    freqs.forEach((f, i) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(gain, audioCtx.currentTime + i * dur);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (i + 1) * dur);
      o.connect(g).connect(audioCtx.destination);
      o.start(audioCtx.currentTime + i * dur); o.stop(audioCtx.currentTime + (i + 1) * dur);
    });
  } catch { /* audio blocked — no big deal */ }
}
const sfx = {
  correct: () => beep([523, 659, 784]),
  wrong: () => beep([196, 147], 0.16, "sawtooth", 0.05),
  levelUp: () => beep([523, 659, 784, 1047], 0.11),
  bossHit: () => beep([880, 660, 440], 0.06, "triangle", 0.07),
  victory: () => beep([523, 659, 784, 1047, 784, 1047, 1319], 0.1),
  click: () => beep([440], 0.05, "sine", 0.04),
};

// ---------- FX ----------
function floatXP(text, x, y) {
  const el = document.createElement("div");
  el.className = "float-xp"; el.textContent = text;
  el.style.left = (x ?? window.innerWidth / 2) + "px";
  el.style.top = (y ?? window.innerHeight / 2) + "px";
  $("fx-layer").appendChild(el);
  setTimeout(() => el.remove(), 1200);
}
function confetti() {
  const colors = ["#ffcf4d", "#4ade80", "#a78bfa", "#55e0ff", "#fb6b6b", "#ff9d42"];
  for (let i = 0; i < 90; i++) {
    const el = document.createElement("div");
    el.className = "confetti";
    el.style.left = Math.random() * 100 + "vw";
    el.style.background = colors[i % colors.length];
    el.style.animationDuration = 1.6 + Math.random() * 1.8 + "s";
    el.style.animationDelay = Math.random() * 0.6 + "s";
    $("fx-layer").appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }
}

// ---------- home screen ----------
function allQuests() { return [...BUILTIN_QUESTS, ...store.forged]; }

function renderHome() {
  $("home-xp").textContent = store.xp;
  $("home-level").textContent = playerLevel(store.xp);
  $("home-quests").textContent = store.done.length;

  const list = $("quest-list");
  list.innerHTML = "";
  allQuests().forEach((q) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "quest-card";
    card.innerHTML = `
      ${store.done.includes(q.id) ? '<span class="done-badge">✔ CLEARED</span>' : q.forged ? '<span class="forged-badge">⚒️ FORGED</span>' : ""}
      <div class="q-emoji">${q.emoji}</div>
      <h3>${q.title}</h3>
      <p>${q.tagline}</p>`;
    card.onclick = () => { sfx.click(); startQuest(q); };
    list.appendChild(card);
  });
  show("screen-home");
}

// ---------- quest flow ----------
function startQuest(quest) {
  G.quest = quest; G.levelIdx = 0; G.sessionXp = 0; G.correct = 0; G.answered = 0;
  levelIntro();
}

function levelIntro() {
  const q = G.quest;
  $("intro-emoji").textContent = q.emoji;
  $("intro-title").textContent = q.levels[G.levelIdx].name;
  $("intro-sub").textContent = `${q.title} — answer ${q.levels[G.levelIdx].questions.length} questions. 3 hearts. Don't lose them all!`;
  $("intro-go").textContent = "Let's go! →";
  $("intro-go").onclick = () => { sfx.click(); startLevel(); };
  show("screen-intro");
}

function bossIntro() {
  const q = G.quest;
  $("intro-emoji").textContent = q.bossEmoji;
  $("intro-title").textContent = `BOSS BATTLE: ${q.bossName}`;
  $("intro-sub").textContent = "Correct answers deal damage. Wrong answers cost you a heart. Streaks land CRITICAL HITS. Take it down!";
  $("intro-go").textContent = "⚔️ FIGHT!";
  $("intro-go").onclick = () => { sfx.click(); startBoss(); };
  show("screen-intro");
}

function startLevel() {
  G.mode = "level"; G.qIdx = 0; G.hearts = 3; G.streak = 0;
  $("boss-bar").classList.add("hidden");
  show("screen-play");
  renderQuestion();
}

function startBoss() {
  G.mode = "boss"; G.qIdx = 0; G.hearts = 3; G.streak = 0; G.bossHp = 100;
  G.bossQueue = shuffle(G.quest.boss.questions);
  $("boss-bar").classList.remove("hidden");
  $("boss-emoji").textContent = G.quest.bossEmoji;
  $("boss-name").textContent = G.quest.bossName;
  $("boss-hp").style.width = "100%";
  show("screen-play");
  renderQuestion();
}

function currentQuestion() {
  if (G.mode === "boss") {
    if (G.qIdx >= G.bossQueue.length) { G.bossQueue = shuffle(G.quest.boss.questions); G.qIdx = 0; }
    return G.bossQueue[G.qIdx];
  }
  return G.quest.levels[G.levelIdx].questions[G.qIdx];
}

// ---------- rendering ----------
function renderHUD() {
  $("hud-hearts").textContent = "❤️".repeat(G.hearts) + "🖤".repeat(3 - G.hearts);
  $("hud-coins").textContent = store.coins;
  $("hud-xp").textContent = G.sessionXp;
  const st = $("hud-streak");
  if (G.streak >= 2) { st.classList.remove("hidden"); st.textContent = `🔥${G.streak}`; }
  else st.classList.add("hidden");
  const total = G.mode === "boss" ? 1 : G.quest.levels[G.levelIdx].questions.length;
  $("hud-progress").style.width = G.mode === "boss"
    ? (100 - G.bossHp) + "%"
    : (G.qIdx / total) * 100 + "%";
}

function renderQuestion() {
  const q = currentQuestion();
  G.usedHint = false; G.usedFifty = false; G.locked = false;
  renderHUD();
  window.scrollTo({ top: 0 });

  $("feedback").classList.add("hidden");
  $("question-card").classList.remove("hidden");
  $("q-hint").classList.add("hidden");
  $("q-counter").textContent = G.mode === "boss"
    ? `⚔️ Boss battle — ${G.quest.bossName}`
    : `Question ${G.qIdx + 1} of ${G.quest.levels[G.levelIdx].questions.length}`;
  $("q-text").textContent = q.q;

  const choicesEl = $("q-choices");
  choicesEl.innerHTML = "";
  if (q.type === "mc") {
    $("q-textinput").classList.add("hidden");
    choicesEl.classList.remove("hidden");
    q.choices.forEach((c, i) => {
      const b = document.createElement("button");
      b.className = "choice";
      b.innerHTML = `<span class="key">${i + 1}</span><span>${escapeHtml(c)}</span>`;
      b.onclick = () => answerMC(i, b);
      choicesEl.appendChild(b);
    });
  } else {
    choicesEl.classList.add("hidden");
    $("q-textinput").classList.remove("hidden");
    $("q-input").value = "";
    $("q-input").focus();
  }
  $("pw-hint").disabled = store.coins < 15;
  $("pw-fifty").disabled = q.type !== "mc" || store.coins < 20;
}

function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// ---------- answering ----------
function answerMC(i, btn) {
  if (G.locked) return;
  G.locked = true;
  const q = currentQuestion();
  const buttons = [...$("q-choices").children];
  buttons.forEach((b) => (b.disabled = true));
  const good = i === q.answer;
  buttons[q.answer].classList.add("correct");
  if (!good) btn.classList.add("wrong");
  resolveAnswer(good, q);
}

async function answerText() {
  if (G.locked) return;
  const q = currentQuestion();
  const val = $("q-input").value;
  if (!val.trim()) return;
  G.locked = true;
  $("q-submit").disabled = true;

  let good = q.answers.some((a) => norm(a) === norm(val));
  let aiFeedback = null;
  if (!good && G.aiAvailable) {
    // Not an exact match — let Claude judge synonyms/misspellings.
    $("q-submit").textContent = "Judging…";
    try {
      const r = await fetch("/api/grade", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q.q, accepted: q.answers, answer: val }),
      });
      if (r.ok) { const j = await r.json(); good = j.correct; aiFeedback = j.feedback; }
    } catch { /* fall back to strict grading */ }
  }
  $("q-submit").textContent = "Attack! ⚡";
  $("q-submit").disabled = false;
  resolveAnswer(good, q, aiFeedback);
}

function resolveAnswer(good, q, aiFeedback) {
  G.answered++;
  const fb = $("feedback");
  fb.classList.remove("hidden", "good", "bad");

  if (good) {
    G.correct++; G.streak++;
    const mult = G.streak >= 5 ? 3 : G.streak >= 3 ? 2 : 1;
    const gained = 10 * mult;
    G.sessionXp += gained;
    store.coins = store.coins + 5;
    sfx.correct();
    floatXP(`+${gained} XP${mult > 1 ? ` ×${mult}!` : ""}`);

    if (G.mode === "boss") {
      const crit = G.streak >= 3;
      const dmg = crit ? 35 : 25;
      G.bossHp = Math.max(0, G.bossHp - dmg);
      $("boss-hp").style.width = G.bossHp + "%";
      $("boss-emoji").classList.remove("hit"); void $("boss-emoji").offsetWidth;
      $("boss-emoji").classList.add("hit");
      sfx.bossHit();
      fb.classList.add("good");
      $("fb-title").textContent = crit ? `💥 CRITICAL HIT! −${dmg} HP` : `⚔️ Direct hit! −${dmg} HP`;
    } else {
      fb.classList.add("good");
      $("fb-title").textContent = pick(["✅ Correct!", "🎯 Nailed it!", "⚡ Superb!", "🧠 Big brain move!"]);
    }
  } else {
    G.streak = 0; G.hearts--;
    sfx.wrong();
    $("question-card").classList.add("shake");
    setTimeout(() => $("question-card").classList.remove("shake"), 450);
    fb.classList.add("bad");
    $("fb-title").textContent = G.mode === "boss"
      ? `💢 ${G.quest.bossName} strikes back! −1 ❤️`
      : pick(["❌ Ouch! −1 ❤️", "💔 Not quite! −1 ❤️", "🫠 So close! −1 ❤️"]);
  }

  const correctText = q.type === "mc" ? q.choices[q.answer] : q.answers[0];
  $("fb-explain").textContent =
    (good ? "" : `The answer was “${correctText}”. `) + (aiFeedback ? aiFeedback + " " : "") + q.explain;
  renderHUD();
  // Keep the boss bar / HUD visible while surfacing the feedback panel.
  window.scrollTo({ top: 0, behavior: "smooth" });
  $("fb-next").focus({ preventScroll: true });
}

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

// ---------- advancing ----------
function nextStep() {
  sfx.click();
  if (G.hearts <= 0) return showDefeat();

  if (G.mode === "boss") {
    if (G.bossHp <= 0) return showVictory();
    G.qIdx++;
    return renderQuestion();
  }

  G.qIdx++;
  const level = G.quest.levels[G.levelIdx];
  if (G.qIdx < level.questions.length) return renderQuestion();

  // Level cleared
  sfx.levelUp();
  G.levelIdx++;
  if (G.levelIdx < G.quest.levels.length) {
    showResult({
      emoji: "🌟", title: "Level cleared!",
      sub: `${level.name} complete. The path grows harder…`,
      nextLabel: "Next level →", onNext: levelIntro,
    });
  } else {
    showResult({
      emoji: G.quest.bossEmoji, title: "The boss awaits…",
      sub: `You've cleared all levels of ${G.quest.title}. Now face ${G.quest.bossName}!`,
      nextLabel: "⚔️ Enter boss battle", onNext: bossIntro,
    });
  }
}

function showResult({ emoji, title, sub, nextLabel, onNext, stats }) {
  $("result-emoji").textContent = emoji;
  $("result-title").textContent = title;
  $("result-sub").textContent = sub;
  const s = $("result-stats");
  s.innerHTML = "";
  (stats || [
    { v: G.sessionXp, l: "XP earned" },
    { v: `${G.correct}/${G.answered}`, l: "Accuracy" },
    { v: G.streak >= 2 ? `🔥${G.streak}` : "—", l: "Streak" },
  ]).forEach(({ v, l }) => {
    const d = document.createElement("div");
    d.className = "rs"; d.innerHTML = `<b>${v}</b><span>${l}</span>`;
    s.appendChild(d);
  });
  $("result-next").textContent = nextLabel;
  $("result-next").onclick = () => { sfx.click(); onNext(); };
  show("screen-result");
}

function showDefeat() {
  const inBoss = G.mode === "boss";
  showResult({
    emoji: "💀",
    title: inBoss ? `${G.quest.bossName} wins… this time.` : "Out of hearts!",
    sub: "Every defeat teaches something. Read the explanations and come back stronger!",
    nextLabel: inBoss ? "⚔️ Rematch" : "↻ Retry level",
    onNext: inBoss ? bossIntro : levelIntro,
  });
}

function showVictory() {
  sfx.victory();
  confetti();
  const bonus = 100;
  G.sessionXp += bonus;
  store.xp = store.xp + G.sessionXp;
  store.coins = store.coins + 25;
  if (!store.done.includes(G.quest.id)) store.done = [...store.done, G.quest.id];
  showResult({
    emoji: "👑",
    title: `${G.quest.bossName} defeated!`,
    sub: `You conquered ${G.quest.title}! +${bonus} XP victory bonus, +25 🪙`,
    nextLabel: "🏠 Back to the map",
    onNext: renderHome,
    stats: [
      { v: G.sessionXp, l: "Total XP" },
      { v: `${G.correct}/${G.answered}`, l: "Accuracy" },
      { v: playerLevel(store.xp), l: "Hero level" },
    ],
  });
}

// ---------- power-ups ----------
$("pw-hint").onclick = () => {
  if (G.locked || G.usedHint || store.coins < 15) return;
  store.coins = store.coins - 15; G.usedHint = true;
  sfx.click();
  $("q-hint").textContent = "💡 " + currentQuestion().hint;
  $("q-hint").classList.remove("hidden");
  $("pw-hint").disabled = true;
  renderHUD();
};

$("pw-fifty").onclick = () => {
  const q = currentQuestion();
  if (G.locked || G.usedFifty || q.type !== "mc" || store.coins < 20) return;
  store.coins = store.coins - 20; G.usedFifty = true;
  sfx.click();
  const wrong = shuffle(q.choices.map((_, i) => i).filter((i) => i !== q.answer)).slice(0, 2);
  [...$("q-choices").children].forEach((b, i) => { if (wrong.includes(i)) b.classList.add("dimmed"); });
  $("pw-fifty").disabled = true;
  renderHUD();
};

// ---------- forge (AI quest generation) ----------
const FORGE_MSGS = [
  "⚒️ Consulting the ancient tomes…",
  "🐲 Breeding a suitable boss…",
  "🧪 Balancing difficulty potions…",
  "🗺️ Drawing the quest map…",
  "✨ Enchanting the questions…",
];
let forgeTimer = null;

$("forge-btn").onclick = async () => {
  const topic = $("forge-topic").value.trim();
  const status = $("forge-status");
  if (!topic) { status.textContent = "Type a topic first, adventurer!"; status.className = "forge-status err"; return; }

  $("forge-btn").disabled = true;
  status.className = "forge-status busy";
  let i = 0;
  status.textContent = FORGE_MSGS[0];
  forgeTimer = setInterval(() => { status.textContent = FORGE_MSGS[++i % FORGE_MSGS.length]; }, 2500);

  try {
    const r = await fetch("/api/quest", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic, notes: $("forge-notes").value.trim() }),
    });
    if (!r.ok) throw new Error((await r.json()).error || "forge failed");
    const quest = await r.json();
    quest.id = "forged-" + Date.now();
    quest.forged = true;
    store.forged = [...store.forged, quest];
    status.textContent = "";
    sfx.levelUp();
    startQuest(quest);
  } catch (e) {
    status.textContent = "⚠️ The forge sputtered: " + e.message;
    status.className = "forge-status err";
  } finally {
    clearInterval(forgeTimer);
    $("forge-btn").disabled = false;
  }
};

// ---------- wiring ----------
$("fb-next").onclick = nextStep;
$("q-submit").onclick = answerText;
$("q-input").addEventListener("keydown", (e) => { if (e.key === "Enter") answerText(); });
$("intro-quit").onclick = renderHome;
$("result-home").onclick = renderHome;

document.addEventListener("keydown", (e) => {
  if (!$("screen-play").classList.contains("active")) return;
  if (!$("feedback").classList.contains("hidden")) {
    if (e.key === "Enter") nextStep();
    return;
  }
  const q = currentQuestion();
  if (q && q.type === "mc" && ["1", "2", "3", "4"].includes(e.key)) {
    const btn = $("q-choices").children[+e.key - 1];
    if (btn && !btn.classList.contains("dimmed") && !btn.disabled) btn.click();
  }
});

// ---------- boot ----------
(async function init() {
  renderHome();
  try {
    const r = await fetch("/api/status");
    const { ai } = await r.json();
    G.aiAvailable = ai;
    if (!ai) {
      $("forge-desc").textContent =
        "⚠️ The AI forge is offline right now — but the three built-in quests below are fully playable. To forge quests on any topic, add an Anthropic API key (see the README) and restart the server.";
      $("forge-btn").disabled = true;
      $("forge-topic").disabled = true;
    }
  } catch { /* server not reachable for status — leave defaults */ }
})();
