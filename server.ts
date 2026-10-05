import express from "express";
import cookieParser from "cookie-parser";
import path from "path";
import fs from "fs";
import multer from "multer";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";

import { db, rowToAssignment, rowToStudent, rowToTask, rowToUpload, rowToGroup, rowToMaterial, ANSWER_PLACEHOLDER } from "./src/db";
import { MATERIAL_TOPICS } from "./src/constants/examMeta";
import { authRouter, requireAuth, AuthedRequest } from "./src/auth";
import { studentAuthRouter, requireStudentAuth, StudentAuthedRequest } from "./src/student-auth";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";

const MATERIALS_DIR = path.join(process.cwd(), "data", "materials-files");
if (!fs.existsSync(MATERIALS_DIR)) fs.mkdirSync(MATERIALS_DIR, { recursive: true });

// multipart/form-data кодирует заголовок filename="..." без явного charset, и busboy
// (парсер multer) по умолчанию читает его как latin1 — кириллица и любые другие
// не-ASCII имена файлов превращаются в кракозябры прямо при приёме файла. Браузер
// при этом отправляет реальные байты в UTF-8, так что достаточно перепрочитать
// строку в правильной кодировке: взять её как есть, вернуть в исходные байты через
// latin1 и раскодировать их как utf8.
function fixUploadFilenameEncoding(name: string): string {
  try {
    const fixed = Buffer.from(name, "latin1").toString("utf8");
    // Если перекодирование дало символ-заменитель — исходная строка не была
    // "утф8-как-latin1", лучше оставить как есть, чем сломать корректное имя.
    return fixed.includes("�") ? name : fixed;
  } catch {
    return name;
  }
}

const materialsUpload = multer({
  storage: multer.diskStorage({
    destination: MATERIALS_DIR,
    filename: (_req, file, cb) => {
      // Случайное имя на диске — оригинальное название (с кириллицей, пробелами)
      // хранится отдельно в БД и используется только при отдаче/скачивании.
      cb(null, `${randomUUID()}${path.extname(file.originalname)}`);
    },
  }),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 МБ на файл с запасом
  fileFilter: (_req, file, cb) => {
    file.originalname = fixUploadFilenameEncoding(file.originalname);
    if (file.mimetype !== "application/pdf") {
      cb(new Error("Разрешены только PDF-файлы"));
      return;
    }
    cb(null, true);
  },
});

const MATERIAL_CATEGORIES = ["theory", "past_exams", "mock_exams", "other"] as const;

const STUDENT_UPLOADS_DIR = path.join(process.cwd(), "data", "student-uploads-files");
if (!fs.existsSync(STUDENT_UPLOADS_DIR)) fs.mkdirSync(STUDENT_UPLOADS_DIR, { recursive: true });

// Домашка/конспект чаще всего — фото тетради с телефона, поэтому кроме PDF
// разрешаем обычные форматы фото и Word.
const ALLOWED_STUDENT_UPLOAD_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/heic",
  "image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

const studentUpload = multer({
  storage: multer.diskStorage({
    destination: STUDENT_UPLOADS_DIR,
    filename: (_req, file, cb) => cb(null, `${randomUUID()}${path.extname(file.originalname)}`),
  }),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    file.originalname = fixUploadFilenameEncoding(file.originalname);
    if (!ALLOWED_STUDENT_UPLOAD_TYPES.has(file.mimetype)) {
      cb(new Error("Разрешены только PDF, фото (jpg/png/heic/webp) и файлы Word"));
      return;
    }
    cb(null, true);
  },
});

const ASSIGNMENT_ATTACHMENTS_DIR = path.join(process.cwd(), "data", "assignment-attachments");
if (!fs.existsSync(ASSIGNMENT_ATTACHMENTS_DIR)) fs.mkdirSync(ASSIGNMENT_ATTACHMENTS_DIR, { recursive: true });

// Файл, который учитель прикладывает к заданию при его создании (напр. скан
// с условиями задачи) — те же форматы, что и у ученических загрузок.
const assignmentAttachmentUpload = multer({
  storage: multer.diskStorage({
    destination: ASSIGNMENT_ATTACHMENTS_DIR,
    filename: (_req, file, cb) => cb(null, `${randomUUID()}${path.extname(file.originalname)}`),
  }),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    file.originalname = fixUploadFilenameEncoding(file.originalname);
    if (!ALLOWED_STUDENT_UPLOAD_TYPES.has(file.mimetype)) {
      cb(new Error("Разрешены только PDF, фото (jpg/png/heic/webp) и файлы Word"));
      return;
    }
    cb(null, true);
  },
});

// Простая транслитерация для логина-по-умолчанию: "Егор Смирнов" -> "egor.smirnov".
// Не обязана быть идеальной — учитель всегда может задать логин вручную.
const TRANSLIT_MAP: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i",
  й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t",
  у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "",
  э: "e", ю: "yu", я: "ya",
};
function transliterate(text: string): string {
  return text
    .toLowerCase()
    .split("")
    .map((ch) => TRANSLIT_MAP[ch] ?? ch)
    .join("")
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "");
}

function generateUsername(name: string): string {
  const base = transliterate(name) || "student";
  let candidate = base;
  let n = 1;
  while (db.prepare("SELECT id FROM students WHERE username = ?").get(candidate)) {
    n += 1;
    candidate = `${base}${n}`;
  }
  return candidate;
}

// Без визуально похожих символов (0/O, 1/l/I), чтобы ученику было проще
// перепечатать пароль с бумажки/со слов учителя.
const PASSWORD_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
function generatePassword(length = 8): string {
  let result = "";
  for (let i = 0; i < length; i++) {
    result += PASSWORD_ALPHABET[Math.floor(Math.random() * PASSWORD_ALPHABET.length)];
  }
  return result;
}

app.use(express.json({ limit: "10mb" }));
app.use(cookieParser());

app.use("/api/auth", authRouter);
app.use("/api/student-auth", studentAuthRouter);

// --- Всё, что видит САМ ученик — отдельная авторизация (requireStudentAuth),
// не учительская. Зарегистрировано до общей "app.use('/api', requireAuth)"
// ниже, иначе учительская проверка блокировала бы и эти запросы тоже. ---

app.get("/api/student/data", requireStudentAuth, (req: StudentAuthedRequest, res) => {
  const student = db.prepare("SELECT * FROM students WHERE id = ?").get(req.studentId) as any;
  if (!student) {
    res.status(401).json({ error: "Ученик не найден" });
    return;
  }
  const assignments = db
    .prepare("SELECT * FROM assignments WHERE student_id = ? ORDER BY assigned_at DESC")
    .all(req.studentId)
    .map(rowToAssignment);
  const tasks = db.prepare("SELECT * FROM tasks ORDER BY number, id").all().map(rowToTask);

  res.json({ student: rowToStudent(student), assignments, tasks });
});

