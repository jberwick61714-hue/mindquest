// MindQuest server — serves the game and (when credentials are available) powers the
// AI tutor: quest generation, free-text grading, misconception coaching, Socratic hints,
// an adaptive boss, and a personalized debrief. All AI endpoints degrade gracefully:
// with no credentials the three built-in quests stay fully playable.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

// Optionally load a local .env (Node 20.12+ built-in — no dependency needed).
// Lets anyone enable AI by dropping ANTHROPIC_API_KEY in a .env file; a no-op if absent.
try { process.loadEnvFile(); } catch { /* no .env file — that's fine */ }

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, "public");
const PORT = process.env.PORT || 4173;
const MODEL = "claude-opus-4-8";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

// --- Claude client (credentials resolve from ANTHROPIC_API_KEY or an `ant auth login` profile) ---
let client = null;
let aiAvailable = false;

async function initClaude() {
  try {
    client = new Anthropic();
    // Cheap free probe: token counting verifies credentials without billing.
    await client.messages.countTokens({
      model: MODEL,
      messages: [{ role: "user", content: "ping" }],
    });
    aiAvailable = true;
    console.log("✅ Claude connected — AI tutor enabled (forge, coach, hints, adaptive boss)");
  } catch (err) {
    aiAvailable = false;
    console.log(
      "ℹ️  Claude not available (" +
        (err?.status || err?.message || "no credentials") +
        ") — running in demo mode with built-in quests"
    );
  }
}

// ---------- schemas ----------
// One reusable question schema, shared by quest generation and the adaptive boss.
const QUESTION_SCHEMA = {
  type: "object",
  properties: {
    type: { type: "string", enum: ["mc", "text"] },
    q: { type: "string", description: "The question text" },
    choices: {
      type: "array",
      items: { type: "string" },
      description: "For mc questions: exactly 4 choices. For text questions: empty array.",
    },
    answer: { type: "integer", description: "For mc: index 0-3 of the correct choice. For text: 0." },
    answers: {
      type: "array",
      items: { type: "string" },
      description: "For text questions: accepted answers, lowercase. For mc: empty array.",
    },
    whyWrong: {
      type: "array",
      items: { type: "string" },
      description:
        "For mc questions: one short sentence per choice explaining the misconception behind picking it " +
        "(empty string for the correct choice). Same length as choices. For text: empty array.",
    },
    hint: { type: "string", description: "A helpful hint that doesn't give it away" },
    explain: { type: "string", description: "One-sentence explanation that teaches, not just restates" },
  },
  required: ["type", "q", "choices", "answer", "answers", "whyWrong", "hint", "explain"],
  additionalProperties: false,
};

const QUEST_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: "Epic quest title riffing on the topic" },
    emoji: { type: "string", description: "One emoji representing the topic" },
    tagline: { type: "string", description: "One punchy sentence selling the quest" },
    bossName: { type: "string", description: "Fun villain name themed to the topic" },
    bossEmoji: { type: "string" },
    levels: {
      type: "array",
      description: "Exactly 3 levels of escalating difficulty, 4 questions each",
      items: {
        type: "object",
        properties: {
          name: { type: "string", description: "Level name with a rank vibe" },
          questions: { type: "array", items: QUESTION_SCHEMA },
        },
        required: ["name", "questions"],
        additionalProperties: false,
      },
    },
    boss: {
      type: "object",
      description: "Boss battle: exactly 5 hard questions",
      properties: { questions: { type: "array", items: QUESTION_SCHEMA } },
      required: ["questions"],
      additionalProperties: false,
    },
  },
  required: ["title", "emoji", "tagline", "bossName", "bossEmoji", "levels", "boss"],
  additionalProperties: false,
};

const QUESTION_RULES =
  "Each question is 'mc' (multiple-choice, EXACTLY 4 choices, `answer` = index 0-3 of the correct one) " +
  "or 'text' (free-text, `choices` empty, `answers` = lowercase accepted answers). For every 'mc' question, " +
  "`whyWrong` has one entry per choice: a short sentence naming the misconception behind picking that wrong " +
  "choice (use an empty string for the correct choice). For 'text' questions `whyWrong` is empty. " +
  "Distractors must be plausible, not silly. Every fact must be correct. Explanations teach something.";

