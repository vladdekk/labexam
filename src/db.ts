/**
 * SQLite storage layer — replaces src/database.json.
 *
 * Why SQLite (better-sqlite3) instead of Postgres for now:
 * - Zero external hosting/setup — the whole DB is one file (data/app.db)
 * - Synchronous API = no async/await ceremony in a small Express app
 * - Real transactions + concurrent-write safety, unlike hand-rolled JSON read/write
 * - Easy migration path to Postgres later: the SQL here is intentionally plain
 *   (no SQLite-only features) so swapping the driver later is mostly mechanical.
 *
 * Install: npm install better-sqlite3 && npm install -D @types/better-sqlite3
 */
import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

const DATA_DIR = path.join(process.cwd(), "data");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

export const db = new Database(path.join(DATA_DIR, "app.db"));
db.pragma("journal_mode = WAL"); // safe concurrent reads while a write is in progress
db.pragma("foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS teachers (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Учебные группы ("база", "профиль", конкретный класс и т.п.) — у ученика
-- ровно одна группа (или ни одной), у материала — ровно одна группа или
-- ни одной (NULL = виден всем ученикам этого учителя).
CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY,
  teacher_id TEXT NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_groups_teacher ON groups(teacher_id);

CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  teacher_id TEXT NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  enrolled_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_students_teacher ON students(teacher_id);

CREATE TABLE IF NOT EXISTS student_uploads (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  category TEXT NOT NULL,       -- 'homework' | 'note'
  title TEXT NOT NULL,
  filename TEXT NOT NULL,
  original_name TEXT NOT NULL,
  size INTEGER NOT NULL,
  uploaded_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_student_uploads_student ON student_uploads(student_id);

CREATE TABLE IF NOT EXISTS assignments (
  id TEXT PRIMARY KEY,
  teacher_id TEXT NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  type TEXT NOT NULL DEFAULT 'homework',
  task_ids TEXT NOT NULL,          -- JSON array, e.g. '["01-001-01","02-003-01"]'
  deadline TEXT,
  assigned_at TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT,
  score REAL DEFAULT 0,
  points_earned REAL DEFAULT 0,
  max_points REAL DEFAULT 0,
  student_answers TEXT DEFAULT '{}',  -- JSON object
  task_states TEXT DEFAULT '{}'       -- JSON object
);
CREATE INDEX IF NOT EXISTS idx_assignments_teacher ON assignments(teacher_id);
CREATE INDEX IF NOT EXISTS idx_assignments_student ON assignments(student_id);

-- Одна строка на каждую попытку решения задачи — и в самостоятельной
-- тренировке (тренажёр/каталог/генератор вариантов), и внутри выданной
-- учителем работы (тогда заполнен assignment_id). Не перезаписывается —
-- это даёт честную статистику по количеству попыток и ошибок на номер,
-- а не только факт "решено/не решено".
CREATE TABLE IF NOT EXISTS solved_tasks (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  task_id TEXT NOT NULL,
  task_number INTEGER NOT NULL,
  topic TEXT,
  level TEXT NOT NULL,
  is_correct INTEGER NOT NULL,
  points_earned INTEGER NOT NULL DEFAULT 0,
  assignment_id TEXT REFERENCES assignments(id) ON DELETE SET NULL,
  solved_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_solved_tasks_student ON solved_tasks(student_id);

CREATE TABLE IF NOT EXISTS custom_tasks (
  id TEXT PRIMARY KEY,
  teacher_id TEXT NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  data TEXT NOT NULL   -- JSON of the full Task object
);
CREATE INDEX IF NOT EXISTS idx_custom_tasks_teacher ON custom_tasks(teacher_id);

-- The shared task bank (was the static src/tasksData.ts array). Not scoped by
-- teacher_id: this is the common catalogue every teacher on this instance sees
-- and can edit, same as it worked when it was one shared file in the bundle.
-- custom_tasks above stays separate — that's per-teacher tasks added via the
-- PDF-parser feature, a different thing from this shared bank.
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,             -- XX-YYY-ZZ
  number INTEGER NOT NULL,
  level TEXT NOT NULL DEFAULT 'profile',
  section TEXT NOT NULL DEFAULT 'part1',
  title TEXT NOT NULL,
  topic TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 1,
  question TEXT NOT NULL,
  correct_answer TEXT NOT NULL DEFAULT '',
  explanation TEXT NOT NULL DEFAULT '',
  difficulty TEXT NOT NULL DEFAULT 'medium',
  criteria TEXT,
  image_url TEXT,
  geogebra_url TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tasks_number ON tasks(number);

-- PDF-материалы: теория, варианты прошлых лет, пробники и т.д.
-- Сам файл лежит на диске (data/materials-files/<generated-filename>),
-- здесь только метаданные — как и с картинками задач, БД для самих
-- файлов не подходит, только для описания того, что где лежит.
CREATE TABLE IF NOT EXISTS materials (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,     -- 'theory' | 'past_exams' | 'mock_exams' | 'other'
  title TEXT NOT NULL,
  filename TEXT NOT NULL,     -- имя файла на диске (случайное, без коллизий)
  original_name TEXT NOT NULL, -- как файл назывался при загрузке
  size INTEGER NOT NULL,
  uploaded_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_materials_category ON materials(category);
`);

// students.username / students.password_hash — добавлены позже, у людей,
// установивших проект раньше, таблица students уже существует без этих
// колонок. CREATE TABLE IF NOT EXISTS её не тронет, поэтому колонки
// добавляем отдельно через ALTER TABLE, безопасно (ловим ошибку "уже есть",
// если миграция уже применена, и просто ничего не делаем).
function addColumnIfMissing(table: string, columnDef: string) {
  try {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${columnDef}`);
  } catch (e: any) {
    if (!String(e.message).includes("duplicate column")) throw e;
  }
}
addColumnIfMissing("students", "username TEXT");
addColumnIfMissing("students", "password_hash TEXT");
addColumnIfMissing("students", "group_id TEXT REFERENCES groups(id) ON DELETE SET NULL");
addColumnIfMissing("materials", "group_id TEXT REFERENCES groups(id) ON DELETE SET NULL");
// Привязка материала теории к номеру задания ИЛИ к теме — ровно одно из
// двух (проверяется в server.ts), для окошек-навигации во вкладке "Теория".
addColumnIfMissing("materials", "task_number INTEGER");
addColumnIfMissing("materials", "topic TEXT");
// 'tasks' — решать задачи из банка в тренажёре (как было изначально);
// 'file' — свободное задание текстом, ученик сдаёт файлом через "Мои файлы".
addColumnIfMissing("assignments", "submission_mode TEXT NOT NULL DEFAULT 'tasks'");
// Сдача (completed=1) больше не значит "финал" — теперь это "на проверке",
// пока учитель явно не проверит работу (reviewed=1) и не выставит итоговый балл.
addColumnIfMissing("assignments", "reviewed INTEGER NOT NULL DEFAULT 0");
addColumnIfMissing("assignments", "reviewed_at TEXT");
addColumnIfMissing("assignments", "teacher_feedback TEXT");
addColumnIfMissing("student_uploads", "assignment_id TEXT REFERENCES assignments(id) ON DELETE SET NULL");
// Файл, который учитель прикладывает к заданию при создании (напр. скан
// с условиями) — необязателен, один файл на задание.
addColumnIfMissing("assignments", "attachment_filename TEXT");
addColumnIfMissing("assignments", "attachment_original_name TEXT");
addColumnIfMissing("assignments", "attachment_size INTEGER");
// Файл, который учитель прикладывает при ПРОВЕРКЕ (напр. скан с пометками) —
// отдельно от файла-задания выше, тоже необязателен.
addColumnIfMissing("assignments", "review_attachment_filename TEXT");
addColumnIfMissing("assignments", "review_attachment_original_name TEXT");
addColumnIfMissing("assignments", "review_attachment_size INTEGER");
try {
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_students_username ON students(username)");
} catch {
  /* индекс не создастся, если уже есть NULL-дубликаты у старых учеников без username —
     это ожидаемо для уже существующих учеников до того, как им выдали логин/пароль */
}


// --- Row <-> API-shape helpers ------------------------------------------------
// The frontend already expects the same JS object shapes it got from database.json,
// so we deserialize the JSON columns back out here rather than changing App.tsx.

export function rowToAssignment(row: any) {
  return {
    ...row,
    completed: !!row.completed,
    taskIds: JSON.parse(row.task_ids),
    studentAnswers: JSON.parse(row.student_answers),
    taskStates: JSON.parse(row.task_states),
    studentId: row.student_id,
    assignedAt: row.assigned_at,
    completedAt: row.completed_at,
    pointsEarned: row.points_earned,
    maxPoints: row.max_points,
    submissionMode: row.submission_mode || 'tasks',
    reviewed: !!row.reviewed,
    reviewedAt: row.reviewed_at,
    teacherFeedback: row.teacher_feedback || '',
    attachmentOriginalName: row.attachment_original_name || null,
    attachmentSize: row.attachment_size || null,
    reviewAttachmentOriginalName: row.review_attachment_original_name || null,
    reviewAttachmentSize: row.review_attachment_size || null,
  };
}

export function rowToStudent(row: any) {
  return {
    id: row.id,
    name: row.name,
    enrolledAt: row.enrolled_at,
    username: row.username || null, // хэш пароля сюда никогда не попадает
    hasAccount: !!row.password_hash,
    groupId: row.group_id || null,
  };
}

export function rowToGroup(row: any) {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    studentCount: row.student_count ?? undefined,
  };
}

