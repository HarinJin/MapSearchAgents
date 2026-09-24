#!/usr/bin/env node

/**
 * Conversational local web app for MapSearchAgents.
 *
 * Node 18+ built-in `http` only (no Express/Fastify) — dotenv is fine.
 * Serves app/public/ as static files and exposes two ways to run a turn:
 *   - POST /api/turn + GET /api/turn/{id}/events — stage events over SSE
 *     (decision layer, recommender, clarify; contract in
 *     docs/frontend-brief/README.md §4-2). Dev viewer: GET /dev/turns
 *   - POST /api/search — the original one-shot response for app/public/
 * Either way a chat message becomes a new search (scripts/run-search.js), a
 * client-side refinement of the previous result set (zero API calls), or a
 * clarify question when there is no location to search around.
 *
 * Every judgment is a headless `claude -p` call on sonnet with tools off
 * (scripts/utils/claude-cli.js); haiku is not used. If the CLI is missing or
 * returns something that doesn't parse into our plan schema, a small regex
 * fallback parser takes over so the app still works on Kakao's free API.
 *
 * Run: node app/server.mjs   (or `npm run app`)
 */

import 'dotenv/config';
import http from 'http';
import { readFile, writeFile, mkdir, appendFile, stat, rename } from 'fs/promises';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomUUID } from 'crypto';
import { execFile } from 'child_process';
import { promisify } from 'util';

import { runSearch } from '../scripts/run-search.js';
import { filterPlaces } from '../scripts/types/place.js';
import { getPlaceDetails } from '../scripts/google-places.js';
import { getCached } from '../scripts/utils/cache.js';
import { claudeJson } from '../scripts/utils/claude-cli.js';
import { decide } from '../scripts/decision/index.mjs';
import { CONDITION_LABELS_KO } from '../scripts/decision/questions.mjs';
import { TurnRegistry } from './turn-events.mjs';
import { recommend } from './recommender.mjs';
import { buildEcho, resolveAnchor, CATEGORY_WORDS, PLACE_STOPWORDS } from './echo.mjs';
import { keywordSearch, geocode } from '../scripts/kakao-search.js';
import { publicPhotoUrl, servePhoto } from './photos.mjs';
import { validateAppData, autoFixAppData } from '../scripts/validate-page-data.js';

const execFileAsync = promisify(execFile);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.join(__dirname, '..');
const PUBLIC_DIR = path.join(__dirname, 'public');
// The redesigned screen (web/, React) once built. Served at / when present;
// the original screen stays at /legacy/ either way.
const WEB_DIST_DIR = process.env.WEB_DIST_DIR ? path.resolve(process.env.WEB_DIST_DIR) : path.join(PROJECT_ROOT, 'web', 'dist');
const PHOTO_CACHE_DIR = path.join(PROJECT_ROOT, '.cache', 'photos');
const CLIENT_REPORT_DIR = path.join(PROJECT_ROOT, '.cache', 'client-reports');
const GUIDES_DIR = path.join(PROJECT_ROOT, 'output', 'guides');
const GENERATE_PAGE_SCRIPT = path.join(PROJECT_ROOT, 'scripts', 'generate-page.js');
const BUDGET_FILE = path.join(PROJECT_ROOT, '.cache', 'app-budget.json');
const PORT = process.env.PORT ? Number(process.env.PORT) : (process.env.APP_PORT ? Number(process.env.APP_PORT) : 8787);
// Model policy (하린 2026-09-24): every judgment runs on sonnet; haiku is not
// used. The decision layer's backend is picked by DECISION_BACKEND
// (claude = sonnet, default; jev = Jev via OpenRouter, under evaluation).
const TRANSLATOR_MODEL = process.env.TRANSLATOR_MODEL || 'sonnet';
const ANSWER_MODEL = process.env.ANSWER_MODEL || 'sonnet';
// --effort low: same benchmark accuracy as the default effort, p95 7.1s vs
// 12.2s (docs/model-exploration/README.md §3).
const DECISION_EFFORT = process.env.DECISION_EFFORT || 'low';
const TRANSLATOR_TIMEOUT_MS = 90000;
const ANSWER_TIMEOUT_MS = 90000;
const DECISION_TIMEOUT_MS = 30000;
const RECOMMEND_TIMEOUT_MS = 90000;
const GUIDE_TIMEOUT_MS = Number(process.env.GUIDE_TIMEOUT_MS) || 360000;
const MAX_HISTORY = 6;

// ---------------------------------------------------------------------------
// Daily Google API budget — Text Search (radius/point_travel/route search)
// and Details+reviews (guide enrichment) are tracked separately against a
// per-day cap so the app can allow google search by default while still
// having a hard ceiling on real spend. Persisted to .cache/app-budget.json
// so the cap survives server restarts within the same KST day.
//
// Text Search here is billed at the Enterprise SKU ($35/1000 calls, only
// 1,000 free calls/month) — not Pro ($32/1000, 5,000 free/month) — because
// the fieldMask includes rating/userRatingCount/currentOpeningHours, all
// Enterprise-tier fields (see docs/ux-evidence-modules.md §1.3). A cap of 30
// calls/day is ~900/month, which stays inside the 1,000/month free tier;
// the old default of 150/day (~4,500/month) assumed the cheaper Pro tier
// and would have exceeded the free allowance every month.
// ---------------------------------------------------------------------------
const GOOGLE_DAILY_SEARCH_CAP = process.env.GOOGLE_DAILY_SEARCH_CAP ? Number(process.env.GOOGLE_DAILY_SEARCH_CAP) : 30;
const GOOGLE_DAILY_DETAILS_CAP = process.env.GOOGLE_DAILY_DETAILS_CAP ? Number(process.env.GOOGLE_DAILY_DETAILS_CAP) : 60;
// Place Photo calls: the /api/photo proxy (disk-cached, billed once per photo
// and width step) plus the photos a guide page embeds.
const GOOGLE_DAILY_PHOTO_CAP = process.env.GOOGLE_DAILY_PHOTO_CAP ? Number(process.env.GOOGLE_DAILY_PHOTO_CAP) : 100;

function todayKst() {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

let budgetCache = null;

async function loadBudget() {
  const date = todayKst();
  if (budgetCache && budgetCache.date === date) return budgetCache;
  try {
    const raw = await readFile(BUDGET_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed && parsed.date === date) {
      budgetCache = { date, textSearchCalls: parsed.textSearchCalls || 0, detailsCalls: parsed.detailsCalls || 0, photoCalls: parsed.photoCalls || 0 };
      return budgetCache;
    }
  } catch {
    // no budget file yet, or unreadable — start fresh for today
  }
  budgetCache = { date, textSearchCalls: 0, detailsCalls: 0, photoCalls: 0 };
  return budgetCache;
}

// Saves run one after another and replace the file atomically: parallel
// photo requests used to race plain writeFile calls, which could leave an
// older count (or a torn file that resets every budget) on disk.
let budgetWrite = Promise.resolve();

function saveBudget(budget) {
  budgetCache = budget;
  const snapshot = JSON.stringify(budget, null, 2);
  budgetWrite = budgetWrite
    .then(async () => {
      await mkdir(path.dirname(BUDGET_FILE), { recursive: true });
      const tmp = `${BUDGET_FILE}.${process.pid}.tmp`;
      await writeFile(tmp, snapshot, 'utf-8');
      await rename(tmp, BUDGET_FILE);
    })
    .catch((err) => console.error(`[budget] save failed: ${shortError(err)}`));
  return budgetWrite;
}

async function addBudgetUsage(field, amount) {
  if (!amount) return loadBudget();
  const budget = await loadBudget();
  budget[field] = (budget[field] || 0) + amount;
  await saveBudget(budget);
  return budget;
}

function budgetMetaFor(budget) {
  return {
    date: budget.date,
    textSearchCalls: budget.textSearchCalls,
    textSearchCap: GOOGLE_DAILY_SEARCH_CAP,
    detailsCalls: budget.detailsCalls,
    detailsCap: GOOGLE_DAILY_DETAILS_CAP,
    photoCalls: budget.photoCalls || 0,
    photoCap: GOOGLE_DAILY_PHOTO_CAP
  };
}

// ---------------------------------------------------------------------------
// Japan travel slang/context — condensed into the translator + answer
// synthesis system prompts so google-provider Japan queries pick up slang
// mapping and cash-only/reservation/rating-scale context automatically.
// Missing file degrades silently (prompts fall back to their base text).
// ---------------------------------------------------------------------------
const JP_SLANG_PATH = path.join(PROJECT_ROOT, '.claude', 'skills', 'map-search', 'references', 'slang-travel-jp.md');

function extractTableAfterHeading(markdown, headingText) {
  const idx = markdown.indexOf(headingText);
  if (idx === -1) return '';
  const after = markdown.slice(idx);
  const tableMatch = after.match(/\n(\|.+\|\n\|[-\s|]+\|\n(?:\|.*\|\n?)+)/);
  return tableMatch ? tableMatch[1].trim() : '';
}

function tableToBullets(tableMd) {
  const rows = tableMd.split('\n').slice(2);
  return rows
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => {
      const cells = r.split('|').map((c) => c.trim()).filter(Boolean);
      return `- ${cells.join(' → ')}`;
    })
    .join('\n');
}

