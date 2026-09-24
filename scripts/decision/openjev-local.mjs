#!/usr/bin/env node
/**
 * Local Jev-shaped decision server on top of openjev.cpp (the Mac build of the
 * open "openjev" classifier; docs/model-exploration/README.md §2).
 *
 * It takes the same request as OpenRouter's Decisions API, so the decision
 * layer's Jev code path runs against it unchanged (DECISION_BACKEND=openjev):
 *   POST /decide  {state, questions: {id: {type: 'noul'|'choice', instructions, criteria?}}}
 *   → {answers: {id: {noul} | {choice, confidence, probabilities}}, model, usage, ms}
 *   GET  /health
 *
 * Scoring follows the model card's typed-decision adapter (code/openjev_decide.py):
 * every option becomes the hypothesis `The answer to "<instructions>" is <label>: <criterion>`
 * over the state, and an answer is P(entailment) normalised over that question's
 * options. All hypotheses of a request go to openjev in one call, so the state
 * is read once (openjev.cpp's shared-prefix cache).
 *
 * Run: node scripts/decision/openjev-local.mjs [--port=8790]
 * Env: OPENJEV_BIN, OPENJEV_MODEL, OPENJEV_PORT. Listens on 127.0.0.1 only.
 */

import http from 'http';
import os from 'os';
import path from 'path';
import readline from 'readline';
import { spawn } from 'child_process';

const ROOT = path.join(os.homedir(), 'Desktop/Harin-projects/programming/openjev-local');
const BIN = process.env.OPENJEV_BIN || path.join(ROOT, 'openjev.cpp/build/bin/openjev');
const MODEL = process.env.OPENJEV_MODEL || path.join(ROOT, 'models/openjev-4b-v5-Q4_K_M.gguf');
const portArg = process.argv.find((a) => a.startsWith('--port='))?.split('=')[1];
const PORT = Number(portArg || process.env.OPENJEV_PORT || 8790);
const REQUEST_TIMEOUT_MS = 60000;
const MAX_BODY_BYTES = 256 * 1024;
const ENTAILMENT = 1; // openjev label order: contradiction, entailment, neutral

const hypothesis = (instructions, label, criterion) => `The answer to "${instructions}" is ${label}: ${criterion}`;

// ---------------------------------------------------------------------------
// The openjev process: loaded once, one JSONL request in flight at a time.
// ---------------------------------------------------------------------------
class OpenJev {
  constructor(bin, model) {
    this.bin = bin;
    this.model = model;
    this.child = null;
    this.pending = null;
    this.queue = Promise.resolve();
    this.stderrTail = '';
  }

  start() {
    if (this.child) return;
    const child = spawn(this.bin, ['-m', this.model], { stdio: ['pipe', 'pipe', 'pipe'] });
    this.child = child;
    child.stderr.on('data', (d) => {
      this.stderrTail = (this.stderrTail + d).slice(-4000);
    });
    readline.createInterface({ input: child.stdout }).on('line', (line) => {
      const pending = this.pending;
      this.pending = null;
      if (!pending) return;
      clearTimeout(pending.timer);
      try {
        pending.resolve(JSON.parse(line));
      } catch (err) {
        pending.reject(err);
      }
    });
    child.on('exit', (code, sig) => {
      if (this.child === child) this.child = null;
      const pending = this.pending;
      this.pending = null;
      if (pending) {
        clearTimeout(pending.timer);
        pending.reject(new Error(`openjev exited (${code ?? sig}): ${this.stderrTail.trim().split('\n').slice(-3).join(' | ')}`));
      }
    });
    child.on('error', (err) => {
      if (this.child === child) this.child = null;
      const pending = this.pending;
      this.pending = null;
      if (pending) {
        clearTimeout(pending.timer);
        pending.reject(err);
      }
    });
  }

  request(payload) {
    const run = () => new Promise((resolve, reject) => {
      this.start();
      const timer = setTimeout(() => this.child?.kill(), REQUEST_TIMEOUT_MS);
      this.pending = { resolve, reject, timer };
      this.child.stdin.write(`${JSON.stringify(payload)}\n`);
    });
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => {});
    return result;
  }
}