// row здесь может быть результатом JOIN с groups (group_name) — если джойна
// не было, groupName просто останется undefined.
export function rowToMaterial(row: any) {
  return {
    id: row.id,
    category: row.category,
    title: row.title,
    originalName: row.original_name,
    size: row.size,
    uploadedAt: row.uploaded_at,
    groupId: row.group_id || null,
    groupName: row.group_name || null,
    taskNumber: row.task_number || null,
    topic: row.topic || null,
  };
}

export function rowToUpload(row: any) {
  return {
    id: row.id,
    studentId: row.student_id,
    category: row.category,
    title: row.title,
    originalName: row.original_name,
    size: row.size,
    uploadedAt: row.uploaded_at,
    assignmentId: row.assignment_id || null,
  };
}

export function rowToTask(row: any) {
  return {
    id: row.id,
    number: row.number,
    level: row.level,
    section: row.section,
    title: row.title,
    topic: row.topic,
    points: row.points,
    question: row.question,
    correctAnswer: row.correct_answer,
    explanation: row.explanation,
    difficulty: row.difficulty,
    criteria: row.criteria || undefined,
    imageUrl: row.image_url || undefined,
    geogebraUrl: row.geogebra_url || undefined,
  };
}

export const ANSWER_PLACEHOLDER = "Посмотри на сайте";