function buildJpSlangSummary(markdown) {
  try {
    const termLines = [];
    const blocks = markdown.split(/\n---\n/);
    for (const block of blocks) {
      const titleMatch = block.match(/^####\s+(.+)$/m);
      if (!titleMatch) continue;
      const fields = {};
      const rowRe = /\|\s*\*\*(.+?)\*\*\s*\|\s*(.+?)\s*\|/g;
      let m;
      while ((m = rowRe.exec(block))) fields[m[1].trim()] = m[2].trim();
      const keyword = fields['검색 키워드 (한국어)'] || fields['검색 키워드 (일본어 병기 힌트)'];
      const context = fields['주의/맥락'];
      if (keyword) termLines.push(`- ${titleMatch[1].trim()}: ${keyword}${context ? ` (${context})` : ''}`);
    }

    const practicalTable = extractTableAfterHeading(markdown, '## 실무 맥락');
    const ratingTable = extractTableAfterHeading(markdown, '## 일본 지역 검색 시 평점 해석 기준');

    const parts = [];
    if (termLines.length) parts.push(`### 은어 → 키워드\n${termLines.join('\n')}`);
    if (practicalTable) parts.push(`### 실무 맥락 (disclaimer/tips로 안내)\n${tableToBullets(practicalTable)}`);
    if (ratingTable) parts.push(`### 평점 해석 기준\n${tableToBullets(ratingTable)}`);

    const summary = parts.join('\n\n');
    return summary.length > 200 ? summary : markdown.slice(0, 3000);
  } catch {
    return markdown.slice(0, 3000);
  }
}

let JP_SLANG_SUMMARY = '';
try {
  JP_SLANG_SUMMARY = buildJpSlangSummary(readFileSync(JP_SLANG_PATH, 'utf-8'));
} catch {
  JP_SLANG_SUMMARY = '';
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.ico': 'image/x-icon'
};

/**
 * sessionId -> {
 *   history: [{ message, action, plan?, filter?, resultCount }],
 *   lastResponse: AgentResponseSchema | null,
 *   lastPlan: object | null,
 *   lastConditions: Array<{ label, searchable, reason? }>,
 *   lastAnswer: AnswerSchema | null
 * }
 */
const sessions = new Map();
const MAX_SESSIONS = 100;

function getSession(sessionId) {
  let session = sessions.get(sessionId);
  if (!session) {
    // pendingClarify: {turnId, message} while a clarify question awaits the
    // user's location; suggested: recommender queries already shown (dedupe);
    // activeTurnId: the running /api/turn turn, cancelled by the next one.
    session = { history: [], lastResponse: null, lastPlan: null, lastConditions: [], lastAnswer: null, activeGuideJobId: null, pendingClarify: null, suggested: [], activeTurnId: null };
    sessions.set(sessionId, session);
    if (sessions.size > MAX_SESSIONS) {
      // Map preserves insertion order — the first key is the oldest session.
      sessions.delete(sessions.keys().next().value);
    }
  }
  return session;
}

// ---------------------------------------------------------------------------
// Translator: natural language -> { action: "search", plan } |
//                                  { action: "refine", filter }
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `당신은 한국어 자연어 지도 검색 쿼리를 구조화된 JSON으로 변환하는 번역기입니다.
출력은 오직 JSON 객체 하나뿐이어야 합니다. 마크다운 코드펜스, 설명, 주석을 절대 포함하지 마세요.

## 출력 형식 (셋 중 하나)

### 1) 새 검색이 필요한 경우
{
  "action": "search",
  "plan": {
    "query": "원본 발화",
    "provider": "kakao" | "google",
    "strategy": "radius" | "route" | "point_travel",
    "origin": { "name": "장소명" },
    "destination": { "name": "장소명" },
    "keywords": ["키워드1", "키워드2"],
    "categoryCode": "FD6" | null,
    "radius": 2000,
    "distanceThreshold": 800,
    "travelMode": "walking" | "driving" | null,
    "timeCondition": "지금" | null,
    "maxResults": 15,
    "enrich": false
  },
  "conditions": [
    { "id": "kebab-case-id", "kind": "distance|openNow|ratingMin|price|subjective|unsupported", "label": "조건에 대한 짧은 설명", "searchable": true, "threshold": 800 },
    { "id": "kebab-case-id", "kind": "subjective|unsupported", "label": "조건에 대한 짧은 설명", "searchable": false, "reason": "왜 지도 API로 확인할 수 없는지" }
  ]
}
destination은 strategy가 "route"일 때만 필요합니다. distanceThreshold/travelMode는 strategy가
"point_travel"일 때만 필요합니다. 모르는 필드는 생략하거나 null로 두세요.

**conditions는 필수입니다. 절대 비워두거나 생략하지 마세요.** 발화에 담긴 모든 조건(위치, 키워드뿐
아니라 가격/할인/주차/영업시간/체류시간 적합성/좌석 유형/조용함 등 부가 조건 전부)을 하나씩
항목으로 뽑아내세요. keywords/categoryCode/radius 등 plan에 실제로 반영해 검색 가능한 조건은
searchable=true로, 카카오/구글 API가 절대 제공하지 않는 정보(주차 요금, 정확한 할인 혜택, 특정
체류시간 동안의 적합성, 좌석 수, 콘센트 유무 등)는 searchable=false로 표시하고 reason에 왜 안 되는지
한 문장으로 남기세요. **searchable=false 조건을 조용히 버리는 것은 절대 금지입니다** — 사용자는
이 조건 때문에 질문한 것이므로, 답할 수 없다는 사실 자체가 중요한 정보입니다.

**각 조건에는 id와 kind를 반드시 부여하세요.** id는 조건마다 고유한 kebab-case 문자열(예:
"walk-dist", "open-now", "solo")이며 지어내되 같은 발화 안에서 중복되면 안 됩니다. kind는 다음
6가지 중 하나입니다:
- "distance": 위치/거리 조건 (예: "역 근처", "도보 10분 이내") — threshold(미터)를 함께 채우세요.
  없으면 서버가 plan.radius를 사용합니다.
- "openNow": 영업 중 여부 조건 (예: "지금 문 연", "24시")
- "ratingMin": 평점 하한 조건 (예: "평점 4점 이상") — threshold(숫자)를 함께 채우세요. 없으면 4.0으로 간주됩니다.
- "price": 가격대 조건 (예: "저렴한", "가성비")
- "subjective": 리뷰나 맥락 해석이 필요한 주관적 조건 (예: "혼밥 적합", "조용한", "현지인 맛집") — searchable 여부와 무관
- "unsupported": API도 리뷰도 확인 불가능한 조건 (예: "주차 요금", "콘센트 유무") — 항상 searchable=false
distance/openNow/ratingMin/price는 서버 코드가 결정론적으로 판정하고, subjective/unsupported는
답변 합성 단계에서 LLM이 리뷰 근거를 찾아 판정합니다.

### 2) 이전 검색 결과를 좁히거나 넘기는 대화인 경우 (API 재호출 없이 클라이언트 필터만 적용)
{
  "action": "refine",
  "filter": {
    "keyword": "죽",
    "categoryCode": "FD6",
    "maxDistance": 1000,
    "maxTravelDistance": 800
  }
}
refine은 "죽집만 남겨줘", "저기 중에 카페만", "가까운 데만", "반려동물 되는 곳만" 처럼
직전 결과 안에서 고르는 표현일 때만 사용하세요. 거리로 좁힐 때는 직전 검색이 해외(google) 실거리
검색(point_travel)이면 maxTravelDistance, 그 밖에는 maxDistance를 쓰세요. "더 넓게", "다른 동네에서", "이번엔 ~에서"처럼
새로운 위치/범위를 요구하면 반드시 action="search"입니다. 대화 히스토리가 없으면 refine은 쓰지 않습니다.

### 3) 위치나 찾을 대상을 알 수 없어 되물어야 하는 경우
{
  "action": "clarify",
  "clarify": { "missing": "origin" | "destination" | "target", "question": "어느 동네에서 찾을까요?" },
  "conditions": [ ...1)과 같은 형식으로 발화의 조건을 모두 뽑음... ]
}
missing="target"은 위치는 있는데 무엇을 찾는지 알 수 없을 때입니다(예: 히스토리 없이 "이번엔 합정에서 찾아줘").

## 위치 판단 (중요)
위치는 다음 순서로 정합니다.
1. 발화에 지도에서 찾을 수 있는 지명(역·동네·도시·이름 있는 건물이나 호텔)이 있으면 그 지명.
2. 없으면 직전 대화의 검색 위치를 재사용.
3. "## 사용자 현재 위치"가 "제공됨"이면 origin을 {"name":"내 위치"}로 둡니다. 좌표는 서버가 채웁니다.
4. 셋 다 없으면 action="clarify".
**강남역처럼 임의의 지명을 기본값으로 채우는 것은 절대 금지입니다.** "숙소", "집", "회사", "근처"처럼 이름 없는
개인 장소나 막연한 표현도 위치를 알 수 없는 것입니다. 경로 검색에서 출발지나 도착지 하나를 모르면 missing에 그쪽을
적고 question도 그에 맞게("어디에서 출발하나요?", "어디까지 가는 길인가요?") 씁니다.
origin·destination의 name에는 사용자가 쓴 지명 표기를 살려 씁니다. 동네 이름 뒤에 "역"을 붙이는 정도(강남 → 강남역)는 괜찮지만,
다른 이름이나 다른 언어로 바꾸지 않습니다(예: "홍대"를 "홍대입구역"으로, "금각사"를 "킨카쿠지"로 바꾸지 않음). 좌표(lat/lng)는 쓰지 않습니다.
서버가 발화에 없는 지명을 걸러 내므로, 바꿔 쓴 이름은 위치를 모르는 것으로 처리될 수 있습니다.

## Provider 판단 (국내 vs 해외)
- 한국 지명(역, 동, 구, 시, 도) 또는 지명 없음(현재 위치 기반) → "kakao"
- 해외 지명(도쿄, 오사카, 시부야, 방콕, 파리, 뉴욕, 타이베이 등) → "google"

## distanceMode / strategy 판단
- "~에서 ~가는 길에", "~와 ~ 사이", "경유", "중간에" → strategy="route", origin+destination 모두 채움
- "~에서 도보 10분", "~에서 5km 이내", "차로 15분 거리" → strategy="point_travel"
  - 도보 N분 → distanceThreshold = N*80, travelMode="walking"
  - 차로 N분 → distanceThreshold = N*500, travelMode="driving"
  - Nkm/N킬로 → distanceThreshold = N*1000
- 그 외 (근처, 주변, 단순 지명+카테고리) → strategy="radius"

## 은어/맥락 → 검색 키워드 변환 (음식)
- 속이 편한 → 해장국, 죽, 백반, 설렁탕, 곰탕, 한정식, 나물, 두부 (칼국수/우동/라면/파스타 제외)
- 노가리, 한잔하기 좋은 → 호프, 포차, 펍, 치킨, 맥주
- 해장 → 해장국, 콩나물국밥, 선지국, 뼈해장국, 북어국
- 가성비, 저렴한 → 백반, 김밥, 분식, 덮밥, 정식
- 혼밥, 혼자 먹기 좋은 → 혼밥, 1인, 덮밥, 라멘, 국수
- 회식, 단체 모임 → 고기집, 삼겹살, 갈비, 이자카야
- 몸보신, 보양식 → 삼계탕, 보양식, 한방, 흑염소, 추어탕
- 야식, 늦게까지 → 야식, 치킨, 족발, 보쌈
- 부정 표현: "기름진 거 말고"→튀김/치킨/삼겹살 제외, "매운 거 빼고"→떡볶이/불닭/마라 제외

## 은어/맥락 → 검색 키워드 변환 (공간/활동)
- 조용한, 작업하기 좋은, 힙한, 뷰 좋은, 감성적인 → 카페 키워드에 해당 뉘앙스 반영 (예: "루프탑 카페", "조용한 카페")
- 데이트, 브런치, 혼술, 2차 → 상황에 맞는 업종 키워드로 변환
- 강아지, 애견, 반려동물 → "애견동반 카페"/"펫 카페" 등 키워드 추가
- 등산/러닝/클라이밍/캠핑/서핑/자전거/요가 → 해당 시설·코스 키워드로 변환

## 시간 조건
- "지금", "현재", "영업중인", "문 연" → timeCondition="지금"
- "오전/오후 N시", "N시에" → timeCondition="N시"
- 시간 조건이 있으면 결과에 영업시간 정보가 필요하다는 뜻이지만, plan.enrich는 서버가 별도로 결정하니 그대로 false로 둬도 됩니다.

## categoryCode 참고
FD6=음식점, CE7=카페, AT4=관광명소, CT1=문화시설, AD5=숙박 (모르면 null)

## 예시
발화: "강남역 근처 카페" (히스토리 없음)
→ {"action":"search","plan":{"query":"강남역 근처 카페","provider":"kakao","strategy":"radius","origin":{"name":"강남역"},"keywords":["카페"],"categoryCode":"CE7","radius":2000,"maxResults":15,"enrich":false},"conditions":[{"id":"walk-dist","kind":"distance","label":"강남역 근처 카페","searchable":true,"threshold":2000}]}

발화: "노가리 까기 좋은 곳" (히스토리 없음, 사용자 현재 위치 제공되지 않음)
→ {"action":"clarify","clarify":{"missing":"origin","question":"어느 동네에서 찾을까요?"},"conditions":[{"id":"chatty-vibe","kind":"subjective","label":"수다 떨기 좋은 분위기","searchable":false,"reason":"분위기/소음 수준은 지도 API가 제공하지 않음"}]}

발화: "노가리 까기 좋은 곳" (히스토리 없음, 사용자 현재 위치 제공됨)
→ {"action":"search","plan":{"query":"노가리 까기 좋은 곳","provider":"kakao","strategy":"radius","origin":{"name":"내 위치"},"keywords":["호프","포차","펍"],"categoryCode":"FD6","radius":2000,"maxResults":15,"enrich":false},"conditions":[{"id":"chatty-vibe","kind":"subjective","label":"수다 떨기 좋은 분위기","searchable":false,"reason":"분위기/소음 수준은 지도 API가 제공하지 않음"}]}

발화: "30대 부부가 5-6세 아이를 데리고 방문할 카페 (위치: 광교)" (직전에 위치를 되물었고 사용자가 광교라고 답함)
→ {"action":"search","plan":{"query":"30대 부부가 5-6세 아이를 데리고 방문할 카페 (위치: 광교)","provider":"kakao","strategy":"radius","origin":{"name":"광교"},"keywords":["키즈카페","아이 동반 카페","카페"],"categoryCode":"CE7","radius":2000,"maxResults":15,"enrich":false},"conditions":[{"id":"kid-friendly","kind":"subjective","label":"5~6세 아이와 가기 좋은 카페","searchable":false,"reason":"아이 동반 적합성은 지도 API가 제공하지 않음"}]}

발화: "잠실 근처에서 4시간정도 과외수업을 할 건데, 할인혜택포함 가장 주차비가 저렴한 카페는 어디야?" (히스토리 없음)
→ {"action":"search","plan":{"query":"잠실 근처에서 4시간정도 과외수업을 할 건데, 할인혜택포함 가장 주차비가 저렴한 카페는 어디야?","provider":"kakao","strategy":"radius","origin":{"name":"잠실"},"keywords":["카페"],"categoryCode":"CE7","radius":2000,"maxResults":15,"enrich":false},"conditions":[{"id":"walk-dist","kind":"distance","label":"잠실 근처 카페","searchable":true,"threshold":2000},{"id":"cheap-parking","kind":"unsupported","label":"할인혜택 포함 가장 주차비가 저렴한 곳","searchable":false,"reason":"카카오/구글 API는 주차 요금·할인 정보를 제공하지 않음"},{"id":"long-stay","kind":"subjective","label":"4시간 체류에 적합한 곳","searchable":false,"reason":"장시간 체류 적합성은 리뷰 기반 추정만 가능하며 API로 확인 불가"}]}

발화: "죽집만 남겨줘" (직전 검색 결과 있음, keywords=["해장국","죽","백반"])
→ {"action":"refine","filter":{"keyword":"죽"}}
(refine에서는 conditions 필드를 새로 만들지 않아도 됩니다 — 서버가 직전 검색의 conditions를 그대로 이어서 사용합니다.)

발화: "반경 좀 더 넓혀줘" (직전 검색 결과 있음)
→ {"action":"search","plan":{ ...직전 plan과 동일하되 radius를 1.5~2배로 늘림... },"conditions":[ ...직전 conditions를 그대로 유지... ]}

발화: "강남에서 판교 가는 길에 속이 편한 음식점" (히스토리 없음)
→ {"action":"search","plan":{"query":"강남에서 판교 가는 길에 속이 편한 음식점","provider":"kakao","strategy":"route","origin":{"name":"강남"},"destination":{"name":"판교"},"keywords":["해장국","죽","백반"],"categoryCode":"FD6","radius":1500,"maxResults":15,"enrich":false},"conditions":[{"id":"route-dist","kind":"distance","label":"강남에서 판교 가는 경로상 음식점","searchable":true,"threshold":1500},{"id":"gentle-menu","kind":"subjective","label":"속이 편한 메뉴","searchable":true}]}`;

// slang-travel-jp.md, condensed — applies when a Japan place name pushes provider="google".
const SYSTEM_PROMPT_FULL = SYSTEM_PROMPT + (JP_SLANG_SUMMARY
  ? `\n\n## 일본 여행 은어/맥락 참고 (해외 지명이 일본 지역일 때 우선 적용)\n${JP_SLANG_SUMMARY}`
  : '');

// The user's GPS position (clientLocation) must not travel back to the model
// through the history block; place names are enough for the translator.
function planWithoutCoords(plan) {
  if (!plan) return plan;
  const nameOnly = (p) => (p ? { name: p.name ?? null } : p);
  return { ...plan, origin: nameOnly(plan.origin), ...(plan.destination ? { destination: nameOnly(plan.destination) } : {}) };
}

function buildTranslatorPrompt(message, session, { clientLocation = null } = {}) {
  const recent = session.history.slice(-MAX_HISTORY);
  const historyBlock = recent.length
    ? recent
        .map((h, i) => {
          if (h.action === 'clarify') return `${i + 1}. 사용자: "${h.message}" → 되물음`;
          if (h.action === 'cancelled') return `${i + 1}. 사용자: "${h.message}" → 처리가 끝나기 전에 다음 발화로 바뀜 (다음 발화가 이 요청을 고치는 말일 수 있음)`;
          const detail = h.action === 'refine' ? `filter=${JSON.stringify(h.filter)}` : `plan=${JSON.stringify(planWithoutCoords(h.plan))}`;
          return `${i + 1}. 사용자: "${h.message}" → action=${h.action}, ${detail}, 결과 ${h.resultCount}개`;
        })
        .join('\n')
    : '(이전 대화 없음)';

  const lastResultBlock = session.lastResponse
    ? `query="${session.lastResponse.query}", provider=${session.lastResponse.provider}, 장소 ${session.lastResponse.places.length}개, keywords=${JSON.stringify(session.lastResponse.searchParams.keywords)}, origin=${JSON.stringify(session.lastResponse.searchParams.location?.name ?? null)}`
    : '(이전 검색 결과 없음)';

  return `사용자 발화: "${message}"

## 대화 히스토리 (최근 ${MAX_HISTORY}개, 오래된 순)
${historyBlock}

## 직전 검색 결과 요약
${lastResultBlock}

## 사용자 현재 위치
${clientLocation ? '제공됨 (발화에 위치가 없으면 origin을 {"name":"내 위치"}로 두세요. 좌표는 서버가 채웁니다)' : '제공되지 않음'}

위 발화를 분석하여 JSON 하나만 출력하세요.`;
}

async function callTranslatorLLM(message, session, { clientLocation = null, signal } = {}) {
  const prompt = buildTranslatorPrompt(message, session, { clientLocation });
  const { json: parsed } = await claudeJson({
    prompt,
    system: SYSTEM_PROMPT_FULL,
    model: TRANSLATOR_MODEL,
    timeoutMs: TRANSLATOR_TIMEOUT_MS,
    signal
  });

  if (!['search', 'refine', 'clarify'].includes(parsed.action)) {
    throw new Error(`Unexpected action from translator: ${parsed.action}`);
  }
  if (parsed.action === 'search' && !parsed.plan) {
    throw new Error('translator returned action=search without a plan');
  }
  if (parsed.action === 'refine' && !parsed.filter) {
    throw new Error('translator returned action=refine without a filter');
  }
  if (parsed.action === 'clarify') {
    parsed.clarify = parsed.clarify && typeof parsed.clarify === 'object' ? parsed.clarify : {};
  }
  parsed.conditions = Array.isArray(parsed.conditions) ? parsed.conditions : [];
  return parsed;
}

/**
 * Regex fallback used when the `claude` CLI is unavailable or its output
 * doesn't parse. Covers the common "{장소} 근처/주변 {키워드}" shape and a
 * couple of refine phrasings, everything else surfaces as a clarification.
 */
// Category nouns the naive fallback regex can recognize as "the actual keyword"
// inside a longer tail (e.g. "...가장 주차비가 저렴한 카페는 어디야?" -> "카페").
// Everything before/after that noun in the tail is residual, unparsed text that
// the fallback cannot interpret and must surface as an unsearchable condition
// rather than silently discard.
const FALLBACK_CATEGORY_HINT = /(카페|음식점|맛집|식당|레스토랑|병원|약국|편의점|공원|숙소|호텔|펜션|모텔|헬스장|클라이밍장|주차장)/;
const FALLBACK_TRAILING_FILLER = /^(?:는|은|이|가)?\s*(?:어디야|어디|어디예요|알려줘|추천해줘|없을까|없나요|뭐야)?[?!.\s]*$/;

function fallbackParse(message, session) {
  if (session.lastResponse) {
    const onlyMatch = message.match(/^(.+?)(?:만|만\s*남겨줘?|만\s*보여줘?)$/);
    if (onlyMatch) {
      return { action: 'refine', filter: { keyword: onlyMatch[1].trim() }, conditions: [] };
    }
  }

  const nearMatch = message.match(/^(.+?)\s*(?:근처|주변)(?:에서|에|의)?\s*(.+)$/);
  if (nearMatch) {
    const [, place, rawTail] = nearMatch;
    let keyword = rawTail.trim();
    const conditions = [];

    const hintMatch = keyword.match(FALLBACK_CATEGORY_HINT);
    if (hintMatch) {
      const hintIndex = keyword.lastIndexOf(hintMatch[0]);
      const before = keyword.slice(0, hintIndex).trim();
      const after = keyword.slice(hintIndex + hintMatch[0].length).trim();
      keyword = hintMatch[0];

      const residualParts = [before];
      if (after && !FALLBACK_TRAILING_FILLER.test(after)) residualParts.push(after);
      const residual = residualParts.filter(Boolean).join(' ').trim();
      if (residual) {
        conditions.push({ id: 'fallback-residual', kind: 'unsupported', label: residual, searchable: false, reason: '해석 불가 (폴백 모드)' });
      }
    }

    conditions.push({ id: 'fallback-dist', kind: 'distance', label: `${place.trim()} 근처 ${keyword}`, searchable: true, threshold: 2000 });

    return {
      action: 'search',
      plan: {
        query: message,
        provider: 'kakao',
        strategy: 'radius',
        origin: { name: place.trim() },
        keywords: [keyword],
        radius: 2000,
        maxResults: 15,
        enrich: false
      },
      conditions
    };
  }

  return { action: 'error', message: '이해하지 못했어요. 예: "강남역 근처 카페" 처럼 위치와 찾는 것을 함께 말해주세요.' };
}

// execFile errors carry the whole command line (prompt included) in .message;
// keep only a short cause for logs and anything sent to the client.
function shortError(err) {
  if (!err) return 'unknown';
  if (err.name === 'AbortError') return 'aborted';
  if (err.killed || err.signal === 'SIGTERM') return 'timeout';
  const msg = String(err.message || err);
  if (msg.startsWith('Command failed')) return `exit ${err.code ?? '?'}`;
  return msg.slice(0, 160);
}

async function translate(message, session, { clientLocation = null, signal } = {}) {
  try {
    const result = await callTranslatorLLM(message, session, { clientLocation, signal });
    return { ...result, translatorMode: 'llm' };
  } catch (err) {
    // A cancelled turn must stop here, not fall through to a regex search.
    if (signal?.aborted) throw err;
    const result = fallbackParse(message, session);
    return { ...result, translatorMode: 'fallback', translatorError: shortError(err) };
  }
}

// ---------------------------------------------------------------------------
// Location guard — the translator must not invent a search center (it used
// to fill 강남역). Each endpoint is classified:
//  - deictic ("내 위치", "여기", "근처", empty): the browser location may stand in;
//  - personal or generic ("숙소", "우리 집", "회사 앞", "공원"): unknown, ask;
//  - grounded: traces back to the user's words or the previous search,
//    allowing the user's short form of a station/district ("홍대" → "홍대입구역");
//  - latin: can't be string-checked, so it counts unless the decision layer
//    said the location is missing;
//  - ungrounded Hangul: ask — except a single-location search the decision
//    layer saw a real place in (the translator renamed it). A route has two
//    endpoints, so the decision can't vouch for either.
// Coordinates only come from the browser (this turn's clientLocation, or the
// previous turn's "내 위치"); translator-made lat/lng are dropped.
// ---------------------------------------------------------------------------
const PLACE_SUFFIX = /(역|동|구|시|군|읍|면|점|입구|사거리)$/;
// Endings a station/district name gets when a short form is expanded.
const EXPANDED_PLACE_SUFFIX = /(역|동|구|시|군|읍|면|입구|사거리|거리|로|길|가)$/;
const PARTICLE_SUFFIX = /(?:에서|에게|까지|부터|으로|로|에|의|쪽|근처|주변|은|는|이|가|을|를|도|만)$/;
const RELATION_WORD = /^(?:앞|뒤|옆|근처|주변|쪽|부근|인근|건너편|맞은편|사이|방향|일대|우리|내|제|저희|나의|저의)$/;
const DEICTIC_PLACE = /^(?:내위치|현재위치|현위치|여기|이근처|근처|주변|내주변|내근처|지금있는곳|이쪽|이동네)$/;
const PERSONAL_PLACE = /^(?:우리|내|제|저희)?(?:숙소|집|회사|사무실|직장|호텔|학교|본가|동네)$/;
const CATEGORY_ONLY_PLACE = new RegExp(`^(?:${CATEGORY_WORDS})$`);
const GENERIC_WORD = new RegExp(`^(?:${CATEGORY_WORDS}|추천|근처|주변|찾아줘|알려줘|좋은|괜찮은|가까운)$`);
const USER_LOCATION_NAME = '내 위치';

// Rough outline, tighter than a bounding box: the box would take Fukuoka,
// Kitakyushu and Tsushima for Korea.
function isInKorea({ lat, lng }) {
  if (lat >= 33.0 && lat <= 33.6 && lng >= 126.0 && lng <= 127.0) return true; // Jeju
  if (lat >= 37.2 && lat <= 37.6 && lng >= 130.7 && lng <= 132.0) return true; // Ulleungdo, Dokdo
  if (lat < 34.0 || lat > 38.9 || lng < 124.5 || lng > 130.0) return false;
  if (lat < 35.0 && lng > 128.9) return false; // Tsushima and the strait
  return true;
}

// Words the user wrote that can stand for a place (both "종로" and a
// particle-stripped "광교에서" → "광교"); everyday words don't count.
function userTokens(sources) {
  const tokens = [];
  for (const src of sources) {
    for (const raw of String(src || '').split(/[\s,.!?()·/:]+/)) {
      for (const token of new Set([raw.toLowerCase(), raw.replace(PARTICLE_SUFFIX, '').toLowerCase()])) {
        if (token.length >= 2 && !GENERIC_WORD.test(token) && !PLACE_STOPWORDS.has(token)) tokens.push(token);
      }
    }
  }
  return tokens;
}

function placeNameGrounded(name, sources) {
  const haystack = sources.map((s) => String(s || '').replace(/\s+/g, '').toLowerCase()).join('|');
  const shortForms = userTokens(sources);
  return String(name || '').split(/[\s,()·/]+/).filter(Boolean).some((token) => {
    const t = token.toLowerCase();
    const variants = [t, t.replace(PLACE_SUFFIX, '')].filter((v) => v.length >= 2);
    if (variants.some((v) => haystack.includes(v))) return true;
    // A short form expanded into a station/district name: "홍대" → "홍대입구역".
    return EXPANDED_PLACE_SUFFIX.test(t) && shortForms.some((u) => t.length > u.length && t.startsWith(u));
  });
}

/** @returns {'deictic'|'personal'|'grounded'|'latin'|'ungrounded'} */
function classifyPlace(name, sources) {
  const compact = String(name || '').replace(/\s+/g, '');
  if (!compact || DEICTIC_PLACE.test(compact)) return 'deictic';
  const tokens = String(name).split(/[\s,()·/]+/).filter((t) => t && !RELATION_WORD.test(t));
  const meaningful = tokens.filter((t) => !DEICTIC_PLACE.test(t) && !PERSONAL_PLACE.test(t) && !CATEGORY_ONLY_PLACE.test(t));
  if (!meaningful.length) {
    const onlyDeictic = tokens.length > 0 && tokens.every((t) => DEICTIC_PLACE.test(t));
    return onlyDeictic ? 'deictic' : 'personal';
  }
  const kept = meaningful.join(' ');
  if (placeNameGrounded(kept, sources)) return 'grounded';
  return /[가-힣]/.test(kept) ? 'ungrounded' : 'latin';
}

/**
 * Applies clientLocation and checks the plan's places (rules above).
 * @returns {{plan: object, missing: null|'origin'|'destination'}}
 */
function settleLocations(plan, { message, session, clientLocation = null, decision = null }) {
  const sources = [message, session.lastPlan?.origin?.name, session.lastPlan?.destination?.name, session.lastResponse?.searchParams?.location?.name];
  const isRoute = plan.strategy === 'route';
  const saidMissing = decision?.location_missing === true;
  const saidPresent = decision?.location_missing === false;
  const next = { ...plan };
  const useUserLocation = (point) => {
    next.origin = { name: USER_LOCATION_NAME, lat: point.lat, lng: point.lng };
    next.provider = isInKorea(point) ? 'kakao' : 'google';
  };

  let originKind = classifyPlace(next.origin?.name, sources);
  if (originKind === 'latin' && saidMissing) originKind = 'ungrounded';
  if (originKind === 'ungrounded' && !isRoute && saidPresent) originKind = 'grounded';
  next.origin = next.origin?.name ? { name: next.origin.name } : null;

  if (originKind === 'deictic') {
    const previous = session.lastPlan?.origin;
    if (clientLocation) useUserLocation(clientLocation);
    else if (previous?.name === USER_LOCATION_NAME && typeof previous.lat === 'number') useUserLocation(previous);
    else return { plan: next, missing: 'origin' };
  } else if (originKind === 'personal' || originKind === 'ungrounded') {
    // "숙소", an invented name: the browser location is not a safe stand-in.
    return { plan: next, missing: 'origin' };
  }

  if (isRoute) {
    let destinationKind = classifyPlace(next.destination?.name, sources);
    if (destinationKind === 'latin' && saidMissing) destinationKind = 'ungrounded';
    next.destination = next.destination?.name ? { name: next.destination.name } : null;
    if (destinationKind !== 'grounded' && destinationKind !== 'latin') return { plan: next, missing: 'destination' };
  }
  return { plan: next, missing: null };
}

const CLARIFY_QUESTIONS = {
  origin: '어느 동네에서 찾을까요?',
  destination: '어디까지 가는 길인가요?',
  target: '무엇을 찾아 드릴까요?'
};

// ---------------------------------------------------------------------------
// Answer synthesis — turns a raw place list into a direct answer to the
// user's actual question. Every field below is a fixed contract shared with
// the frontend (app/public); do not rename them.
//   { summary, conditions: [{label,status,note}], placeNotes, limitations, suggestions }
// ---------------------------------------------------------------------------

const ANSWER_SYSTEM_PROMPT = `당신은 지도 검색 결과를 바탕으로 사용자 질문에 직접 답하는 답변 합성기입니다.
출력은 오직 JSON 객체 하나뿐이어야 합니다. 마크다운 코드펜스, 설명, 주석을 절대 포함하지 마세요.

## 출력 형식
{
  "summary": "질문에 대한 직접 답변 2-4문장",
  "conditions": [{"label": "조건", "status": "unknown"|"met"|"partial"|"unmet", "note": "설명"}],
  "placeNotes": [{"placeId": "...", "note": "이 장소에 대한 한줄 맥락"}],
  "placeEvidence": [{"placeId": "...", "items": [{"conditionId": "...", "status": "met"|"likely"|"unknown"|"unmet", "evidence": "...", "source": "review"|"inference"}]}],
  "limitations": ["지도 API가 제공하지 않는 정보에 대한 안내"],
  "suggestions": ["사용자가 그대로 보낼 결과 조정 문장 0-3개"]
}

## 규칙
- summary는 반드시 사용자의 원래 질문에 답하는 형태여야 합니다. 목록을 나열만 하지 말고, 질문이
  요구한 조건(가격, 주차, 체류 적합성 등)을 확인할 수 있는지/없는지부터 솔직하게 밝히세요. 확인할 수
  없는 조건이 있다면 왜 확인할 수 없는지 먼저 말하고, 그럼에도 확인 가능했던 것들을 이어서 설명하세요.
- conditions 배열은 입력으로 주어진 조건 목록과 1:1로 대응해야 합니다. searchable=false인 조건은
  status="unknown"으로, searchable=true인 조건은 검색 결과가 실제로 그 조건을 충족했는지 판단해
  met/partial/unmet 중 하나로 표시하세요.
- placeNotes는 선택 사항이며, 특정 장소에 대해 뽑아낸 유의미한 맥락이 있을 때만 채우세요. 없으면 빈 배열.
  placeId는 검색 결과 요약에 제공된 각 장소의 "id" 값을 그대로 사용하세요 (지어내지 마세요).
- placeEvidence는 조건 목록에 kind="subjective" 또는 kind="unsupported"로 표시된 조건에 대해서만,
  장소별로 그 조건이 어떻게 확인됐는지 근거를 채웁니다. **kind가 distance/openNow/ratingMin/price인
  조건은 절대 placeEvidence에 넣지 마세요 — 서버 코드가 이미 결정론적으로 계산합니다.**
  - conditionId는 입력 조건 목록의 "id" 값만 그대로 사용하세요. 목록에 없는 id를 지어내는 것은 금지입니다.
  - 리뷰 데이터가 이번 입력에 제공되지 않았다면(검색 결과 요약에 리뷰 텍스트가 없다면) source="review"를
    절대 주장하지 말고 항상 source="inference"만 쓰세요.
  - source="inference"일 때는 status="met"을 절대 쓰지 마세요 — 추론만으로는 "likely"까지만 확정할 수
    있습니다. status="met"은 실제 리뷰 원문에 명시된 근거(source="review")가 있을 때만 씁니다.
  - evidence는 실제로 제공된 리뷰/필드에 있는 내용만 60자 이내로 요약하세요. 근거가 없으면
    status="unknown", evidence="확인 불가"로 남기세요.
  - 근거가 전혀 없는 장소는 배열에서 통째로 생략해도 됩니다 (빈 items를 억지로 채우지 마세요).
- limitations에는 지도 API가 제공하지 않는 정보(주차 요금, 영업시간, 반려동물 동반, 접근성 등)에 대한
  안내를 포함하세요.
- suggestions는 이번 결과를 조정하는 다음 요청 0~3개입니다. 화면에서 누르면 그 문장이 그대로 사용자의 다음
  메시지로 보내집니다. 그래서 **사용자가 입력창에 직접 칠 말투**로, **이 앱이 실제로 실행할 수 있는 것만** 씁니다.
  - 실행할 수 있는 것:
    - 이번 결과 좁히기: 거리("<거리> 안쪽만 보여줘"), 이름·업종 키워드("이름에 <단어> 들어간 곳만 보여줘", "<업종>만 남겨줘").
      **결과가 실제로 줄어드는 경우에만** 쓰세요. 모든 장소가 이미 300m 안이면 "500m 안쪽만"은 쓸모가 없습니다.
      거리 값은 검색 결과 요약의 거리를 보고 정하고, 키워드는 일부 장소 이름에만 있는 단어로 고르세요.
    - 새로 찾기: 범위 넓히기("반경 3km로 넓혀서 다시 찾아줘"), 다른 키워드("망원동 북카페로 다시 찾아줘"),
      걸어서 N분("강남역에서 걸어서 10분 안 카페 찾아줘"), 가는 길 위("강남에서 판교 가는 길에 있는 카페 찾아줘"),
      다른 동네("합정 근처로 다시 찾아줘")
  - 쓰지 말 것: 리뷰 내용으로 거르기, 주차·노키즈존·콘센트·예약·반려동물 동반 여부로 거르기, 평점·리뷰 수로
    정렬하기, 대상 두 개를 한 번에 찾기. 이 앱이 말 한마디로 실행하지 못하는 요청입니다.
  - 앱이 사용자에게 묻거나 권하는 말투("~볼까요?", "~해 보세요", "~하시겠어요?")와 기능 설명은 금지입니다.
  - 새로 찾기 문장에는 동네와 찾을 대상을 함께 넣어 앞 대화 없이도 뜻이 통하게 쓰세요. 한 문장 40자 이내.
  - 결과가 질문에 충분히 답했으면 빈 배열도 괜찮습니다.
- summary는 절대 비워두지 마세요. 모르는 것은 모른다고 명시하세요.`;

const ANSWER_SYSTEM_PROMPT_FULL = ANSWER_SYSTEM_PROMPT + (JP_SLANG_SUMMARY
  ? `\n\n## 일본 지역 결과 해석 규칙\n- Google 평점 4.0 이상은 일본 기준 매우 우수한 평점입니다 (일본 사용자는 한국/동남아보다 평점을 짜게 줌) — 낮은 평점처럼 해석하지 마세요.\n- 현금 온리, 예약 필수 문화, 정기휴무(定休日) 등은 확인 가능하면 limitations에 반영하세요.`
  : '');

// Kakao places rarely carry a non-null `id` — placeUrl is the identifier the
// rest of the codebase already dedupes on (see deduplicatePlaces), so this is
// the shared fallback for placeNotes.placeId / placeEvidence.placeId to stay
// referenceable by the frontend regardless of provider.
function placeIdentifier(p) {
  return p.id || p.placeUrl || null;
}

function summarizePlacesForPrompt(places = []) {
  return places.slice(0, 10).map((p) => ({
    id: placeIdentifier(p),
    name: p.displayName,
    category: p.category || p.categoryCode || null,
    distance: p.distance ?? null,
    distanceFromStart: p.distanceFromStart ?? null,
    travelDistance: p.travelDistance ?? null,
    rating: p.rating ?? null
  }));
}

// Without this the synthesizer claimed "경로 데이터는 확인할 수 없다" on a
// route search that had a real polyline.
function describeSearchMode(response) {
  const sp = response.searchParams || {};
  const origin = sp.location?.name || '기준점';
  if (response.route || response.distanceMode === 'route') {
    const destination = sp.destination?.name || response.route?.destination?.name || '도착지';
    return `경로 검색: ${origin}→${destination} 실제 경로선을 따라 경로에서 ${sp.radius ?? '일정 거리'}m 이내 장소를 찾았다. distanceFromStart는 출발지에서 경로를 따라 잰 거리다.`;
  }
  if (response.distanceMode === 'point_travel') {
    if (response.meta?.distanceMethod === 'straight-line') {
      return `거리 제한 검색: ${origin}에서 ${response.distanceThreshold ?? ''}m 이내만 남겼다. 실제 길 거리가 아니라 직선거리로 걸렀다(${response.meta.distanceNote || '실거리 계산 불가'}). distance가 그 직선거리이므로, 실제 걷는 거리는 더 길 수 있다고 알려라.`;
    }
    return `실거리 검색: ${origin}에서 실제 이동거리(${response.travelMode || '이동 수단 미상'}) ${response.distanceThreshold ?? ''}m 이내만 남겼다. travelDistance가 실제 이동거리다.`;
  }
  return `반경 검색: ${origin} 중심 반경 ${sp.radius ?? ''}m. distance는 직선거리다.`;
}

function buildAnswerSynthesisPrompt({ message, conditions, response, meta, action }) {
  return `사용자 원본 질문: "${message}"

## 처리 유형
${action === 'refine' ? '이전 검색 결과를 필터링한 결과' : '새 검색 결과'}

## 검색 방식
${describeSearchMode(response)} 검색 제공자: ${response.provider === 'google' ? '구글(해외)' : '카카오(국내)'}.

## 조건 목록
${JSON.stringify(conditions)}

## 검색 결과 요약 (상위 10개, 총 ${response.places.length}개 중)
${JSON.stringify(summarizePlacesForPrompt(response.places))}

## 실행 메타 정보
${JSON.stringify(meta)}

위 정보를 바탕으로 JSON 하나만 출력하세요.`;
}

async function callAnswerSynthesisLLM(input, { signal } = {}) {
  const prompt = buildAnswerSynthesisPrompt(input);
  const { json: parsed } = await claudeJson({
    prompt,
    system: ANSWER_SYSTEM_PROMPT_FULL,
    model: ANSWER_MODEL,
    timeoutMs: ANSWER_TIMEOUT_MS,
    signal
  });
  if (typeof parsed.summary !== 'string' || !parsed.summary.trim()) {
    throw new Error('answer synthesis missing summary');
  }
  return {
    summary: parsed.summary,
    conditions: Array.isArray(parsed.conditions) ? parsed.conditions : [],
    placeNotes: Array.isArray(parsed.placeNotes) ? parsed.placeNotes : [],
    placeEvidence: Array.isArray(parsed.placeEvidence) ? parsed.placeEvidence : [],
    limitations: Array.isArray(parsed.limitations) ? parsed.limitations : [],
    suggestions: sendableSuggestions(parsed.suggestions, input.response)
  };
}

// A suggestion chip is sent as the user's next message, so it must read like
// something the user would type and ask for something a message can run.
// "보여주세요" is the user being polite; "볼까요", "찾아볼게요" is the app talking.
const ASKING_VOICE = /(?:까요|(?<!주)세요|시겠어요|습니다|해요|어때요|드릴게요|볼게요|할게요|볼래요|할래요|볼까|할까)[?.!\s]*$/;
const NOT_RUNNABLE = /(?:리뷰|후기|평점|별점|주차(?!장)|노키즈|콘센트|예약|유료)/;
// Narrowing ("…만 보여줘") only knows distance, category and name keywords,
// so a narrowing chip passes only in one of those three shapes.
const NARROWING = /만\s*(?:보여|남겨|골라|알려|추려)/;

// A narrowing chip must change the list: "500m 안쪽만" when every place is
// already within 200m, or a name keyword every place (or none) has, does nothing.
const DISTANCE_CHIP = /(\d+(?:\.\d+)?)\s*(km|킬로|m|미터)\s*(?:안쪽|안|이내)/;
const NAME_KEYWORD_CHIP = /이름에\s*['"‘“]?(.+?)['"’”]?\s*(?:이|가)?\s*들어간/;
const ONLY_KEYWORD_CHIP = /^(\S+?)만\s*(?:남겨|보여|골라|알려|추려)/;

function runnableNarrowing(text) {
  return DISTANCE_CHIP.test(text) || NAME_KEYWORD_CHIP.test(text) || ONLY_KEYWORD_CHIP.test(text);
}

function narrowsNothing(text, places) {
  // A new search ("강남역에서 1km 안 카페만 찾아줘") is not judged by this list.
  if (!places.length || !NARROWING.test(text) || /찾아/.test(text)) return false;
  const distance = text.match(DISTANCE_CHIP);
  if (distance) {
    const meters = Number(distance[1]) * (/km|킬로/.test(distance[2]) ? 1000 : 1);
    const known = places.map((p) => p.travelDistance ?? p.distance).filter((d) => Number.isFinite(d));
    // No distances (Google radius results): the refine filter keeps every place.
    if (!known.length) return true;
    const inside = known.filter((d) => d <= meters).length;
    return inside === 0 || inside === known.length;
  }
  const keyword = (text.match(NAME_KEYWORD_CHIP) || text.match(ONLY_KEYWORD_CHIP))?.[1];
  if (keyword) {
    const k = keyword.toLowerCase();
    const hits = places.filter((p) => `${p.displayName || ''} ${p.categoryName || ''}`.toLowerCase().includes(k)).length;
    return hits === 0 || hits === places.length;
  }
  return false;
}

function sendableSuggestions(list, response = null) {
  if (!Array.isArray(list)) return [];
  const places = response?.places || [];
  const kept = [];
  for (const item of list) {
    const text = typeof item === 'string' ? item.trim() : '';
    if (!text || text.length > 45 || ASKING_VOICE.test(text) || NOT_RUNNABLE.test(text) || kept.includes(text)) continue;
    if (NARROWING.test(text) && !/찾아/.test(text) && !runnableNarrowing(text)) continue;
    if (narrowsNothing(text, places)) continue;
    kept.push(text);
    if (kept.length === 3) break;
  }
  return kept;
}

// ---------------------------------------------------------------------------
// Per-place condition evidence (docs/ux-evidence-modules.md §4). Conditions
// with a deterministic `kind` (distance/openNow/ratingMin/price) are computed
// here in code and always override whatever the LLM produced for that
// conditionId; only subjective/unsupported conditions fall through to the
// LLM's placeEvidence, and even then only after a hallucination-guard pass.
// ---------------------------------------------------------------------------

const PRICE_LEVEL_LABELS = {
  PRICE_LEVEL_FREE: '저렴 (₩)',
  PRICE_LEVEL_INEXPENSIVE: '저렴 (₩)',
  PRICE_LEVEL_MODERATE: '보통 (₩₩)',
  PRICE_LEVEL_EXPENSIVE: '비쌈 (₩₩₩)',
  PRICE_LEVEL_VERY_EXPENSIVE: '매우 비쌈 (₩₩₩₩)'
};

function formatDistanceLabel(meters) {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)}km` : `${Math.round(meters)}m`;
}

// Returns {status, evidence, source:'api'} when `condition.kind` is one the
// server can settle deterministically from place/searchParams fields, or
// null when it's a subjective/unsupported condition the LLM must judge.
function deterministicEvidence(condition, place, searchParams) {
  switch (condition.kind) {
    case 'distance': {
      const d = place.travelDistance ?? place.distanceFromStart ?? place.distance;
      if (d == null) return { status: 'unknown', evidence: '거리 정보 없음', source: 'api' };
      const threshold = condition.threshold ?? searchParams?.radius ?? null;
      const label = (place.travelDistance != null ? '실거리 ' : '') + formatDistanceLabel(d);
      if (threshold == null) return { status: 'unknown', evidence: label, source: 'api' };
      return { status: d <= threshold ? 'met' : 'unmet', evidence: label, source: 'api' };
    }
    case 'openNow': {
      if (place.openNow == null) return { status: 'unknown', evidence: '영업시간 미확인', source: 'api' };
      return { status: place.openNow ? 'met' : 'unmet', evidence: place.openNow ? '🟢 영업중' : '🔴 영업종료', source: 'api' };
    }
    case 'ratingMin': {
      if (place.rating == null) return { status: 'unknown', evidence: '평점 없음', source: 'api' };
      const threshold = condition.threshold ?? 4.0;
      return { status: place.rating >= threshold ? 'met' : 'unmet', evidence: `⭐${place.rating}`, source: 'api' };
    }
    case 'price': {
      if (!place.priceLevel) return { status: 'unknown', evidence: '가격대 미제공', source: 'api' };
      return { status: 'likely', evidence: PRICE_LEVEL_LABELS[place.priceLevel] || place.priceLevel, source: 'api' };
    }
    default:
      return null;
  }
}

// Hallucination guard for LLM-produced placeEvidence items (subjective/
// unsupported conditions only — deterministic kinds never reach this).
function sanitizeLlmEvidence(llm, detailsRawAvailable) {
  let source = llm.source === 'review' || llm.source === 'inference' ? llm.source : 'inference';
  let status = ['met', 'likely', 'unknown', 'unmet'].includes(llm.status) ? llm.status : 'unknown';
  // No review data was fed to this synthesis call -> can't claim review-backed.
  if (source === 'review' && !detailsRawAvailable) source = 'inference';
  // Inference alone can't confirm a match -> cap at "likely".
  if (source === 'inference' && status === 'met') status = 'likely';
  const evidence = typeof llm.evidence === 'string' && llm.evidence.trim() ? llm.evidence.trim().slice(0, 60) : '확인 불가';
  return { conditionId: llm.conditionId, status, evidence, source };
}

/**
 * @param {Array} places - response.places (top 10 evaluated, matching summarizePlacesForPrompt)
 * @param {Array} conditions - conditions with {id, kind, threshold?} from the translator
 * @param {Object} answer - synthesizeAnswer() output; answer.placeEvidence carries the LLM's subjective/unsupported judgments
 * @param {Object} searchParams - response.searchParams (radius fallback for distance conditions)
 * @param {boolean} detailsRawAvailable - whether review data was available this turn (always false for /api/search — see docs/ux-evidence-modules.md §4.4)
 */
function buildPlaceEvidence(places, conditions, answer, searchParams, detailsRawAvailable = false) {
  const knownConditionIds = new Set(conditions.map((c) => c.id).filter(Boolean));
  const llmItemsByPlace = new Map(
    (answer?.placeEvidence || []).map((pe) => [pe.placeId, Array.isArray(pe.items) ? pe.items : []])
  );

  return places.slice(0, 10).map((p) => {
    const placeId = placeIdentifier(p);
    const items = [];
    for (const c of conditions) {
      if (!c.id) continue;
      const det = deterministicEvidence(c, p, searchParams);
      if (det) {
        // kind travels with every item so the frontend can tag the evidence
        // source (지도/API/리뷰/추정) without guessing from evidence text shape.
        items.push({ conditionId: c.id, kind: c.kind, ...det });
        continue;
      }
      const llmItems = llmItemsByPlace.get(placeId) || [];
      const llm = llmItems.find((i) => i && knownConditionIds.has(i.conditionId) && i.conditionId === c.id);
      if (llm) items.push({ ...sanitizeLlmEvidence(llm, detailsRawAvailable), kind: c.kind });
    }
    return { placeId, items };
  });
}

// answer.conditions comes back from the LLM (or templateAnswer's fallback)
// as {label, status, note} — the ANSWER_SYSTEM_PROMPT output format has no id
// field, so the frontend previously zipped it against placeEvidence's
// conditionId order by position only, which breaks the instant the LLM
// reorders or drops a condition. This restores the original translator
// condition's id onto each answer.conditions item: first by exact label
// match (the LLM copies labels faithfully far more often than order), then
// falling back to positional order for anything a label match can't resolve.
function attachConditionIds(llmConditions, originalConditions) {
  const byLabel = new Map(originalConditions.filter((c) => c.id).map((c) => [c.label, c.id]));
  const usedIds = new Set();
  const withLabelMatch = llmConditions.map((lc) => {
    const id = byLabel.get(lc.label);
    if (id && !usedIds.has(id)) {
      usedIds.add(id);
      return { ...lc, id };
    }
    return { ...lc, id: null };
  });

  const remainingOriginal = originalConditions.filter((c) => c.id && !usedIds.has(c.id));
  let fallbackIndex = 0;
  return withLabelMatch.map((lc) => {
    if (lc.id) return lc;
    const fallback = remainingOriginal[fallbackIndex];
    fallbackIndex++;
    return { ...lc, id: fallback ? fallback.id : null };
  });
}

// Canned limitation text for the unsearchable-condition categories the
// project already documents (CLAUDE.md 한계 안내 표) plus parking, which
// prompted this feature. Used only by the template fallback below.
const FIXED_LIMITATIONS = [
  { pattern: /주차/, text: '주차 요금/가능 여부는 지도 API가 제공하지 않습니다 — 각 장소 링크에서 확인해주세요.' },
  { pattern: /영업\s*시간|영업중|문\s*연|24시/, text: '카카오 API는 영업시간을 제공하지 않습니다 — 각 장소 링크에서 확인해주세요.' },
  { pattern: /반려동물|강아지|애견|펫/, text: '반려동물 동반 가능 여부는 키워드 기반 추정이며, 방문 전 확인을 권장합니다.' },
  { pattern: /접근성|유모차|수유실|휠체어/, text: '접근성 정보(유모차, 수유실 등)는 방문 전 확인을 권장합니다.' }
];

function fixedLimitationFor(condition) {
  const target = `${condition.label} ${condition.reason || ''}`;
  const hit = FIXED_LIMITATIONS.find((f) => f.pattern.test(target));
  return hit ? hit.text : `${condition.label}: ${condition.reason || '지도 API가 제공하지 않는 정보입니다'} — 각 장소 링크에서 직접 확인해주세요.`;
}

function templateAnswer({ conditions = [], response }) {
  const unsearchable = conditions.filter((c) => c.searchable === false);
  const count = response.places.length;
  const unsearchableLabels = unsearchable.map((c) => c.label).join(', ');

  const summary = unsearchable.length
    ? `${count}개를 찾았지만 ${unsearchableLabels}은 지도 API가 제공하지 않아 직접 확인이 필요해요.`
    : `${count}개를 찾았어요.`;

  const conditionStatuses = conditions.map((c) => ({
    label: c.label,
    status: c.searchable === false ? 'unknown' : 'met',
    note: c.searchable === false ? (c.reason || '지도 API 미제공 정보') : '검색 조건에 반영됨'
  }));

  const limitations = [...new Set(unsearchable.map(fixedLimitationFor))];
  if (response.provider === 'google') {
    limitations.push('해외 장소 정보는 실제와 다를 수 있습니다.');
  }

  // Runnable, user-voice chips from the result itself (the AI answer failed).
  // Along a route `distance` is not "how far from me", so no distance chip there.
  const suggestions = [];
  const places = response.places || [];
  const distances = (response.route ? [] : places).map((p) => p.distance).filter((d) => Number.isFinite(d) && d > 0).sort((a, b) => a - b);
  if (distances.length >= 6) {
    const mid = distances[Math.floor(distances.length / 2)];
    const step = mid >= 1000 ? Math.round(mid / 500) * 500 : Math.max(100, Math.round(mid / 100) * 100);
    // Only when it keeps some places and drops others.
    if (distances[0] <= step && step < distances.at(-1)) suggestions.push(`${chipDistance(step)} 안쪽만 보여줘`);
  }
  if (places.length < 5 && response.searchParams?.radius && response.searchParams.radius < 5000) {
    suggestions.push(`반경 ${chipDistance(Math.min(response.searchParams.radius * 2, 5000))}로 넓혀서 다시 찾아줘`);
  }

  return { summary, conditions: conditionStatuses, placeNotes: [], placeEvidence: [], limitations, suggestions: sendableSuggestions(suggestions, response) };
}

// "1km", "1.5km", "300m" — how a person would type it.
function chipDistance(meters) {
  if (meters < 1000) return `${Math.round(meters)}m`;
  const km = meters / 1000;
  return `${Number.isInteger(km) ? km : km.toFixed(1)}km`;
}

async function synthesizeAnswer(input, { signal } = {}) {
  try {
    const answer = await callAnswerSynthesisLLM(input, { signal });
    return { ...answer, mode: 'llm' };
  } catch (err) {
    if (signal?.aborted) throw err;
    const answer = templateAnswer({ conditions: input.conditions, response: input.response });
    console.error(`[answer] synthesis failed: ${shortError(err)}`);
    return { ...answer, mode: 'fallback', fallbackError: shortError(err) };
  }
}

// ---------------------------------------------------------------------------
// Cost guard — google search (Text Search / Search Along Route) is allowed by
// default and metered against the daily budget instead of being blocked.
// Review/rating enrichment (find + details, the expensive Enterprise-SKU
// call) never runs during a search turn regardless of what the translator
// produced — it only runs from the explicit /api/guide confirm flow.
// ---------------------------------------------------------------------------

// Always an explicit false: run-search auto-enriches at >= 5 results when
// `enrich` is merely absent, which would bill Google Details per place.
function forceNoEnrich(plan) {
  return { plan: { ...plan, enrich: false }, enrichSuppressed: plan.enrich === true };
}

// ---------------------------------------------------------------------------
// Guide generation — turns the last google search result into a
// travel-planner HTML page with a review-derived guide (sections/tips/
// warnings). Reviews are only fetched here, after explicit user confirmation,
// capped at GUIDE_MAX_PLACES places to keep the Enterprise Details+reviews
// call count bounded and predictable.
// ---------------------------------------------------------------------------
const GUIDE_MAX_PLACES = 10;
const GUIDE_MODEL = 'sonnet';
// Shared with GET /api/reviews (docs/ux-evidence-modules.md §3.5) so both
// call sites hit the same getPlaceDetails() file cache — getCached()'s key
// is an exact match on this fields string, so any drift here silently
// breaks the "reuse the guide's Details cache" contract.
const GUIDE_DETAILS_FIELDS = 'rating,user_ratings_total,photos,editorial_summary,opening_hours,reviews';
// One Details (w/ reviews) call per place — Enterprise+Atmosphere SKU,
// ~$0.025/call. Used only for the up-front cost preview shown to the user
// before they confirm, not for billing.
const GUIDE_COST_PER_PLACE = 0.025;
// claude sonnet synthesis alone measures ~3m21s end to end (enrichment +
// synthesis + page generation) — shown to the client as the expected wait.
const GUIDE_ESTIMATED_SECONDS = 240;

// ---------------------------------------------------------------------------
// Guide jobs — POST /api/guide (confirm=true) used to block the HTTP request
// for the full ~3-4min pipeline; that reliably raced GUIDE_TIMEOUT_MS. Now it
// returns a jobId immediately and runs the pipeline in the background, polled
// via GET /api/guide/status. In-memory only (no persistence across restarts,
// matching the rest of this app's session/budget state).
// ---------------------------------------------------------------------------
const guideJobs = new Map();
const GUIDE_JOB_MAX_AGE_MS = 30 * 60 * 1000;
// Each job also streams its progress as stage events (GET /api/guide/{jobId}/events),
// same envelope as a turn: stage.status guide.collect (n/total) → enriched →
// guide.write → guide → turn.done {url}. The jobId is the stream id.
const guideStreams = new TurnRegistry();

function cleanupGuideJobs() {
  const cutoff = Date.now() - GUIDE_JOB_MAX_AGE_MS;
  for (const [id, job] of guideJobs) {
    if (job.startedAt < cutoff) guideJobs.delete(id);
  }
}

const GUIDE_SYSTEM_PROMPT_BASE = `당신은 지도 검색 결과와 리뷰를 분석해 여행 가이드 JSON을 만드는 합성기입니다.
출력은 오직 JSON 객체 하나뿐이어야 합니다. 마크다운 코드펜스, 설명, 주석을 절대 포함하지 마세요.

## 출력 형식
{
  "sections": [{"id":"kebab-case","icon":"이모지 1개","title":"한국어 15자 이내","description":"한국어 30자 이내","reason":"한국어 2-3문장, 어떤 리뷰 근거로 분류했는지 + 검색 맥락과의 연관성","placeIds":["..."],"evidence":[{"placeId":"...","placeName":"...","text":"리뷰 원문(150자 이내, 초과 시 ... 부착)","translatedText":"한국어 번역(원문이 한국어면 그대로 복사)","author":"...","rating":1}]}],
  "tips": ["한국어 실용 팁 5~10개"],
  "warnings": [{"placeId":"...","placeName":"...","text":"한국어 주의사항"}]
}

## 규칙
- sections는 최소 3개, 최대 10개. 검색 맥락에 따라 카테고리를 동적으로 만드세요 (하드코딩 금지, 1곳 이상 매칭되는 카테고리만, 매칭 수 내림차순).
- placeIds / evidence.placeId / warnings.placeId는 반드시 "## 사용 가능한 place id 목록"에 있는 값만 그대로 사용하세요. 목록에 없는 id를 지어내지 마세요.
- evidence는 섹션당 최대 3개, rating 높은 순 정렬, 같은 리뷰에서 중복 추출 금지.
- warnings는 현금 온리/사전 예약 필요/대기 시간/정기휴무/가격 높음/모기·벌레/에어컨 없음 등을 감지하면 생성하고, 같은 장소+같은 메시지 조합은 1개만 포함하세요.
- tips는 정확히 5개, 이동 수단/예약 타이밍/현지 관습/도보 가능 거리 등 검색 맥락 기반 실용 정보로 작성하세요.`;

const GUIDE_SYSTEM_PROMPT = GUIDE_SYSTEM_PROMPT_BASE + (JP_SLANG_SUMMARY
  ? `\n\n## 일본 여행 참고 (일본 지역 결과일 때 적용)\n${JP_SLANG_SUMMARY}`
  : '');