// Одна попытка решения задачи — пишется и из самостоятельной тренировки, и
// из выданной учителем работы (тогда приходит assignmentId). Не блокирует
// запись, если assignmentId оказался чужим/несуществующим — просто не
// привязываем попытку к работе, сама попытка всё равно должна сохраниться.
app.post("/api/student/solved-tasks", requireStudentAuth, (req: StudentAuthedRequest, res) => {
  const body = req.body || {};
  const taskNumber = parseInt(String(body.taskNumber), 10);
  if (!body.taskId || !Number.isInteger(taskNumber)) {
    res.status(400).json({ error: "Некорректные данные попытки" });
    return;
  }

  let assignmentId: string | null = null;
  if (body.assignmentId) {
    const owned = db
      .prepare("SELECT id FROM assignments WHERE id = ? AND student_id = ?")
      .get(body.assignmentId, req.studentId);
    if (owned) assignmentId = String(body.assignmentId);
  }

  db.prepare(`
    INSERT INTO solved_tasks (id, student_id, task_id, task_number, topic, level, is_correct, points_earned, assignment_id, solved_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    "solved-" + randomUUID(),
    req.studentId,
    String(body.taskId),
    taskNumber,
    body.topic ? String(body.topic) : null,
    body.level === "base" ? "base" : "profile",
    body.isCorrect ? 1 : 0,
    Number(body.pointsEarned) || 0,
    assignmentId,
    new Date().toISOString()
  );

  res.json({ success: true });
});

// Общая агрегация статистики ученика — используется и его собственным
// кабинетом (/api/student/stats), и учительским журналом (/api/students/:id/stats).
function computeStudentStats(studentId: string) {
  const perNumberRows = db
    .prepare(`
      SELECT
        task_number,
        COUNT(DISTINCT CASE WHEN is_correct = 1 THEN task_id END) as solved,
        COUNT(*) as attempts,
        SUM(is_correct) as correctAttempts
      FROM solved_tasks
      WHERE student_id = ?
      GROUP BY task_number
    `)
    .all(studentId) as any[];

  const perNumber: Record<number, { solved: number; attempts: number; errorRate: number }> = {};
  perNumberRows.forEach((row) => {
    perNumber[row.task_number] = {
      solved: row.solved,
      attempts: row.attempts,
      errorRate: row.attempts > 0 ? 1 - row.correctAttempts / row.attempts : 0,
    };
  });

  const topicsStudied = (
    db
      .prepare("SELECT DISTINCT topic FROM solved_tasks WHERE student_id = ? AND topic IS NOT NULL")
      .all(studentId) as any[]
  ).map((r) => r.topic);

  const mockScoreTrend = (
    db
      .prepare(`
        SELECT id, title, score, completed_at, reviewed FROM assignments
        WHERE student_id = ? AND type = 'mock' AND completed = 1
        ORDER BY completed_at ASC
      `)
      .all(studentId) as any[]
  ).map((r) => ({
    id: r.id,
    title: r.title,
    score: r.score,
    completedAt: r.completed_at,
    reviewed: !!r.reviewed,
  }));

  // true = хотя бы раз решил верно, false = пробовал, но ни разу верно —
  // используется в каталоге задач для бейджа "Решено"/"Ошибка" на карточке.
  const solvedTaskIds: Record<string, boolean> = {};
  (
    db
      .prepare("SELECT task_id, MAX(is_correct) as everCorrect FROM solved_tasks WHERE student_id = ? GROUP BY task_id")
      .all(studentId) as any[]
  ).forEach((r) => {
    solvedTaskIds[r.task_id] = !!r.everCorrect;
  });

  return { topicsStudied, perNumber, mockScoreTrend, solvedTaskIds };
}

app.get("/api/student/stats", requireStudentAuth, (req: StudentAuthedRequest, res) => {
  res.json(computeStudentStats(req.studentId!));
});

app.put("/api/student/assignments/:id", requireStudentAuth, (req: StudentAuthedRequest, res) => {
  // Тот же смысл, что PUT /api/assignments/:id у учителя, но со своей
  // проверкой владения: ученик может закрыть только СВОЁ задание.
  const existing = db
    .prepare("SELECT * FROM assignments WHERE id = ? AND student_id = ?")
    .get(req.params.id, req.studentId) as any;
  if (!existing) {
    res.status(404).json({ error: "Работа не найдена" });
    return;
  }
  const body = req.body || {};
  db.prepare(
    `UPDATE assignments SET
      score = ?, points_earned = ?, student_answers = ?, task_states = ?,
      completed = 1, completed_at = ?
     WHERE id = ?`
  ).run(
    body.score ?? existing.score,
    body.pointsEarned ?? existing.points_earned,
    JSON.stringify(body.studentAnswers ?? JSON.parse(existing.student_answers)),
    JSON.stringify(body.taskStates ?? JSON.parse(existing.task_states)),
    new Date().toISOString(),
    req.params.id
  );
  const updated = db.prepare("SELECT * FROM assignments WHERE id = ?").get(req.params.id);
  res.json({ success: true, assignment: rowToAssignment(updated) });
});

app.get("/api/student/assignments/:id/attachment", requireStudentAuth, (req: StudentAuthedRequest, res) => {
  const row = db
    .prepare("SELECT attachment_filename, attachment_original_name FROM assignments WHERE id = ? AND student_id = ?")
    .get(req.params.id, req.studentId) as any;
  if (!row || !row.attachment_filename) {
    res.status(404).json({ error: "Файл не найден" });
    return;
  }
  const filePath = path.join(ASSIGNMENT_ATTACHMENTS_DIR, row.attachment_filename);
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: "Файл отсутствует на диске" });
    return;
  }
  res.download(filePath, row.attachment_original_name);
});

app.get("/api/student/assignments/:id/review-attachment", requireStudentAuth, (req: StudentAuthedRequest, res) => {
  const row = db
    .prepare("SELECT review_attachment_filename, review_attachment_original_name FROM assignments WHERE id = ? AND student_id = ?")
    .get(req.params.id, req.studentId) as any;
  if (!row || !row.review_attachment_filename) {
    res.status(404).json({ error: "Файл не найден" });
    return;
  }
  const filePath = path.join(ASSIGNMENT_ATTACHMENTS_DIR, row.review_attachment_filename);
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: "Файл отсутствует на диске" });
    return;
  }
  res.download(filePath, row.review_attachment_original_name);
});

app.get("/api/student/materials", requireStudentAuth, (req: StudentAuthedRequest, res) => {
  const { category } = req.query;
  const student = db.prepare("SELECT group_id FROM students WHERE id = ?").get(req.studentId) as any;
  const studentGroupId = student?.group_id || null;

  // Материал виден ученику, если он либо без группы (значит всем), либо
  // назначен ровно на группу этого ученика.
  const where = ["(m.group_id IS NULL OR m.group_id = @studentGroupId)"];
  const params: any = { studentGroupId };
  if (category) {
    where.push("m.category = @category");
    params.category = String(category);
  }

  const rows = db
    .prepare(`${MATERIALS_SELECT} WHERE ${where.join(" AND ")} ORDER BY m.uploaded_at DESC`)
    .all(params);
  res.json({ materials: (rows as any[]).map(rowToMaterial) });
});

app.get("/api/student/materials/:id/download", requireStudentAuth, (req: StudentAuthedRequest, res) => {
  const row = db.prepare("SELECT * FROM materials WHERE id = ?").get(req.params.id) as any;
  if (!row) {
    res.status(404).json({ error: "Файл не найден" });
    return;
  }
  const filePath = path.join(MATERIALS_DIR, row.filename);
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: "Файл отсутствует на диске" });
    return;
  }
  res.download(filePath, row.original_name);
});

app.get("/api/student/uploads", requireStudentAuth, (req: StudentAuthedRequest, res) => {
  const rows = db
    .prepare("SELECT * FROM student_uploads WHERE student_id = ? ORDER BY uploaded_at DESC")
    .all(req.studentId);
  res.json({ uploads: rows.map(rowToUpload) });
});

app.post("/api/student/uploads", requireStudentAuth, (req: StudentAuthedRequest, res) => {
  studentUpload.single("file")(req as any, res as any, (err: any) => {
    if (err) {
      res.status(400).json({ error: err.message || "Не удалось загрузить файл" });
      return;
    }
    const file = (req as any).file;
    if (!file) {
      res.status(400).json({ error: "Файл не передан" });
      return;
    }

    // Необязательная привязка к домашке в file-режиме — сдача этого файла
    // и есть сдача работы: помечаем assignment как сданную (на проверке).
    let assignmentId: string | null = null;
    if (req.body.assignmentId) {
      const assignment = db
        .prepare("SELECT id FROM assignments WHERE id = ? AND student_id = ? AND submission_mode = 'file'")
        .get(req.body.assignmentId, req.studentId);
      if (!assignment) {
        fs.unlink(file.path, () => {});
        res.status(400).json({ error: "Работа не найдена" });
        return;
      }
      assignmentId = String(req.body.assignmentId);
    }

    const category = req.body.category === "note" ? "note" : "homework";
    const title = String(req.body.title || file.originalname).trim();
    const id = "upload-" + randomUUID();
    const uploadedAt = new Date().toISOString();

    const tx = db.transaction(() => {
      db.prepare(`
        INSERT INTO student_uploads (id, student_id, category, title, filename, original_name, size, uploaded_at, assignment_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, req.studentId, category, title, file.filename, file.originalname, file.size, uploadedAt, assignmentId);

      if (assignmentId) {
        db.prepare("UPDATE assignments SET completed = 1, completed_at = ? WHERE id = ?").run(uploadedAt, assignmentId);
      }
    });
    tx();

    res.json({
      success: true,
      upload: { id, studentId: req.studentId, category, title, originalName: file.originalname, size: file.size, uploadedAt, assignmentId },
    });
  });
});