// ---------- sanitizers (make any AI response un-crashable) ----------
function sanitizeQuestion(q) {
  if (!q || typeof q.q !== "string" || !q.q.trim()) return null;
  const out = { q: q.q, hint: String(q.hint || "Think it through."), explain: String(q.explain || "") };
  if (q.type === "text") {
    const answers = Array.isArray(q.answers) ? q.answers.map((a) => String(a).toLowerCase()).filter(Boolean) : [];
    if (answers.length === 0) return null;
    return { ...out, type: "text", choices: [], answer: 0, answers, whyWrong: [] };
  }
  // default to mc
  if (!Array.isArray(q.choices) || q.choices.length !== 4) return null;
  const choices = q.choices.map((c) => String(c));
  const answer = Math.min(3, Math.max(0, parseInt(q.answer, 10) || 0));
  let whyWrong = Array.isArray(q.whyWrong) ? q.whyWrong.map((w) => String(w || "")) : [];
  if (whyWrong.length !== 4) whyWrong = ["", "", "", ""];
  return { ...out, type: "mc", choices, answer, answers: [], whyWrong };
}

function sanitizeQuestions(arr) {
  return (Array.isArray(arr) ? arr : []).map(sanitizeQuestion).filter(Boolean);
}

function sanitizeQuest(quest) {
  if (!quest || typeof quest !== "object") throw new Error("empty generation");
  quest.title = String(quest.title || "Untitled Quest");
  quest.emoji = String(quest.emoji || "❓");
  quest.tagline = String(quest.tagline || "A quest awaits.");
  quest.bossName = String(quest.bossName || "The Final Challenge");
  quest.bossEmoji = String(quest.bossEmoji || "👾");
  quest.levels = (Array.isArray(quest.levels) ? quest.levels : [])
    .map((lv) => ({ name: String(lv?.name || "Level"), questions: sanitizeQuestions(lv?.questions) }))
    .filter((lv) => lv.questions.length > 0);
  quest.boss = { questions: sanitizeQuestions(quest.boss?.questions) };
  if (quest.levels.length === 0) throw new Error("generated quest had no valid questions");
  if (quest.boss.questions.length === 0) {
    // Guarantee a boss exists by borrowing the hardest (last) level's questions.
    quest.boss.questions = quest.levels[quest.levels.length - 1].questions.slice(0, 5);
  }
  return quest;
}

// ---------- one-shot structured JSON call helper ----------
async function jsonCall({ system, user, schema, maxTokens = 800 }) {
  const resp = await client.messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    output_config: { format: { type: "json_schema", schema } },
    system,
    messages: [{ role: "user", content: user }],
  });
  if (resp.stop_reason === "refusal") throw new Error("Request was declined");
  const text = resp.content.find((b) => b.type === "text")?.text ?? "{}";
  return JSON.parse(text);
}

// ---------- AI features ----------
async function generateQuest(topic, notes) {
  const stream = client.messages.stream({
    model: MODEL,
    max_tokens: 16000,
    output_config: { format: { type: "json_schema", schema: QUEST_SCHEMA } },
    system:
      "You are a game designer for MindQuest, a learning RPG. Turn any topic into a fun, accurate quest. " +
      "Rules: EXACTLY 3 levels with EXACTLY 4 questions each, plus a boss battle with EXACTLY 5 questions. " +
      "Difficulty escalates: level 1 beginner-friendly, boss questions genuinely challenging. Mix roughly 3 " +
      "'mc' and 1 'text' question per level. " + QUESTION_RULES + " Keep the tone playful and adventurous.",
    messages: [
      {
        role: "user",
        content:
          `Build a quest for this topic: ${topic}` +
          (notes ? `\n\nBase the questions on this source material where possible:\n${notes}` : ""),
      },
    ],
  });
  const msg = await stream.finalMessage();
  if (msg.stop_reason === "refusal") throw new Error("Request was declined");
  const text = msg.content.find((b) => b.type === "text")?.text ?? "";
  return sanitizeQuest(JSON.parse(text));
}

