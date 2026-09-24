#!/usr/bin/env node

/**
 * APP_DATA 검증 스크립트
 *
 * generate-page.js에 넘기기 전에 APP_DATA의 필수 필드를 검증합니다.
 * page-validator 에이전트가 호출하거나, 파이프라인에서 직접 사용합니다.
 *
 * Usage:
 *   node scripts/validate-page-data.js --file=output/data.json
 *   cat data.json | node scripts/validate-page-data.js
 *   node scripts/validate-page-data.js --file=output/page.html  (HTML 내 APP_DATA 추출 검증)
 *
 * 모듈로도 쓴다: 대화형 앱(app/server.mjs)이 응답을 보내기 전에
 * autoFixAppData() → validateAppData(data, { template: false })를 부른다.
 */

import 'dotenv/config';
import { readFileSync, existsSync, realpathSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
import { KNOWN_RENDERED_FIELDS } from './types/rendered-fields.js';

// ============================================
// 필수 필드 스키마 정의
// ============================================

/** APP_DATA 최상위 필수 필드 */
const REQUIRED_TOP_LEVEL = {
  query: { type: 'string', critical: true, description: '검색 쿼리 문자열' },
  places: { type: 'array', critical: true, description: '장소 배열 (1개 이상)' },
  searchParams: { type: 'object', critical: true, description: '검색 조건 객체' },
  scenarios: { type: 'array', critical: false, description: '시나리오 배열' },
  provider: { type: 'string', critical: false, description: 'kakao | google' },
};

/** searchParams 필수 필드 */
const REQUIRED_SEARCH_PARAMS = {
  location: { type: 'object', critical: true, description: '검색 중심 좌표 { lat, lng, name }' },
};

/** searchParams.location 필수 필드 */
const REQUIRED_LOCATION = {
  lat: { type: 'number', critical: true, description: '위도 (latitude)' },
  lng: { type: 'number', critical: true, description: '경도 (longitude)' },
};

/** 개별 place 필수 필드 */
const REQUIRED_PLACE_FIELDS = {
  id: { type: 'string', critical: true, description: '장소 고유 ID' },
  displayName: { type: 'string', critical: true, description: '장소명' },
  lat: { type: 'number', critical: true, description: '위도' },
  lng: { type: 'number', critical: true, description: '경도' },
  categoryCode: { type: 'string', critical: true, description: '카테고리 코드' },
  provider: { type: 'string', critical: false, description: 'kakao | google' },
  // 주소는 address/formattedAddress 둘 중 하나면 되므로 validateAppData()에서 따로 본다.
};

/** route 객체 필수 필드 (route가 존재할 때만) */
const REQUIRED_ROUTE_FIELDS = {
  origin: { type: 'object', critical: true, description: '출발지 { lat, lng, name }' },
  destination: { type: 'object', critical: true, description: '도착지 { lat, lng, name }' },
};

/** guide 객체 필수 필드 (guide가 존재할 때만) */
const REQUIRED_GUIDE_FIELDS = {
  sections: { type: 'array', critical: true, description: '가이드 섹션 배열' },
};

// ============================================
// 검증 로직
// ============================================

class ValidationResult {
  constructor() {
    this.errors = [];   // critical - 페이지 크래시 유발
    this.warnings = []; // non-critical - 데이터 부족
    this.info = [];     // 참고 사항
  }

  addError(field, message) {
    this.errors.push({ level: 'ERROR', field, message });
  }

  addWarning(field, message) {
    this.warnings.push({ level: 'WARNING', field, message });
  }

  addInfo(field, message) {
    this.info.push({ level: 'INFO', field, message });
  }

  get isValid() {
    return this.errors.length === 0;
  }

  get summary() {
    return {
      valid: this.isValid,
      errorCount: this.errors.length,
      warningCount: this.warnings.length,
      infoCount: this.info.length,
      errors: this.errors,
      warnings: this.warnings,
      info: this.info,
    };
  }
}

function checkType(value, expectedType) {
  if (expectedType === 'array') return Array.isArray(value);
  if (expectedType === 'object') return value !== null && typeof value === 'object' && !Array.isArray(value);
  return typeof value === expectedType;
}

function validateFields(obj, schema, prefix, result) {
  for (const [field, spec] of Object.entries(schema)) {
    const fullPath = prefix ? `${prefix}.${field}` : field;
    const value = obj?.[field];

    if (value === undefined || value === null) {
      if (spec.critical) {
        result.addError(fullPath, `필수 필드 누락: ${spec.description}`);
      } else {
        result.addWarning(fullPath, `권장 필드 누락: ${spec.description}`);
      }
      continue;
    }

    if (!checkType(value, spec.type)) {
      result.addError(fullPath, `타입 불일치: ${spec.type} 기대, ${typeof value} 받음 (${spec.description})`);
    }
  }
}

/**
 * @param {object} data APP_DATA 또는 run-search 응답
 * @param {{template?: boolean}} [options] template=false면 HTML 템플릿 전용 점검(8번 표시 누락)을 건너뛴다.
 */
export function validateAppData(data, { template = true } = {}) {
  const result = new ValidationResult();

  if (!data || typeof data !== 'object') {
    result.addError('root', 'APP_DATA가 객체가 아닙니다');
    return result;
  }

  // 1. 최상위 필드 검증
  validateFields(data, REQUIRED_TOP_LEVEL, '', result);

  // 2. searchParams 검증
  if (data.searchParams) {
    validateFields(data.searchParams, REQUIRED_SEARCH_PARAMS, 'searchParams', result);

    if (data.searchParams.location) {
      validateFields(data.searchParams.location, REQUIRED_LOCATION, 'searchParams.location', result);

      // 좌표 범위 검증
      const { lat, lng } = data.searchParams.location;
      if (typeof lat === 'number' && (lat < -90 || lat > 90)) {
        result.addError('searchParams.location.lat', `위도 범위 초과: ${lat} (유효: -90~90)`);
      }
      if (typeof lng === 'number' && (lng < -180 || lng > 180)) {
        result.addError('searchParams.location.lng', `경도 범위 초과: ${lng} (유효: -180~180)`);
      }
    }
  }

  // 3. places 검증
  if (Array.isArray(data.places)) {
    if (data.places.length === 0) {
      result.addWarning('places', '장소 배열이 비어있습니다');
    }

    const seenIds = new Set();
    data.places.forEach((place, i) => {
      const prefix = `places[${i}]`;

      // 필수 필드
      validateFields(place, REQUIRED_PLACE_FIELDS, prefix, result);

      // address fallback 체크
      if (!place.address && !place.formattedAddress) {
        result.addWarning(`${prefix}.address`, '주소 없음 (address, formattedAddress 모두 없음)');
      }

      // location 객체 체크 (lat/lng 외에 location 객체도 필요).
      // 정규화기(scripts/types/place.js)는 {latitude, longitude}로 만들고, 예전 데이터는 {lat, lng}다.
      if (!place.location || (typeof place.location.lat !== 'number' && typeof place.location.latitude !== 'number')) {
        result.addWarning(`${prefix}.location`, 'location 객체 누락 (일부 기능 제한 가능)');
      }

      // ID 중복 체크
      if (place.id) {
        if (seenIds.has(place.id)) {
          result.addError(`${prefix}.id`, `중복 ID: "${place.id}"`);
        }
        seenIds.add(place.id);
      }

      // 좌표 유효성
      if (typeof place.lat === 'number' && (place.lat < -90 || place.lat > 90)) {
        result.addError(`${prefix}.lat`, `위도 범위 초과: ${place.lat}`);
      }
      if (typeof place.lng === 'number' && (place.lng < -180 || place.lng > 180)) {
        result.addError(`${prefix}.lng`, `경도 범위 초과: ${place.lng}`);
      }

      // placeUrl 또는 place_url 필요 — 자동 수정 규칙이 place_url을 placeUrl로 복사하므로
      // 둘 중 하나만 있어도 통과시킨다. 둘 다 없을 때만 ERROR.
      if (!place.placeUrl && !place.place_url) {
        result.addError(`${prefix}.placeUrl`, '필수 필드 누락: 지도 링크 URL (placeUrl 또는 place_url)');
      }
    });

    // categoryCode 다양성 체크
    const codes = [...new Set(data.places.map(p => p.categoryCode).filter(Boolean))];
    if (codes.length > 0) {
      result.addInfo('places.categoryCode', `카테고리 ${codes.length}종: ${codes.join(', ')}`);
    }
  }

  // 4. route 검증 (있을 때만)
  if (data.route) {
    validateFields(data.route, REQUIRED_ROUTE_FIELDS, 'route', result);

    if (!data.route.polyline && !data.route.decodedPoints) {
      result.addError('route', 'polyline 또는 decodedPoints 없음 — 경로 시각화 불가');
    }
  }

  // 5. guide 검증 (있을 때만)
  if (data.guide) {
    validateFields(data.guide, REQUIRED_GUIDE_FIELDS, 'guide', result);

    if (Array.isArray(data.guide.sections)) {
      data.guide.sections.forEach((section, i) => {
        if (!section.id) result.addError(`guide.sections[${i}].id`, 'section id 없음');
        if (!section.title) result.addError(`guide.sections[${i}].title`, 'section title 없음');
        if (!Array.isArray(section.placeIds) || section.placeIds.length === 0) {
          result.addWarning(`guide.sections[${i}].placeIds`, 'placeIds 비어있음');
        }

        // placeIds가 실제 places에 존재하는지 검증
        if (Array.isArray(section.placeIds) && Array.isArray(data.places)) {
          const placeIdSet = new Set(data.places.map(p => p.id));
          section.placeIds.forEach(pid => {
            if (!placeIdSet.has(pid)) {
              result.addWarning(`guide.sections[${i}].placeIds`, `존재하지 않는 placeId: "${pid}"`);
            }
          });
        }
      });
    }
  }

  // 6. scenarios 검증
  if (data.scenarios && !Array.isArray(data.scenarios)) {
    result.addError('scenarios', 'scenarios는 배열이어야 합니다');
  }

  // 7. 전체 통계
  result.addInfo('summary', `총 ${data.places?.length || 0}개 장소, provider=${data.provider || 'unknown'}`);

  // 8. Display Coverage — 데이터에 있지만 템플릿이 렌더링하지 않는 필드 감지
  const TEMPLATE_RENDERED_FIELDS = new Set(KNOWN_RENDERED_FIELDS);

  if (template && Array.isArray(data.places) && data.places.length > 0) {
    // Collect all unique non-null fields across all places
    const allFields = new Set();
    data.places.forEach(place => {
      Object.entries(place).forEach(([k, v]) => {
        if (v != null && v !== '' && typeof v !== 'object') {
          allFields.add(k);
        }
      });
    });

    const unrenderedFields = [...allFields].filter(f => !TEMPLATE_RENDERED_FIELDS.has(f));
    if (unrenderedFields.length > 0) {
      result.addWarning(
        'displayCoverage',
        `데이터에 존재하지만 템플릿이 렌더링하지 않는 필드: ${unrenderedFields.join(', ')} — generate-page.js 템플릿에 표시 코드 추가 필요`
      );
    }

    // Also check: template expects fields that data doesn't have (potential undefined)
    const expectedByTemplate = ['displayName', 'categoryGroupName', 'detailCategory', 'placeUrl', 'roadAddress', 'formattedAddress'];
    data.places.forEach((place, i) => {
      expectedByTemplate.forEach(field => {
        if (place[field] === undefined || place[field] === null) {
          // Check if the ensureNormalizedFields fallback would cover it
          const hasFallback = (field === 'categoryGroupName' && place.category) ||
                              (field === 'detailCategory' && place.category) ||
                              (field === 'roadAddress' && place.address) ||
                              (field === 'formattedAddress' && place.address) ||
                              (field === 'displayName' && place.name);
          if (!hasFallback) {
            result.addWarning(`places[${i}].${field}`, `템플릿이 참조하는 필드가 누락되어 "undefined" 표시 가능`);
          }
        }
      });
    });
  }

  return result;
}

// ============================================
// 자동 수정 (루트 CLAUDE.md [5] 자동 수정 표)
// ============================================

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * 표에 있는 누락만 채운다. data를 직접 고치고, 고친 내역을 돌려준다.
 * @returns {Array<{field: string, fix: string}>}
 */
export function autoFixAppData(data) {
  const fixes = [];
  if (!data || typeof data !== 'object') return fixes;
  const places = Array.isArray(data.places) ? data.places : [];
  const first = places.find((p) => isNum(p?.lat) && isNum(p?.lng));

  if (!data.searchParams || typeof data.searchParams !== 'object') {
    if (first) {
      data.searchParams = { location: { lat: first.lat, lng: first.lng }, radius: 5000 };
      fixes.push({ field: 'searchParams', fix: '첫 장소 좌표 + 반경 5000' });
    }
  } else if (!isNum(data.searchParams.location?.lat) || !isNum(data.searchParams.location?.lng)) {
    if (first) {
      data.searchParams.location = { ...(data.searchParams.location || {}), lat: first.lat, lng: first.lng };
      fixes.push({ field: 'searchParams.location', fix: '첫 장소 좌표로 대체' });
    }
  }

  places.forEach((place, i) => {
    if (!place || typeof place !== 'object') return;
    if (!place.id) {
      place.id = `place_${i}`;
      fixes.push({ field: `places[${i}].id`, fix: `"place_${i}" 생성` });
    }
    // '' (Kakao places without a group code) is a value, not a missing field.
    if (place.categoryCode === undefined || place.categoryCode === null) {
      place.categoryCode = 'default';
      fixes.push({ field: `places[${i}].categoryCode`, fix: '"default" 할당' });
    }
    if (!place.placeUrl && place.place_url) {
      place.placeUrl = place.place_url;
      fixes.push({ field: `places[${i}].placeUrl`, fix: 'place_url에서 복사' });
    }
  });

  if (data.scenarios === undefined || data.scenarios === null) {
    data.scenarios = [];
    fixes.push({ field: 'scenarios', fix: '빈 배열' });
  }
  return fixes;
}

// ============================================
// HTML에서 APP_DATA 추출
// ============================================

function extractAppDataFromHtml(html) {
  const match = html.match(/const APP_DATA = ({[\s\S]*?});\s*\n\s*\/\//);
  if (!match) {
    throw new Error('HTML에서 APP_DATA를 찾을 수 없습니다');
  }
  return JSON.parse(match[1]);
}

// ============================================
// stdin 읽기
// ============================================

function readStdin() {
  return new Promise((resolve) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', chunk => data += chunk);
    process.stdin.on('end', () => resolve(data));

    setTimeout(() => {
      if (!data) resolve('');
    }, 100);
  });
}

// ============================================
// Main
// ============================================

async function main() {
  const argv = yargs(hideBin(process.argv))
    .option('file', { alias: 'f', type: 'string', describe: 'JSON 또는 HTML 파일 경로' })
    .option('json', { type: 'boolean', describe: 'JSON 출력', default: true })
    .option('strict', { type: 'boolean', describe: 'WARNING도 실패로 처리', default: false })
    .help()
    .argv;

  let rawInput;

  if (argv.file) {
    if (!existsSync(argv.file)) {
      console.error(JSON.stringify({ valid: false, error: `파일 없음: ${argv.file}` }));
      process.exit(1);
    }
    rawInput = readFileSync(argv.file, 'utf-8');
  } else {
    rawInput = await readStdin();
    if (!rawInput.trim()) {
      console.error(JSON.stringify({ valid: false, error: '입력 없음' }));
      process.exit(1);
    }
  }

  let data;
  try {
    // HTML 파일이면 APP_DATA 추출
    if (rawInput.trim().startsWith('<!DOCTYPE') || rawInput.trim().startsWith('<html')) {
      data = extractAppDataFromHtml(rawInput);
    } else {
      data = JSON.parse(rawInput);
    }
  } catch (e) {
    console.error(JSON.stringify({ valid: false, error: `파싱 오류: ${e.message}` }));
    process.exit(1);
  }

  const result = validateAppData(data);
  const output = result.summary;

  console.log(JSON.stringify(output, null, 2));

  if (!result.isValid) {
    process.exit(1);
  }
  if (argv.strict && result.warnings.length > 0) {
    process.exit(1);
  }
}

// 모듈로 import될 때는 CLI를 돌리지 않는다. 확장자를 뺀 호출(`node scripts/validate-page-data`)과
// 심볼릭 링크 경로도 CLI로 알아본다. 못 알아보면 검증 관문이 소리 없이 열린다.
function invokedDirectly() {
  if (!process.argv[1]) return false;
  const self = realpathSync(fileURLToPath(import.meta.url));
  const invoked = path.resolve(process.argv[1]);
  for (const candidate of [invoked, `${invoked}.js`]) {
    try {
      if (realpathSync(candidate) === self) return true;
    } catch {
      // not this spelling
    }
  }
  return false;
}
const isCli = invokedDirectly();
if (isCli) {
  main().catch(err => {
    console.error(JSON.stringify({ valid: false, error: err.message }));
    process.exit(1);
  });
}
