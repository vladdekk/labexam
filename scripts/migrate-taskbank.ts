/**
 * Одноразовый перенос банка задач из src/tasksData.ts (2048 задач) в SQLite.
 * После этого источником правды для банка задач становится БД — статический
 * файл больше не редактируется руками, редактирование идёт через сайт.
 *
 * Безопасно перезапускать: используется INSERT OR REPLACE по id, так что
 * повторный запуск просто актуализирует данные из файла, а не дублирует строки.
 *
 * Запуск:  npx tsx scripts/migrate-taskbank.ts
 */
import { mathTasks } from "../src/tasksData";
import { db } from "../src/db";

function main() {
  const insert = db.prepare(`
    INSERT OR REPLACE INTO tasks
      (id, number, level, section, title, topic, points, question,
       correct_answer, explanation, difficulty, criteria, image_url, geogebra_url, updated_at)
    VALUES (@id, @number, @level, @section, @title, @topic, @points, @question,
            @correct_answer, @explanation, @difficulty, @criteria, @image_url, @geogebra_url, @updated_at)
  `);

  const now = new Date().toISOString();
  const tx = db.transaction(() => {
    for (const t of mathTasks) {
      insert.run({
        id: t.id,
        number: t.number,
        level: t.level,
        section: t.section,
        title: t.title,
        topic: t.topic,
        points: t.points,
        question: t.question,
        correct_answer: t.correctAnswer,
        explanation: t.explanation,
        difficulty: t.difficulty,
        criteria: t.criteria || null,
        image_url: t.imageUrl || null,
        geogebra_url: t.geogebraUrl || null,
        updated_at: now,
      });
    }
  });
  tx();

  const count = (db.prepare("SELECT COUNT(*) as c FROM tasks").get() as any).c;
  console.log(`Перенесено задач: ${mathTasks.length}. Всего в базе сейчас: ${count}.`);
  console.log("\nsrc/tasksData.ts можно оставить как есть (архив/бэкап) — сайт");
  console.log("теперь читает банк задач из data/app.db, а не из этого файла.");
}

main();
