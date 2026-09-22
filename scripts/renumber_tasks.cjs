// Renumbers task categories per the new ЕГЭ scheme (see examMeta.ts):
//   6->7, 7->8, 8->9, 9->10, 10->11, 11->12, 12->99 (archived, no longer in the catalog)
// Task ids (e.g. "06-027-01") are NOT touched — nothing else derives the number from
// the id prefix, it's cosmetic only. Also fixes the "Задание N:" prefix embedded in
// each row's `title`, and mirrors the same mapping onto solved_tasks.task_number so
// historical per-topic stats stay consistent with the new numbering.
//
// Must run the moves in descending order of the OLD number so a later step's WHERE
// clause never matches rows a previous step just wrote.
//
// Usage: node scripts/renumber_tasks.cjs <path-to-app.db>
const Database = require("better-sqlite3");

const dbPath = process.argv[2];
if (!dbPath) {
  console.error("Usage: node renumber_tasks.cjs <path-to-app.db>");
  process.exit(1);
}

const db = new Database(dbPath);

// Not idempotent by design (each step's WHERE would re-match rows the previous
// run already moved) — guard against running it twice against the same db.
const already = db.prepare("SELECT COUNT(*) c FROM tasks WHERE number = 99").get().c;
if (already > 0) {
  console.log(`Already migrated (${already} rows archived under number=99) — nothing to do.`);
  process.exit(0);
}

const moves = [
  [12, 99], // "Исследование функции" (наиб/наим значение) — снято с нумерации по решению пользователя
  [11, 12],
  [10, 11],
  [9, 10],
  [8, 9],
  [7, 8],
  [6, 7],
];

const updateTaskNumber = db.prepare("UPDATE tasks SET number = ? WHERE number = ?");
const updateTaskTitle = db.prepare(
  "UPDATE tasks SET title = REPLACE(title, ?, ?) WHERE number = ? AND title LIKE ?"
);
const updateSolvedNumber = db.prepare(
  "UPDATE solved_tasks SET task_number = ? WHERE task_number = ?"
);

const tx = db.transaction(() => {
  for (const [oldNum, newNum] of moves) {
    const oldPrefix = `Задание ${oldNum}:`;
    const newPrefix = `Задание ${newNum}:`;

    const info = updateTaskNumber.run(newNum, oldNum);
    // Title text must be fixed up to match the row's NEW number, but it has to
    // happen after the number itself moved (title fixup is keyed on the new number).
    const titleInfo = updateTaskTitle.run(oldPrefix, newPrefix, newNum, `${oldPrefix}%`);
    const solvedInfo = updateSolvedNumber.run(newNum, oldNum);

    console.log(
      `${oldNum} -> ${newNum}: tasks moved=${info.changes}, titles fixed=${titleInfo.changes}, solved_tasks moved=${solvedInfo.changes}`
    );
  }
});
tx();

console.log("\nFinal distribution:");
console.log(db.prepare("SELECT number, COUNT(*) c FROM tasks GROUP BY number ORDER BY number").all());
