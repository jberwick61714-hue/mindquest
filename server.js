// MindQuest server — serves the game and (when credentials are available)
// generates fresh quests and grades free-text answers with Claude.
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
    console.log("✅ Claude connected — Forge-a-Quest and AI grading enabled");
  } catch (err) {
    aiAvailable = false;
    console.log(
      "ℹ️  Claude not available (" +
        (err?.status || err?.message || "no credentials") +
        ") — running in demo mode with built-in quests"
    );
  }
}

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
          questions: { type: "array", items: { $ref: "#/$defs/question" } },
        },
        required: ["name", "questions"],
        additionalProperties: false,
      },
    },
    boss: {
      type: "object",
      description: "Boss battle: exactly 5 hard questions",
      properties: {
        questions: { type: "array", items: { $ref: "#/$defs/question" } },
      },
      required: ["questions"],
      additionalProperties: false,
    },
  },
  required: ["title", "emoji", "tagline", "bossName", "bossEmoji", "levels", "boss"],
  additionalProperties: false,
  $defs: {
    question: {
      type: "object",
      properties: {
        type: { type: "string", enum: ["mc", "text"] },
        q: { type: "string", description: "The question text" },
        choices: {
          type: "array",
          items: { type: "string" },
          description: "For mc questions: exactly 4 choices. For text questions: empty array.",
        },
        answer: {
          type: "integer",
          description: "For mc: index 0-3 of the correct choice. For text: 0.",
        },
        answers: {
          type: "array",
          items: { type: "string" },
          description:
            "For text questions: accepted answers, lowercase. For mc: empty array.",
        },
        hint: { type: "string", description: "A helpful hint that doesn't give it away" },
        explain: { type: "string", description: "One-sentence explanation of the answer" },
      },
      required: ["type", "q", "choices", "answer", "answers", "hint", "explain"],
      additionalProperties: false,
    },
  },
};

async function generateQuest(topic, notes) {
  const stream = client.messages.stream({
    model: MODEL,
    max_tokens: 16000,
    output_config: { format: { type: "json_schema", schema: QUEST_SCHEMA } },
    system:
      "You are a game designer for MindQuest, a learning RPG. You turn any topic into a " +
      "fun, accurate quest. Rules: exactly 3 levels with exactly 4 questions each, plus a boss " +
      "battle with exactly 5 questions. Difficulty escalates: level 1 is beginner-friendly, the " +
      "boss questions are genuinely challenging. Mix roughly 3 multiple-choice ('mc') questions " +
      "per level with 1 free-text ('text') question. Free-text answers must be short (1-3 words) " +
      "with all reasonable spellings/synonyms listed in `answers` (lowercase). Multiple-choice " +
      "distractors should be plausible, not silly. Every fact must be correct. Explanations teach " +
      "something, not just restate the answer. Keep the tone playful and adventurous.",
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
  return JSON.parse(text);
}

async function gradeAnswer(question, accepted, userAnswer) {
  const resp = await client.messages.create({
    model: MODEL,
    max_tokens: 1000,
    output_config: {
      format: {
        type: "json_schema",
        schema: {
          type: "object",
          properties: {
            correct: { type: "boolean" },
            feedback: {
              type: "string",
              description: "One encouraging sentence: why it's right/wrong, phrased for a game",
            },
          },
          required: ["correct", "feedback"],
          additionalProperties: false,
        },
      },
    },
    system:
      "You grade answers in a learning game. Be fair: accept synonyms, misspellings, and " +
      "equivalent phrasings of the expected answer. Reject answers that are wrong or too vague.",
    messages: [
      {
        role: "user",
        content: `Question: ${question}\nExpected answer(s): ${accepted.join(", ")}\nPlayer's answer: ${userAnswer}`,
      },
    ],
  });
  const text = resp.content.find((b) => b.type === "text")?.text ?? "{}";
  return JSON.parse(text);
}

function sendJSON(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(body);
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

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  try {
    if (url.pathname === "/api/status") {
      return sendJSON(res, 200, { ai: aiAvailable });
    }

    if (url.pathname === "/api/quest" && req.method === "POST") {
      if (!aiAvailable) return sendJSON(res, 503, { error: "AI not configured" });
      const { topic, notes } = JSON.parse(await readBody(req));
      if (!topic || typeof topic !== "string")
        return sendJSON(res, 400, { error: "topic required" });
      const quest = await generateQuest(topic.slice(0, 200), (notes || "").slice(0, 20000));
      return sendJSON(res, 200, quest);
    }

    if (url.pathname === "/api/grade" && req.method === "POST") {
      if (!aiAvailable) return sendJSON(res, 503, { error: "AI not configured" });
      const { question, accepted, answer } = JSON.parse(await readBody(req));
      const result = await gradeAnswer(
        String(question).slice(0, 2000),
        Array.isArray(accepted) ? accepted.map(String) : [],
        String(answer).slice(0, 500)
      );
      return sendJSON(res, 200, result);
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
      res.writeHead(200, {
        "Content-Type": MIME[path.extname(full)] || "application/octet-stream",
      });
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