// Весь банк задач нужен и ученику (тренажёр), не только учителю — отдельная
// копия эндпоинта под ученическую авторизацию, вместо /api/tasks/all ниже,
// который защищён учительским requireAuth.
app.get("/api/student/tasks/all", requireStudentAuth, (_req: StudentAuthedRequest, res) => {
  const rows = db.prepare("SELECT * FROM tasks ORDER BY number, id").all();
  res.json({ tasks: rows.map(rowToTask) });
});

// Everything below this line requires a logged-in teacher.
// req.teacherId is set by requireAuth and used to scope every query —
// this is the actual fix for "any user sees every other user's data".
app.use("/api", requireAuth);

const topics_info: Record<number, { title: string; topic: string }> = {
  1: { title: "Задание 1: Планиметрия", topic: "Геометрическая задача" },
  2: { title: "Задание 2: Векторы", topic: "Векторы на плоскости" },
  3: { title: "Задание 3: Стереометрия", topic: "Объёмы и площади" },
  4: { title: "Задание 4: Простая вероятность", topic: "Классическая вероятность" },
  5: { title: "Задание 5: Сложная вероятность", topic: "Теоремы о вероятностях" },
  6: { title: "Задание 6: Уравнения", topic: "Простейшие уравнения" },
  7: { title: "Задание 7: Преобразование выражений", topic: "Вычисления" },
  8: { title: "Задание 8: Производная", topic: "Геометрический/физический смысл" },
  9: { title: "Задание 9: Прикладные задачи", topic: "Расчеты по формулам" },
  10: { title: "Задание 10: Текстовые задачи", topic: "Текстовые задачи" },
  11: { title: "Задание 11: Графики функций", topic: "Функции и графики" },
  12: { title: "Задание 12: Исследование функций", topic: "Наибольшее/наименьшее значение" },
  13: { title: "Задание 13: Уравнение", topic: "Уравнение (часть 2)" },
  14: { title: "Задание 14: Стереометрия (часть 2)", topic: "Стереометрия" },
  15: { title: "Задание 15: Неравенство (часть 2)", topic: "Неравенство" },
  16: { title: "Задание 16: Финансовая математика", topic: "Финансовая математика" },
  17: { title: "Задание 17: Планиметрия (часть 2)", topic: "Планиметрия" },
  18: { title: "Задание 18: Параметры", topic: "Параметры" },
  19: { title: "Задание 19: Свойства чисел", topic: "Числа и их свойства" },
};
// ^ fixed vs. old server.ts: that one only covered 1–12, so AI-parsed
// tasks numbered 13–19 fell back to a generic "Задание N" title/topic.

