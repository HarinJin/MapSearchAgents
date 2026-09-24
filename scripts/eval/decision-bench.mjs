// Decision benchmark runner — scores a decision backend on the 35-item sheet
// (docs/model-exploration/decision-benchmark.json) through the same decide()
// the app calls (scripts/decision/index.mjs).
// Usage: BACKEND=claude CONC=3 node scripts/eval/decision-bench.mjs
//        BACKEND=jev CONC=1 OUT=result.json node scripts/eval/decision-bench.mjs
//        BACKEND=openjev CONC=1 node scripts/eval/decision-bench.mjs   (openjev-local.mjs running)
// Env: BACKEND (claude|jev|openjev, default claude), MODEL, EFFORT (claude only),
//      CONC (parallel calls, default 3), LIMIT (first N items), OUT (raw results path),
//      NARROW=1 (jev/openjev: ask only action/strategy/provider/category/has_location —
//      for timing; is_simple and conditions then score as misses)
import 'dotenv/config';
import { readFileSync, writeFileSync } from 'fs';
import { decide } from '../decision/index.mjs';
import { FIELDS } from '../decision/questions.mjs';

const ROOT = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const bench = JSON.parse(readFileSync(`${ROOT}/docs/model-exploration/decision-benchmark.json`, 'utf8'));
const BACKEND = process.env.BACKEND || 'claude';
const CONC = Number(process.env.CONC || 3);
const items = process.env.LIMIT ? bench.items.slice(0, Number(process.env.LIMIT)) : bench.items;
const opts = {
  backend: BACKEND,
  ...(process.env.MODEL ? { model: process.env.MODEL } : {}),
  ...(process.env.EFFORT ? { effort: process.env.EFFORT } : {}),
  ...(process.env.NARROW ? { narrow: true } : {})
};

async function one(it) {
  const t = Date.now();
  try {
    const d = await decide(it.query, it.context, opts);
    return { id: it.id, seconds: (Date.now() - t) / 1000, ans: d, model: d.model, usage: d.usage || null };
  } catch (e) {
    return { id: it.id, seconds: (Date.now() - t) / 1000, error: e.message.slice(0, 300), status: e.status ?? null };
  }
}

// The first call runs alone: an auth/credit/rate error stops the run before
// the remaining items are sent.
const results = [await one(items[0])];
if (results[0].error) {
  console.error(`first call failed, stopping: ${results[0].error}`);
  process.exit(1);
}
const rest = items.slice(1);
for (let i = 0; i < rest.length; i += CONC) results.push(...await Promise.all(rest.slice(i, i + CONC).map(one)));
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify({ backend: BACKEND, opts, ranAt: new Date().toISOString(), results }, null, 2));

// ---- scoring (same rules as the 2026-09-24 baseline) ----
const byId = Object.fromEntries(bench.items.map((x) => [x.id, x]));
const score = Object.fromEntries(FIELDS.map((f) => [f, { ok: 0, n: 0, miss: [] }]));
function correct(f, gold, a) {
  if (f === 'conditions') {
    const got = new Set(a.conditions || []);
    return gold.required.every((c) => got.has(c)) && [...got].every((c) => gold.required.includes(c) || gold.optional.includes(c));
  }
  return Array.isArray(gold) ? gold.includes(a[f]) : a[f] === gold;
}
for (const r of results) {
  if (r.error) continue;
  const e = byId[r.id].expect;
  for (const f of FIELDS) {
    const gold = e[f];
    if (gold === null || gold === undefined) continue;
    const ok = correct(f, gold, r.ans);
    score[f].n++;
    if (ok) score[f].ok++; else score[f].miss.push(`${r.id}(${JSON.stringify(r.ans[f])})`);
  }
}
const ok = results.filter((r) => !r.error);
const secs = ok.map((r) => r.seconds).sort((x, y) => x - y);
const pct = (p) => secs[Math.min(secs.length - 1, Math.floor(p * secs.length))];
const cost = ok.reduce((s, r) => s + (r.usage?.cost || 0), 0);
console.log(`${BACKEND} ${ok[0]?.model || ''}: n=${ok.length} errors=${results.length - ok.length} p50=${pct(0.5)?.toFixed(2)}s p95=${pct(0.95)?.toFixed(2)}s max=${secs.at(-1)?.toFixed(2)}s${cost ? ` cost=$${cost.toFixed(6)}` : ''}`);
for (const f of FIELDS) console.log(`  ${f}: ${score[f].ok}/${score[f].n}  ${score[f].miss.length ? 'miss: ' + score[f].miss.join(' ') : ''}`);
for (const r of results.filter((x) => x.error)) console.log(`  error ${r.id}: ${r.error}`);

// ---- confidence view (Jev returns probabilities; Claude does not) ----
if (ok.some((r) => r.ans.confidence)) {
  const simpleItems = ok.filter((r) => byId[r.id].expect.is_simple !== null && byId[r.id].expect.is_simple !== undefined);
  const goldSimple = simpleItems.filter((r) => byId[r.id].expect.is_simple === true);
  console.log('\n  simple fast path (P(simple) >= t):');
  for (const t of [0.99, 0.95, 0.9, 0.5]) {
    const fast = simpleItems.filter((r) => (r.ans.probabilities.is_simple ?? 0) >= t);
    const right = fast.filter((r) => byId[r.id].expect.is_simple === true);
    console.log(`    t=${t}: fast=${fast.length} precision=${fast.length ? (right.length / fast.length).toFixed(2) : '-'} coverage=${right.length}/${goldSimple.length}  wrong: ${fast.filter((r) => byId[r.id].expect.is_simple !== true).map((r) => r.id).join(' ') || '-'}`);
  }
  console.log('  high-confidence (>= 0.99) accuracy / coverage:');
  for (const f of ['action', 'strategy', 'provider', 'category', 'location_missing']) {
    const scored = ok.filter((r) => byId[r.id].expect[f] !== null && byId[r.id].expect[f] !== undefined);
    const high = scored.filter((r) => (r.ans.confidence[f] ?? 0) >= 0.99);
    const right = high.filter((r) => correct(f, byId[r.id].expect[f], r.ans));
    console.log(`    ${f}: ${right.length}/${high.length} correct, covers ${high.length}/${scored.length}`);
  }
  const missingGold = ok.filter((r) => byId[r.id].expect.location_missing === true);
  const caught = missingGold.filter((r) => r.ans.location_missing === true);
  console.log(`  location_missing recall: ${caught.length}/${missingGold.length}  missed: ${missingGold.filter((r) => r.ans.location_missing !== true).map((r) => r.id).join(' ') || '-'}`);
  for (const id of ['B11', 'B17', 'B07']) {
    const r = ok.find((x) => x.id === id);
    if (!r) continue;
    const p = r.ans.probabilities.conditions;
    console.log(`  negation check ${id} "${byId[id].query}": has_exclusion=${p.has_exclusion?.toFixed(3)} drinking_chat=${p.drinking_chat?.toFixed(3)} payment_card=${p.payment_card?.toFixed(3)}`);
  }
}
