// One-off import: parses the LaTeX collection of ЕГЭ Задание 14 (compound
// trig/log/exponential equations, "а) solve; б) find roots on an interval")
// prototypes the user provided, and inserts them into the local tasks table
// under number=14. No answer key or solutions were provided in the source —
// these are inserted with the same "not yet answered" placeholder convention
// already used elsewhere in this bank (ANSWER_PLACEHOLDER), for the teacher
// to fill in via the site's task editor.
//
// Usage: node scripts/import_task14.cjs <path-to-app.db> [--dry-run]
const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");

const dbPath = process.argv[2];
const dryRun = process.argv.includes("--dry-run");
if (!dbPath) {
  console.error("Usage: node import_task14.cjs <path-to-app.db> [--dry-run]");
  process.exit(1);
}

const tex = fs.readFileSync(path.join(__dirname, "_task14_source.tex"), "utf8");

// Каждая задача — один \item ... до следующего \item (или \end{enumerate}).
const body = tex.split("\\begin{enumerate}")[1].split("\\end{enumerate}")[0];
const rawItems = body.split(/\\item\s*/).map((s) => s.trim()).filter(Boolean);

function extractField(itemText, marker) {
  // "а) ...\\" / "б) ...\\" / "\textbf{Источники:} ..." — берём текст до "\\" или конца.
  const idx = itemText.indexOf(marker);
  if (idx === -1) return null;
  let rest = itemText.slice(idx + marker.length);
  const endIdx = rest.search(/\\\\|\\textbf|$/);
  return rest.slice(0, endIdx === -1 ? undefined : endIdx).trim();
}

function detectTopic(aPart) {
  const hasLog = /\\log/.test(aPart);
  const hasTrig = /\\sin|\\cos|\\tg|\\operatorname\{tg\}/.test(aPart);
  if (hasLog && hasTrig) return "Смешанное уравнение";
  if (hasLog) return "Логарифмическое уравнение";
  if (hasTrig) return "Тригонометрическое уравнение";
  return "Показательное уравнение";
}

const rows = rawItems.map((item, i) => {
  const aPart = extractField(item, "а) ");
  const bPart = extractField(item, "б) ");
  const source = extractField(item, "\\textbf{Источники:}");
  if (!aPart || !bPart) {
    throw new Error(`Item ${i + 1}: could not parse а)/б) — check source formatting.\n${item.slice(0, 200)}`);
  }

  const question = `а) ${aPart}\n\nб) ${bPart}` + (source ? `\n\nИсточники: ${source}` : "");
  const num = String(i + 1).padStart(3, "0");

  return {
    id: `14-${num}-01`,
    number: 14,
    level: "profile",
    section: "part2",
    title: "Задание 14: Уравнения",
    topic: detectTopic(aPart),
    points: 2,
    question,
    correct_answer: "Посмотри на сайте", // ANSWER_PLACEHOLDER — ответы/решения в источнике не даны
    explanation: "",
    difficulty: "hard",
    criteria: null,
    image_url: null,
    geogebra_url: null,
    updated_at: new Date().toISOString(),
  };
});

console.log(`Parsed ${rows.length} tasks.`);
console.log("Topic breakdown:", rows.reduce((acc, r) => { acc[r.topic] = (acc[r.topic] || 0) + 1; return acc; }, {}));
console.log("\nSample (first item):\n", JSON.stringify(rows[0], null, 2));

if (dryRun) {
  console.log("\n--dry-run: not writing to the database.");
  process.exit(0);
}

const db = new Database(dbPath);
// Not idempotent by construction (would insert duplicates) — and this script is
// chained into deploy_release.ps1, so a repeat run must exit 0 (not error out and
// break the rest of that && chain, e.g. the pm2 restart after it).
const existing = db.prepare("SELECT COUNT(*) c FROM tasks WHERE number = 14").get().c;
if (existing > 0) {
  console.log(`Already imported (${existing} row(s) with number=14) — nothing to do.`);
  process.exit(0);
}

const stmt = db.prepare(`
  INSERT INTO tasks
    (id, number, level, section, title, topic, points, question,
     correct_answer, explanation, difficulty, criteria, image_url, geogebra_url, updated_at)
  VALUES (@id, @number, @level, @section, @title, @topic, @points, @question,
          @correct_answer, @explanation, @difficulty, @criteria, @image_url, @geogebra_url, @updated_at)
`);
const tx = db.transaction((rows) => { for (const r of rows) stmt.run(r); });
tx(rows);

console.log(`\nInserted ${rows.length} rows into tasks (number=14).`);
