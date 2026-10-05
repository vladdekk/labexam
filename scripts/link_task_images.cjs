// Auto-links image files sitting in public/tasks_images/ to the matching task
// row by filename (e.g. "03-013-01.png" -> task id "03-013-01"), filling in
// tasks.image_url. Safe to re-run: only touches tasks where image_url is
// currently NULL (never overwrites an existing link), and skips files that
// don't match any task id. Where a task has multiple file formats (e.g. both
// .jpg and .png), prefers in this order: png, jpg, jpeg, webp, svg.
//
// Usage: node scripts/link_task_images.cjs <path-to-app.db> [--dry-run]
const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");

const dbPath = process.argv[2];
const dryRun = process.argv.includes("--dry-run");
if (!dbPath) {
  console.error("Usage: node link_task_images.cjs <path-to-app.db> [--dry-run]");
  process.exit(1);
}

const IMAGES_DIR = path.join(__dirname, "..", "public", "tasks_images");
const EXT_PRIORITY = ["png", "jpg", "jpeg", "webp", "svg"];

const files = fs.readdirSync(IMAGES_DIR);
const byId = new Map(); // id -> { ext: filename }
for (const file of files) {
  const ext = path.extname(file).slice(1).toLowerCase();
  const id = path.basename(file, path.extname(file));
  if (!EXT_PRIORITY.includes(ext)) continue;
  if (!byId.has(id)) byId.set(id, {});
  byId.get(id)[ext] = file;
}

const db = new Database(dbPath);
const getTask = db.prepare("SELECT id, image_url FROM tasks WHERE id = ?");
const setImage = db.prepare("UPDATE tasks SET image_url = ? WHERE id = ?");

let linked = 0, alreadyLinked = 0, noMatchingTask = 0;
const tx = db.transaction(() => {
  for (const [id, exts] of byId) {
    const task = getTask.get(id);
    if (!task) { noMatchingTask++; continue; }
    if (task.image_url) { alreadyLinked++; continue; }
    const chosenExt = EXT_PRIORITY.find((e) => exts[e]);
    const filename = exts[chosenExt];
    const url = `/tasks_images/${filename}`;
    if (!dryRun) setImage.run(url, id);
    console.log(`${id}: -> ${url}${Object.keys(exts).length > 1 ? ` (also found: ${Object.keys(exts).filter(e => e !== chosenExt).join(', ')})` : ''}`);
    linked++;
  }
});
tx();

console.log(`\nLinked ${linked} task(s).`);
console.log(`Already had an image_url, skipped: ${alreadyLinked}.`);
console.log(`Files with no matching task id (ignored): ${noMatchingTask}.`);
if (dryRun) console.log("\n--dry-run: no changes written.");
