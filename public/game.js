/* ===== MindQuest game engine =====
 * Core loop is 100% offline. AI features (misconception coach, adaptive boss,
 * Socratic hints, debrief) layer on when G.aiAvailable and always degrade cleanly.
 */

// ---------- boot-safe localStorage (never white-screen in private/locked-down browsers) ----------
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage unavailable — run in-memory */ } },
};

// ---------- persistent state ----------
const store = {
  get xp() { return +ls.get("mq_xp") || 0; },
  set xp(v) { ls.set("mq_xp", v); },
  get coins() { return ls.get("mq_coins") == null ? 40 : +ls.get("mq_coins"); },
  set coins(v) { ls.set("mq_coins", v); },
  get done() { try { return JSON.parse(ls.get("mq_done") || "[]"); } catch { return []; } },
  set done(v) { ls.set("mq_done", JSON.stringify(v)); },
  get forged() { try { return JSON.parse(ls.get("mq_forged") || "[]"); } catch { return []; } },
  set forged(v) { ls.set("mq_forged", JSON.stringify(v)); },
  // Leitner spaced-repetition memory: { [qid]: {box, lastSeen, seen, correct, wrong} }
  get mastery() { try { return JSON.parse(ls.get("mq_mastery") || "{}"); } catch { return {}; } },
  set mastery(v) { ls.set("mq_mastery", JSON.stringify(v)); },
  get muted() { return ls.get("mq_muted") === "1"; },
  set muted(v) { ls.set("mq_muted", v ? "1" : "0"); },
};
const playerLevel = (xp) => Math.floor(Math.sqrt(xp / 50)) + 1;

// ---------- game session state ----------
const G = {
  quest: null, mode: "level", levelIdx: 0, qIdx: 0,
  hearts: 3, streak: 0, sessionXp: 0, correct: 0, answered: 0,
  bossHp: 100, bossQueue: [], usedHint: false, usedFifty: false,
  locked: false, aiAvailable: false,
  queue: [], levelTotal: 0, isRedeem: false, lastGood: false,
  missed: [], results: [], bossPrep: null, bossAdapted: false,
  answerSeq: 0, resultSeq: 0, // guard async coach/debrief against stale renders
};

// ---------- helpers ----------
const $ = (id) => document.getElementById(id);
const show = (id) => {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $(id).classList.add("active");
};
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const norm = (s) => s.toLowerCase().trim().replace(/[.,!?'"’]/g, "").replace(/\s+/g, " ");
const escapeHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const reducedMotion = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };

// stable id for a question from its text — survives quest edits + works for forged quests
function hashStr(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); }
const qid = (q) => "q" + hashStr(q.q);

// ---------- spaced repetition (Leitner) ----------
const LEITNER_DAYS = [0, 1, 3, 7, 16]; // interval per box 1..5
function recordOutcome(q, good) {
  const m = store.mastery, id = qid(q);
  const e = m[id] || { box: 1, lastSeen: 0, seen: 0, correct: 0, wrong: 0 };
  e.seen++;
  if (good) { e.correct++; e.box = Math.min(5, e.box + 1); }
  else { e.wrong++; e.box = 1; }
  e.lastSeen = Date.now();
  m[id] = e; store.mastery = m;
}
function collectAllQuestions() {
  const seen = new Set(), out = [];
  for (const quest of allQuests()) {
    if (quest.review) continue;
    const lists = [...(quest.levels || []).map((l) => l.questions), quest.boss?.questions || []];
    for (const list of lists) for (const q of list || []) { const id = qid(q); if (!seen.has(id)) { seen.add(id); out.push(q); } }
  }
  return out;
}
function dueReviewQuestions() {
  const m = store.mastery, now = Date.now(), day = 864e5;
  const due = [];
  for (const q of collectAllQuestions()) {
    const e = m[qid(q)];
    if (!e) continue;
    const iv = LEITNER_DAYS[Math.min(4, e.box - 1)] * day;
    if (now >= e.lastSeen + iv) due.push(q);
  }
  due.sort((a, b) => (m[qid(a)].box - m[qid(b)].box)); // weakest first
  return due.slice(0, 10);
}