function estimateGuideCost(placesCount) {
  return placesCount * GUIDE_COST_PER_PLACE;
}

function slugifyForGuide(query) {
  const base = (query || 'guide')
    .replace(/[^\w가-힣\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 40) || 'guide';
  return `${base}-${Date.now()}`;
}

/**
 * Enriches a slice of already-searched google places with rating/reviews.
 * Text Search (New) already returns each place's Google place_id — normalizePlace
 * carries it through as place.id — so this calls getPlaceDetails directly
 * instead of re-resolving via findPlace first (run-search.js's own enrichment
 * loop does find+details per place; skipping the redundant find here halves
 * the call count, keeping guide generation at exactly 1 Details call/place).
 */
async function enrichPlacesForGuide(places, onProgress = () => {}) {
  const counters = { apiCalls: 0, cacheHits: 0 };
  const detailsRaw = [];
  const enriched = [];

  for (const [i, place] of places.entries()) {
    if (i > 0) onProgress(i);
    if (!place.id) {
      enriched.push(place);
      continue;
    }

    const details = await getPlaceDetails(place.id, GUIDE_DETAILS_FIELDS);
    if (details.fromCache) counters.cacheHits++; else counters.apiCalls++;
    if (!details.success) {
      enriched.push(place);
      continue;
    }

    const updated = { ...place };
    if (details.rating !== undefined) updated.rating = details.rating;
    if (details.review_count !== undefined) updated.reviewCount = details.review_count;
    if (details.photos?.[0]?.url) updated.photoUrl = details.photos[0].url;
    if (details.opening_hours?.open_now !== undefined) updated.openNow = details.opening_hours.open_now;
    if (details.editorial_summary) updated.editorialSummary = details.editorial_summary;
    enriched.push(updated);

    detailsRaw.push({
      placeId: place.id,
      name: details.name || place.displayName,
      rating: details.rating ?? null,
      reviews: details.reviews || []
    });
  }
  onProgress(places.length);

  return { places: enriched, detailsRaw, counters };
}

function summarizePlacesForGuidePrompt(places = []) {
  return places.map((p) => ({
    id: p.id,
    name: p.displayName,
    category: p.category || p.categoryGroupName || null,
    rating: p.rating ?? null,
    reviewCount: p.reviewCount ?? null,
    address: p.formattedAddress || null
  }));
}

// Slims reviews to the top 3 highest-rated per place (200 chars each) —
// keeps the synthesis prompt small enough for the 180s claude -p budget
// instead of shipping all 8 reviews at 400 chars.
function summarizeReviewsForGuidePrompt(detailsRaw = []) {
  return detailsRaw.map((d) => ({
    placeId: d.placeId,
    name: d.name,
    rating: d.rating,
    reviews: (d.reviews || [])
      .slice()
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
      .slice(0, 3)
      .map((r) => ({ author: r.author, rating: r.rating, text: (r.text || '').slice(0, 200) }))
  }));
}

function buildGuidePrompt({ query, places, detailsRaw }) {
  const placeIds = places.map((p) => p.id).filter(Boolean);
  return `검색 맥락(원본 쿼리): "${query}"

## 사용 가능한 place id 목록
${JSON.stringify(placeIds)}

## 장소 목록
${JSON.stringify(summarizePlacesForGuidePrompt(places))}

## 리뷰 데이터 (장소별)
${JSON.stringify(summarizeReviewsForGuidePrompt(detailsRaw))}

위 정보를 바탕으로 GuideSchema JSON 하나만 출력하세요.`;
}

async function callGuideSynthesisLLM(input) {
  const prompt = buildGuidePrompt(input);
  const { json: parsed } = await claudeJson({
    prompt,
    system: GUIDE_SYSTEM_PROMPT,
    model: GUIDE_MODEL,
    timeoutMs: GUIDE_TIMEOUT_MS
  });
  if (!Array.isArray(parsed.sections) || parsed.sections.length === 0) {
    throw new Error('guide synthesis missing sections');
  }
  return {
    sections: parsed.sections,
    tips: Array.isArray(parsed.tips) ? parsed.tips : [],
    warnings: Array.isArray(parsed.warnings) ? parsed.warnings : []
  };
}

// ---------------------------------------------------------------------------
// HTTP handling
// ---------------------------------------------------------------------------

const MAX_BODY_BYTES = 256 * 1024;

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on('data', (c) => {
      if (tooLarge) return;
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        tooLarge = true;
        chunks.length = 0;
        reject(Object.assign(new Error('body too large'), { status: 413 }));
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!tooLarge) resolve(Buffer.concat(chunks).toString('utf-8'));
    });
    req.on('error', reject);
  });
}

