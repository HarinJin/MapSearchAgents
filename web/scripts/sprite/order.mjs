#!/usr/bin/env node

/**
 * The only way to order a character image from GPT (codex).
 *
 * Every order gets the registered style anchor attached as reference image 1,
 * and the fixed prompt blocks (anchor lock + sheet format + execution rules)
 * prepended, so no order can drift into an unrelated drawing style.
 *
 * Before calling codex it checks:
 *   - every anchor in assets-src/anchors/anchors.lock.json exists and matches its sha256
 *   - the order ledger is under the cap (13 sheets, plan §3-4)
 *
 * Usage:
 *   node web/scripts/sprite/order.mjs --id interpreter --sheet body --subject web/assets-src/agents/interpreter/subject-body.txt
 *   node web/scripts/sprite/order.mjs --id shared --sheet face --subject web/assets-src/agents/shared/subject-face.txt
 *   options: --ref <png> (repeatable, approved shape refs after the anchor) · --effort medium|high · --dry-run · --allow-over-cap
 */

import { createHash } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, openSync, closeSync, mkdtempSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const WEB_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ANCHOR_DIR = path.join(WEB_DIR, 'assets-src', 'anchors');
const LOCK_FILE = path.join(ANCHOR_DIR, 'anchors.lock.json');
const BLOCK_DIR = path.join(WEB_DIR, 'scripts', 'sprite', 'blocks');
const AGENTS_DIR = path.join(WEB_DIR, 'assets-src', 'agents');
const LEDGER_FILE = path.join(AGENTS_DIR, 'orders.ledger.json');
const ORDER_CAP = 13;
// head = current direction (v2, 2026-09-24): one faceless head per character; eyes are drawn in code.
// body/face/limbs remain only so earlier orders stay reproducible.
const SHEETS = ['head', 'body', 'face', 'limbs'];
const CODEX_TIMEOUT_MS = 15 * 60 * 1000;

function fail(message) {
  console.error(`[order] ${message}`);
  process.exit(2);
}

function parseArgs(argv) {
  const args = { refs: [], effort: 'medium', dryRun: false, allowOverCap: false };
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    const next = () => argv[++i] ?? fail(`${key} needs a value`);
    if (key === '--id') args.id = next();
    else if (key === '--sheet') args.sheet = next();
    else if (key === '--subject') args.subject = next();
    else if (key === '--ref') args.refs.push(next());
    else if (key === '--effort') args.effort = next();
    else if (key === '--dry-run') args.dryRun = true;
    else if (key === '--allow-over-cap') args.allowOverCap = true;
    else fail(`unknown option ${key}`);
  }
  if (!args.id || !/^[a-z0-9-]+$/.test(args.id)) fail('--id is required (lowercase letters, digits, dashes)');
  if (!SHEETS.includes(args.sheet)) fail(`--sheet must be one of ${SHEETS.join(', ')}`);
  if (!args.subject) fail('--subject <file> is required (the brief written by the supervisor)');
  if (!['low', 'medium', 'high'].includes(args.effort)) fail('--effort must be low, medium, or high');
  return args;
}

function sha256(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

function verifyAnchors() {
  if (!existsSync(LOCK_FILE)) fail(`anchor lock missing: ${LOCK_FILE}`);
  const lock = JSON.parse(readFileSync(LOCK_FILE, 'utf-8'));
  const anchors = lock.anchors || [];
  const style = anchors.filter(a => a.role === 'style');
  if (style.length !== 1) fail('anchor lock must register exactly one style anchor');
  for (const anchor of anchors) {
    const file = path.join(ANCHOR_DIR, anchor.file);
    if (!existsSync(file)) fail(`anchor file missing: ${file}`);
    const actual = sha256(file);
    if (actual !== anchor.sha256) fail(`anchor changed without updating the lock: ${anchor.file} (lock ${anchor.sha256.slice(0, 12)}…, file ${actual.slice(0, 12)}…)`);
  }
  return { styleAnchor: path.join(ANCHOR_DIR, style[0].file), styleSha: style[0].sha256 };
}

function readLedger() {
  return existsSync(LEDGER_FILE) ? JSON.parse(readFileSync(LEDGER_FILE, 'utf-8')) : { cap: ORDER_CAP, orders: [] };
}

// PNG IHDR: width/height at bytes 16-23, color type at byte 25 (4 = gray+alpha, 6 = RGBA)
function pngInfo(file) {
  const buf = readFileSync(file);
  if (buf.toString('ascii', 1, 4) !== 'PNG') return { width: null, height: null, hasAlpha: null };
  const colorType = buf[25];
  const hasTrns = buf.includes(Buffer.from('tRNS'));
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), hasAlpha: colorType === 4 || colorType === 6 || hasTrns };
}