// ---------- sound (WebAudio bleeps) ----------
let audioCtx;
function beep(freqs, dur = 0.09, type = "square", gain = 0.06) {
  if (store.muted) return;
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
  if (reducedMotion()) return;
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

  // Spaced-repetition: a Daily Review card appears when items you missed are due.
  const due = dueReviewQuestions();
  if (due.length) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "quest-card review-card";
    card.innerHTML = `
      <span class="review-badge">🔁 ${due.length} due</span>
      <div class="q-emoji">🧠</div>
      <h3>Daily Review</h3>
      <p>Retrieve the ${due.length} concept${due.length > 1 ? "s" : ""} you've missed before — proven to make learning stick.</p>`;
    card.onclick = () => { sfx.click(); startReview(due); };
    list.appendChild(card);
  }

  allQuests().forEach((q) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "quest-card";
    const badge = store.done.includes(q.id) ? '<span class="done-badge">✔ CLEARED</span>'
      : q.forged ? '<span class="forged-badge">⚒️ FORGED</span>' : "";
    card.innerHTML = `${badge}<div class="q-emoji">${escapeHtml(q.emoji)}</div>
      <h3>${escapeHtml(q.title)}</h3><p>${escapeHtml(q.tagline)}</p>`;
    card.onclick = () => { sfx.click(); startQuest(q); };
    list.appendChild(card);
  });
  show("screen-home");
}

// ---------- quest flow ----------
function startQuest(quest) {
  G.quest = quest; G.levelIdx = 0; G.sessionXp = 0; G.correct = 0; G.answered = 0;
  G.missed = []; G.results = []; G.bossPrep = null; G.bossAdapted = false;
  levelIntro();
}

function startReview(due) {
  startQuest({
    id: "review", review: true, title: "Daily Review", emoji: "🧠",
    tagline: "Sharpen what you nearly forgot.", bossName: "", bossEmoji: "🧠",
    levels: [{ name: "🧠 Daily Review", questions: due }], boss: { questions: [] },
  });
}

function levelIntro() {
  const q = G.quest;
  $("intro-emoji").textContent = q.emoji;
  $("intro-title").textContent = q.levels[G.levelIdx].name;
  const n = q.levels[G.levelIdx].questions.length;
  $("intro-sub").textContent = q.review
    ? `Answer each of these ${n} questions correctly to lock them into memory.`
    : `${q.title} — master ${n} questions. 3 hearts. Miss one and it comes back until you nail it!`;
  $("intro-go").textContent = "Let's go! →";
  $("intro-go").onclick = () => { sfx.click(); startLevel(); };
  show("screen-intro");
}

function bossIntro() {
  const q = G.quest;
  $("intro-emoji").textContent = q.bossEmoji;
  $("intro-title").textContent = `BOSS BATTLE: ${q.bossName}`;
  $("intro-sub").textContent = G.aiAvailable && G.missed.length
    ? "Correct answers deal damage. Streaks land CRITICAL HITS. Beware — the boss has studied the concepts you struggled with…"
    : "Correct answers deal damage. Wrong answers cost you a heart. Streaks land CRITICAL HITS. Take it down!";
  $("intro-go").textContent = "⚔️ FIGHT!";
  $("intro-go").onclick = () => { sfx.click(); startBoss(); };
  show("screen-intro");
}

function startLevel() {
  G.mode = "level"; G.hearts = 3; G.streak = 0;
  const level = G.quest.levels[G.levelIdx];
  G.levelTotal = level.questions.length;
  G.queue = level.questions.map((q) => ({ q, attempts: 0, redeem: false }));
  $("boss-bar").classList.add("hidden");
  show("screen-play");
  renderQuestion();
}

// Fire off the adaptive-boss generation early (while the "boss awaits" screen shows).
function prefetchBoss() {
  G.bossPrep = null;
  if (!G.aiAvailable || G.quest.review || !G.missed.length) return;
  G.bossPrep = fetch("/api/boss", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ topic: G.quest.title, missed: G.missed }),
  }).then((r) => (r.ok ? r.json() : null))
    .then((j) => (j && Array.isArray(j.questions) && j.questions.length ? j.questions : null))
    .catch(() => null);
}