/**
 * Reads a JSON object body. Answers 415 for a non-JSON content type (so a
 * cross-site text/plain POST can't start paid work) and 400 for anything
 * that isn't a plain object (a `null` body used to crash the process).
 * Returns null after answering.
 */
async function readJsonObject(req, res) {
  if (!String(req.headers['content-type'] || '').toLowerCase().startsWith('application/json')) {
    sendJson(res, 415, { error: 'Content-Type must be application/json' });
    return null;
  }
  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch (err) {
    if (err.status === 413) {
      // Answer first, then drop the rest of the upload.
      const body = JSON.stringify({ error: 'Request body too large' });
      res.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body), Connection: 'close' });
      res.end(body, () => req.destroy());
      return null;
    }
    sendJson(res, 400, { error: 'Invalid JSON body' });
    return null;
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    sendJson(res, 400, { error: 'JSON body must be an object' });
    return null;
  }
  return body;
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

let webDistChecked = 0;
let webDistPresent = false;

// web/dist appears once the redesign session builds it; checked at most every 5s.
async function hasWebDist() {
  if (Date.now() - webDistChecked > 5000) {
    webDistChecked = Date.now();
    webDistPresent = await stat(path.join(WEB_DIST_DIR, 'index.html')).then((s) => s.isFile(), () => false);
  }
  return webDistPresent;
}