function gradeAnswer(question, accepted, userAnswer) {
  return jsonCall({
    system:
      "You grade answers in a learning game. Be fair: accept synonyms, misspellings, and equivalent " +
      "phrasings of the expected answer. Reject answers that are wrong or too vague.",
    user: `Question: ${question}\nExpected answer(s): ${accepted.join(", ")}\nPlayer's answer: ${userAnswer}`,
    schema: {
      type: "object",
      properties: {
        correct: { type: "boolean" },
        feedback: { type: "string", description: "One encouraging sentence: why it's right/wrong, phrased for a game" },
      },
      required: ["correct", "feedback"],
      additionalProperties: false,
    },
    maxTokens: 500,
  });
}

// Misconception coach: diagnose the SPECIFIC wrong choice + a Socratic nudge (never states the answer).
function coach({ question, correctAnswer, playerAnswer, explain }) {
  return jsonCall({
    system:
      "You are a patient tutor in a learning game. A player just answered wrong. In ONE short sentence, name " +
      "the specific misconception behind THEIR answer (not a generic explanation). Then give ONE Socratic nudge " +
      "— a guiding question that reframes their thinking — WITHOUT stating the correct answer. Warm and brief.",
    user:
      `Question: ${question}\nCorrect answer: ${correctAnswer}\nPlayer's wrong answer: ${playerAnswer}\n` +
      `Reference explanation (do not just repeat it): ${explain}`,
    schema: {
      type: "object",
      properties: {
        diagnosis: { type: "string", description: "One sentence naming the misconception behind the player's specific answer" },
        nudge: { type: "string", description: "One Socratic guiding question that does NOT reveal the answer" },
      },
      required: ["diagnosis", "nudge"],
      additionalProperties: false,
    },
    maxTokens: 400,
  });
}

// Socratic hint: guide reasoning without revealing the answer.
function socraticHint({ question, choices, correctAnswer }) {
  return jsonCall({
    system:
      "You are a tutor. Give ONE Socratic hint that guides the learner's reasoning toward the answer WITHOUT " +
      "revealing it. One short sentence, phrased as a nudge or guiding question.",
    user:
      `Question: ${question}` +
      (choices && choices.length ? `\nChoices: ${choices.join(" | ")}` : "") +
      `\n(The correct answer, which you must NOT reveal: ${correctAnswer})`,
    schema: {
      type: "object",
      properties: { hint: { type: "string" } },
      required: ["hint"],
      additionalProperties: false,
    },
    maxTokens: 300,
  });
}

// Adaptive boss: regenerate 5 boss questions concentrated on the concepts the learner missed.
async function adaptiveBoss({ topic, missed }) {
  const result = await jsonCall({
    system:
      "You are the game master of a learning RPG boss battle. Write EXACTLY 5 challenging questions. " +
      "Concentrate on the concepts the learner STRUGGLED with; if there are fewer than 3, blend in genuinely " +
      "hard fresh questions on the topic. Mix ~4 'mc' and ~1 'text'. " + QUESTION_RULES,
    user:
      `Topic: ${topic}\nConcepts the learner missed:\n` +
      (missed && missed.length
        ? missed.map((m) => `- ${m.question} (they answered: ${m.playerAnswer}; correct: ${m.correctAnswer})`).join("\n")
        : "(none provided — write 5 hard fresh questions on the topic)"),
    schema: {
      type: "object",
      properties: { questions: { type: "array", items: QUESTION_SCHEMA } },
      required: ["questions"],
      additionalProperties: false,
    },
    maxTokens: 6000,
  });
  const qs = sanitizeQuestions(result.questions).slice(0, 5);
  if (qs.length === 0) throw new Error("no valid boss questions");
  return { questions: qs };
}

// Personalized debrief: report card + a recommended next topic to chase weak spots.
function debrief({ questTitle, results }) {
  return jsonCall({
    system:
      "You are a supportive learning coach. Given a player's performance on a quest, write a short personalized " +
      "report card. Identify 1-2 weak areas (concepts they missed) and recommend ONE specific next topic that " +
      "builds on this quest and targets their gaps. Be warm, specific, and concise.",
    user:
      `Quest: ${questTitle}\nResults:\n` +
      results
        .map((r) => `- ${r.correct ? "✓" : "✗"} ${r.question}${r.correct ? "" : ` (answered: ${r.playerAnswer})`}`)
        .join("\n"),
    schema: {
      type: "object",
      properties: {
        summary: { type: "string", description: "One or two sentences on how they did overall" },
        weakAreas: { type: "array", items: { type: "string" }, description: "1-2 concepts to review" },
        recommendedTopic: { type: "string", description: "A specific next topic to forge a quest on" },
        encouragement: { type: "string" },
      },
      required: ["summary", "weakAreas", "recommendedTopic", "encouragement"],
      additionalProperties: false,
    },
    maxTokens: 700,
  });
}

