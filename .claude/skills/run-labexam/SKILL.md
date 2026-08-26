---
name: run-labexam
description: Run, drive, and screenshot the LabExam web app (React + Express + SQLite) — use when asked to start LabExam, launch the dev server, click through the UI, verify a UI/CSS fix visually, or take a screenshot of a page/flow in this project.
---

Paths below are relative to the repo root (`<unit>` = this whole repo — a
single Node/Express server that both serves the API and, in dev, proxies
Vite for the React frontend).

LabExam is driven with a small custom Playwright REPL driver
(`.claude/skills/run-labexam/driver.mjs`) — `chromium-cli` is not available
in this environment, so this driver fills that role directly against
`playwright`'s `chromium` module (headless, no `_electron`, no xvfb needed
on Windows). It reads line-delimited commands from stdin and drives one
persistent page; screenshots land in
`.claude/skills/run-labexam/screenshots/`.

## Prerequisites

Already installed in this repo — nothing to redo:

```bash
npm install -D playwright   # already in package.json devDependencies
npx playwright install chromium   # downloads the browser binary once, ~300MB
```

(`playwright install chromium` only needs to run again if `node_modules`
or the Playwright version changes — the browser binary lives outside the
repo, under `%LOCALAPPDATA%\ms-playwright`.)

## Build

No build needed to drive the app — `npm run dev` serves the React
frontend straight from source via Vite (transformed on request). A
production build (`npm run build` → `dist/`) is a separate concern, only
relevant for deploy, not for driving/screenshotting.

## Run (agent path)

1. **Start the dev server** (skip if `curl -s localhost:3000` already
   answers — don't launch a second one, you'll hit `EADDRINUSE`):

   ```bash
   npm run dev > /tmp/labexam-dev.log 2>&1 &
   timeout 30 bash -c 'until curl -sf http://localhost:3000 >/dev/null; do sleep 1; done'
   ```

2. **Drive it** — pipe commands to the driver, one per line:

   ```bash
   node .claude/skills/run-labexam/driver.mjs <<'EOF'
   nav http://localhost:3000
   wait-for text=LabExam
   screenshot 01-landing
   console --errors
   EOF
   ```

   Commands:
   | Command | Does |
   |---|---|
   | `nav <url>` | navigate |
   | `wait-for text=<substring>` | wait until that text appears anywhere |
   | `wait-for <css selector>` | wait until selector matches |
   | `click <css selector>` | click first match |
   | `fill <css selector> <value>` | fill an input (real Playwright fill — fires React's `onChange`, unlike `eval el.value=`) |
   | `press <key>` | press a key on the focused element, e.g. `press Enter` |
   | `screenshot [name]` | saves `screenshots/<name>.png` (auto-numbered if omitted) |
   | `console --errors` | print console/page errors captured so far |
   | `eval <js>` | evaluate JS in the page, print the result |
   | `quit` | close the browser (or just let stdin close — same effect) |

   The driver keeps ONE page/session across all commands in a run (cookies
   persist), but each new `node driver.mjs` invocation is a fresh browser
   with no login state — script a full flow (including login) in one
   heredoc, don't split it across invocations expecting session continuity.

3. **Stop the server** when done:

   ```bash
   lsof -ti:3000 -sTCP:LISTEN 2>/dev/null | xargs -r kill 2>/dev/null || \
     powershell -Command "Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object { try { Stop-Process -Id \$_ -Force -ErrorAction Stop } catch {} }"
   ```

## Direct invocation (no browser needed for most PRs)

Most backend changes in this project don't need a browser at all — the
API is trivially drivable with `curl`, which is faster and more precise
than clicking through the UI:

```bash
curl -s -c /tmp/cookies.txt -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" -d '{"email":"t@example.com","password":"testpass123","name":"T"}'
curl -s -b /tmp/cookies.txt http://localhost:3000/api/db
```

Reach for the browser driver specifically when the change is in
rendering/CSS/layout/client-side interaction — like confirming a button
is actually visible, not just that its click handler is wired correctly.

## Run (human path)

`npm run dev`, then open `http://localhost:3000` in a real browser.
Ctrl+C to stop. Nothing headless-specific here — same server either way.

## Gotchas

- **The app "logs you in" as the teacher by default with no real
  session.** `user.isLoggedIn` defaults to `true` client-side (a leftover
  single-owner-demo default), so a fresh `nav` shows "Владислав" already
  logged in, header shows a logout icon instead of "Войти"/"Регистрация".
  **Click `#btn-logout` first** before scripting any login flow, or the
  login button you're waiting for will never appear and `wait-for` will
  time out at 15s per step, burning the whole heredoc's time budget.
- **Auth modal has a role toggle, not two separate modals.** After
  `#btn-login-open`, teacher email/password shows by default; click
  `#btn-auth-role-student` first to switch to the student username/password
  form (`input[placeholder*="Логин"]` / `input[type="password"]`).
- **`fill`, never `eval el.value = …`.** The login/assignment forms are
  React-controlled inputs; setting `.value` via `eval` doesn't fire
  React's `onChange` and the form will submit empty. Playwright's `fill`
  goes through real input events and works correctly.
- **Cyrillic text through `curl` in Git Bash mangles.** If you set up
  fixtures via `curl -d '{"name":"Иван Иванов"}'` inline, the string
  arrives corrupted server-side (confirmed: shell/codepage issue, not a
  server bug). Use plain ASCII names for driver-script fixtures, or write
  the JSON body to a UTF-8 file first and pass `--data-binary @file.json`.
- **`EADDRINUSE` on port 3000.** This project's dev server has been
  started and left running by past sessions more than once. Always
  `curl -sf http://localhost:3000` before launching a new one.
- **Console errors on first `nav` are expected noise, not a failure.**
  A fresh anonymous page load fires several `/api/...` calls that 401
  (session-check calls the app makes optimistically) — the app already
  handles these gracefully. Only worry about errors that appear *after*
  a real login, or actual `[pageerror]` (uncaught exception) entries.
- **Windows path with spaces + Cyrillic (`Рабочий стол`).** Works fine
  from Git Bash / the driver itself (ESM `import.meta.url` handles it),
  but don't hand-roll paths with unquoted bash string ops — quote
  everything, or use the already-resolved `__dirname` in the driver.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `wait-for` times out immediately on a login-related selector | You forgot to `click #btn-logout` first — see Gotchas. |
| `npx playwright install chromium` re-downloads every run | Normal only the first time per machine; if it re-downloads every run, `%LOCALAPPDATA%\ms-playwright` is being cleared somehow — not expected, investigate rather than just re-running. |
| Screenshot is the blurred/dimmed page behind a modal | You screenshotted before the modal's open animation finished — add a `wait-for` on something inside the modal (not just the modal container) before `screenshot`. |
| `EADDRINUSE: address already in use 0.0.0.0:3000` | A server from an earlier session is still up — reuse it (`curl -sf localhost:3000` first) instead of relaunching. |