async function startBoss() {
  G.mode = "boss"; G.qIdx = 0; G.hearts = 3; G.streak = 0; G.bossHp = 100;
  $("boss-bar").classList.remove("hidden");
  $("boss-emoji").textContent = G.quest.bossEmoji;
  $("boss-name").textContent = G.quest.bossName;
  $("boss-hp").style.width = "100%";
  show("screen-play");

  let adapted = null;
  if (G.bossPrep) {
    // Brief "sizing you up" beat while the adaptive boss finishes (bounded to 6s).
    $("feedback").classList.add("hidden");
    $("q-hint").classList.add("hidden");
    $("q-choices").innerHTML = "";
    $("q-textinput").classList.add("hidden");
    $("q-counter").textContent = "⚔️ Boss battle";
    $("q-text").textContent = `${G.quest.bossName} studies your every move…`;
    adapted = await Promise.race([G.bossPrep, new Promise((res) => setTimeout(() => res(null), 6000))]);
  }
  G.bossAdapted = !!adapted;
  G.bossQueue = shuffle(adapted || G.quest.boss.questions);
  renderQuestion();
}

function currentQuestion() {
  if (G.mode === "boss") {
    if (G.qIdx >= G.bossQueue.length) { G.bossQueue = shuffle(G.bossQueue); G.qIdx = 0; }
    return G.bossQueue[G.qIdx];
  }
  return G.queue[0] && G.queue[0].q;
}

// ---------- rendering ----------
function renderHUD() {
  $("hud-hearts").textContent = "❤️".repeat(G.hearts) + "🖤".repeat(Math.max(0, 3 - G.hearts));
  $("hud-coins").textContent = store.coins;
  $("hud-xp").textContent = G.sessionXp;
  const st = $("hud-streak");
  if (G.streak >= 2) { st.classList.remove("hidden"); st.textContent = `🔥${G.streak}`; }
  else st.classList.add("hidden");
  const pct = G.mode === "boss"
    ? (100 - G.bossHp)
    : (G.levelTotal ? ((G.levelTotal - G.queue.length) / G.levelTotal) * 100 : 0);
  $("hud-progress").style.width = pct + "%";
  $("hud-progress").setAttribute("aria-valuenow", Math.round(pct));
  $("boss-hp").setAttribute("aria-valuenow", Math.round(G.bossHp));
}

function renderQuestion() {
  G.answerSeq++; // invalidates any in-flight coach fetch from the previous question
  G.isRedeem = G.mode === "level" && G.queue[0] && G.queue[0].redeem;
  const q = currentQuestion();
  if (!q) return; // safety
  G.usedHint = false; G.usedFifty = false; G.locked = false;
  renderHUD();
  window.scrollTo({ top: 0 });

  $("feedback").classList.add("hidden");
  $("fb-coach").classList.add("hidden");
  $("fb-coach").textContent = "";
  $("question-card").classList.remove("hidden");
  $("q-hint").classList.add("hidden");

  $("q-counter").textContent = G.mode === "boss"
    ? (G.bossAdapted ? "⚔️ Boss battle — targeting your weak spots" : `⚔️ Boss battle — ${G.quest.bossName}`)
    : G.isRedeem ? "🔁 Redemption — answer it right to advance (no heart lost)"
      : `Question ${Math.min(G.levelTotal, G.levelTotal - G.queue.length + 1)} of ${G.levelTotal}`;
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

// ---------- answering ----------
function answerMC(i, btn) {
  if (G.locked) return;
  G.locked = true;
  const q = currentQuestion();
  const buttons = [...$("q-choices").children];
  buttons.forEach((b) => (b.disabled = true));
  const good = i === q.answer;
  const correctBtn = buttons[q.answer];
  if (correctBtn) correctBtn.classList.add("correct"); // guard: never crash on off-spec index
  if (!good) btn.classList.add("wrong");
  resolveAnswer(good, q, { playerAnswer: q.choices[i], chosenIndex: i });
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
  resolveAnswer(good, q, { aiFeedback, playerAnswer: val, chosenIndex: -1 });
}

function resolveAnswer(good, q, opts = {}) {
  const { aiFeedback = null, playerAnswer = "", chosenIndex = -1 } = opts;
  G.lastGood = good;
  G.answered++;
  recordOutcome(q, good); // Leitner update on every attempt (retrieval practice)

  // Record for adaptive boss + debrief only on first encounter (not redemption retries)
  const firstEncounter = G.mode === "boss" || !G.isRedeem;
  const correctText = q.type === "mc" ? q.choices[q.answer] : q.answers[0];
  if (firstEncounter) {
    G.results.push({ question: q.q, correct: good, playerAnswer });
    if (!good) G.missed.push({ question: q.q, playerAnswer, correctAnswer: correctText });
  }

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
    G.streak = 0;
    if (!G.isRedeem) G.hearts--; // redemption retries are penalty-free
    sfx.wrong();
    if (!reducedMotion()) {
      $("question-card").classList.add("shake");
      setTimeout(() => $("question-card").classList.remove("shake"), 450);
    }
    fb.classList.add("bad");
    $("fb-title").textContent = G.mode === "boss"
      ? `💢 ${G.quest.bossName} strikes back! −1 ❤️`
      : G.isRedeem ? "🔁 Not yet — try once more"
        : pick(["❌ Ouch! −1 ❤️", "💔 Not quite! −1 ❤️", "🫠 So close! −1 ❤️"]);
    renderCoach(q, playerAnswer, chosenIndex, correctText); // misconception feedback
  }

  $("fb-explain").textContent =
    (good ? "" : `The answer was “${correctText}”. `) + (aiFeedback ? aiFeedback + " " : "") + q.explain;
  renderHUD();
  window.scrollTo({ top: 0, behavior: "smooth" });
  $("fb-next").focus({ preventScroll: true });
}

