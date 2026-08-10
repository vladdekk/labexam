/**
 * Авторизация учеников. Отдельная от учительской (auth.ts):
 * - отдельная httpOnly cookie (egemaster_student_token), чтобы сессии учителя
 *   и ученика не путались, даже если оба заходят с одного браузера/устройства
 * - у ученика нет саморегистрации: логин и пароль выдаёт учитель при
 *   зачислении (или сбрасывает через /api/students/:id/reset-password),
 *   см. server.ts
 * - requireStudentAuth кладёт req.studentId — все /api/student/* эндпоинты
 *   в server.ts используют именно его, а не req.teacherId, так что ученик
 *   физически не может получить доступ к данным других учеников
 */
import { Router, Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "./db";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error(
    "JWT_SECRET is not set. Add a long random string to .env (e.g. `openssl rand -hex 32`)."
  );
}

const COOKIE_NAME = "egemaster_student_token";
const TOKEN_TTL = "90d"; // ученики реже меняют устройства/чистят куки, чем есть смысл держать сессию короче

export interface StudentAuthedRequest extends Request {
  studentId?: string;
}

function setStudentCookie(res: Response, studentId: string) {
  const token = jwt.sign({ sub: studentId, role: "student" }, JWT_SECRET!, { expiresIn: TOKEN_TTL });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 90 * 24 * 60 * 60 * 1000,
  });
}

export function requireStudentAuth(req: StudentAuthedRequest, res: Response, next: NextFunction) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) {
    res.status(401).json({ error: "Требуется вход в личный кабинет ученика" });
    return;
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET!) as { sub: string; role: string };
    if (payload.role !== "student") {
      res.status(401).json({ error: "Неверный тип сессии" });
      return;
    }
    req.studentId = payload.sub;
    next();
  } catch {
    res.status(401).json({ error: "Сессия истекла, войдите снова" });
  }
}

export const studentAuthRouter = Router();

studentAuthRouter.post("/login", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    res.status(400).json({ error: "Введите логин и пароль" });
    return;
  }

  const row: any = db
    .prepare("SELECT * FROM students WHERE username = ?")
    .get(String(username).trim());

  if (!row || !row.password_hash || !bcrypt.compareSync(password, row.password_hash)) {
    res.status(401).json({ error: "Неверный логин или пароль" });
    return;
  }

  setStudentCookie(res, row.id);
  res.json({ success: true, student: { id: row.id, name: row.name, username: row.username } });
});

studentAuthRouter.post("/logout", (_req, res) => {
  res.clearCookie(COOKIE_NAME);
  res.json({ success: true });
});

studentAuthRouter.get("/me", requireStudentAuth, (req: StudentAuthedRequest, res) => {
  const row: any = db
    .prepare("SELECT id, name, username FROM students WHERE id = ?")
    .get(req.studentId);
  if (!row) {
    res.status(401).json({ error: "Аккаунт не найден" });
    return;
  }
  res.json({ student: row });
});
