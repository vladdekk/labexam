/**
 * Auth: teachers register/log in with email+password. A JWT is set as an
 * httpOnly cookie (not readable by JS -> not stealable via XSS in the page).
 * Every data endpoint runs through requireAuth, which resolves req.teacherId
 * from that cookie — this is what makes teacher A unable to see teacher B's
 * students/assignments.
 *
 * Install: npm install bcryptjs jsonwebtoken cookie-parser
 *          npm install -D @types/bcryptjs @types/jsonwebtoken @types/cookie-parser
 */
import { Router, Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
// randomUUID больше не используется напрямую — было нужно только для /register (сейчас отключён, см. ниже)
import dotenv from "dotenv";
import { db } from "./db";

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  // Fail loudly at boot rather than silently signing tokens with a guessable default.
  throw new Error(
    "JWT_SECRET is not set. Add a long random string to .env (e.g. `openssl rand -hex 32`)."
  );
}

const COOKIE_NAME = "egemaster_token";
const TOKEN_TTL = "30d";

export interface AuthedRequest extends Request {
  teacherId?: string;
}

function setAuthCookie(res: Response, teacherId: string) {
  const token = jwt.sign({ sub: teacherId }, JWT_SECRET!, { expiresIn: TOKEN_TTL });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) {
    res.status(401).json({ error: "Требуется вход в аккаунт" });
    return;
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET!) as { sub: string };
    req.teacherId = payload.sub;
    next();
  } catch {
    res.status(401).json({ error: "Сессия истекла, войдите снова" });
  }
}

export const authRouter = Router();

// Регистрация отключена: пока планируется только один преподаватель (владелец
// сайта), ученикам логин/пароль выдаёт преподаватель вручную через ЛК.
// Исходная логика оставлена ниже закомментированной, чтобы легко вернуть.
authRouter.post("/register", (_req, res) => {
  res.status(403).json({ error: "Регистрация новых аккаунтов сейчас отключена" });
});

/*
authRouter.post("/register", (req, res) => {
  const { email, password, name } = req.body;
  if (!email || !password || !name) {
    res.status(400).json({ error: "Заполните имя, e-mail и пароль" });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: "Пароль должен быть не короче 8 символов" });
    return;
  }

  const existing = db.prepare("SELECT id FROM teachers WHERE email = ?").get(email.toLowerCase());
  if (existing) {
    res.status(409).json({ error: "Этот e-mail уже зарегистрирован" });
    return;
  }

  const id = "teacher-" + randomUUID();
  const passwordHash = bcrypt.hashSync(password, 12);
  db.prepare(
    "INSERT INTO teachers (id, email, password_hash, name, created_at) VALUES (?, ?, ?, ?, ?)"
  ).run(id, email.toLowerCase(), passwordHash, name.trim(), new Date().toISOString());

  setAuthCookie(res, id);
  res.json({ success: true, teacher: { id, email: email.toLowerCase(), name: name.trim() } });
});
*/

authRouter.post("/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: "Введите e-mail и пароль" });
    return;
  }

  const row: any = db
    .prepare("SELECT * FROM teachers WHERE email = ?")
    .get(String(email).toLowerCase());

  // Same error for "no such user" and "wrong password" — don't leak which one it was.
  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    res.status(401).json({ error: "Неверный e-mail или пароль" });
    return;
  }

  setAuthCookie(res, row.id);
  res.json({ success: true, teacher: { id: row.id, email: row.email, name: row.name } });
});

authRouter.post("/logout", (_req, res) => {
  res.clearCookie(COOKIE_NAME);
  res.json({ success: true });
});

authRouter.get("/me", requireAuth, (req: AuthedRequest, res) => {
  const row: any = db
    .prepare("SELECT id, email, name FROM teachers WHERE id = ?")
    .get(req.teacherId);
  if (!row) {
    res.status(401).json({ error: "Аккаунт не найден" });
    return;
  }
  res.json({ teacher: row });
});