// Misconception feedback: address the SPECIFIC wrong choice, not just the right answer.
// Offline: authored per-choice note. Online: Claude diagnoses the reasoning error + Socratic nudge.
function renderCoach(q, playerAnswer, chosenIndex, correctText) {
  const coachEl = $("fb-coach");
  const authored = q.type === "mc" && Array.isArray(q.whyWrong) && q.whyWrong[chosenIndex]
    ? q.whyWrong[chosenIndex] : null;
  // Show the authored note instantly (great perceived latency); it stays visible while AI loads.
  if (authored) { coachEl.textContent = "🔍 " + authored; coachEl.classList.remove("hidden"); }
  if (!G.aiAvailable) return;

  const seq = G.answerSeq; // only apply the result if we're still on this question
  if (!authored) { coachEl.textContent = "🔍 Coach is analyzing your answer…"; coachEl.classList.remove("hidden"); }
  const fallback = () => {
    if (seq !== G.answerSeq) return;
    if (authored) coachEl.textContent = "🔍 " + authored;
    else coachEl.classList.add("hidden");
  };
  fetch("/api/coach", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question: q.q, correctAnswer: correctText, playerAnswer, explain: q.explain }),
  }).then((r) => (r.ok ? r.json() : null)).then((c) => {
    if (seq !== G.answerSeq) return; // player already advanced — don't bleed onto the next question
    if (c && c.diagnosis) coachEl.textContent = `🔍 ${c.diagnosis} ${c.nudge || ""}`.trim();
    else fallback();
  }).catch(fallback);
}

// ---------- advancing ----------
function nextStep() {
  sfx.click();
  if (G.hearts <= 0) return showDefeat();

  if (G.mode === "boss") {
    if (G.bossHp <= 0) return showVictory();
    G.qIdx++;
    return renderQuestion();
  }

  // level mode: resolve the head of the working queue based on the last answer
  const entry = G.queue[0];
  G.queue.shift();
  if (!G.lastGood) {
    entry.attempts = (entry.attempts || 0) + 1;
    if (entry.attempts < 2) { entry.redeem = true; G.queue.push(entry); } // one redemption pass, then drop (no soft-lock)
  }
  if (G.queue.length > 0) return renderQuestion();

  // level (or review) cleared
  sfx.levelUp();
  if (G.quest.review) {
    return showResult({
      emoji: "🧠", title: "Review complete!",
      sub: "Nice — you retrieved what you were forgetting. That's how memory sticks.",
      nextLabel: "🏠 Back to the map", onNext: renderHome,
      stats: [
        { v: `${G.correct}/${G.answered}`, l: "Accuracy" },
        { v: store.xp, l: "Total XP" },
        { v: playerLevel(store.xp), l: "Hero level" },
      ],
    });
  }
  const clearedName = G.quest.levels[G.levelIdx].name;
  G.levelIdx++;
  if (G.levelIdx < G.quest.levels.length) {
    showResult({
      emoji: "🌟", title: "Level mastered!",
      sub: `${clearedName} complete — every question answered correctly. The path grows harder…`,
      nextLabel: "Next level →", onNext: levelIntro,
    });
  } else {
    prefetchBoss(); // start adaptive-boss generation now, so it's ready by "FIGHT!"
    showResult({
      emoji: G.quest.bossEmoji, title: "The boss awaits…",
      sub: `You've mastered all levels of ${G.quest.title}. Now face ${G.quest.bossName}!`,
      nextLabel: "⚔️ Enter boss battle", onNext: bossIntro,
    });
  }
}

