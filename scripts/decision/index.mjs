/**
 * Decision layer — fast typed judgments made before (and alongside) the deep
 * interpretation step: is this a simple search, search or refine, which
 * search shape, domestic or abroad, which category, is the location missing,
 * which conditions are present.
 *
 * Model-agnostic on purpose: `decide()` returns the same shape whether the
 * backend is Claude (sonnet via `claude -p`, the current default) or Jev
 * (TypeSafe's typed-decision model via OpenRouter, under evaluation — see
 * docs/model-exploration/README.md). Switch with DECISION_BACKEND=claude|jev.
 *
 * Returned shape:
 *   { is_simple, action, strategy, provider, category, location_missing,
 *     conditions: [conditionKey], confidence: {...} | null,
 *     backend, model, ms, usage? }
 */

import { claudeJson } from '../utils/claude-cli.js';
import { QUESTIONS_KO, CHOICES, CONDITION_KEYS, CONDITION_LABELS_KO, JEV_QUESTIONS } from './questions.mjs';

// Identical in meaning to the 2026-09-24 sonnet baseline prompt
// (docs/model-exploration/baseline-sonnet-claude-cli-2026-09-24.json).
const CLAUDE_SYSTEM = `당신은 한국어 지도 검색 질문에 대해 정해진 객관식 판단만 내리는 판단기입니다. 문장을 쓰지 말고 JSON 객체 하나만 출력하세요.
판단 항목:
- is_simple (true|false|null): ${QUESTIONS_KO.is_simple}
- action (${CHOICES.action.join('|')}): ${QUESTIONS_KO.action}
- strategy (${CHOICES.strategy.join('|')}|null): ${QUESTIONS_KO.strategy}. action이 refine이거나 판단 불가면 null
- provider (${CHOICES.provider.join('|')}|null): ${QUESTIONS_KO.provider}. 질문에 지역 단서가 없고 직전 맥락도 없으면 kakao
- category (${CHOICES.category.join('|')}|null): ${QUESTIONS_KO.category}
- location_missing (true|false): ${QUESTIONS_KO.location_missing}
- conditions (배열): 아래 목록 중 질문에 들어 있는 것만. ${CONDITION_KEYS.map((k) => `${k}=${CONDITION_LABELS_KO[k]}`).join(', ')}
출력 예: {"is_simple":false,"action":"search","strategy":"route","provider":"kakao","category":"FD6","location_missing":false,"conditions":["food_gentle"]}`;

export function claudeDecisionInput(message, ctx = {}) {
  return `질문: "${message}"\n직전 검색 결과 있음: ${ctx.hasPreviousResults ? '예' : '아니오'}`;
}

function pick(value, allowed) {
  return allowed.includes(value) ? value : null;
}

function normalizeClaudeAnswer(ans) {
  return {
    is_simple: typeof ans.is_simple === 'boolean' ? ans.is_simple : null,
    action: pick(ans.action, CHOICES.action) || 'search',
    strategy: pick(ans.strategy, CHOICES.strategy),
    provider: pick(ans.provider, CHOICES.provider),
    category: pick(ans.category, CHOICES.category),
    // null when the model left it out — "no opinion", not "location present".
    location_missing: typeof ans.location_missing === 'boolean' ? ans.location_missing : null,
    conditions: Array.isArray(ans.conditions) ? ans.conditions.filter((c) => CONDITION_KEYS.includes(c)) : []
  };
}

export async function decideWithClaude(message, ctx = {}, { model = 'sonnet', effort, timeoutMs = 30000, signal } = {}) {
  const t0 = Date.now();
  const { json } = await claudeJson({ prompt: claudeDecisionInput(message, ctx), system: CLAUDE_SYSTEM, model, effort, timeoutMs, signal });
  return { ...normalizeClaudeAnswer(json), confidence: null, backend: 'claude', model, ms: Date.now() - t0 };
}

// ---------------------------------------------------------------------------
// Jev via OpenRouter's Decisions API (no TypeSafe account needed). No
// HTTP-Referer / X-Title headers: those opt the app into OpenRouter's public
// app rankings.
// ---------------------------------------------------------------------------
const OPENROUTER_DECISIONS_URL = 'https://openrouter.ai/api/alpha/decisions';
export const JEV_DEFAULT_MODEL = 'typesafe/jev-1.13';

export function jevState(message, ctx = {}) {
  return {
    app: 'A Korean map search app. Users ask in Korean for places to visit, in Korea or abroad.',
    user_message: message,
    has_previous_results: !!ctx.hasPreviousResults
  };
}

const noulConfidence = (p) => (p == null ? null : Math.max(p, 1 - p));

export function parseJevAnswers(answers = {}) {
  const noul = (id) => answers[id]?.noul ?? null;
  const choice = (id) => answers[id]?.choice ?? null;
  const conf = (id) => answers[id]?.confidence ?? null;
  const simpleP = noul('is_simple');
  const locationP = noul('has_location');
  const conditionP = Object.fromEntries(CONDITION_KEYS.map((k) => [k, noul(`cond_${k}`)]));
  return {
    is_simple: simpleP == null ? null : simpleP >= 0.5,
    action: pick(choice('action'), CHOICES.action) || 'search',
    strategy: pick(choice('strategy'), CHOICES.strategy),
    provider: pick(choice('provider'), CHOICES.provider),
    category: pick(choice('category'), CHOICES.category),
    location_missing: locationP == null ? null : locationP < 0.5,
    conditions: CONDITION_KEYS.filter((k) => (conditionP[k] ?? 0) >= 0.5),
    probabilities: { is_simple: simpleP, has_location: locationP, conditions: conditionP },
    confidence: {
      is_simple: noulConfidence(simpleP),
      action: conf('action'),
      strategy: conf('strategy'),
      provider: conf('provider'),
      category: conf('category'),
      location_missing: noulConfidence(locationP),
      conditions: Object.fromEntries(CONDITION_KEYS.map((k) => [k, noulConfidence(conditionP[k])]))
    }
  };
}

export async function decideWithJev(message, ctx = {}, { model = process.env.JEV_MODEL || JEV_DEFAULT_MODEL, timeoutMs = 10000, signal } = {}) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error('OPENROUTER_API_KEY is not set');
  const t0 = Date.now();
  const signals = [AbortSignal.timeout(timeoutMs), ...(signal ? [signal] : [])];
  const res = await fetch(OPENROUTER_DECISIONS_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, state: jevState(message, ctx), questions: JEV_QUESTIONS }),
    signal: AbortSignal.any(signals)
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.answers) {
    const detail = body?.error?.message || (body ? JSON.stringify(body).slice(0, 300) : 'no body');
    const err = new Error(`Jev HTTP ${res.status}: ${detail}`);
    err.status = res.status;
    throw err;
  }
  return { ...parseJevAnswers(body.answers), backend: 'jev', model: body.model || model, ms: Date.now() - t0, usage: body.usage || null };
}

export async function decide(message, ctx = {}, opts = {}) {
  const backend = opts.backend || process.env.DECISION_BACKEND || 'claude';
  return backend === 'jev' ? decideWithJev(message, ctx, opts) : decideWithClaude(message, ctx, opts);
}