async function sendFileFrom(res, root, relative) {
  const filePath = path.normalize(path.join(root, relative));
  if (filePath !== root && !filePath.startsWith(root + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return true;
  }
  try {
    const data = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    res.end(data);
    return true;
  } catch {
    return false;
  }
}

function notFound(res) {
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
}

async function serveStatic(req, res) {
  let urlPath;
  try {
    urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }

  // Generated guide pages live under output/guides/, outside app/public/ —
  // served from a dedicated root so PUBLIC_DIR's traversal guard doesn't
  // need to know about output/. Only the pages: the *-data.json next to them
  // still holds key-bearing photo URLs.
  if (urlPath.startsWith('/guides/')) {
    const relative = urlPath.slice('/guides/'.length);
    const filePath = path.normalize(path.join(GUIDES_DIR, relative));
    if ((filePath !== GUIDES_DIR && !filePath.startsWith(GUIDES_DIR + path.sep)) || path.extname(filePath) !== '.html') {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    try {
      const data = await readFile(filePath);
      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      res.end(data);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
    }
    return;
  }

  if (urlPath.startsWith('/api/')) {
    sendJson(res, 404, { error: 'Unknown API route' });
    return;
  }

  // The original screen, always reachable.
  if (urlPath === '/legacy') {
    res.writeHead(301, { Location: '/legacy/' });
    res.end();
    return;
  }
  if (urlPath.startsWith('/legacy/')) {
    const relative = urlPath === '/legacy/' ? 'index.html' : urlPath.slice('/legacy/'.length);
    if (!(await sendFileFrom(res, PUBLIC_DIR, relative))) notFound(res);
    return;
  }

  // The redesigned screen once built: its files, and index.html for any
  // other page path (client-side routing).
  if (await hasWebDist()) {
    const relative = urlPath === '/' ? 'index.html' : urlPath.slice(1);
    if (await sendFileFrom(res, WEB_DIST_DIR, relative)) return;
    if (!path.extname(urlPath) && (await sendFileFrom(res, WEB_DIST_DIR, 'index.html'))) return;
    notFound(res);
    return;
  }

  const relative = urlPath === '/' ? 'index.html' : urlPath.slice(1);
  if (!(await sendFileFrom(res, PUBLIC_DIR, relative))) notFound(res);
}

async function handleGuide(req, res) {
  const body = await readJsonObject(req, res);
  if (!body) return;

  const sessionId = body.session;
  const session = sessionId ? sessions.get(sessionId) : null;
  if (!session || !session.lastResponse) {
    sendJson(res, 400, { error: '먼저 검색을 실행해주세요.' });
    return;
  }
  if (session.lastResponse.provider !== 'google') {
    sendJson(res, 400, { error: '가이드 생성은 해외(Google) 검색 결과에서만 가능해요.' });
    return;
  }
  if ((session.lastResponse.places || []).length < 5) {
    sendJson(res, 400, { error: `가이드를 만들기엔 결과가 너무 적어요 (${session.lastResponse.places.length}곳, 최소 5곳 필요).` });
    return;
  }

  const placesCount = Math.min(session.lastResponse.places.length, GUIDE_MAX_PLACES);
  const confirm = body.confirm === true;

  if (!confirm) {
    const estimatedCost = estimateGuideCost(placesCount);
    sendJson(res, 200, {
      confirm: false,
      placesCount,
      estimatedCost: Number(estimatedCost.toFixed(3)),
      message: `${placesCount}곳 × 리뷰 수집 = 약 $${estimatedCost.toFixed(2)}`
    });
    return;
  }

  cleanupGuideJobs();

  // At most one guide job running per session — hand back the existing job
  // instead of kicking off a second Enterprise-SKU Details pass.
  const existingJob = session.activeGuideJobId ? guideJobs.get(session.activeGuideJobId) : null;
  if (existingJob && existingJob.status === 'running') {
    sendJson(res, 200, { confirm: true, jobId: existingJob.id, status: 'running', estimatedSeconds: GUIDE_ESTIMATED_SECONDS, events: `/api/guide/${existingJob.id}/events` });
    return;
  }

  const preBudget = await loadBudget();
  if (preBudget.detailsCalls + placesCount > GOOGLE_DAILY_DETAILS_CAP) {
    sendJson(res, 200, {
      error: true,
      message: `오늘 리뷰 보강 예산을 다 썼어요 (${preBudget.detailsCalls}/${GOOGLE_DAILY_DETAILS_CAP}콜). 내일 다시 시도해주세요.`,
      meta: { budget: budgetMetaFor(preBudget) }
    });
    return;
  }

  const stream = guideStreams.create({ sessionId, message: session.lastResponse.query, prefix: 'g' });
  const jobId = stream.id;
  const job = {
    id: jobId,
    sessionId,
    status: 'running',
    stage: 'collect',
    progress: { done: 0, total: placesCount },
    url: null,
    degraded: false,
    placesCount: null,
    guide: null,
    places: null,
    error: null,
    budget: null,
    startedAt: stream.startedAt
  };
  guideJobs.set(jobId, job);
  session.activeGuideJobId = jobId;

  sendJson(res, 200, { confirm: true, jobId, status: 'running', estimatedSeconds: GUIDE_ESTIMATED_SECONDS, events: `/api/guide/${jobId}/events` });

  // Fire-and-forget: the HTTP response is already sent above, this runs the
  // actual ~3-4min enrichment+synthesis+page-generation pipeline afterward.
  runGuideJob(job, session, placesCount, stream);
}

/**
 * Runs the guide pipeline (enrich -> synthesize -> generate page) for an
 * already-registered job, updating `job` in place as it progresses. Never
 * throws — all failures are captured onto job.status/job.error so the
 * fire-and-forget caller doesn't need a .catch.
 */
async function runGuideJob(job, session, placesCount, stream) {
  const emit = (type, data) => guideStreams.emit(stream, type, data);
  const elapsed = () => Date.now() - job.startedAt;
  const collecting = (done) => {
    job.progress = { done, total: placesCount };
    emit('stage.status', { stage: 'guide.collect', status: 'working', message: `리뷰 모으는 중 ${done}/${placesCount}`, progress: job.progress });
  };
  emit('guide.accepted', { jobId: job.id, placesCount, estimatedSeconds: GUIDE_ESTIMATED_SECONDS });
  try {
    const targetPlaces = session.lastResponse.places.slice(0, placesCount);
    collecting(0);
    const { places: enrichedPlaces, detailsRaw, counters } = await enrichPlacesForGuide(targetPlaces, collecting);

    let budget = await loadBudget();
    if (counters.apiCalls) {
      budget = await addBudgetUsage('detailsCalls', counters.apiCalls);
    }
    emit('stage.status', { stage: 'guide.collect', status: 'done', message: `${detailsRaw.length}곳 리뷰를 모았어요`, progress: job.progress });
    // Ratings, photos and open-now for the cards; merge by id. The session gets
    // them now, so a refine during the ~3-minute write keeps them.
    job.places = enrichedPlaces.map(clientPlace);
    const enrichedById = new Map(enrichedPlaces.map((p) => [p.id, p]));
    session.lastResponse = {
      ...session.lastResponse,
      places: session.lastResponse.places.map((p) => enrichedById.get(p.id) || p)
    };
    emit('enriched', { places: job.places });
    emit('budget', budgetMetaFor(budget));

    job.stage = 'write';
    emit('stage.status', { stage: 'guide.write', status: 'working', message: '가이드를 적는 중' });
    let guide = null;
    let degraded = false;
    try {
      guide = await callGuideSynthesisLLM({ query: session.lastResponse.query, places: enrichedPlaces, detailsRaw });
      job.guide = guide;
      emit('guide', guide);
      emit('stage.status', { stage: 'guide.write', status: 'done' });
    } catch (synthErr) {
      degraded = true;
      console.error(`[guide:${job.id}] synthesis failed: ${(synthErr.message || '').slice(0, 200)}`);
      if (synthErr.stderr) console.error(`[guide:${job.id}] stderr: ${String(synthErr.stderr).slice(0, 1000)}`);
      if (synthErr.code !== undefined) console.error(`[guide:${job.id}] exit code: ${synthErr.code} killed: ${synthErr.killed}`);
      emit('error', { stage: 'guide.write', message: '가이드 글을 만들지 못해 장소 정보만 담았어요', recoverable: true });
      emit('stage.status', { stage: 'guide.write', status: 'failed' });
    }
    // The separate HTML page (opened in a new tab by the original screen).
    // Failing here leaves the guide JSON above intact.
    job.stage = 'page';
    const query = session.lastResponse.query;
    let url = null;
    try {
      // generate-page fetches every photo straight from Google: count them
      // first, and leave them out when the day's photo budget can't cover it.
      const photoCount = enrichedPlaces.filter((p) => p.photoUrl).length;
      const withPhotos = ((await loadBudget()).photoCalls || 0) + photoCount <= GOOGLE_DAILY_PHOTO_CAP;
      if (withPhotos && photoCount) budget = await addBudgetUsage('photoCalls', photoCount);
      const appData = {
        query,
        provider: session.lastResponse.provider,
        places: withPhotos ? enrichedPlaces : enrichedPlaces.map(({ photoUrl, ...place }) => place),
        searchParams: session.lastResponse.searchParams,
        scenarios: [],
        ...(session.lastResponse.route ? { route: session.lastResponse.route } : {}),
        ...(guide ? { guide } : {})
      };
      await mkdir(GUIDES_DIR, { recursive: true });
      const slug = slugifyForGuide(query);
      const dataPath = path.join(GUIDES_DIR, `${slug}-data.json`);
      await writeFile(dataPath, JSON.stringify(appData), 'utf-8');
      await execFileAsync('node', [
        GENERATE_PAGE_SCRIPT,
        `--file=${dataPath}`,
        `--output=guides/${slug}.html`,
        `--title=${query} - 여행 가이드`
      ], { timeout: 60000, maxBuffer: 10 * 1024 * 1024 });
      url = `/guides/${slug}.html`;
    } catch (pageErr) {
      console.error(`[guide:${job.id}] page failed: ${shortError(pageErr)}`);
      emit('error', { stage: 'guide.page', message: '새 탭으로 여는 가이드 페이지를 만들지 못했어요', recoverable: Boolean(guide) });
    }
    emit('budget', budgetMetaFor(budget));

    job.url = url;
    job.degraded = degraded || !url;
    job.placesCount = enrichedPlaces.length;
    job.budget = budgetMetaFor(budget);
    if (!guide && !url) {
      job.status = 'error';
      job.error = '가이드를 만들지 못했어요';
      emit('turn.done', { durationMs: elapsed() });
      return;
    }
    job.status = 'done';
    emit('turn.done', { durationMs: elapsed(), ...(url ? { url } : {}), degraded: job.degraded });
  } catch (err) {
    job.status = 'error';
    job.error = err.message;
    console.error(`[guide:${job.id}] job failed: ${(err.message || '').slice(0, 200)}`);
    const failedStage = job.stage === 'collect' ? 'guide.collect' : 'guide.write';
    emit('error', { stage: failedStage, message: '가이드를 만들지 못했어요. 다시 시도해 주세요.', recoverable: false });
    emit('stage.status', { stage: failedStage, status: 'failed' });
    emit('turn.done', { durationMs: elapsed() });
  } finally {
    if (session.activeGuideJobId === job.id) session.activeGuideJobId = null;
  }
}

function handleGuideEvents(req, res, jobId, url) {
  const stream = guideStreams.get(jobId);
  if (!stream) {
    sendJson(res, 404, { error: 'Unknown or expired jobId' });
    return;
  }
  const afterSeq = Number(req.headers['last-event-id'] || url.searchParams.get('after') || 0) || 0;
  guideStreams.subscribe(stream, req, res, afterSeq);
}

function handleGuideStatus(req, res, url) {
  cleanupGuideJobs();
  const jobId = url.searchParams.get('jobId');
  if (!jobId) {
    sendJson(res, 400, { error: 'jobId is required' });
    return;
  }

  const job = guideJobs.get(jobId);
  if (!job) {
    sendJson(res, 404, { error: 'Unknown or expired jobId' });
    return;
  }

  if (job.status === 'running') {
    sendJson(res, 200, {
      jobId: job.id,
      status: 'running',
      elapsedSeconds: Math.round((Date.now() - job.startedAt) / 1000),
      stage: job.stage,
      progress: job.progress
    });
    return;
  }
  if (job.status === 'error') {
    sendJson(res, 200, { jobId: job.id, status: 'error', error: job.error, guide: job.guide, places: job.places });
    return;
  }
  sendJson(res, 200, {
    jobId: job.id,
    status: 'done',
    url: job.url,
    degraded: job.degraded,
    placesCount: job.placesCount,
    guide: job.guide,
    places: job.places,
    meta: { budget: job.budget }
  });
}

// ---------------------------------------------------------------------------
// GET /api/reviews — on-demand review evidence (docs/ux-evidence-modules.md
// §3). One Details(w/ reviews) call, shared budget/cache with guide
// generation. Google selects at most 5 reviews per place, so every derived
// signal below is phrased as "N of the shown sample", never a percentage.
// ---------------------------------------------------------------------------
const REVIEW_KEYWORD_HIGHLIGHTS = ['주차', '현금', 'カード', '現金', '영어', 'English', '예약', '웨이팅', '줄', '금연', '흡연'];

function mean(values) {
  const nums = values.filter((v) => v != null);
  if (!nums.length) return null;
  return nums.reduce((s, v) => s + v, 0) / nums.length;
}

function round1(v) {
  return Math.round(v * 10) / 10;
}

/**
 * @param {Array} reviews - raw getPlaceDetails() reviews ({rating, text, language, originalLanguage})
 * @param {number|null} aggregateRating - the place's overall Google rating (not the 5-review sample average)
 */
function deriveReviewSignals(reviews, aggregateRating) {
  const n = reviews.length;
  const lowInSample = reviews.filter((r) => r.rating != null && r.rating <= 2);

  let polarization = null;
  if (aggregateRating != null && aggregateRating >= 4.0 && lowInSample.length >= 1) {
    polarization = { triggered: true, aggregateRating, lowCount: lowInSample.length, sampleSize: n };
  }

  // A review counts as Korean-origin only on positive evidence: Google says
  // its original language is ko, or it is untranslated and displayed in ko.
  // Details are fetched with language=ko, so r.language alone proves nothing;
  // stale cache entries (no originalLanguage/translated fields) match neither
  // branch, conservatively suppressing the korean signal instead of guessing.
  const koReviews = reviews.filter(
    (r) => r.originalLanguage === 'ko' || (r.translated === false && r.language === 'ko')
  );
  let korean = null;
  if (koReviews.length >= 1) {
    const koAvg = mean(koReviews.map((r) => r.rating));
    const otherAvg = mean(reviews.filter((r) => !koReviews.includes(r)).map((r) => r.rating));
    korean = {
      count: koReviews.length,
      sampleAvg: koAvg != null ? round1(koAvg) : null,
      skewsLow: koAvg != null && otherAvg != null && koAvg <= otherAvg - 0.8
    };
  }

  const keywordHits = [];
  reviews.forEach((r, reviewIndex) => {
    if (!r.text) return;
    for (const keyword of REVIEW_KEYWORD_HIGHLIGHTS) {
      if (r.text.includes(keyword)) keywordHits.push({ keyword, reviewIndex });
    }
  });

  return { polarization, korean, keywordHits };
}

async function handleReviews(req, res, url) {
  const placeId = url.searchParams.get('placeId');
  const sessionId = url.searchParams.get('session');

  if (!placeId || !sessionId) {
    sendJson(res, 400, { error: 'placeId와 session이 필요해요.' });
    return;
  }

  const session = sessions.get(sessionId);
  if (!session || !session.lastResponse) {
    sendJson(res, 400, { error: '먼저 검색을 실행해주세요.' });
    return;
  }
  if (session.lastResponse.provider !== 'google') {
    sendJson(res, 400, { error: '리뷰 근거는 해외(Google) 검색에서만 가능해요.' });
    return;
  }
  // Placeid must belong to this session's own last result set — prevents an
  // arbitrary placeId from being used to rack up billed Details calls.
  const place = session.lastResponse.places.find((p) => p.id === placeId);
  if (!place) {
    sendJson(res, 400, { error: '이 검색 결과에 없는 장소예요.' });
    return;
  }

  // Peek the same file cache getPlaceDetails() will hit — a cache hit costs
  // nothing, so it should never be blocked by the daily cap.
  const willHitCache = getCached('google-details', { placeId, fields: GUIDE_DETAILS_FIELDS }) !== null;
  let budget = await loadBudget();
  if (!willHitCache && budget.detailsCalls >= GOOGLE_DAILY_DETAILS_CAP) {
    sendJson(res, 200, {
      error: true,
      message: `오늘 리뷰 조회 예산을 다 썼어요 (${budget.detailsCalls}/${GOOGLE_DAILY_DETAILS_CAP}콜). 내일 다시 시도해주세요.`,
      meta: { budget: budgetMetaFor(budget) }
    });
    return;
  }

  const details = await getPlaceDetails(placeId, GUIDE_DETAILS_FIELDS);
  if (!details.success) {
    sendJson(res, 400, { error: '리뷰를 가져오지 못했어요.', message: details.message || details.error });
    return;
  }
  if (!details.fromCache) {
    budget = await addBudgetUsage('detailsCalls', 1);
  }

  const rawReviews = (details.reviews || []).slice(0, 5);
  const aggregateRating = details.rating ?? place.rating ?? null;
  const signals = deriveReviewSignals(rawReviews, aggregateRating);

  sendJson(res, 200, {
    placeId,
    name: details.name || place.displayName,
    rating: aggregateRating,
    reviewCount: details.review_count ?? place.reviewCount ?? null,
    reviews: rawReviews.map((r) => ({
      author: r.author,
      rating: r.rating,
      text: r.text,
      // We only request the (possibly auto-translated) `text` field — no
      // separate original-language fetch — so there is no distinct
      // translated copy to surface yet; `translated` still flags the source.
      translatedText: null,
      time: r.time,
      language: r.language,
      originalLanguage: r.originalLanguage ?? r.language ?? null,
      translated: r.translated ?? false
    })),
    signals,
    meta: {
      apiCalls: details.fromCache ? 0 : 1,
      cacheHits: details.fromCache ? 1 : 0,
      fromCache: details.fromCache,
      budget: budgetMetaFor(budget)
    }
  });
}

async function handleSearch(req, res) {
  const body = await readJsonObject(req, res);
  if (!body) return;

  const message = (body.message || '').trim();
  if (!message) {
    sendJson(res, 400, { error: 'message is required' });
    return;
  }

  const sessionId = body.session || randomUUID();
  const session = getSession(sessionId);

  try {
    const translated = await translate(message, session);

    if (translated.action === 'error') {
      sendJson(res, 200, {
        action: 'error',
        message: translated.message,
        meta: { sessionId, translatorMode: translated.translatorMode, apiCalls: 0, cacheHits: 0 }
      });
      return;
    }

    // app/public has no clarify card: ask for the location as a plain message
    // instead of searching around an invented default.
    const settled = translated.action === 'search' ? settleLocations(translated.plan, { message, session }) : null;
    if (translated.action === 'clarify' || settled?.missing) {
      const missing = translated.clarify?.missing || settled?.missing || 'origin';
      const question = translated.clarify?.question || CLARIFY_QUESTIONS[missing] || CLARIFY_QUESTIONS.origin;
      const hint = missing === 'target' ? '찾을 것을 함께 적어 주세요. 예: "합정 술집"' : '동네 이름을 함께 적어 주세요. 예: "광교 아이랑 갈 카페", "시부야 라멘"';
      sendJson(res, 200, {
        action: 'error',
        message: `${question} ${hint}`,
        meta: { sessionId, translatorMode: translated.translatorMode, apiCalls: 0, cacheHits: 0 }
      });
      return;
    }
    if (settled) translated.plan = settled.plan;

    if (translated.action === 'refine') {
      if (!session.lastResponse) {
        sendJson(res, 200, {
          action: 'error',
          message: '아직 검색한 결과가 없어서 필터링할 수 없어요. 먼저 장소를 검색해주세요.',
          meta: { sessionId, translatorMode: translated.translatorMode, apiCalls: 0, cacheHits: 0 }
        });
        return;
      }

      const filtered = filterPlaces(session.lastResponse.places, translated.filter || {});
      const response = checkResponse({
        ...session.lastResponse,
        places: filtered,
        totalCount: filtered.length,
        meta: { ...session.lastResponse.meta, apiCalls: 0, cacheHits: 0 }
      });

      // refine doesn't re-derive conditions — carry the originating search's
      // conditions forward so the answer can keep addressing them.
      const conditions = translated.conditions?.length ? translated.conditions : (session.lastConditions || []);
      const answer = await synthesizeAnswer({ message, conditions, response, action: 'refine', meta: { apiCalls: 0, cacheHits: 0 } });
      answer.conditions = attachConditionIds(answer.conditions, conditions);
      // /api/search never enriches with reviews (forceNoEnrich below), so a
      // refine turn never has fresh review data either.
      answer.placeEvidence = buildPlaceEvidence(response.places, conditions, answer, response.searchParams, false);

      session.lastResponse = response;
      session.lastConditions = conditions;
      session.lastAnswer = answer;
      session.history.push({ message, action: 'refine', filter: translated.filter, resultCount: filtered.length });

      sendJson(res, 200, {
        action: 'refine',
        filter: translated.filter,
        response: forClient(response),
        meta: { sessionId, translatorMode: translated.translatorMode, apiCalls: 0, cacheHits: 0, budget: budgetMetaFor(await loadBudget()), answer }
      });
      return;
    }

    // action === 'search'
    const { plan: guardedPlan, enrichSuppressed } = forceNoEnrich(translated.plan);

    if (guardedPlan.provider === 'google') {
      const budget = await loadBudget();
      if (budget.textSearchCalls >= GOOGLE_DAILY_SEARCH_CAP) {
        sendJson(res, 200, {
          action: 'error',
          message: `오늘 구글 검색 예산을 다 썼어요 (${budget.textSearchCalls}/${GOOGLE_DAILY_SEARCH_CAP}콜). 내일 다시 시도해주세요.`,
          meta: { sessionId, translatorMode: translated.translatorMode, apiCalls: 0, cacheHits: 0, budget: budgetMetaFor(budget) }
        });
        return;
      }
    }

    const response = checkResponse(await runSearch(guardedPlan, false));

    let budget = await loadBudget();
    if (guardedPlan.provider === 'google' && response.meta.apiCalls) {
      budget = await addBudgetUsage('textSearchCalls', response.meta.apiCalls);
    }

    const conditions = translated.conditions || [];
    const answer = await synthesizeAnswer({
      message,
      conditions,
      response,
      action: 'search',
      meta: { apiCalls: response.meta.apiCalls, cacheHits: response.meta.cacheHits, errors: response.meta.errors || [] }
    });
    answer.conditions = attachConditionIds(answer.conditions, conditions);
    // forceNoEnrich() above guarantees this search turn never fetched
    // reviews, so review-backed evidence is never available here — that
    // only happens client-side after a GET /api/reviews call (module 2).
    answer.placeEvidence = buildPlaceEvidence(response.places, conditions, answer, response.searchParams, false);

    session.lastResponse = response;
    session.lastPlan = guardedPlan;
    session.lastConditions = conditions;
    session.lastAnswer = answer;
    session.history.push({ message, action: 'search', plan: guardedPlan, resultCount: response.places.length });

    sendJson(res, 200, {
      action: 'search',
      plan: guardedPlan,
      response: forClient(response),
      meta: {
        sessionId,
        translatorMode: translated.translatorMode,
        apiCalls: response.meta.apiCalls,
        cacheHits: response.meta.cacheHits,
        enrichSuppressed,
        budget: budgetMetaFor(budget),
        answer
      }
    });
  } catch (err) {
    sendJson(res, 500, { error: err.message, meta: { sessionId } });
  }
}

// ---------------------------------------------------------------------------
// Stage-event turns — POST /api/turn, GET /api/turn/{id}/events (SSE),
// POST /api/turn/{id}/cancel. Contract: docs/frontend-brief/README.md §4-2.
//
// t=0: turn.accepted → echo (code) → understand + recommend "working".
// The recommender, the decision layer and the translator start together.
// The decision layer (fast typed judgments) can end the turn early with a
// clarify question when there is no location; otherwise the translator's
// plan runs through run-search, then the answer. A new turn in the same
// session cancels the running one (child processes are killed).
// ---------------------------------------------------------------------------
const turns = new TurnRegistry();

// Only the starting point can be "where I am"; a destination or a target is typed.
const CLARIFY_OPTIONS = {
  origin: [
    { type: 'geolocation', label: '📍 지금 내 위치 근처' },
    { type: 'input', label: '동네 이름 직접 입력' }
  ],
  destination: [{ type: 'input', label: '도착지 직접 입력' }],
  target: [{ type: 'input', label: '찾을 것 직접 입력' }]
};
const CLARIFY_TTL_MS = 10 * 60 * 1000;
const MAX_ACTIVE_TURNS = Number(process.env.MAX_ACTIVE_TURNS) || 6;
const CLARIFY_REASONS = {
  location: '위치가 없어서 기본 지역으로 찾지 않고 여쭤봐요',
  target: '무엇을 찾을지 알려 주시면 바로 찾아볼게요'
};
// How a clarify reply is folded back into the pending request.
const CLARIFY_REPLY_LABEL = { origin: '위치', destination: '도착지', target: '찾을 것' };

// Decision-layer condition keys → condition cards, for a clarify turn that
// ends before the translator produced its own condition list.
const DECISION_CONDITION_KIND = { time_now: 'openNow', open_late: 'openNow', budget: 'price', parking: 'unsupported', payment_card: 'unsupported' };

function decisionConditionCards(keys = []) {
  return keys
    .filter((k) => k !== 'has_exclusion' && CONDITION_LABELS_KO[k])
    .map((k) => {
      const kind = DECISION_CONDITION_KIND[k] || 'subjective';
      return { id: k.replace(/_/g, '-'), kind, label: CONDITION_LABELS_KO[k], searchable: kind === 'openNow' || kind === 'price', source: 'decision' };
    });
}

// A message that reads like a new request is not an answer to "어느 동네?".
const NEW_QUESTION_HINT = /(추천|찾아|알려|어디|갈\s?만한|먹을|마실|보여)/;
const REQUEST_CHIP_KINDS = new Set(['category', 'condition', 'companion', 'time', 'route', 'distance']);

function looksLikeClarifyAnswer(message, missing) {
  if (message.length > 15) return false;
  if (missing === 'target') return true;
  if (NEW_QUESTION_HINT.test(message)) return false;
  return !buildEcho(message).chips.some((c) => REQUEST_CHIP_KINDS.has(c.kind));
}

/**
 * Folds a reply to a pending clarify question back into the original request.
 * Clarify-card replies carry `replyTo` (the clarify turn's id) and
 * `clarifyOption` (the chosen option's type). Only the 📍 option on an origin
 * question swaps the typed text for the browser location; a clientLocation
 * that merely rides along never overrides what the user typed. Without
 * `replyTo`, only a short place-like message counts as the answer.
 */
function resolveClarifyReply(session, { message, clientLocation, replyTo, clarifyOption }) {
  const pending = session.pendingClarify;
  if (!pending || Date.now() - pending.createdAt > CLARIFY_TTL_MS) return { message, reply: false };
  const explicit = Boolean(replyTo) && replyTo === pending.turnId;
  if (!explicit && (replyTo || !looksLikeClarifyAnswer(message, pending.missing))) return { message, reply: false };
  if (explicit && clarifyOption === 'geolocation' && clientLocation && pending.missing === 'origin') {
    return { message: pending.message, reply: true };
  }
  return { message: `${pending.message} (${CLARIFY_REPLY_LABEL[pending.missing] || '위치'}: ${message})`, reply: true };
}

// Plain numbers (or numeric strings) only: null/""/[] used to become (0, 0).
function parseClientLocation(value) {
  if (!value || typeof value !== 'object') return null;
  const num = (v) => (typeof v === 'number' ? v : (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : NaN));
  const lat = num(value.lat);
  const lng = num(value.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

// ---------------------------------------------------------------------------
// What leaves the server. Places drop the raw provider payload (`_raw`) and
// key-bearing photo URLs (photos go through GET /api/photo). Every result set
// is checked and auto-fixed with the terminal pipeline's [5] rules
// (scripts/validate-page-data.js); the outcome rides in meta.validation.
// ---------------------------------------------------------------------------
function clientPlace({ _raw, ...place }) {
  if (place.photoUrl !== undefined) place.photoUrl = publicPhotoUrl(place.photoUrl);
  if (Array.isArray(place.photos)) {
    place.photos = place.photos.map(({ url, ...photo }) => ({ ...photo, url: publicPhotoUrl(url) }));
  }
  return place;
}

function forClient(response) {
  return { ...response, places: (response.places || []).map(clientPlace) };
}

function checkResponse(response) {
  const checked = {
    ...response,
    places: (response.places || []).map((p) => ({ ...p })),
    searchParams: response.searchParams ? { ...response.searchParams } : response.searchParams
  };
  const fixes = autoFixAppData(checked);
  const result = validateAppData(checked, { template: false });
  checked.meta = {
    ...checked.meta,
    validation: {
      valid: result.isValid,
      fixes,
      errors: result.errors.map(({ field, message }) => ({ field, message })),
      warnings: result.warnings.slice(0, 20).map(({ field, message }) => ({ field, message })),
      warningCount: result.warnings.length
    }
  };
  if (!result.isValid) {
    console.warn(`[validation] ${result.errors.length} error(s): ${result.errors.slice(0, 3).map((e) => e.field).join(', ')}`);
  }
  return checked;
}

function handlePhoto(req, res, url) {
  return servePhoto(res, url, {
    cacheDir: PHOTO_CACHE_DIR,
    apiKey: process.env.GOOGLE_PLACES_API_KEY,
    reserve: async () => {
      const budget = await loadBudget();
      if ((budget.photoCalls || 0) >= GOOGLE_DAILY_PHOTO_CAP) return false;
      await addBudgetUsage('photoCalls', 1);
      return true;
    }
  });
}

// A settled turn (answer, clarify or error already sent) only loses its
// late recommender; `settled: true` tells the client its result stands.
function cancelTurn(turn, reason) {
  if (turn.done) return;
  turn.controller.abort();
  turns.emit(turn, 'turn.done', { durationMs: Date.now() - turn.startedAt, cancelled: true, reason, ...(turn.settled ? { settled: true } : {}) });
}

function activeTurnCount() {
  let n = 0;
  for (const t of turns.turns.values()) if (!t.done) n++;
  return n;
}

// User-facing text for the run-search failures people actually hit.
function searchFailureMessage(err) {
  const unresolved = String(err?.message || '').match(/Could not resolve location: (.+)$/);
  if (unresolved) return `'${unresolved[1].trim()}'을(를) 지도에서 찾지 못했어요. 동네 이름을 조금 바꿔서 다시 말해 주세요.`;
  if (/Route computation failed/.test(err?.message || '')) return '두 곳 사이의 길을 찾지 못했어요. 출발지와 도착지를 다시 알려 주세요.';
  return '처리 중 문제가 생겼어요. 다시 시도해 주세요.';
}

async function runTurn(turn, session, input) {
  const { signal } = turn.controller;
  let understoodSent = false;
  const emit = (type, data) => {
    if (type === 'understood') understoodSent = true;
    return turns.emit(turn, type, data);
  };
  const working = new Set();
  const stage = (name, status, message) => {
    if (status === 'working') working.add(name); else working.delete(name);
    emit('stage.status', { stage: name, status, ...(message ? { message } : {}) });
  };
  const elapsed = () => Date.now() - turn.startedAt;
  let currentStage = 'understand';
  let recommendDone = Promise.resolve();

  const finishClarify = async ({ message, missing, question, conditions }) => {
    const settledMissing = CLARIFY_QUESTIONS[missing] ? missing : 'origin';
    const kind = settledMissing === 'target' ? 'target' : 'location';
    session.pendingClarify = { turnId: turn.id, message, missing: settledMissing, createdAt: Date.now() };
    session.history.push({ message, action: 'clarify', resultCount: 0 });
    emit('understood', {
      action: 'clarify',
      clarify: {
        question: question || CLARIFY_QUESTIONS[settledMissing],
        reason: CLARIFY_REASONS[kind],
        missing: settledMissing,
        options: CLARIFY_OPTIONS[settledMissing]
      },
      conditions: conditions || []
    });
    turn.settled = true;
    stage('understand', 'done', kind === 'target' ? '무엇을 찾을지 여쭤볼게요' : '위치를 여쭤볼게요');
    await recommendDone;
    emit('turn.done', { durationMs: elapsed(), awaiting: 'clarify' });
  };

  try {
    emit('turn.accepted', { turnId: turn.id, message: input.message });
    const resolved = resolveClarifyReply(session, input);
    session.pendingClarify = null;
    const message = resolved.message;
    turn.effectiveMessage = message;
    const { clientLocation } = input;
    const hasPreviousResults = Boolean(session.lastResponse);

    const echo = buildEcho(message);
    emit('echo', echo);
    // Map pre-move: the same chips again with `anchor`, unless the plan
    // (understood) already said where to look.
    // On a follow-up the plan keeps the previous area, so "내 위치" would
    // pull the map away and back; only a named place moves it then.
    resolveAnchor(echo.chips, { clientLocation: hasPreviousResults ? null : clientLocation, keywordSearch, geocode }).then(
      (anchor) => {
        if (anchor && !understoodSent && !signal.aborted) emit('echo', { ...echo, anchor });
      },
      () => {}
    );
    stage('understand', 'working', '무엇을 찾는지 살펴보는 중');
    stage('recommend', 'working', '놓친 조건이 없는지 보는 중');

    // Recommender: parallel from t=0, never blocks the search.
    const recommendHistory = session.history.slice(-MAX_HISTORY).map((h) => ({ message: h.message, action: h.action }));
    recommendDone = recommend(
      { userMessage: message, history: recommendHistory, alreadySuggested: session.suggested },
      { signal, timeoutMs: RECOMMEND_TIMEOUT_MS }
    ).then(
      (rec) => {
        if (signal.aborted) return;
        session.suggested = [...session.suggested, ...rec.recommendations.map((r) => r.query)].slice(-20);
        emit('recommendations', rec);
        stage('recommend', 'done');
      },
      (err) => {
        if (signal.aborted) return;
        console.error(`[turn:${turn.id}] recommender failed: ${shortError(err)}`);
        emit('error', { stage: 'recommend', message: '추천 질문을 만들지 못했어요', recoverable: true });
        stage('recommend', 'failed');
      }
    );

    // Decision layer and translator race; the translator is dropped if the
    // decision already knows we must ask for the location.
    const translatorAbort = new AbortController();
    const translatedP = translate(message, session, { clientLocation, signal: AbortSignal.any([signal, translatorAbort.signal]) });
    translatedP.catch(() => {});
    const decisionAbort = new AbortController();
    const decisionP = decide(message, { hasPreviousResults }, { signal: AbortSignal.any([signal, decisionAbort.signal]), timeoutMs: DECISION_TIMEOUT_MS, effort: DECISION_EFFORT })
      .catch((err) => {
        if (!signal.aborted && !decisionAbort.signal.aborted) console.error(`[turn:${turn.id}] decision failed: ${shortError(err)}`);
        return null;
      });

    const first = await Promise.race([
      decisionP.then((d) => ({ kind: 'decision', d })),
      translatedP.then(() => ({ kind: 'translated' }), () => ({ kind: 'translated' }))
    ]);
    signal.throwIfAborted();

    // The decision layer sees only this message, not the conversation, so an
    // early clarify also needs: no place name caught by the echo, and the
    // previous request not just superseded (the message may amend it).
    let decision = first.kind === 'decision' ? first.d : null;
    const echoHasPlace = echo.chips.some((c) => c.kind === 'place');
    const amendsCancelled = session.history.at(-1)?.action === 'cancelled';
    if (decision && decision.location_missing && !clientLocation && !hasPreviousResults && !echoHasPlace && !amendsCancelled) {
      translatorAbort.abort();
      await finishClarify({ message, missing: 'origin', conditions: decisionConditionCards(decision.conditions) });
      return;
    }
    const translated = await translatedP;
    // The decision only matters for checking a search plan's places; give a
    // late one a short grace instead of its full 30s timeout.
    if (!decision && translated.action === 'search') {
      decision = await Promise.race([decisionP, new Promise((r) => setTimeout(r, 3000, null))]);
    }
    decisionAbort.abort(); // no longer needed; don't leave its process running
    signal.throwIfAborted();
    if (translated.translatorMode === 'fallback') {
      console.error(`[turn:${turn.id}] translator fell back to regex: ${translated.translatorError}`);
      if (translated.action !== 'error') {
        emit('error', { stage: 'understand', message: '해석 AI가 응답하지 않아 간단한 규칙으로 이해했어요', recoverable: true, fallback: 'regex' });
      }
    }

    if (translated.action === 'error') {
      emit('error', { stage: 'understand', message: translated.message, recoverable: false });
      turn.settled = true;
      stage('understand', 'failed');
      await recommendDone;
      emit('turn.done', { durationMs: elapsed() });
      return;
    }

    if (translated.action === 'clarify') {
      await finishClarify({ message, missing: translated.clarify.missing, question: translated.clarify.question, conditions: translated.conditions });
      return;
    }

    let response;
    let conditions;
    let budget = await loadBudget();

    if (translated.action === 'refine') {
      if (!session.lastResponse) {
        emit('error', { stage: 'understand', message: '아직 검색한 결과가 없어서 좁힐 수 없어요. 먼저 장소를 검색해 주세요.', recoverable: false });
        turn.settled = true;
        stage('understand', 'failed');
        await recommendDone;
        emit('turn.done', { durationMs: elapsed() });
        return;
      }
      conditions = translated.conditions?.length ? translated.conditions : (session.lastConditions || []);
      emit('understood', { action: 'refine', filter: translated.filter, conditions });
      stage('understand', 'done');
      stage('route', 'skipped');
      stage('search', 'skipped');
      const filtered = filterPlaces(session.lastResponse.places, translated.filter || {});
      response = checkResponse({
        ...session.lastResponse,
        places: filtered,
        totalCount: filtered.length,
        meta: { ...session.lastResponse.meta, apiCalls: 0, cacheHits: 0 }
      });
      emit('places', { response: forClient(response) });
    } else {
      const settled = settleLocations(translated.plan, { message, session, clientLocation, decision });
      if (settled.missing) {
        await finishClarify({ message, missing: settled.missing, conditions: translated.conditions });
        return;
      }
      const { plan: guardedPlan } = forceNoEnrich(settled.plan);
      conditions = translated.conditions || [];
      emit('understood', { action: 'search', plan: guardedPlan, conditions });
      stage('understand', 'done');

      currentStage = 'search';
      if (guardedPlan.provider === 'google' && budget.textSearchCalls >= GOOGLE_DAILY_SEARCH_CAP) {
        emit('error', { stage: 'search', message: `오늘 구글 검색 예산을 다 썼어요 (${budget.textSearchCalls}/${GOOGLE_DAILY_SEARCH_CAP}콜). 내일 다시 시도해 주세요.`, recoverable: false });
        turn.settled = true;
        stage('route', 'skipped');
        stage('search', 'failed');
        emit('budget', budgetMetaFor(budget));
        await recommendDone;
        emit('turn.done', { durationMs: elapsed() });
        return;
      }

      const travels = guardedPlan.strategy === 'route' || guardedPlan.strategy === 'point_travel';
      if (travels) {
        stage('route', 'working', guardedPlan.strategy === 'route'
          ? `${guardedPlan.origin?.name || '출발지'}→${guardedPlan.destination?.name || '도착지'} 길을 그리는 중`
          : (guardedPlan.provider === 'kakao' ? '직선거리로 가까운 곳만 고르는 중' : '실제 이동거리를 재는 중'));
      } else {
        stage('route', 'skipped');
      }
      stage('search', 'working', guardedPlan.strategy === 'route' ? '길 위를 따라 찾는 중' : '조건에 맞는 장소를 찾는 중');

      response = await runSearch(guardedPlan, false);
      // Account Google usage even if the turn was cancelled meanwhile.
      if (guardedPlan.provider === 'google' && response.meta.apiCalls) {
        budget = await addBudgetUsage('textSearchCalls', response.meta.apiCalls);
      }
      signal.throwIfAborted();
      response = checkResponse(response);
      emit('places', { response: forClient(response) });
      if (travels) stage('route', 'done');
      stage('search', 'done', `${response.places.length}곳을 찾았어요`);
      translated.plan = guardedPlan;
    }

    currentStage = 'verify';
    stage('verify', 'working', '조건을 확인하는 중');
    const answer = await synthesizeAnswer({
      message,
      conditions,
      response,
      action: translated.action,
      meta: { apiCalls: response.meta.apiCalls, cacheHits: response.meta.cacheHits, errors: response.meta.errors || [] }
    }, { signal });
    signal.throwIfAborted();
    answer.conditions = attachConditionIds(answer.conditions, conditions);
    answer.placeEvidence = buildPlaceEvidence(response.places, conditions, answer, response.searchParams, false);
    if (answer.mode === 'fallback') {
      emit('error', { stage: 'verify', message: '답변을 제때 만들지 못해 기본 요약으로 대신했어요', recoverable: true, fallback: 'template' });
    }
    emit('answer', answer);
    turn.settled = true;
    stage('verify', 'done');

    session.lastResponse = response;
    session.lastConditions = conditions;
    session.lastAnswer = answer;
    if (translated.action === 'search') {
      session.lastPlan = translated.plan;
      session.history.push({ message, action: 'search', plan: translated.plan, resultCount: response.places.length });
    } else {
      session.history.push({ message, action: 'refine', filter: translated.filter, resultCount: response.places.length });
    }

    emit('budget', budgetMetaFor(budget));
    currentStage = 'recommend';
    await recommendDone;
    emit('turn.done', { durationMs: elapsed() });
  } catch (err) {
    if (signal.aborted) return; // cancelTurn already closed the stream
    console.error(`[turn:${turn.id}] failed at ${currentStage}: ${shortError(err)}`);
    emit('error', { stage: currentStage, message: searchFailureMessage(err), recoverable: false });
    turn.settled = true;
    // Every stage still "working" (e.g. route next to search) fails with it;
    // the recommender is independent and keeps running.
    for (const name of [...working]) {
      if (name !== 'recommend') stage(name, 'failed');
    }
    await recommendDone;
    emit('turn.done', { durationMs: elapsed() });
  }
}

async function handleTurnCreate(req, res) {
  const body = await readJsonObject(req, res);
  if (!body) return;
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) {
    sendJson(res, 400, { error: 'message is required' });
    return;
  }
  if (message.length > 500) {
    sendJson(res, 400, { error: 'message is too long (max 500 chars)' });
    return;
  }

  const sessionId = typeof body.session === 'string' && body.session ? body.session : randomUUID();
  const session = getSession(sessionId);
  const active = session.activeTurnId ? turns.get(session.activeTurnId) : null;
  // Each turn runs 3-4 sonnet processes; the cap bounds load across sessions
  // (the turn this request supersedes doesn't count).
  if (activeTurnCount() - (active && !active.done ? 1 : 0) >= MAX_ACTIVE_TURNS) {
    sendJson(res, 429, { error: '지금 처리 중인 질문이 많아요. 잠시 뒤에 다시 보내 주세요.' });
    return;
  }
  if (active && !active.done) {
    const unanswered = !active.settled;
    cancelTurn(active, 'superseded');
    // A request dropped before any answer stays visible to the translator:
    // the new message is often a correction of it ("이번엔 합정에서").
    if (unanswered) session.history.push({ message: active.effectiveMessage || active.message, action: 'cancelled', resultCount: 0 });
  }

  const turn = turns.create({ sessionId, message });
  session.activeTurnId = turn.id;
  sendJson(res, 200, { turnId: turn.id, session: sessionId, events: `/api/turn/${turn.id}/events` });

  const input = {
    message,
    clientLocation: parseClientLocation(body.clientLocation),
    replyTo: typeof body.replyTo === 'string' ? body.replyTo : null,
    clarifyOption: typeof body.clarifyOption === 'string' ? body.clarifyOption : null
  };
  runTurn(turn, session, input).finally(() => {
    if (session.activeTurnId === turn.id) session.activeTurnId = null;
  });
}

function handleTurnEvents(req, res, turnId, url) {
  const turn = turns.get(turnId);
  if (!turn) {
    sendJson(res, 404, { error: 'Unknown or expired turnId' });
    return;
  }
  const afterSeq = Number(req.headers['last-event-id'] || url.searchParams.get('after') || 0) || 0;
  turns.subscribe(turn, req, res, afterSeq);
}

function handleTurnCancel(req, res, turnId) {
  const turn = turns.get(turnId);
  if (!turn) {
    sendJson(res, 404, { error: 'Unknown or expired turnId' });
    return;
  }
  if (turn.done) {
    sendJson(res, 200, { turnId, cancelled: false, reason: 'already-done' });
    return;
  }
  cancelTurn(turn, 'user');
  // Cancelling a clarify turn withdraws its question.
  const session = sessions.get(turn.sessionId);
  if (session?.pendingClarify?.turnId === turn.id) session.pendingClarify = null;
  sendJson(res, 200, { turnId, cancelled: true });
}

// ---------------------------------------------------------------------------
// POST /api/client-report — the screen's self-check results (frontend brief
// §7): {turnId, checks[{id, expected, actual, ok}], errors[]}. Appended to
// .cache/client-reports/<date>.jsonl; failures are also logged here.
// ---------------------------------------------------------------------------
function clipValue(value) {
  if (value === null || typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.slice(0, 500);
  return JSON.stringify(value)?.slice(0, 500) ?? null;
}

// A screen stuck in an error loop must not fill the disk or the log.
const CLIENT_REPORT_PER_MINUTE = 60;
const CLIENT_REPORT_MAX_FILE_BYTES = 5 * 1024 * 1024;
let clientReportWindow = { start: 0, count: 0 };

async function handleClientReport(req, res) {
  const body = await readJsonObject(req, res);
  if (!body) return;
  const now = Date.now();
  if (now - clientReportWindow.start > 60000) clientReportWindow = { start: now, count: 0 };
  if (++clientReportWindow.count > CLIENT_REPORT_PER_MINUTE) {
    sendJson(res, 429, { error: 'Too many reports' });
    return;
  }
  const checks = (Array.isArray(body.checks) ? body.checks : []).slice(0, 50)
    .filter((c) => c && typeof c === 'object')
    .map((c) => ({ id: clipValue(c.id), expected: clipValue(c.expected), actual: clipValue(c.actual), ok: c.ok === true }));
  const errors = (Array.isArray(body.errors) ? body.errors : []).slice(0, 20).map(clipValue);
  const entry = {
    at: new Date().toISOString(),
    turnId: typeof body.turnId === 'string' ? body.turnId.slice(0, 80) : null,
    page: typeof body.page === 'string' ? body.page.slice(0, 200) : null,
    checks,
    errors
  };
  await mkdir(CLIENT_REPORT_DIR, { recursive: true });
  const file = path.join(CLIENT_REPORT_DIR, `${todayKst()}.jsonl`);
  const size = await stat(file).then((s) => s.size, () => 0);
  const stored = size < CLIENT_REPORT_MAX_FILE_BYTES;
  if (stored) await appendFile(file, JSON.stringify(entry) + '\n', 'utf-8');
  const failed = checks.filter((c) => !c.ok);
  if (failed.length || errors.length) {
    const ids = failed.slice(0, 5).map((c) => String(c.id).slice(0, 60)).join(', ');
    console.warn(`[client-report] ${entry.turnId || '-'}: ${failed.length} failed check(s) ${ids}${failed.length > 5 ? ', …' : ''}; ${errors.length} error(s)${stored ? '' : ' (not stored: daily file full)'}`);
  }
  sendJson(res, 200, { ok: true, stored, received: { checks: checks.length, errors: errors.length } });
}

const DEV_TURNS_PAGE = path.join(__dirname, 'dev', 'turns.html');
const TURN_ROUTE = /^\/api\/turn\/([\w-]+)\/(events|cancel)$/;
const GUIDE_EVENTS_ROUTE = /^\/api\/guide\/([\w-]+)\/events$/;

// Every handler is async: a thrown error answers 500 instead of becoming an
// unhandled rejection that ends the process.
function guarded(handler, ...args) {
  Promise.resolve()
    .then(() => handler(...args))
    .catch((err) => {
      const [, res] = args;
      console.error(`[http] ${handler.name} failed: ${shortError(err)}`);
      if (!res.headersSent) sendJson(res, 500, { error: 'Internal error' });
      else res.end();
    });
}

function serveDevTurns(req, res) {
  return readFile(DEV_TURNS_PAGE).then(
    (data) => {
      res.writeHead(200, { 'Content-Type': MIME['.html'] });
      res.end(data);
    },
    () => {
      res.writeHead(404);
      res.end('Not found');
    }
  );
}

const server = http.createServer((req, res) => {
  let url;
  try {
    url = new URL(req.url, 'http://localhost');
  } catch {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }
  const { pathname } = url;

  if (req.method === 'POST' && pathname === '/api/turn') return guarded(handleTurnCreate, req, res);
  const turnRoute = pathname.match(TURN_ROUTE);
  if (turnRoute) {
    const [, turnId, action] = turnRoute;
    if (req.method === 'GET' && action === 'events') return guarded(handleTurnEvents, req, res, turnId, url);
    if (req.method === 'POST' && action === 'cancel') return guarded(handleTurnCancel, req, res, turnId);
  }
  if (req.method === 'GET' && pathname === '/dev/turns') return guarded(serveDevTurns, req, res);
  if (req.method === 'GET' && pathname === '/api/photo') return guarded(handlePhoto, req, res, url);
  if (req.method === 'POST' && pathname === '/api/client-report') return guarded(handleClientReport, req, res);
  const guideEvents = req.method === 'GET' && pathname.match(GUIDE_EVENTS_ROUTE);
  if (guideEvents) return guarded(handleGuideEvents, req, res, guideEvents[1], url);
  if (req.method === 'POST' && pathname.startsWith('/api/search')) return guarded(handleSearch, req, res);
  if (req.method === 'POST' && pathname.startsWith('/api/guide')) return guarded(handleGuide, req, res);
  if (req.method === 'GET' && pathname.startsWith('/api/guide/status')) return guarded(handleGuideStatus, req, res, url);
  if (req.method === 'GET' && pathname.startsWith('/api/reviews')) return guarded(handleReviews, req, res, url);
  if (req.method === 'GET') return guarded(serveStatic, req, res);
  res.writeHead(405);
  res.end('Method not allowed');
});

// Last line of defence: log, don't die.
process.on('unhandledRejection', (err) => console.error(`[unhandledRejection] ${shortError(err)}`));

// Local-only by default: each turn starts paid/quota work. HOST=0.0.0.0 opens
// it to the LAN (e.g. testing on a phone).
const HOST = process.env.HOST || '127.0.0.1';
server.listen(PORT, HOST, () => {
  console.log(`MapSearchAgents conversational app running at http://localhost:${PORT} (listening on ${HOST})`);
});