function stamp() {
  return new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
}

const args = parseArgs(process.argv.slice(2));
const { styleAnchor, styleSha } = verifyAnchors();

const subjectFile = path.resolve(args.subject);
if (!existsSync(subjectFile)) fail(`subject file missing: ${subjectFile}`);
const refs = [styleAnchor, ...args.refs.map(r => {
  const abs = path.resolve(r);
  if (!existsSync(abs)) fail(`reference image missing: ${abs}`);
  return abs;
})];

const block = name => readFileSync(path.join(BLOCK_DIR, name), 'utf-8').trim();
// codex rewrites prompts in its own words unless told not to (seen 2026-09-24),
// so the brief is fenced and must reach the image tool verbatim.
const brief = [
  block('anchor-lock.txt'),
  block(`format-${args.sheet}.txt`),
  readFileSync(subjectFile, 'utf-8').trim(),
].join('\n\n');
const prompt = [
  `BRIEF START\n${brief}\nBRIEF END`,
  block('retrieval.txt'),
  'REFERENCE IMAGE PATHS (in order):\n' + refs.map((r, i) => `${i + 1}. ${r}`).join('\n'),
].join('\n\n');

const ledger = readLedger();
if (ledger.orders.length >= ORDER_CAP && !args.allowOverCap) {
  fail(`order cap reached (${ledger.orders.length}/${ORDER_CAP}). Ask 하린 before ordering more (--allow-over-cap).`);
}

if (args.dryRun) {
  console.log(prompt);
  console.log(`\n[order] dry run — ${ledger.orders.length}/${ORDER_CAP} orders used, anchor ${styleSha.slice(0, 12)}… verified`);
  process.exit(0);
}

const runDir = mkdtempSync(path.join(tmpdir(), 'sprite-order-'));
const lastMessage = path.join(runDir, 'last-message.txt');
const logFile = path.join(runDir, 'codex.log');
const logFd = openSync(logFile, 'w');
const started = Date.now();
const result = spawnSync('codex', [
  'exec', '--skip-git-repo-check', '-C', runDir,
  '-c', `model_reasoning_effort="${args.effort}"`,
  ...refs.flatMap(r => ['-i', r]),
  '-o', lastMessage,
  prompt,
], { stdio: ['ignore', logFd, logFd], timeout: CODEX_TIMEOUT_MS });
closeSync(logFd);

if (result.error) fail(`codex could not run: ${result.error.message} (log: ${logFile})`);
if (result.status !== 0) fail(`codex exited with ${result.status} (log: ${logFile})`);
const reply = existsSync(lastMessage) ? readFileSync(lastMessage, 'utf-8') : '';
const match = reply.match(/OUTPUT_PATH=(\S+\.png)/);
if (!match || !existsSync(match[1])) fail(`codex did not return a PNG path (log: ${logFile})`);

const outDir = path.join(AGENTS_DIR, args.id, 'raw');
mkdirSync(outDir, { recursive: true });
const base = `${args.sheet}-${stamp()}`;
const outPng = path.join(outDir, `${base}.png`);
copyFileSync(match[1], outPng);
const info = pngInfo(outPng);
const meta = {
  id: args.id,
  sheet: args.sheet,
  file: path.relative(WEB_DIR, outPng),
  orderedAt: new Date().toISOString(),
  seconds: Math.round((Date.now() - started) / 1000),
  effort: args.effort,
  styleAnchorSha256: styleSha,
  references: refs.map(r => path.relative(WEB_DIR, r)),
  subject: path.relative(WEB_DIR, subjectFile),
  codexOutput: match[1],
  ...info,
};
writeFileSync(path.join(outDir, `${base}.prompt.txt`), prompt);
writeFileSync(path.join(outDir, `${base}.json`), JSON.stringify(meta, null, 2));
ledger.orders.push(meta);
writeFileSync(LEDGER_FILE, JSON.stringify(ledger, null, 2));

console.log(`[order] ${outPng}`);
console.log(`[order] ${info.width}x${info.height}, alpha=${info.hasAlpha}, ${meta.seconds}s, ${ledger.orders.length}/${ORDER_CAP} orders used`);