function normalizeTask(task: any): any {
  const num = typeof task.number === "number" ? task.number : (typeof task.kim_number === "number" ? task.kim_number : 1);
  const defaultInfo = topics_info[num] || { title: `Задание ${num}`, topic: `Раздел ${num}` };

  return {
    id: task.id || `custom-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    number: num,
    level: task.level || "profile",
    section: task.section || "part1",
    title: task.title || defaultInfo.title,
    topic: task.topic || defaultInfo.topic,
    points: typeof task.points === "number" ? task.points : 1,
    question: task.question || "",
    correctAnswer: task.correctAnswer || task.correct_answer || "Посмотри на сайте",
    explanation: task.explanation || "",
    difficulty: task.difficulty || "medium",
    imageUrl: task.imageUrl || task.image_url || undefined,
    geogebraUrl: task.geogebraUrl,
  };
}

// --- DB snapshot for this teacher only (replaces GET /api/db over the flat file) ---
app.get("/api/db", (req: AuthedRequest, res) => {
  const students = db
    .prepare("SELECT * FROM students WHERE teacher_id = ? ORDER BY enrolled_at")
    .all(req.teacherId)
    .map(rowToStudent);

  const assignments = db
    .prepare("SELECT * FROM assignments WHERE teacher_id = ? ORDER BY assigned_at DESC")
    .all(req.teacherId)
    .map(rowToAssignment);

  const customTasks = db
    .prepare("SELECT data FROM custom_tasks WHERE teacher_id = ?")
    .all(req.teacherId)
    .map((r: any) => JSON.parse(r.data));

  res.json({ students, assignments, customTasks });
});

// --- Общий банк задач (таблица tasks) ---------------------------------------

// Весь банк одним массивом — то, что раньше давал статический импорт
// mathTasks из tasksData.ts. Каталог заданий и тренажёр по-прежнему работают
// с полным списком в памяти на клиенте, просто теперь он приходит по сети,
// а не зашит в JS-бандл.
app.get("/api/tasks/all", (_req: AuthedRequest, res) => {
  const rows = db.prepare("SELECT * FROM tasks ORDER BY number, id").all();
  res.json({ tasks: rows.map(rowToTask) });
});

app.get("/api/tasks", (req: AuthedRequest, res) => {
  const { number, needsAnswer, needsImage, search, source, page, pageSize } = req.query;

  const where: string[] = [];
  const params: any = {};

  if (number) {
    where.push("number = @number");
    params.number = Number(number);
  }
  if (needsAnswer === "true") {
    where.push("correct_answer = @placeholder");
    params.placeholder = ANSWER_PLACEHOLDER;
  }
  if (needsImage === "true") {
    where.push("(image_url IS NULL OR image_url = '')");
  }
  if (source && /^\d{2}$/.test(String(source))) {
    // Источник закодирован последними 2 цифрами ID (XX-YYY-ZZ), отдельной колонки под него нет.
    where.push("id LIKE @sourcePattern");
    params.sourcePattern = `%-${source}`;
  }
  if (search && String(search).trim()) {
    where.push("(question LIKE @search OR id LIKE @search)");
    params.search = `%${String(search).trim()}%`;
  }

  const whereClause = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const total = (
    db.prepare(`SELECT COUNT(*) as c FROM tasks ${whereClause}`).get(params) as any
  ).c;

  const pageNum = Math.max(1, Number(page) || 1);
  const size = Math.min(200, Math.max(1, Number(pageSize) || 50));
  const offset = (pageNum - 1) * size;

  const rows = db
    .prepare(`SELECT * FROM tasks ${whereClause} ORDER BY number, id LIMIT @limit OFFSET @offset`)
    .all({ ...params, limit: size, offset });

  res.json({
    tasks: rows.map(rowToTask),
    total,
    page: pageNum,
    pageSize: size,
  });
});

app.get("/api/tasks/stats", (_req: AuthedRequest, res) => {
  const total = (db.prepare("SELECT COUNT(*) as c FROM tasks").get() as any).c;
  const needsAnswer = (
    db.prepare("SELECT COUNT(*) as c FROM tasks WHERE correct_answer = ?").get(ANSWER_PLACEHOLDER) as any
  ).c;
  const needsImage = (
    db.prepare("SELECT COUNT(*) as c FROM tasks WHERE image_url IS NULL OR image_url = ''").get() as any
  ).c;
  const byNumber = db
    .prepare(
      `SELECT number,
              COUNT(*) as total,
              SUM(CASE WHEN correct_answer = ? THEN 1 ELSE 0 END) as needsAnswer,
              SUM(CASE WHEN image_url IS NULL OR image_url = '' THEN 1 ELSE 0 END) as needsImage
       FROM tasks GROUP BY number ORDER BY number`
    )
    .all(ANSWER_PLACEHOLDER);
  res.json({ total, needsAnswer, needsImage, byNumber });
});

app.put("/api/tasks/:id", (req: AuthedRequest, res) => {
  const existing = db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id);
  if (!existing) {
    res.status(404).json({ error: "Задача не найдена" });
    return;
  }

  const body = req.body || {};
  const allowed = [
    "title",
    "topic",
    "points",
    "question",
    "correctAnswer",
    "explanation",
    "difficulty",
    "criteria",
    "imageUrl",
    "geogebraUrl",
    "level",
    "section",
  ] as const;

  const columnByField: Record<string, string> = {
    correctAnswer: "correct_answer",
    imageUrl: "image_url",
    geogebraUrl: "geogebra_url",
  };

  const sets: string[] = [];
  const params: any = { id: req.params.id, updated_at: new Date().toISOString() };
  for (const field of allowed) {
    if (field in body) {
      const column = columnByField[field] || field;
      sets.push(`${column} = @${column}`);
      params[column] = body[field] === "" && (field === "criteria" || field === "imageUrl" || field === "geogebraUrl")
        ? null
        : body[field];
    }
  }

  if (sets.length === 0) {
    res.status(400).json({ error: "Нет полей для обновления" });
    return;
  }

  db.prepare(`UPDATE tasks SET ${sets.join(", ")}, updated_at = @updated_at WHERE id = @id`).run(params);

  const updated = db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id);
  res.json({ success: true, task: rowToTask(updated) });
});

// Ручное добавление новой задачи (например уникальный вариант, которого нет
// среди импортированных, или замена задачи-дубликата).
app.post("/api/tasks", (req: AuthedRequest, res) => {
  const body = req.body || {};
  const id = String(body.id || "").trim();

  if (!/^\d{2}-\d{3}-\d{2}$/.test(id)) {
    res.status(400).json({ error: "ID должен быть в формате XX-YYY-ZZ, например 06-188-05" });
    return;
  }
  if (!body.question || !String(body.question).trim()) {
    res.status(400).json({ error: "Заполните условие задачи" });
    return;
  }

  const existing = db.prepare("SELECT id FROM tasks WHERE id = ?").get(id);
  if (existing) {
    res.status(409).json({ error: `Задача с ID ${id} уже существует — используй другой ID или отредактируй существующую` });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO tasks
      (id, number, level, section, title, topic, points, question,
       correct_answer, explanation, difficulty, criteria, image_url, geogebra_url, updated_at)
    VALUES (@id, @number, @level, @section, @title, @topic, @points, @question,
            @correct_answer, @explanation, @difficulty, @criteria, @image_url, @geogebra_url, @updated_at)
  `).run({
    id,
    number: Number(id.split("-")[0]),
    level: body.level || "profile",
    section: body.section || "part1",
    title: body.title || `Задание ${Number(id.split("-")[0])}`,
    topic: body.topic || "",
    points: Number(body.points) || 1,
    question: body.question,
    correct_answer: body.correctAnswer || ANSWER_PLACEHOLDER,
    explanation: body.explanation || "",
    difficulty: body.difficulty || "medium",
    criteria: body.criteria || null,
    image_url: body.imageUrl || null,
    geogebra_url: body.geogebraUrl || null,
    updated_at: now,
  });

  const created = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id);
  res.json({ success: true, task: rowToTask(created) });
});