function showResult({ emoji, title, sub, nextLabel, onNext, stats }) {
  G.resultSeq++; // invalidates any in-flight debrief from a previous result screen
  $("result-emoji").textContent = emoji;
  $("result-title").textContent = title;
  $("result-sub").textContent = sub;
  $("result-extra").classList.add("hidden");
  $("result-extra").innerHTML = "";
  const s = $("result-stats");
  s.innerHTML = "";
  (stats || [
    { v: G.sessionXp, l: "XP earned" },
    { v: `${G.correct}/${G.answered}`, l: "Accuracy" },
    { v: G.streak >= 2 ? `🔥${G.streak}` : "—", l: "Streak" },
  ]).forEach(({ v, l }) => {
    const d = document.createElement("div");
    d.className = "rs"; d.innerHTML = `<b>${escapeHtml(v)}</b><span>${escapeHtml(l)}</span>`;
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
  renderDebrief();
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
  renderDebrief();
}

// Personalized debrief: Claude reviews the whole session and recommends the next topic.
function renderDebrief() {
  if (!G.aiAvailable || G.quest.review || !G.results.length) return;
  const extra = $("result-extra");
  const seq = G.resultSeq; // only apply if still on this result screen
  extra.classList.remove("hidden");
  extra.innerHTML = '<div class="debrief-loading">🧠 Your coach is reviewing your session…</div>';
  fetch("/api/debrief", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ questTitle: G.quest.title, results: G.results }),
  }).then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (seq !== G.resultSeq) return; // navigated away — don't write onto a later screen
    if (!d || !d.summary) { extra.classList.add("hidden"); return; }
    const weak = Array.isArray(d.weakAreas) && d.weakAreas.length
      ? `<p class="weak">📌 Focus next on: ${d.weakAreas.map(escapeHtml).join(", ")}</p>` : "";
    extra.innerHTML =
      `<div class="debrief"><h4>🧠 Coach's Debrief</h4><p>${escapeHtml(d.summary)}</p>${weak}` +
      `<p class="enc">${escapeHtml(d.encouragement || "")}</p>` +
      (d.recommendedTopic
        ? `<button id="forge-next" class="btn btn-primary">⚒️ Forge my next challenge: ${escapeHtml(d.recommendedTopic)}</button>`
        : "") + `</div>`;
    const fn = $("forge-next");
    if (fn) fn.onclick = () => {
      renderHome();
      $("forge-topic").value = d.recommendedTopic;
      $("forge-topic").scrollIntoView({ behavior: "smooth" });
      $("forge-topic").focus();
    };
  }).catch(() => extra.classList.add("hidden"));
}

// ---------- power-ups ----------
$("pw-hint").onclick = async () => {
  if (G.locked || G.usedHint || store.coins < 15) return;
  store.coins = store.coins - 15; G.usedHint = true;
  sfx.click();
  $("pw-hint").disabled = true;
  renderHUD();
  const q = currentQuestion();
  const hintEl = $("q-hint");
  hintEl.classList.remove("hidden");
  const staticHint = "💡 " + (q.hint || "Think it through.");
  if (!G.aiAvailable) { hintEl.textContent = staticHint; return; }
  // AI: a Socratic hint tailored to this question (guides, never reveals)
  const seq = G.answerSeq;
  hintEl.textContent = "💡 Consulting the Oracle…";
  try {
    const correctAnswer = q.type === "mc" ? q.choices[q.answer] : q.answers[0];
    const r = await fetch("/api/hint", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: q.q, choices: q.choices || [], correctAnswer }),
    });
    const j = r.ok ? await r.json() : null;
    if (seq !== G.answerSeq) return; // advanced already — don't overwrite the next question's hint
    hintEl.textContent = j && j.hint ? "💡 " + j.hint : staticHint;
  } catch { if (seq === G.answerSeq) hintEl.textContent = staticHint; }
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
const EXAMPLE_TOPICS = ["Photosynthesis", "The French Revolution", "SQL joins", "Greek mythology", "How neural networks work"];
let forgeTimer = null;

