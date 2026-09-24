/**
 * Recommender ("이렇게도 물어볼 수 있어요") — runs in parallel from the start
 * of every turn and never blocks the search.
 *
 * The role card (.claude/agents/recommender.md) is the source of truth. The
 * card tells the agent to Read the playbook, but app calls run with tools
 * off, so the playbook is inlined into the system prompt. Both files are
 * re-read on every call: editing the playbook takes effect without a server
 * restart.
 */

import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { claudeJson } from '../scripts/utils/claude-cli.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROLE_CARD = path.join(ROOT, '.claude', 'agents', 'recommender.md');
const PLAYBOOK = path.join(ROOT, '.claude', 'skills', 'map-search', 'references', 'recommend-playbook.md');

const LENSES = ['situation', 'route', 'real-distance', 'time', 'hidden-condition', 'next-stop', 'evidence'];
const FEASIBILITY = ['searchable', 'partial', 'verify-onsite'];

function systemPrompt() {
  const card = readFileSync(ROLE_CARD, 'utf-8').replace(/^---[\s\S]*?---\s*/, '');
  const playbook = readFileSync(PLAYBOOK, 'utf-8');
  return `${card}

---

# 참조: 추천 플레이북 전문
(대화형 앱에서는 파일을 읽을 수 없으므로 참조 문서를 여기에 그대로 싣는다.)

${playbook}

---
출력은 위 "출력" 형식의 JSON 객체 하나뿐이다. 코드펜스·설명·주석을 붙이지 않는다.`;
}

function normalize(json) {
  const recommendations = (Array.isArray(json?.recommendations) ? json.recommendations : [])
    .filter((r) => r && typeof r.query === 'string' && r.query.trim())
    .map((r) => ({
      lens: LENSES.includes(r.lens) ? r.lens : 'situation',
      query: r.query.trim(),
      why: typeof r.why === 'string' ? r.why.trim() : '',
      trigger: typeof r.trigger === 'string' ? r.trigger : '',
      feasibility: FEASIBILITY.includes(r.feasibility) ? r.feasibility : 'partial',
      cost: r.cost === 'paid' ? 'paid' : 'free'
    }))
    .slice(0, 3);
  return {
    situation: typeof json?.situation === 'string' ? json.situation : '',
    recommendations,
    skipReason: recommendations.length ? null : (typeof json?.skipReason === 'string' ? json.skipReason : null)
  };
}

/**
 * @param {{userMessage: string, history?: Array, plan?: object|null, conditions?: Array|null, alreadySuggested?: string[]}} input
 */
export async function recommend(input, { model = 'sonnet', timeoutMs = 90000, signal } = {}) {
  const payload = {
    userMessage: input.userMessage,
    history: input.history || [],
    plan: input.plan ?? null,
    conditions: input.conditions ?? null,
    alreadySuggested: input.alreadySuggested || []
  };
  const { json } = await claudeJson({ prompt: JSON.stringify(payload), system: systemPrompt(), model, timeoutMs, signal });
  return normalize(json);
}