// Удаление задачи из общего банка. Задача может быть уже кем-то назначена —
// в этом случае не удаляем молча (иначе у ученика в домашке останется
// "битая" ссылка на несуществующий ID), а честно предупреждаем и просим
// подтверждения через ?force=true.
app.delete("/api/tasks/:id", (req: AuthedRequest, res) => {
  const existing = db.prepare("SELECT id FROM tasks WHERE id = ?").get(req.params.id);
  if (!existing) {
    res.status(404).json({ error: "Задача не найдена" });
    return;
  }

  const allAssignments = db.prepare("SELECT id, title, task_ids FROM assignments").all() as any[];
  const usedIn = allAssignments.filter((a) => {
    try {
      return (JSON.parse(a.task_ids) as string[]).includes(req.params.id);
    } catch {
      return false;
    }
  });

  if (usedIn.length > 0 && req.query.force !== "true") {
    res.status(409).json({
      error: `Задача используется в ${usedIn.length} назначенных работах`,
      usedInAssignments: usedIn.map((a) => ({ id: a.id, title: a.title })),
    });
    return;
  }

  db.prepare("DELETE FROM tasks WHERE id = ?").run(req.params.id);
  res.json({ success: true });
});

// --- Материалы: PDF (теория, варианты прошлых лет, пробники) ---------------

const MATERIALS_SELECT = `
  SELECT m.*, g.name as group_name
  FROM materials m LEFT JOIN groups g ON g.id = m.group_id
`;

app.get("/api/materials", (req: AuthedRequest, res) => {
  const { category } = req.query;
  let rows;
  if (category) {
    rows = db
      .prepare(`${MATERIALS_SELECT} WHERE m.category = ? ORDER BY m.uploaded_at DESC`)
      .all(String(category));
  } else {
    rows = db.prepare(`${MATERIALS_SELECT} ORDER BY m.uploaded_at DESC`).all();
  }
  res.json({ materials: (rows as any[]).map(rowToMaterial) });
});

// Групповая привязка материала: undefined/отсутствие поля -> не трогаем,
// пустая строка -> явно снять группу (видно всем), непустая -> проверяем
// владение и сохраняем.
function resolveGroupIdForTeacher(teacherId: string, rawGroupId: any): { ok: true; groupId: string | null } | { ok: false } {
  const groupId = rawGroupId ? String(rawGroupId).trim() : "";
  if (!groupId) return { ok: true, groupId: null };
  const group = db.prepare("SELECT id FROM groups WHERE id = ? AND teacher_id = ?").get(groupId, teacherId);
  if (!group) return { ok: false };
  return { ok: true, groupId };
}

// Материал теории привязывается ЛИБО к номеру задания (1-19), ЛИБО к теме
// из фиксированного списка — никогда к обоим сразу.
// Без объединения по дискриминанту (в проекте выключен strictNullChecks,
// а без него TS ненадёжно сужает такие типы) — просто плоский результат,
// где error !== null означает отказ.
function resolveMaterialTagging(
  rawTaskNumber: any,
  rawTopic: any
): { taskNumber: number | null; topic: string | null; error: string | null } {
  const hasNumber = rawTaskNumber !== undefined && rawTaskNumber !== null && String(rawTaskNumber).trim() !== "";
  const hasTopic = rawTopic !== undefined && rawTopic !== null && String(rawTopic).trim() !== "";

  let taskNumber: number | null = null;
  let topic: string | null = null;

  if (hasNumber) {
    const n = parseInt(String(rawTaskNumber), 10);
    if (!Number.isInteger(n) || n < 1 || n > 20) {
      return { taskNumber: null, topic: null, error: "Номер задания должен быть от 1 до 20" };
    }
    taskNumber = n;
  }
  if (hasTopic) {
    const t = String(rawTopic).trim();
    if (!MATERIAL_TOPICS.includes(t as any)) {
      return { taskNumber: null, topic: null, error: "Неизвестная тема" };
    }
    topic = t;
  }
  // Материал можно привязать и к номеру задания, и к теме одновременно —
  // раньше это было запрещено, но на практике нужно и то, и другое сразу
  // (например, файл относится и к заданию №3, и к теме "Стереометрия").
  return { taskNumber, topic, error: null };
}