const engine = new OpenJev(BIN, MODEL);

class BadRequest extends Error {}

function buildHypotheses(questions) {
  if (!questions || typeof questions !== 'object' || Array.isArray(questions)) throw new BadRequest('questions must be an object keyed by id');
  const plan = [];
  const hypotheses = [];
  for (const [id, q] of Object.entries(questions)) {
    if (!q || typeof q.instructions !== 'string' || !q.instructions.trim()) throw new BadRequest(`question ${id}: instructions required`);
    let options;
    let criteria;
    if (q.type === 'noul') {
      options = ['no', 'yes'];
      criteria = { no: q.criteria?.false ?? q.criteria?.no ?? 'no', yes: q.criteria?.true ?? q.criteria?.yes ?? 'yes' };
    } else if (q.type === 'choice') {
      options = Object.keys(q.criteria || {}).filter((o) => q.criteria[o] !== null);
      if (options.length < 2) throw new BadRequest(`question ${id}: choice needs at least two criteria`);
      criteria = q.criteria;
    } else {
      throw new BadRequest(`question ${id}: type ${q.type} is not supported (noul, choice)`);
    }
    plan.push({ id, type: q.type, options, from: hypotheses.length });
    for (const o of options) hypotheses.push(hypothesis(q.instructions.trim(), o, String(criteria[o] ?? o)));
  }
  if (!plan.length) throw new BadRequest('no questions');
  return { plan, hypotheses };
}

async function decide({ state, questions }) {
  const premise = typeof state === 'string' ? state : JSON.stringify(state ?? {});
  const { plan, hypotheses } = buildHypotheses(questions);
  const t0 = Date.now();
  const out = await engine.request({ premise, hypotheses });
  if (out.error) throw new Error(`openjev: ${out.error}`);
  if (!Array.isArray(out.results) || out.results.length !== hypotheses.length) throw new Error('openjev: result count mismatch');
  const entail = out.results.map((r) => r.probabilities[ENTAILMENT]);
  const answers = {};
  for (const { id, type, options, from } of plan) {
    const raw = options.map((_, i) => entail[from + i]);
    const sum = raw.reduce((a, b) => a + b, 0) || 1e-9;
    const p = raw.map((x) => x / sum);
    if (type === 'noul') {
      answers[id] = { noul: p[1] };
    } else {
      let best = 0;
      for (let i = 1; i < p.length; i++) if (p[i] > p[best]) best = i;
      answers[id] = { choice: options[best], confidence: p[best], probabilities: Object.fromEntries(options.map((o, i) => [o, p[i]])) };
    }
  }
  return {
    answers,
    model: path.basename(MODEL, '.gguf'),
    usage: { input_tokens: out.evaluated_tokens, prefix_tokens: out.prefix_tokens, hypotheses: hypotheses.length },
    ms: Date.now() - t0
  };
}

// ---------------------------------------------------------------------------
// HTTP
// ---------------------------------------------------------------------------
function send(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        reject(new BadRequest('body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new BadRequest('invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  try {
    if (req.method === 'GET' && pathname === '/health') {
      return send(res, 200, { ok: true, model: path.basename(MODEL), loaded: Boolean(engine.child) });
    }
    if (req.method === 'POST' && (pathname === '/decide' || pathname === '/api/alpha/decisions')) {
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: { message: 'Content-Type must be application/json' } });
      return send(res, 200, await decide(await readJson(req)));
    }
    return send(res, 404, { error: { message: 'not found' } });
  } catch (err) {
    if (res.headersSent) return res.end();
    return send(res, err instanceof BadRequest ? 400 : 500, { error: { message: err.message } });
  }
});

server.listen(PORT, '127.0.0.1', async () => {
  console.log(`openjev decision server on http://127.0.0.1:${PORT} (model ${path.basename(MODEL)})`);
  // Load the model now so the first real request doesn't pay for it.
  const t0 = Date.now();
  try {
    await decide({ state: 'warm-up', questions: { ok: { type: 'noul', instructions: 'Is this a warm-up?' } } });
    console.log(`model loaded in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  } catch (err) {
    console.error(`warm-up failed: ${err.message}`);
  }
});
