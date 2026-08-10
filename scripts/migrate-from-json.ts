/**
 * One-time migration: src/database.json  -->  data/app.db (SQLite)
 *
 * Old database.json had no concept of "which teacher owns this student",
 * so we create a single fallback teacher account and attach all existing
 * students/assignments to it. Change EMAIL/PASSWORD below before running,
 * then log in with those credentials once the migration is done.
 *
 * Run with:  npx tsx scripts/migrate-from-json.ts
 */
import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import { db } from "../src/db";

const EMAIL = "vlad1234567232@gmail.com"; // <-- change before running
const PASSWORD = "vlad@2001"; // <-- change before running
const NAME = "Владислав";

const JSON_PATH = path.join(process.cwd(), "src", "database.json");

function main() {
  if (!fs.existsSync(JSON_PATH)) {
    console.log("No database.json found — nothing to migrate.");
    return;
  }
  const raw = JSON.parse(fs.readFileSync(JSON_PATH, "utf-8"));

  const existing = db.prepare("SELECT id FROM teachers WHERE email = ?").get(EMAIL) as any;
  const teacherId = existing?.id || "teacher-" + randomUUID();

  if (!existing) {
    db.prepare(
      "INSERT INTO teachers (id, email, password_hash, name, created_at) VALUES (?, ?, ?, ?, ?)"
    ).run(teacherId, EMAIL, bcrypt.hashSync(PASSWORD, 12), NAME, new Date().toISOString());
    console.log(`Created teacher account: ${EMAIL} / ${PASSWORD} (CHANGE THIS PASSWORD AFTER LOGIN)`);
  } else {
    console.log(`Teacher ${EMAIL} already exists, migrating data into it.`);
  }

  const insertStudent = db.prepare(
    "INSERT OR IGNORE INTO students (id, teacher_id, name, enrolled_at) VALUES (?, ?, ?, ?)"
  );
  for (const s of raw.students || []) {
    insertStudent.run(s.id, teacherId, s.name, s.enrolledAt || new Date().toISOString());
  }
  console.log(`Migrated ${raw.students?.length || 0} students.`);

  const insertAssignment = db.prepare(`
    INSERT OR IGNORE INTO assignments
      (id, teacher_id, student_id, title, description, type, task_ids, deadline,
       assigned_at, completed, completed_at, score, points_earned, max_points,
       student_answers, task_states)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const a of raw.assignments || []) {
    insertAssignment.run(
      a.id,
      teacherId,
      a.studentId,
      a.title,
      a.description || "",
      a.type || "homework",
      JSON.stringify(a.taskIds || []),
      a.deadline || null,
      a.assignedAt || new Date().toISOString(),
      a.completed ? 1 : 0,
      a.completedAt || null,
      a.score || 0,
      a.pointsEarned || 0,
      a.maxPoints || (a.taskIds ? a.taskIds.length : 0),
      JSON.stringify(a.studentAnswers || {}),
      JSON.stringify(a.taskStates || {})
    );
  }
  console.log(`Migrated ${raw.assignments?.length || 0} assignments.`);

  const insertCustomTask = db.prepare(
    "INSERT OR IGNORE INTO custom_tasks (id, teacher_id, data) VALUES (?, ?, ?)"
  );
  for (const t of raw.customTasks || []) {
    insertCustomTask.run(t.id, teacherId, JSON.stringify(t));
  }
  console.log(`Migrated ${raw.customTasks?.length || 0} custom tasks.`);

  console.log("\nDone. Rename src/database.json to src/database.json.bak once you've verified the data.");
}

main();
