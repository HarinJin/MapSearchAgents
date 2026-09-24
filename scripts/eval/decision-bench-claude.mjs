// Decision benchmark runner — current transport baseline.
// Asks Claude (via the headless `claude -p` CLI, tools off) the typed decision
// questions in docs/model-exploration/decision-benchmark.json and scores them.
// Usage: CONC=3 OUT=result.json node scripts/eval/decision-bench-claude.mjs
// Env: MODEL (default sonnet), CONC (parallel calls, default 3), OUT (optional raw results path)
import { readFileSync, writeFileSync } from 'fs';
import { execFile } from 'child_process';
import { promisify } from 'util';
const run = promisify(execFile);
const ROOT = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const bench = JSON.parse(readFileSync(`${ROOT}/docs/model-exploration/decision-benchmark.json`, 'utf8'));
const Q = bench.questions;
const SYSTEM = `당신은 한국어 지도 검색 질문에 대해 정해진 객관식 판단만 내리는 판단기입니다. 문장을 쓰지 말고 JSON 객체 하나만 출력하세요.
판단 항목:
- is_simple (true|false|null): ${Q.is_simple.text}
- action (${Q.action.candidates.join('|')}): ${Q.action.text}
- strategy (${Q.strategy.candidates.join('|')}|null): ${Q.strategy.text}. action이 refine이거나 판단 불가면 null
- provider (${Q.provider.candidates.join('|')}|null): ${Q.provider.text}. 질문에 지역 단서가 없고 직전 맥락도 없으면 kakao
- category (${Q.category.candidates.join('|')}|null): ${Q.category.text}
- location_missing (true|false): ${Q.location_missing.text}
- conditions (배열): 아래 목록 중 질문에 들어 있는 것만. ${Object.entries(Q.conditions.candidates).map(([k, v]) => `${k}=${v}`).join(', ')}
출력 예: {"is_simple":false,"action":"search","strategy":"route","provider":"kakao","category":"FD6","location_missing":false,"conditions":["food_gentle"]}`;
const CONC = Number(process.env.CONC || 3);
async function one(it) {
  const input = `질문: "${it.query}"\n직전 검색 결과 있음: ${it.context.hasPreviousResults ? '예' : '아니오'}`;
  const t = Date.now();
  try {
    const { stdout } = await run('claude', ['-p', input, '--model', process.env.MODEL || 'sonnet', '--tools', '', '--output-format', 'json', '--safe-mode', '--system-prompt', SYSTEM], { timeout: 180000, maxBuffer: 1e7 });
    const cli = JSON.parse(stdout);
    const ans = JSON.parse(cli.result.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''));
    return { id: it.id, seconds: (Date.now() - t) / 1000, ans };
  } catch (e) { return { id: it.id, seconds: (Date.now() - t) / 1000, error: e.message.slice(0, 200) }; }
}
const results = [];
for (let i = 0; i < bench.items.length; i += CONC) results.push(...await Promise.all(bench.items.slice(i, i + CONC).map(one)));
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(results, null, 2));
// scoring
const byId = Object.fromEntries(bench.items.map((x) => [x.id, x]));
const fields = ['is_simple', 'action', 'strategy', 'provider', 'category', 'location_missing', 'conditions'];
const score = Object.fromEntries(fields.map((f) => [f, { ok: 0, n: 0, miss: [] }]));
for (const r of results) {
  if (r.error) continue;
  const e = byId[r.id].expect, a = r.ans;
  for (const f of fields) {
    const gold = e[f];
    if (gold === null || gold === undefined) continue;
    let ok;
    if (f === 'conditions') {
      const got = new Set(a.conditions || []);
      ok = gold.required.every((c) => got.has(c)) && [...got].every((c) => gold.required.includes(c) || gold.optional.includes(c));
    } else if (Array.isArray(gold)) ok = gold.includes(a[f]);
    else ok = a[f] === gold;
    score[f].n++; if (ok) score[f].ok++; else score[f].miss.push(`${r.id}(${JSON.stringify(a[f])})`);
  }
}
const secs = results.filter((r) => !r.error).map((r) => r.seconds).sort((x, y) => x - y);
const pct = (p) => secs[Math.min(secs.length - 1, Math.floor(p * secs.length))];
console.log(`sonnet via claude -p: n=${secs.length} errors=${results.filter((r) => r.error).length} p50=${pct(0.5)?.toFixed(1)}s p95=${pct(0.95)?.toFixed(1)}s max=${secs.at(-1)?.toFixed(1)}s`);
for (const f of fields) console.log(`  ${f}: ${score[f].ok}/${score[f].n}  ${score[f].miss.length ? 'miss: ' + score[f].miss.join(' ') : ''}`);
