// Repairs filenames/titles that were mangled by the multer/busboy "utf8 bytes read
// as latin1" bug (see server.ts fixUploadFilenameEncoding — this migration applies
// the exact same reverse transform to already-stored rows).
//
// Only touches a value if it looks like mojibake (contains a character in the
// U+0080-00FF range — real Cyrillic text never does, it's U+0400+, so this is a
// safe, targeted signal) AND the repaired result is valid UTF-8 (no replacement
// char) — anything else is left untouched.
//
// Usage: node scripts/fix_filename_encoding.cjs <path-to-app.db>
const Database = require("better-sqlite3");

const dbPath = process.argv[2];
if (!dbPath) {
  console.error("Usage: node fix_filename_encoding.cjs <path-to-app.db>");
  process.exit(1);
}

const db = new Database(dbPath);

function looksMojibake(s) {
  return typeof s === "string" && /[-ÿ]/.test(s);
}

function fix(s) {
  if (!looksMojibake(s)) return null; // null = no change needed
  const fixed = Buffer.from(s, "latin1").toString("utf8");
  if (fixed.includes("�") || fixed === s) return null;
  return fixed;
}

const targets = [
  { table: "materials", cols: ["title", "original_name"] },
  { table: "student_uploads", cols: ["title", "original_name"] },
  { table: "assignments", cols: ["attachment_original_name", "review_attachment_original_name"] },
];

let totalFixed = 0;

const tx = db.transaction(() => {
  for (const { table, cols } of targets) {
    const rows = db.prepare(`SELECT id, ${cols.join(", ")} FROM ${table}`).all();
    for (const row of rows) {
      const updates = {};
      let changed = false;
      for (const col of cols) {
        const fixed = fix(row[col]);
        if (fixed !== null) {
          updates[col] = fixed;
          changed = true;
        }
      }
      if (changed) {
        const setClause = Object.keys(updates).map((c) => `${c} = @${c}`).join(", ");
        db.prepare(`UPDATE ${table} SET ${setClause} WHERE id = @id`).run({ ...updates, id: row.id });
        console.log(`${table}/${row.id}:`, updates);
        totalFixed++;
      }
    }
  }
});
tx();

console.log(`\nFixed ${totalFixed} row(s).`);