// ---------- http plumbing ----------
function sendJSON(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (c) => {
      data += c;
      if (data.length > 1_000_000) reject(new Error("body too large"));
    });
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

const clip = (v, n) => String(v == null ? "" : v).slice(0, n);

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  try {
    if (url.pathname === "/api/status") {
      return sendJSON(res, 200, { ai: aiAvailable });
    }

    // All AI endpoints are POST and require credentials.
    if (url.pathname.startsWith("/api/") && req.method === "POST") {
      if (!aiAvailable) return sendJSON(res, 503, { error: "AI not configured" });
      const body = JSON.parse((await readBody(req)) || "{}");

      switch (url.pathname) {
        case "/api/quest": {
          if (!body.topic || typeof body.topic !== "string")
            return sendJSON(res, 400, { error: "topic required" });
          const quest = await generateQuest(clip(body.topic, 200), clip(body.notes, 20000));
          return sendJSON(res, 200, quest);
        }
        case "/api/grade": {
          const result = await gradeAnswer(
            clip(body.question, 2000),
            Array.isArray(body.accepted) ? body.accepted.map((a) => clip(a, 200)) : [],
            clip(body.answer, 500)
          );
          return sendJSON(res, 200, result);
        }
        case "/api/coach": {
          const result = await coach({
            question: clip(body.question, 2000),
            correctAnswer: clip(body.correctAnswer, 500),
            playerAnswer: clip(body.playerAnswer, 500),
            explain: clip(body.explain, 1000),
          });
          return sendJSON(res, 200, result);
        }
        case "/api/hint": {
          const result = await socraticHint({
            question: clip(body.question, 2000),
            choices: Array.isArray(body.choices) ? body.choices.map((c) => clip(c, 300)) : [],
            correctAnswer: clip(body.correctAnswer, 500),
          });
          return sendJSON(res, 200, result);
        }
        case "/api/boss": {
          const missed = Array.isArray(body.missed)
            ? body.missed.slice(0, 12).map((m) => ({
                question: clip(m.question, 500),
                playerAnswer: clip(m.playerAnswer, 300),
                correctAnswer: clip(m.correctAnswer, 300),
              }))
            : [];
          const result = await adaptiveBoss({ topic: clip(body.topic, 200), missed });
          return sendJSON(res, 200, result);
        }
        case "/api/debrief": {
          const results = Array.isArray(body.results)
            ? body.results.slice(0, 30).map((r) => ({
                question: clip(r.question, 500),
                correct: !!r.correct,
                playerAnswer: clip(r.playerAnswer, 300),
              }))
            : [];
          const result = await debrief({ questTitle: clip(body.questTitle, 200), results });
          return sendJSON(res, 200, result);
        }
        default:
          return sendJSON(res, 404, { error: "unknown endpoint" });
      }
    }

    // Static files
    let filePath = url.pathname === "/" ? "/index.html" : url.pathname;
    filePath = path.normalize(filePath).replace(/^(\.\.[/\\])+/, "");
    const full = path.join(PUBLIC_DIR, filePath);
    if (!full.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      return res.end("Forbidden");
    }
    fs.readFile(full, (err, data) => {
      if (err) {
        res.writeHead(404);
        return res.end("Not found");
      }
      res.writeHead(200, { "Content-Type": MIME[path.extname(full)] || "application/octet-stream" });
      res.end(data);
    });
  } catch (err) {
    console.error(err);
    sendJSON(res, 500, { error: err.message || "server error" });
  }
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`⚠️  Port ${PORT} is already in use. Start on another port with:  PORT=4174 npm start`);
  } else {
    console.error("Server error:", err);
  }
  process.exit(1);
});

server.listen(PORT, () => {
  console.log(`🎮 MindQuest running at http://localhost:${PORT}`);
  initClaude();
});
