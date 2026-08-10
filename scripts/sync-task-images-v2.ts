/**
 * Сканирует public/tasks_images/*.svg и для каждого файла, чьё имя совпадает
 * с ID задачи (например 01-001-01.svg -> задача "01-001-01"), проставляет
 * image_url в таблице tasks (SQLite). Можно запускать сколько угодно раз.
 *
 * Это версия 2 — с переходом банка задач на SQLite старая версия скрипта
 * (которая правила src/tasksData.ts) больше не действует, потому что сайт
 * читает картинки из БД, а не из того файла.
 *
 * Запуск:  npx tsx scripts/sync-task-images.ts
 */
import fs from "fs";
import path from "path";
import { db } from "../src/db";

const IMAGES_DIR = path.join(process.cwd(), "public", "tasks_images");

function main() {
  if (!fs.existsSync(IMAGES_DIR)) {
    console.error(`Папка не найдена: ${IMAGES_DIR}`);
    console.error("Создай public/tasks_images/ и положи туда SVG-файлы.");
    return;
  }

  const files = fs.readdirSync(IMAGES_DIR).filter((f) => f.toLowerCase().endsWith(".svg"));
  const idPattern = /^\d{2}-\d{3}-\d{2}$/;

  const checkExists = db.prepare("SELECT id FROM tasks WHERE id = ?");
  const update = db.prepare(
    "UPDATE tasks SET image_url = ?, updated_at = ? WHERE id = ?"
  );

  const matched: string[] = [];
  const unmatchedFiles: string[] = [];
  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    for (const file of files) {
      const id = file.replace(/\.svg$/i, "");
      if (!idPattern.test(id)) {
        unmatchedFiles.push(`${file}  (имя не похоже на ID вида XX-YYY-ZZ)`);
        continue;
      }
      const exists = checkExists.get(id);
      if (!exists) {
        unmatchedFiles.push(`${file}  (нет задачи с таким ID в базе)`);
        continue;
      }
      update.run(`/tasks_images/${id}.svg`, now, id);
      matched.push(id);
    }
  });
  tx();

  console.log(`Найдено SVG-файлов: ${files.length}`);
  console.log(`Успешно привязано к задачам: ${matched.length}`);
  if (unmatchedFiles.length > 0) {
    console.log(`\nНе удалось сопоставить (${unmatchedFiles.length}):`);
    unmatchedFiles.forEach((f) => console.log(`  - ${f}`));
  }
  console.log("\nГотово. Изменения уже в data/app.db — обнови страницу сайта, пересборка не нужна.");
}

main();