function setForgeProgress(pct) {
  $("forge-progress-fill").style.width = pct + "%";
  $("forge-progress").setAttribute("aria-valuenow", Math.round(pct));
}

$("forge-btn").onclick = async () => {
  const topic = $("forge-topic").value.trim();
  const status = $("forge-status");
  if (!topic) { status.textContent = "Type a topic first, adventurer!"; status.className = "forge-status err"; return; }

  $("forge-btn").disabled = true;
  status.className = "forge-status busy";
  $("forge-progress").classList.remove("hidden");
  const t0 = Date.now();
  // Determinate, honest progress: eases toward 95% and finishes on response (no fake "done").
  forgeTimer = setInterval(() => {
    const s = (Date.now() - t0) / 1000;
    setForgeProgress(95 * (1 - Math.exp(-s / 12)));
    status.textContent = `⚒️ Claude is forging all 17 questions… (${Math.floor(s)}s)`;
  }, 200);

  const ac = new AbortController();
  const timeout = setTimeout(() => ac.abort(), 45000);
  try {
    const r = await fetch("/api/quest", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic, notes: $("forge-notes").value.trim() }),
      signal: ac.signal,
    });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "forge failed");
    const quest = await r.json();
    quest.id = "forged-" + Date.now();
    quest.forged = true;
    store.forged = [...store.forged, quest];
    setForgeProgress(100);
    status.textContent = "✨ Quest forged!";
    sfx.levelUp();
    startQuest(quest);
  } catch (e) {
    status.textContent = e.name === "AbortError"
      ? "⚠️ The forge is taking too long — try a simpler topic or try again."
      : "⚠️ The forge sputtered: " + e.message;
    status.className = "forge-status err";
  } finally {
    clearTimeout(timeout);
    clearInterval(forgeTimer);
    $("forge-btn").disabled = false;
    setTimeout(() => $("forge-progress").classList.add("hidden"), 600);
  }
};

// ---------- wiring ----------
$("fb-next").onclick = nextStep;
$("q-submit").onclick = answerText;
$("q-input").addEventListener("keydown", (e) => { if (e.key === "Enter") answerText(); });
$("intro-quit").onclick = renderHome;
$("result-home").onclick = renderHome;
$("mute-btn").onclick = () => { store.muted = !store.muted; syncMute(); if (!store.muted) sfx.click(); };
function syncMute() { $("mute-btn").textContent = store.muted ? "🔇" : "🔊"; $("mute-btn").setAttribute("aria-label", store.muted ? "Unmute sound" : "Mute sound"); }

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
  syncMute();
  renderHome();

  // Example-topic chips (tap instead of typing on camera; sells "any subject")
  const ex = $("forge-examples");
  if (ex) EXAMPLE_TOPICS.forEach((t) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.textContent = t;
    b.onclick = () => { $("forge-topic").value = t; $("forge-topic").focus(); };
    ex.appendChild(b);
  });

  // Demo deep-links: ?demo tops up coins; ?boss=<questId> jumps straight to a boss fight
  try {
    const params = new URLSearchParams(location.search);
    if (params.has("demo")) store.coins = Math.max(store.coins, 200);
    const bossId = params.get("boss");
    if (bossId) {
      const quest = allQuests().find((qq) => qq.id === bossId);
      if (quest) { startQuest(quest); G.levelIdx = quest.levels.length; bossIntro(); }
    }
  } catch { /* ignore malformed params */ }

  const disableForge = () => {
    $("forge-desc").textContent =
      "✨ You're playing the free demo — all three quests, mastery mode, misconception feedback, and spaced review work fully, right here, with zero setup. The live AI tutor (forge a quest on ANY topic, misconception coaching, and the adaptive boss) needs a running server with an API key — clone the repo and run it locally to unlock it (see the README).";
    $("forge-btn").disabled = true;
    $("forge-topic").disabled = true;
    document.querySelectorAll("#forge-examples .chip").forEach((c) => (c.disabled = true));
  };
  try {
    const r = await fetch("/api/status");
    if (!r.ok) throw new Error("status unavailable");
    const { ai } = await r.json();
    G.aiAvailable = ai;
    if (!ai) disableForge();
  } catch {
    // No server (e.g. static hosting) or status unreachable — run as the offline demo.
    G.aiAvailable = false;
    disableForge();
  }
})();
