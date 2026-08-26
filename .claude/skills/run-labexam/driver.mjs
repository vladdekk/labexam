#!/usr/bin/env node
// Minimal chromium-cli-style REPL driver for LabExam, built on Playwright
// directly (no `chromium-cli` binary available in this environment).
// Reads line-delimited commands from stdin, drives one persistent headless
// Chromium page, writes screenshots next to this file.
//
// Commands (one per line):
//   nav <url>                    navigate
//   wait-for text=<substring>    wait until text appears anywhere on page
//   wait-for <css selector>      wait until selector matches
//   click <css selector>         click first match
//   fill <css selector> <value>  fill an input/textarea (fires React onChange)
//   press <key>                  press a key (e.g. Enter) on the focused element
//   screenshot [name]            save screenshots/<name|auto-index>.png
//   console --errors             print captured console errors + page errors so far
//   eval <js>                    evaluate JS in the page, print the result
//   quit                         close the browser and exit
//
// Usage: node driver.mjs   (then type commands, one per line, Ctrl+D to end)
//    or: node driver.mjs < commands.txt

import { chromium } from 'playwright';
import { createInterface } from 'node:readline';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOT_DIR = path.join(__dirname, 'screenshots');

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

const consoleErrors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => {
  consoleErrors.push(`[pageerror] ${err.message}`);
});

let shotIndex = 0;

function parseArgs(rest) {
  // Simple splitter that keeps quoted "..." groups together.
  const args = [];
  const re = /"([^"]*)"|(\S+)/g;
  let m;
  while ((m = re.exec(rest))) args.push(m[1] !== undefined ? m[1] : m[2]);
  return args;
}

async function run(line) {
  const trimmed = line.trim();
  if (!trimmed) return;
  const [cmd, ...restParts] = trimmed.split(/\s+/);
  const rest = trimmed.slice(cmd.length).trim();
  const args = parseArgs(rest);

  try {
    switch (cmd) {
      case 'nav': {
        await page.goto(args[0], { waitUntil: 'domcontentloaded' });
        console.log(`ok nav ${args[0]}`);
        break;
      }
      case 'wait-for': {
        const target = args[0];
        if (target.startsWith('text=')) {
          const text = target.slice(5);
          await page.getByText(text, { exact: false }).first().waitFor({ timeout: 15000 });
        } else {
          await page.waitForSelector(target, { timeout: 15000 });
        }
        console.log(`ok wait-for ${target}`);
        break;
      }
      case 'click': {
        await page.click(args[0], { timeout: 10000 });
        console.log(`ok click ${args[0]}`);
        break;
      }
      case 'fill': {
        const [selector, ...valueParts] = args;
        await page.fill(selector, valueParts.join(' '), { timeout: 10000 });
        console.log(`ok fill ${selector}`);
        break;
      }
      case 'press': {
        await page.keyboard.press(args[0]);
        console.log(`ok press ${args[0]}`);
        break;
      }
      case 'screenshot': {
        const name = args[0] || `shot-${String(++shotIndex).padStart(2, '0')}`;
        const file = path.join(SCREENSHOT_DIR, `${name}.png`);
        await page.screenshot({ path: file });
        console.log(`ok screenshot ${file}`);
        break;
      }
      case 'console': {
        if (args[0] === '--errors') {
          if (consoleErrors.length === 0) console.log('ok console --errors (none)');
          else console.log('console errors:\n' + consoleErrors.map((e) => '  ' + e).join('\n'));
        }
        break;
      }
      case 'eval': {
        const result = await page.evaluate(rest);
        console.log('ok eval', JSON.stringify(result));
        break;
      }
      case 'quit': {
        await browser.close();
        process.exit(0);
      }
      default:
        console.log(`err unknown command: ${cmd}`);
    }
  } catch (e) {
    console.log(`err ${cmd}: ${e.message.split('\n')[0]}`);
  }
}

// Commands must run strictly in order (nav before the wait-for that follows
// it) — readline's 'line' events fire as fast as stdin delivers them, so
// queue instead of firing run() concurrently.
let queue = Promise.resolve();
const rl = createInterface({ input: process.stdin, terminal: false });
rl.on('line', (line) => {
  queue = queue.then(() => run(line));
});
rl.on('close', async () => {
  await queue;
  await browser.close();
  process.exit(0);
});