app.post("/api/materials", (req: AuthedRequest, res) => {
  materialsUpload.single("file")(req as any, res as any, (err: any) => {
    if (err) {
      res.status(400).json({ error: err.message || "Не удалось загрузить файл" });
      return;
    }
    const file = (req as any).file;
    if (!file) {
      res.status(400).json({ error: "Файл не передан" });
      return;
    }
    const category = String(req.body.category || "other");
    if (!MATERIAL_CATEGORIES.includes(category as any)) {
      fs.unlink(file.path, () => {});
      res.status(400).json({ error: "Неизвестная категория материала" });
      return;
    }
    const groupResolution = resolveGroupIdForTeacher(req.teacherId!, req.body.groupId);
    if (!groupResolution.ok) {
      fs.unlink(file.path, () => {});
      res.status(400).json({ error: "Группа не найдена" });
      return;
    }
    const tagging = resolveMaterialTagging(req.body.taskNumber, req.body.topic);
    if (tagging.error) {
      fs.unlink(file.path, () => {});
      res.status(400).json({ error: tagging.error });
      return;
    }
    const title = String(req.body.title || file.originalname).trim();
    const id = "material-" + randomUUID();
    const uploadedAt = new Date().toISOString();

    db.prepare(`
      INSERT INTO materials (id, category, title, filename, original_name, size, uploaded_at, group_id, task_number, topic)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      category,
      title,
      file.filename,
      file.originalname,
      file.size,
      uploadedAt,
      groupResolution.groupId,
      tagging.taskNumber,
      tagging.topic
    );

    const created = db.prepare(`${MATERIALS_SELECT} WHERE m.id = ?`).get(id);
    res.json({ success: true, material: rowToMaterial(created) });
  });
});

app.put("/api/materials/:id", (req: AuthedRequest, res) => {
  const existing = db.prepare("SELECT id FROM materials WHERE id = ?").get(req.params.id);
  if (!existing) {
    res.status(404).json({ error: "Файл не найден" });
    return;
  }

  const body = req.body || {};
  const sets: string[] = [];
  const params: any[] = [];

  if (typeof body.title === "string" && body.title.trim()) {
    sets.push("title = ?");
    params.push(body.title.trim());
  }
  if (typeof body.category === "string") {
    if (!MATERIAL_CATEGORIES.includes(body.category as any)) {
      res.status(400).json({ error: "Неизвестная категория материала" });
      return;
    }
    sets.push("category = ?");
    params.push(body.category);
  }
  if ("groupId" in body) {
    const groupResolution = resolveGroupIdForTeacher(req.teacherId!, body.groupId);
    if (!groupResolution.ok) {
      res.status(400).json({ error: "Группа не найдена" });
      return;
    }
    sets.push("group_id = ?");
    params.push(groupResolution.groupId);
  }
  if ("taskNumber" in body || "topic" in body) {
    const tagging = resolveMaterialTagging(body.taskNumber, body.topic);
    if (tagging.error) {
      res.status(400).json({ error: tagging.error });
      return;
    }
    sets.push("task_number = ?", "topic = ?");
    params.push(tagging.taskNumber, tagging.topic);
  }

  if (sets.length === 0) {
    res.status(400).json({ error: "Нет полей для обновления" });
    return;
  }

  params.push(req.params.id);
  db.prepare(`UPDATE materials SET ${sets.join(", ")} WHERE id = ?`).run(...params);

  const updated = db.prepare(`${MATERIALS_SELECT} WHERE m.id = ?`).get(req.params.id);
  res.json({ success: true, material: rowToMaterial(updated) });
});

app.get("/api/materials/:id/download", (req: AuthedRequest, res) => {
  const row = db.prepare("SELECT * FROM materials WHERE id = ?").get(req.params.id) as any;
  if (!row) {
    res.status(404).json({ error: "Файл не найден" });
    return;
  }
  const filePath = path.join(MATERIALS_DIR, row.filename);
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: "Файл отсутствует на диске (возможно, был удалён вручную)" });
    return;
  }
  res.download(filePath, row.original_name);
});

app.delete("/api/materials/:id", (req: AuthedRequest, res) => {
  const row = db.prepare("SELECT * FROM materials WHERE id = ?").get(req.params.id) as any;
  if (!row) {
    res.status(404).json({ error: "Файл не найден" });
    return;
  }
  const filePath = path.join(MATERIALS_DIR, row.filename);
  fs.unlink(filePath, () => {}); // не страшно, если файла уже нет на диске
  db.prepare("DELETE FROM materials WHERE id = ?").run(req.params.id);
  res.json({ success: true });
});

app.post("/api/custom-tasks", (req: AuthedRequest, res) => {
  const newTasks = req.body.tasks;
  if (!Array.isArray(newTasks)) {
    res.status(400).json({ error: "Invalid tasks array" });
    return;
  }
  const insert = db.prepare("INSERT INTO custom_tasks (id, teacher_id, data) VALUES (?, ?, ?)");
  const tx = db.transaction((tasks: any[]) => {
    for (const t of tasks) {
      const normalized = normalizeTask(t);
      insert.run(normalized.id, req.teacherId, JSON.stringify(normalized));
    }
  });
  tx(newTasks);

  const customTasks = db
    .prepare("SELECT data FROM custom_tasks WHERE teacher_id = ?")
    .all(req.teacherId)
    .map((r: any) => JSON.parse(r.data));
  res.json({ success: true, tasks: customTasks });
});

app.delete("/api/custom-tasks", (req: AuthedRequest, res) => {
  db.prepare("DELETE FROM custom_tasks WHERE teacher_id = ?").run(req.teacherId);
  res.json({ success: true, tasks: [] });
});

// --- Учебные группы -----------------------------------------------------

app.get("/api/groups", (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT g.*, COUNT(s.id) as student_count
       FROM groups g LEFT JOIN students s ON s.group_id = g.id
       WHERE g.teacher_id = ?
       GROUP BY g.id
       ORDER BY g.created_at`
    )
    .all(req.teacherId);
  res.json({ groups: rows.map(rowToGroup) });
});

app.post("/api/groups", (req: AuthedRequest, res) => {
  const name = String(req.body?.name || "").trim();
  if (!name) {
    res.status(400).json({ error: "Укажите название группы" });
    return;
  }
  const id = "group-" + randomUUID();
  const createdAt = new Date().toISOString();
  db.prepare("INSERT INTO groups (id, teacher_id, name, created_at) VALUES (?, ?, ?, ?)").run(
    id,
    req.teacherId,
    name,
    createdAt
  );
  res.json({ success: true, group: rowToGroup({ id, name, created_at: createdAt, student_count: 0 }) });
});

app.put("/api/groups/:id", (req: AuthedRequest, res) => {
  const name = String(req.body?.name || "").trim();
  if (!name) {
    res.status(400).json({ error: "Укажите название группы" });
    return;
  }
  const result = db
    .prepare("UPDATE groups SET name = ? WHERE id = ? AND teacher_id = ?")
    .run(name, req.params.id, req.teacherId);
  if (result.changes === 0) {
    res.status(404).json({ error: "Группа не найдена" });
    return;
  }
  res.json({ success: true });
});

app.delete("/api/groups/:id", (req: AuthedRequest, res) => {
  // ON DELETE SET NULL на students.group_id / materials.group_id сам разгруппирует
  // учеников и материалы — отдельно чистить их не нужно.
  const result = db
    .prepare("DELETE FROM groups WHERE id = ? AND teacher_id = ?")
    .run(req.params.id, req.teacherId);
  if (result.changes === 0) {
    res.status(404).json({ error: "Группа не найдена" });
    return;
  }
  res.json({ success: true });
});

app.post("/api/students", (req: AuthedRequest, res) => {
  const { name, groupId } = req.body;
  if (!name || name.trim() === "") {
    res.status(400).json({ error: "Имя ученика не может быть пустым" });
    return;
  }

  let ownedGroupId: string | null = null;
  if (groupId) {
    const group = db.prepare("SELECT id FROM groups WHERE id = ? AND teacher_id = ?").get(groupId, req.teacherId);
    if (!group) {
      res.status(400).json({ error: "Группа не найдена" });
      return;
    }
    ownedGroupId = String(groupId);
  }

  const id = "student-" + randomUUID();
  const enrolledAt = new Date().toISOString();

  const username = req.body.username ? String(req.body.username).trim() : generateUsername(name);
  const password = req.body.password ? String(req.body.password) : generatePassword();
  if (password.length < 4) {
    res.status(400).json({ error: "Пароль слишком короткий" });
    return;
  }
  const passwordHash = bcrypt.hashSync(password, 12);

  try {
    db.prepare(
      "INSERT INTO students (id, teacher_id, name, enrolled_at, username, password_hash, group_id) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run(id, req.teacherId, name.trim(), enrolledAt, username, passwordHash, ownedGroupId);
  } catch (e: any) {
    if (String(e.message).includes("UNIQUE")) {
      res.status(409).json({ error: `Логин "${username}" уже занят — укажи другой` });
      return;
    }
    throw e;
  }

  // Пароль в открытом виде отдаём только этот единственный раз — сохрани его
  // сейчас (скопировать/переслать ученику), повторно сервер его не покажет.
  res.json({
    success: true,
    student: { id, name: name.trim(), enrolledAt, username, hasAccount: true, groupId: ownedGroupId },
    credentials: { username, password },
  });
});

app.put("/api/students/:id/group", (req: AuthedRequest, res) => {
  const student = db
    .prepare("SELECT id FROM students WHERE id = ? AND teacher_id = ?")
    .get(req.params.id, req.teacherId);
  if (!student) {
    res.status(404).json({ error: "Ученик не найден" });
    return;
  }

  const groupId = req.body?.groupId || null;
  if (groupId) {
    const group = db.prepare("SELECT id FROM groups WHERE id = ? AND teacher_id = ?").get(groupId, req.teacherId);
    if (!group) {
      res.status(400).json({ error: "Группа не найдена" });
      return;
    }
  }

  db.prepare("UPDATE students SET group_id = ? WHERE id = ?").run(groupId, req.params.id);
  res.json({ success: true, groupId });
});

app.post("/api/students/:id/reset-password", (req: AuthedRequest, res) => {
  const student = db
    .prepare("SELECT id, name, username FROM students WHERE id = ? AND teacher_id = ?")
    .get(req.params.id, req.teacherId) as any;
  if (!student) {
    res.status(404).json({ error: "Ученик не найден" });
    return;
  }
  // Старые ученики (заведённые до логинов/паролей) могли остаться без username —
  // на сброс пароля заодно выдаём его, иначе новый пароль будет не к чему привязать.
  const username = student.username || generateUsername(student.name);
  const password = generatePassword();
  const passwordHash = bcrypt.hashSync(password, 12);
  db.prepare("UPDATE students SET password_hash = ?, username = ? WHERE id = ?").run(
    passwordHash,
    username,
    req.params.id
  );
  res.json({ success: true, credentials: { username, password } });
});

app.get("/api/students/:id/stats", (req: AuthedRequest, res) => {
  const student = db
    .prepare("SELECT id FROM students WHERE id = ? AND teacher_id = ?")
    .get(req.params.id, req.teacherId);
  if (!student) {
    res.status(404).json({ error: "Ученик не найден" });
    return;
  }
  res.json(computeStudentStats(req.params.id));
});

app.get("/api/students/:id/uploads", (req: AuthedRequest, res) => {
  const student = db
    .prepare("SELECT id FROM students WHERE id = ? AND teacher_id = ?")
    .get(req.params.id, req.teacherId);
  if (!student) {
    res.status(404).json({ error: "Ученик не найден" });
    return;
  }
  const rows = db
    .prepare("SELECT * FROM student_uploads WHERE student_id = ? ORDER BY uploaded_at DESC")
    .all(req.params.id);
  res.json({ uploads: rows.map(rowToUpload) });
});

app.get("/api/students/:id/uploads/:uploadId/download", (req: AuthedRequest, res) => {
  const student = db
    .prepare("SELECT id FROM students WHERE id = ? AND teacher_id = ?")
    .get(req.params.id, req.teacherId);
  if (!student) {
    res.status(404).json({ error: "Ученик не найден" });
    return;
  }
  const row = db
    .prepare("SELECT * FROM student_uploads WHERE id = ? AND student_id = ?")
    .get(req.params.uploadId, req.params.id) as any;
  if (!row) {
    res.status(404).json({ error: "Файл не найден" });
    return;
  }
  const filePath = path.join(STUDENT_UPLOADS_DIR, row.filename);
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: "Файл отсутствует на диске" });
    return;
  }
  res.download(filePath, row.original_name);
});

