// Разовый скрипт: применяет патч из 15 задач в БД прода (data/app.db на сервере).
// Запускать НА СЕРВЕРЕ из /var/www/labexam: node scripts/apply_prod_merge.cjs
// Безопасно перезапускать: INSERT OR REPLACE по id. Трогает только таблицу tasks,
// только перечисленные ниже id. Сайт можно не останавливать (SQLite WAL).
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const dbPath = path.join(__dirname, "..", "data", "app.db");
const db = new Database(dbPath);

const rows = JSON.parse(fs.readFileSync(path.join(__dirname, "_merge_patch_rows.json"), "utf8"));

const now = new Date().toISOString();

const stmt = db.prepare(`
  INSERT OR REPLACE INTO tasks
    (id, number, level, section, title, topic, points, question,
     correct_answer, explanation, difficulty, criteria, image_url, geogebra_url, updated_at)
  VALUES (@id, @number, @level, @section, @title, @topic, @points, @question,
          @correct_answer, @explanation, @difficulty, @criteria, @image_url, @geogebra_url, @updated_at)
`);

const tx = db.transaction((rows) => {
  for (const r of rows) stmt.run({ ...r, updated_at: now });
});
tx(rows);

console.log(`Применено ${rows.length} строк.`);
console.log("Всего задач в базе сейчас:", db.prepare("SELECT COUNT(*) c FROM tasks").get().c);
db.close();