app.delete("/api/students/:id", (req: AuthedRequest, res) => {
  // Scoped by teacher_id so you can't delete another teacher's student by guessing an id.
  const result = db
    .prepare("DELETE FROM students WHERE id = ? AND teacher_id = ?")
    .run(req.params.id, req.teacherId);
  if (result.changes === 0) {
    res.status(404).json({ error: "Ученик не найден" });
    return;
  }
  // assignments cascade-delete via the FK ON DELETE CASCADE
  res.json({ success: true });
});

// multipart: учитель может (необязательно) приложить файл к заданию —
// поэтому JSON-тело здесь не годится, studentIds/taskIds приходят как
// JSON-строки внутри полей формы.
app.post("/api/assignments", (req: AuthedRequest, res) => {
  assignmentAttachmentUpload.single("attachment")(req as any, res as any, (uploadErr: any) => {
    if (uploadErr) {
      res.status(400).json({ error: uploadErr.message || "Не удалось загрузить файл" });
      return;
    }

    const file = (req as any).file; // необязателен
    const cleanupFile = () => {
      if (file) fs.unlink(file.path, () => {});
    };

    let studentIds: string[];
    let taskIds: string[];
    try {
      studentIds = JSON.parse(req.body.studentIds || "[]");
      taskIds = JSON.parse(req.body.taskIds || "[]");
    } catch {
      cleanupFile();
      res.status(400).json({ error: "Некорректные данные формы" });
      return;
    }
    const { title, description, type, deadline, submissionMode } = req.body;
    const mode = submissionMode === "file" ? "file" : "tasks";

    if (!studentIds || !Array.isArray(studentIds) || studentIds.length === 0) {
      cleanupFile();
      res.status(400).json({ error: "Не выбраны ученики" });
      return;
    }
    if (!title || !title.trim()) {
      cleanupFile();
      res.status(400).json({ error: "Укажите название работы" });
      return;
    }
    if (mode === "tasks") {
      if (!taskIds || !Array.isArray(taskIds) || taskIds.length === 0) {
        cleanupFile();
        res.status(400).json({ error: "Добавьте хотя бы одну задачу" });
        return;
      }
    } else if (!description || !description.trim()) {
      cleanupFile();
      res.status(400).json({ error: "Опишите, что нужно сдать" });
      return;
    }

    // Make sure every studentId actually belongs to this teacher.
    const ownedStudents = new Set(
      (db.prepare("SELECT id FROM students WHERE teacher_id = ?").all(req.teacherId) as any[]).map(
        (s) => s.id
      )
    );
    const invalid = studentIds.filter((id: string) => !ownedStudents.has(id));
    if (invalid.length > 0) {
      cleanupFile();
      res.status(403).json({ error: "Один или несколько учеников вам не принадлежат" });
      return;
    }

    const effectiveTaskIds = mode === "file" ? [] : taskIds;

    const insert = db.prepare(`
      INSERT INTO assignments
        (id, teacher_id, student_id, title, description, type, task_ids, deadline, assigned_at, max_points, submission_mode, attachment_filename, attachment_original_name, attachment_size)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const assignedAt = new Date().toISOString();
    const created: any[] = [];
    const tx = db.transaction(() => {
      for (const studentId of studentIds) {
        const id = "assign-" + randomUUID();
        insert.run(
          id,
          req.teacherId,
          studentId,
          title.trim(),
          description ? description.trim() : "",
          type || "homework",
          JSON.stringify(effectiveTaskIds),
          deadline || null,
          assignedAt,
          effectiveTaskIds.length,
          mode,
          file ? file.filename : null,
          file ? file.originalname : null,
          file ? file.size : null
        );
        const row = db.prepare("SELECT * FROM assignments WHERE id = ?").get(id);
        created.push(rowToAssignment(row));
      }
    });
    tx();

    res.json({ success: true, assignments: created });
  });
});

app.get("/api/assignments/:id/attachment", (req: AuthedRequest, res) => {
  const row = db
    .prepare("SELECT attachment_filename, attachment_original_name FROM assignments WHERE id = ? AND teacher_id = ?")
    .get(req.params.id, req.teacherId) as any;
  if (!row || !row.attachment_filename) {
    res.status(404).json({ error: "Файл не найден" });
    return;
  }
  const filePath = path.join(ASSIGNMENT_ATTACHMENTS_DIR, row.attachment_filename);
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: "Файл отсутствует на диске" });
    return;
  }
  res.download(filePath, row.attachment_original_name);
});

// Проверка учителем сданной работы: выставляет финальный балл, комментарий
// и, необязательно, файл с проверенной/размеченной работой. multipart —
// как и создание задания, файл необязателен. Ответы/авто-результаты
// (student_answers, task_states) не трогает — это детализация, которую
// учитель просматривает, а не переписывает.
app.put("/api/assignments/:id", (req: AuthedRequest, res) => {
  assignmentAttachmentUpload.single("reviewAttachment")(req as any, res as any, (uploadErr: any) => {
    if (uploadErr) {
      res.status(400).json({ error: uploadErr.message || "Не удалось загрузить файл" });
      return;
    }

    const file = (req as any).file; // необязателен
    const cleanupFile = () => {
      if (file) fs.unlink(file.path, () => {});
    };

    const existing: any = db
      .prepare("SELECT * FROM assignments WHERE id = ? AND teacher_id = ?")
      .get(req.params.id, req.teacherId);
    if (!existing) {
      cleanupFile();
      res.status(404).json({ error: "Работа не найдена" });
      return;
    }
    if (!existing.completed) {
      cleanupFile();
      res.status(400).json({ error: "Ученик ещё не сдал эту работу" });
      return;
    }

    const body = req.body || {};

    // Старый файл проверки (если это повторная проверка с новым файлом) —
    // не оставляем сиротой на диске.
    if (file && existing.review_attachment_filename) {
      fs.unlink(path.join(ASSIGNMENT_ATTACHMENTS_DIR, existing.review_attachment_filename), () => {});
    }

    db.prepare(
      `UPDATE assignments SET
        score = ?, teacher_feedback = ?, reviewed = 1, reviewed_at = ?
        ${file ? ", review_attachment_filename = ?, review_attachment_original_name = ?, review_attachment_size = ?" : ""}
       WHERE id = ?`
    ).run(
      ...(file
        ? [
            body.score ?? existing.score,
            body.teacherFeedback ?? existing.teacher_feedback,
            new Date().toISOString(),
            file.filename,
            file.originalname,
            file.size,
            req.params.id,
          ]
        : [
            body.score ?? existing.score,
            body.teacherFeedback ?? existing.teacher_feedback,
            new Date().toISOString(),
            req.params.id,
          ])
    );

    const updated = db.prepare("SELECT * FROM assignments WHERE id = ?").get(req.params.id);
    res.json({ success: true, assignment: rowToAssignment(updated) });
  });
});

app.get("/api/assignments/:id/review-attachment", (req: AuthedRequest, res) => {
  const row = db
    .prepare("SELECT review_attachment_filename, review_attachment_original_name FROM assignments WHERE id = ? AND teacher_id = ?")
    .get(req.params.id, req.teacherId) as any;
  if (!row || !row.review_attachment_filename) {
    res.status(404).json({ error: "Файл не найден" });
    return;
  }
  const filePath = path.join(ASSIGNMENT_ATTACHMENTS_DIR, row.review_attachment_filename);
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: "Файл отсутствует на диске" });
    return;
  }
  res.download(filePath, row.review_attachment_original_name);
});

app.delete("/api/assignments/:id", (req: AuthedRequest, res) => {
  const result = db
    .prepare("DELETE FROM assignments WHERE id = ? AND teacher_id = ?")
    .run(req.params.id, req.teacherId);
  if (result.changes === 0) {
    res.status(404).json({ error: "Работа не найдена" });
    return;
  }
  res.json({ success: true });
});


// --- Vite dev-server / static files ---
const startServer = async () => {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => res.sendFile(path.join(distPath, "index.html")));
  }

  app.listen(PORT, HOST, () => {
    console.log(`=========================================`);
    console.log(`🚀 LabExam запущен на локальном сервере:`);
    console.log(`👉 http://localhost:${PORT}`);
    console.log(`👉 Хост: ${HOST}`);
    console.log(`=========================================`);
  });
};

startServer();
