#!/usr/bin/env node

/**
 * Build the updated tokyo-bpump-accommodation.html with real route data.
 * Reads routes from output/tokyo-bpump-routes.json and produces the final HTML.
 *
 * Usage: node scripts/one-off/build-bpump-html.js
 */

import { readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROUTES_FILE = join(__dirname, '..', '..', 'output', 'tokyo-bpump-routes.json');
const OUTPUT_FILE = join(__dirname, '..', '..', 'output', 'tokyo-bpump-accommodation.html');

// Read and compact routes data
const routesRaw = JSON.parse(readFileSync(ROUTES_FILE, 'utf8'));

// Reduce polyline precision to 5 decimal places for smaller file
function compactCoord(arr) {
  if (Array.isArray(arr) && arr.length === 2 && typeof arr[0] === 'number') {
    return [Math.round(arr[0] * 100000) / 100000, Math.round(arr[1] * 100000) / 100000];
  }
  return arr;
}

function compactRoutes(data) {
  const result = {};
  for (const [id, dests] of Object.entries(data)) {
    result[id] = {};
    for (const [dest, route] of Object.entries(dests)) {
      result[id][dest] = {
        steps: route.steps.map(step => {
          const s = {
            type: step.type,
            polyline: step.polyline.map(compactCoord),
          };
          if (step.lineName) s.lineName = step.lineName;
          if (step.lineColor) s.lineColor = step.lineColor;
          if (step.departureStop) s.departureStop = step.departureStop;
          if (step.arrivalStop) s.arrivalStop = step.arrivalStop;
          if (step.departureLocation) s.departureLocation = compactCoord(step.departureLocation);
          if (step.arrivalLocation) s.arrivalLocation = compactCoord(step.arrivalLocation);
          return s;
        }),
      };
    }
  }
  return result;
}

const routes = compactRoutes(routesRaw);
const routesJSON = JSON.stringify(routes);
console.log(`Route data size: ${(routesJSON.length / 1024).toFixed(1)} KB`);

// ─── HTML Template ──────────────────────────────────────────────

const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>도쿄 B-pump 클라이밍 트립 숙소</title>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"><\/script>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans KR', sans-serif; background: #f5f6f8; color: #1a1a2e; }

  header {
    background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
    color: #fff;
    padding: 24px 32px;
    display: flex;
    align-items: center;
    gap: 16px;
    box-shadow: 0 2px 12px rgba(0,0,0,.25);
    position: relative;
    z-index: 1000;
  }
  header .icon { font-size: 32px; }
  header h1 { font-size: 22px; font-weight: 700; letter-spacing: -0.5px; }
  header p { font-size: 13px; color: #a8b2d1; margin-top: 4px; }

  .container {
    display: flex;
    height: calc(100vh - 106px);
  }

  /* Sidebar */
  .sidebar {
    width: 420px;
    min-width: 420px;
    overflow-y: auto;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    scrollbar-width: thin;
    scrollbar-color: #cbd5e1 transparent;
  }
  .sidebar::-webkit-scrollbar { width: 6px; }
  .sidebar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 3px; }

  /* Card — horizontal layout */
  .card {
    background: #fff;
    border-radius: 12px;
    overflow: hidden;
    box-shadow: 0 1px 4px rgba(0,0,0,.08);
    cursor: pointer;
    transition: box-shadow .2s, transform .15s;
    position: relative;
    display: flex;
    flex-direction: row;
    flex-shrink: 0;
  }
  .card:hover {
    box-shadow: 0 6px 24px rgba(0,0,0,.15);
    transform: translateY(-1px);
  }
  .card.active {
    outline: 3px solid #4361ee;
    box-shadow: 0 6px 24px rgba(67,97,238,.25);
  }

  .card-img-wrap {
    position: relative;
    width: 130px;
    min-width: 130px;
    min-height: 140px;
    overflow: hidden;
    flex-shrink: 0;
    cursor: pointer;
  }
  .card-img-wrap img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .card-img-wrap::after {
    content: '에어비앤비 보기 ↗';
    position: absolute; bottom: 0; left: 0; right: 0;
    padding: 5px; background: rgba(0,0,0,0.65);
    color: #fff; font-size: 10px; text-align: center;
    opacity: 0; transition: opacity 0.2s;
  }
  .card-img-wrap:hover::after { opacity: 1; }
  .card-img-wrap:hover img { opacity: 0.85; transition: opacity 0.2s; }

  .card-body { padding: 10px 12px 10px; flex: 1; min-width: 0; overflow: hidden; }
  .card-name {
    font-size: 14px; font-weight: 700; margin-bottom: 3px; line-height: 1.3;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  .card-meta { display: flex; align-items: center; gap: 6px; font-size: 12px; color: #64748b; margin-bottom: 4px; flex-wrap: wrap; }
  .card-meta .stars { color: #f59e0b; }
  .card-price { font-size: 17px; font-weight: 800; color: #1a1a2e; margin-bottom: 2px; }
  .card-price .per { font-size: 12px; font-weight: 400; color: #94a3b8; }
  .card-price .original { font-size: 12px; font-weight: 400; color: #94a3b8; text-decoration: line-through; margin-left: 4px; }
  .card-info { font-size: 11.5px; color: #64748b; line-height: 1.5; margin-top: 3px; overflow: hidden; }
  .card-info .label { color: #94a3b8; margin-right: 3px; }

  .card-routes {
    margin-top: 5px;
    padding-top: 5px;
    border-top: 1px solid #f1f5f9;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .route-line {
    font-size: 11.5px;
    color: #475569;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    min-width: 0;
    overflow: hidden;
  }
  .route-line > span { white-space: nowrap; }
  .route-line .time { font-weight: 700; color: #1a1a2e; }
  .route-line .transfer { font-size: 10px; padding: 1px 5px; border-radius: 4px; background: #f1f5f9; color: #64748b; }
  .route-line .direct { background: #dcfce7; color: #16a34a; }
  .line-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 22px; height: 22px;
    border-radius: 50%;
    font-size: 9px;
    font-weight: 700;
    line-height: 1;
    flex-shrink: 0;
  }
  .card-directions { display: flex; gap: 6px; margin-top: 8px; }
  .dir-btn {
    flex: 1; text-align: center; padding: 6px 4px;
    border-radius: 6px; text-decoration: none;
    font-size: 11px; font-weight: 600;
  }
  .dir-btn-ogi { background: #e8f5e9; color: #2e7d32; }
  .dir-btn-ogi:hover { background: #c8e6c9; }
  .dir-btn-aki { background: #e3f2fd; color: #1565c0; }
  .dir-btn-aki:hover { background: #bbdefb; }

  .card-highlights {
    margin-top: 4px;
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
  }
  .tag {
    font-size: 10px;
    padding: 1px 6px;
    border-radius: 5px;
    background: #f1f5f9;
    color: #64748b;
  }
  .tag.special { background: #fef3c7; color: #92400e; }


  /* Map */
  .map-wrap {
    flex: 1;
    position: relative;
  }
  #map { width: 100%; height: 100%; }

  /* Legend */
  .legend {
    position: absolute;
    bottom: 24px;
    left: 24px;
    background: rgba(255,255,255,.95);
    border-radius: 10px;
    padding: 12px 16px;
    font-size: 12px;
    z-index: 800;
    box-shadow: 0 2px 8px rgba(0,0,0,.12);
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .legend-title { font-weight: 700; margin-bottom: 4px; font-size: 13px; }
  .legend-item { display: flex; align-items: center; gap: 8px; }
  .legend-line { width: 24px; height: 3px; border-radius: 2px; }
  .legend-line.dashed { border-top: 2px dashed #7B9CC0; background: none; height: 0; }

  /* Responsive */
  @media (max-width: 860px) {
    .container { flex-direction: column; height: auto; }
    .sidebar { width: 100%; min-width: 0; max-height: 50vh; }
    .map-wrap { height: 50vh; }
  }

  /* Custom markers */
  .marker-accom {
    background: #4361ee;
    color: #fff;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
    font-size: 14px;
    border: 2.5px solid #fff;
    box-shadow: 0 2px 6px rgba(0,0,0,.35);
  }

  .marker-bpump {
    background: #e11d48;
    color: #fff;
    width: 64px;
    height: 64px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 36px;
    border: 2.5px solid #fff;
    box-shadow: 0 2px 8px rgba(0,0,0,.35);
  }

  .tooltip-route {
    font-size: 12px;
    line-height: 1.5;
    max-width: 240px;
  }
  .tooltip-route strong { color: #1a1a2e; }

  .station-marker {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    border: 2px solid #fff;
    box-shadow: 0 1px 3px rgba(0,0,0,.3);
  }
</style>
</head>
<body>

<header>
  <div class="icon">&#x1F9D7;</div>
  <div>
    <h1>B-pump 클라이밍 트립 숙소</h1>
    <p>6/16(화)~19(금) &middot; 3박 &middot; 4인 &middot; 숙소 7곳 비교</p>
  </div>
</header>
<div style="background:#1a1a2e;color:#a8b2d1;padding:6px 32px;font-size:12px;border-top:1px solid rgba(255,255,255,0.08);">
  &#x1F4CA; 평점 + B-pump 접근성 + 가성비 + 인테리어 비교
</div>

<div class="container">
  <div class="sidebar" id="sidebar"></div>
  <div class="map-wrap">
    <div id="map"></div>
    <div class="legend" id="legend"></div>
  </div>
</div>

<script>
const BPUMP = {
  ogikubo: { name: 'B-pump Ogikubo', lat: 35.7035, lng: 139.6200 },
  akihabara: { name: 'B-pump Akihabara', lat: 35.6984, lng: 139.7731 }
};

// Real route data from Overpass (rail) + Google Directions (walk)
const ROUTE_DATA = ${routesJSON};

const accommodations = [
  {
    id: 1,
    name: '사기노미야 70m\\u00B2',
    url: 'https://www.airbnb.co.kr/rooms/1240273859795185804',
    image: 'https://a0.muscache.com/im/pictures/hosting/Hosting-U3RheVN1cHBseUxpc3Rpbmc6MTI0MDI3Mzg1OTc5NTE4NTgwNA%3D%3D/original/052bfe14-352d-439d-8dd7-8c423c27f797.jpeg?im_w=720',
    price: '\\u20A9906,520',
    originalPrice: null,
    rating: 4.98,
    reviews: 121,
    beds: '침실 2개 / 침대 4개',
    bedDetail: '킹 1 + 이불 2 + 소파베드 1',
    size: '70m\\u00B2',
    station: '도리쓰카세이역 도보 5분',
    address: 'Nakano City, Tokyo',
    lat: 35.7230, lng: 139.6420,
    toOgikubo: { time: 25, transfers: 1, text: '세이부→타카다노바바→JR중앙선→오기쿠보' },
    toAkihabara: { time: 35, transfers: 1, text: '세이부→타카다노바바→JR야마노테선→아키하바라' },
    highlights: ['상위 10% 숙소', '세탁기+건조기', '에어컨', '모던 인테리어'],
    walkMin: 5,
    stationName: '도리쓰카세이',
  },
  {
    id: 2,
    name: '자판디 스위트 이타바시',
    url: 'https://www.airbnb.co.kr/rooms/1471455493985045952',
    image: 'https://a0.muscache.com/im/pictures/hosting/Hosting-1471455493985045952/original/b248dcc0-5be4-43d1-a511-37235cbab8fc.jpeg?im_w=720',
    price: '\\u20A9905,995',
    originalPrice: '\\u20A91,047,284',
    rating: 5.0,
    reviews: 42,
    beds: '침실 2개 / 침대 4개',
    bedDetail: null,
    size: '신축 (2025년)',
    station: '이타바시역 JR 도보 5분',
    address: 'Toshima City, Tokyo',
    lat: 35.7470, lng: 139.7205,
    toOgikubo: { time: 35, transfers: 1, text: 'JR사이쿄선→이케부쿠로→JR중앙선→오기쿠보' },
    toAkihabara: { time: 25, transfers: 1, text: 'JR사이쿄선→이케부쿠로→JR야마노테선→아키하바라' },
    highlights: ['2025 신축!', '자판디 디자인', '세탁기건조기', '주방완비'],
    walkMin: 5,
    stationName: '이타바시',
  },
  {
    id: 3,
    name: '노가타 75m\\u00B2 단독주택',
    url: 'https://www.airbnb.co.kr/rooms/1275025324800795688',
    image: 'https://a0.muscache.com/im/pictures/hosting/Hosting-1275025324800795688/original/0358a5ad-6ea3-4e18-be56-a0175670f813.jpeg?im_w=720',
    price: '\\u20A9950,218',
    originalPrice: null,
    rating: 5.0,
    reviews: 82,
    beds: '침실 2개 / 침대 4개',
    bedDetail: '더블 1 + 소파베드 1, 더블 2',
    size: '75m\\u00B2 단독주택',
    station: '노가타역 도보 1분',
    address: 'Nakano City, Tokyo',
    lat: 35.7214, lng: 139.6494,
    toOgikubo: { time: 25, transfers: 1, text: '세이부→타카다노바바→JR중앙선→오기쿠보' },
    toAkihabara: { time: 30, transfers: 1, text: '세이부→타카다노바바→JR야마노테선→아키하바라' },
    highlights: ['상위 1% 숙소', '슈퍼호스트', '역 마중+선물', '24시간슈퍼', '뒷마당+발코니'],
    walkMin: 1,
    stationName: '노가타',
  },
  {
    id: 4,
    name: '아카바네 리터',
    url: 'https://www.airbnb.co.kr/rooms/1362835019162882403',
    image: 'https://a0.muscache.com/im/pictures/hosting/Hosting-1362835019162882403/original/a5ed488a-0886-4b3c-b76e-9b12639f6980.jpeg?im_w=720',
    price: '\\u20A9848,007',
    originalPrice: null,
    rating: 5.0,
    reviews: 23,
    beds: '침실 2개 / 침대 4개',
    bedDetail: null,
    size: '집 전체',
    station: '아카바네역 JR 도보 8분',
    address: 'Kita City, Tokyo',
    lat: 35.7780, lng: 139.7210,
    toOgikubo: { time: 40, transfers: 1, text: 'JR사이쿄선→신주쿠→JR중앙선→오기쿠보' },
    toAkihabara: { time: 25, transfers: 0, text: 'JR경힌도호쿠선→아키하바라 (직통!)' },
    highlights: ['아키하바라 직통!', '테라스+자쿠지', '가성비 최고'],
    walkMin: 8,
    stationName: '아카바네',
  },
  {
    id: 5,
    name: '히가시나카노 아파트',
    url: 'https://www.airbnb.co.kr/rooms/1465671070244293492',
    image: 'https://a0.muscache.com/im/pictures/hosting/Hosting-1318747129106713695/original/1fa4f0c6-1441-4807-b9ba-d7b8ef2fddcd.jpeg?im_w=720',
    price: '\\u20A9746,903',
    originalPrice: null,
    rating: 5.0,
    reviews: 5,
    beds: '침실 2개 / 침대 3개',
    bedDetail: null,
    size: '아파트 전체',
    station: '히가시나카노역 JR 도보 7분',
    address: 'Nakano City, Tokyo',
    lat: 35.7017, lng: 139.6854,
    toOgikubo: { time: 20, transfers: 0, text: 'JR중앙선→오기쿠보 (직통!)' },
    toAkihabara: { time: 20, transfers: 0, text: 'JR중앙·총무선→아키하바라 (직통!)' },
    highlights: ['게스트 선호', '자쿠지', '엘리베이터', '짐보관 가능'],
    walkMin: 7,
    stationName: '히가시나카노',
  },
  {
    id: 6,
    name: '신코엔지 디자이너하우스 1F+2F',
    url: 'https://www.airbnb.co.kr/rooms/1526535449538069763',
    url2: 'https://www.airbnb.co.kr/rooms/1526569747830810456',
    image: 'https://a0.muscache.com/im/pictures/hosting/Hosting-1526535449538069763/original/43a779ea-5e08-4e71-a615-ceb142278df1.jpeg?im_w=720',
    price: '\u20A91,277,883',
    priceDetail: '1F \u20A9655,324 + 2F \u20A9622,559',
    originalPrice: null,
    rating: 4.75,
    reviews: 3,
    beds: '침실 2개 / 침대 4+소파2',
    bedDetail: '1F 40㎡ + 2F 35㎡ (같은 건물)',
    size: '75㎡ (1F+2F)',
    station: '신코엔지역 마루노우치선 도보 5분',
    address: 'Suginami City, Tokyo',
    lat: 35.6966, lng: 139.6521,
    toOgikubo: { time: 12, transfers: 0, text: '마루노우치선→오기쿠보 (직통!)' },
    toAkihabara: { time: 30, transfers: 0, text: '마루노우치선→아와지초→도보→아키하바라' },
    highlights: ['슈퍼호스트', '신축 디자이너', '짐보관 가능', '주방완비'],
    walkMin: 5,
    stationName: '신코엔지',
  },
  {
    id: 7,
    name: 'MH 노가타 98㎡',
    url: 'https://www.airbnb.co.kr/rooms/1349598088110827766',
    image: 'https://a0.muscache.com/im/pictures/hosting/Hosting-U3RheVN1cHBseUxpc3Rpbmc6MTM0OTU5ODA4ODExMDgyNzc2Ng%3D%3D/original/e0836cf5-0c89-409e-951f-150251cfdcba.jpeg?im_w=720',
    price: '\\u20A91,288,500',
    originalPrice: null,
    rating: 4.93,
    reviews: 27,
    beds: '침실 4개 / 침대 4개',
    bedDetail: '더블 4 (각 140×200cm)',
    size: '98㎡ 3층 단독주택',
    station: '노가타역 도보 1분',
    address: 'Nakano City, Tokyo',
    lat: 35.71888, lng: 139.65299,
    toOgikubo: { time: 25, transfers: 1, text: '세이부→타카다노바바→JR중앙선→오기쿠보' },
    toAkihabara: { time: 30, transfers: 1, text: '세이부→타카다노바바→JR야마노테선→아키하바라' },
    highlights: ['슈퍼호스트', '주차 가능', '건조기 완비', '침실 4개'],
    walkMin: 1,
    stationName: '노가타',
  }
];

// Attach route data to each accommodation
accommodations.forEach(a => {
  a.routes = ROUTE_DATA[a.id] || {};
});

// Note: route data durations only reflect walking time (Overpass has no rail timing).
// The hardcoded toOgikubo/toAkihabara times are based on real Google Maps transit estimates.

// --- Line code mapping for badges ---
const LINE_CODES = {
  '西武新宿線': { code: 'SS', bg: '#003288', fg: '#fff', name: '세이부 신주쿠선' },
  'JR中央・総武緩行線': { code: 'JB', bg: '#FFD400', fg: '#333', name: 'JR 주오·소부선' },
  'JR中央線快速': { code: 'JC', bg: '#E0531A', fg: '#fff', name: 'JR 주오선 쾌속' },
  'JR山手線': { code: 'JY', bg: '#9ACA3C', fg: '#fff', name: 'JR 야마노테선' },
  'JR京浜東北線': { code: 'JK', bg: '#00B2E2', fg: '#fff', name: 'JR 게이힌도호쿠선' },
  'JR埼京線': { code: 'JA', bg: '#00AC9B', fg: '#fff', name: 'JR 사이쿄선' },
  '東京メトロ東西線': { code: 'T', bg: '#00A7DB', fg: '#fff', name: '도쿄메트로 도자이선' },
  '東京メトロ丸ノ内線': { code: 'M', bg: '#F62E36', fg: '#fff', name: '도쿄메트로 마루노우치선' },
};

function buildRouteBadges(routeData) {
  if (!routeData || !routeData.steps) return '';
  const parts = [];
  routeData.steps.forEach(function(step) {
    if (step.type === 'walk') {
      parts.push('\\uD83D\\uDEB6');
    } else if (step.lineName) {
      var lc = LINE_CODES[step.lineName];
      if (lc) {
        parts.push('<span class="line-badge" style="background:' + lc.bg + ';color:' + lc.fg + ';">' + lc.code + '</span>');
      } else {
        parts.push('<span style="font-size:10px;color:#64748b;">' + step.lineName + '</span>');
      }
    }
  });
  return parts.join(' \\u2192 ');
}

// --- Build cards ---
const sidebar = document.getElementById('sidebar');
accommodations.forEach(a => {
  const starsStr = '\\u2605'.repeat(Math.floor(a.rating)) + (a.rating % 1 >= 0.5 ? '\\u00BD' : '');
  const card = document.createElement('div');
  card.className = 'card';
  card.dataset.id = a.id;
  card.innerHTML = \`
    <a href="\${a.url}" target="_blank" rel="noopener" class="card-img-wrap" style="display:block;">
      <img src="\${a.image}" alt="\${a.name}" loading="lazy" />
    </a>
    <div class="card-body">
      <div class="card-name">\${a.name}</div>
      <div class="card-meta">
        <span class="stars">\${starsStr} \${a.rating}</span>
        <span>(\${a.reviews}개 리뷰)</span>
        <span>\\u00B7</span>
        <span>\${a.size}</span>
      </div>
      <div class="card-price">
        \${a.price} <span class="per">/ 3박</span>
        \${a.originalPrice ? '<span class="original">' + a.originalPrice + '</span>' : ''}
        \${a.priceDetail ? '<div style="font-size:11px;font-weight:400;color:#64748b;margin-top:1px;">' + a.priceDetail + '</div>' : ''}
      </div>
      <div class="card-info">
        <span class="label">침대</span> \${a.beds}\${a.bedDetail ? ' (' + a.bedDetail + ')' : ''}<br>
        <span class="label">역</span> \${a.station}
      </div>
      <div class="card-routes">
        <div class="route-line">
          \\uD83E\\uDDD7 오기쿠보: \${buildRouteBadges(a.routes.ogikubo)} <span class="time">\${a.toOgikubo.time}분</span>
          <span class="transfer\${a.toOgikubo.transfers === 0 ? ' direct' : ''}">\${a.toOgikubo.transfers === 0 ? '직통' : a.toOgikubo.transfers + '환승'}</span>
        </div>
        <div class="route-line">
          \\uD83E\\uDDD7 아키하바라: \${buildRouteBadges(a.routes.akihabara)} <span class="time">\${a.toAkihabara.time}분</span>
          <span class="transfer\${a.toAkihabara.transfers === 0 ? ' direct' : ''}">\${a.toAkihabara.transfers === 0 ? '직통' : a.toAkihabara.transfers + '환승'}</span>
        </div>
      </div>
      <div class="card-highlights">
        \${a.highlights.map((h, i) => '<span class="tag' + (i === 0 ? ' special' : '') + '">' + h + '</span>').join('')}
      </div>
      <div class="card-directions">
        <a href="https://www.google.com/maps/dir/?api=1&origin=\${a.lat},\${a.lng}&destination=\${BPUMP.ogikubo.lat},\${BPUMP.ogikubo.lng}&travelmode=transit"
           target="_blank" class="dir-btn dir-btn-ogi">\\uD83E\\uDDD7 오기쿠보 길찾기</a>
        <a href="https://www.google.com/maps/dir/?api=1&origin=\${a.lat},\${a.lng}&destination=\${BPUMP.akihabara.lat},\${BPUMP.akihabara.lng}&travelmode=transit"
           target="_blank" class="dir-btn dir-btn-aki">\\uD83E\\uDDD7 아키하바라 길찾기</a>
      </div>
    </div>
  \`;
  sidebar.appendChild(card);
});

// --- Map setup (CartoDB Voyager tiles) ---
const map = L.map('map', { zoomControl: true }).setView([35.73, 139.68], 12);
L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&hl=ko', {
  attribution: '&copy; Google Maps',
  maxZoom: 20,
  opacity: 0.5,
}).addTo(map);

function makeIcon(html, size) {
  return L.divIcon({ html: html, className: '', iconSize: [size, size], iconAnchor: [size/2, size/2] });
}

// Accommodation markers
const accomMarkers = {};
accommodations.forEach(a => {
  const icon = makeIcon('<div class="marker-accom">' + a.id + '</div>', 28);
  const marker = L.marker([a.lat, a.lng], { icon }).addTo(map);

  const starsHtml = '\\u2605'.repeat(Math.floor(a.rating)) + (a.rating % 1 >= 0.5 ? '\\u00BD' : '');
  const highlightTags = a.highlights.slice(0, 4).map(h => '<span style="display:inline-block;font-size:10px;padding:1px 5px;border-radius:4px;background:#f1f5f9;color:#475569;margin:1px;">' + h + '</span>').join('');
  const popupContent = '<div style="min-width:200px;max-width:240px;">' +
    '<img src="' + a.image + '" style="width:100%;height:120px;object-fit:cover;border-radius:6px;margin-bottom:6px;" />' +
    '<div style="font-weight:700;font-size:14px;margin-bottom:3px;">' + a.name + '</div>' +
    '<div style="font-size:12px;color:#f59e0b;margin-bottom:2px;">' + starsHtml + ' ' + a.rating + ' <span style="color:#64748b;">(' + a.reviews + ')</span></div>' +
    '<div style="font-size:15px;font-weight:800;color:#1a1a2e;margin-bottom:3px;">' + a.price + ' <span style="font-size:11px;font-weight:400;color:#94a3b8;">/ 3박</span></div>' +
    '<div style="font-size:11px;color:#64748b;margin-bottom:2px;">\\uD83D\\uDCCD ' + a.address + '</div>' +
    '<div style="font-size:11px;color:#64748b;margin-bottom:2px;">\\uD83D\\uDEB6 ' + a.station + '</div>' +
    '<div style="font-size:11px;color:#64748b;margin-bottom:4px;">\\uD83D\\uDECF\\uFE0F ' + a.beds + (a.size ? ' \\u00B7 ' + a.size : '') + '</div>' +
    '<div style="line-height:1.6;">' + highlightTags + '</div>' +
    '<a href="' + a.url + '" target="_blank" rel="noopener" style="display:block;margin-top:6px;padding:6px;' +
    'background:#FF5A5F;color:#fff;border-radius:6px;text-align:center;' +
    'text-decoration:none;font-size:12px;font-weight:600;">' + (a.url2 ? '1F 에어비앤비 ↗' : '에어비앤비에서 보기 ↗') + '</a>' +
    (a.url2 ? '<a href="' + a.url2 + '" target="_blank" rel="noopener" style="display:block;margin-top:4px;padding:6px;' +
    'background:#FF5A5F;color:#fff;border-radius:6px;text-align:center;' +
    'text-decoration:none;font-size:12px;font-weight:600;">2F 에어비앤비 ↗</a>' : '') +
    '</div>';
  marker.bindPopup(popupContent, { offset: [0, -14], closeButton: false, maxWidth: 260, autoPan: false, closeOnClick: false });

  marker.on('mouseover', () => {
    clearTimeout(popupTimer);
    drawRoutes(a, { zoom: false });
    marker.openPopup();
  });
  marker.on('mouseout', () => {
    popupTimer = setTimeout(() => {
      marker.closePopup();
      if (activeCardId !== a.id) clearRoutes();
    }, 300);
  });
  marker.on('popupopen', () => {
    const el = marker.getPopup().getElement();
    if (!el) return;
    el.addEventListener('mouseenter', () => clearTimeout(popupTimer));
    el.addEventListener('mouseleave', () => {
      popupTimer = setTimeout(() => {
        marker.closePopup();
        if (activeCardId !== a.id) clearRoutes();
      }, 100);
    });
  });
  marker.on('click', () => {
    if (activeCardId === a.id) {
      clearRoutes();
      map.flyToBounds(allPts, { padding: [40, 40], duration: 0.5 });
    } else {
      drawRoutes(a);
      marker.openPopup();
      const card = document.querySelector('.card[data-id="' + a.id + '"]');
      card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
  accomMarkers[a.id] = marker;
});

// B-pump markers
[BPUMP.ogikubo, BPUMP.akihabara].forEach(bp => {
  const icon = makeIcon('<div class="marker-bpump">\\uD83E\\uDDD7</div>', 64);
  const marker = L.marker([bp.lat, bp.lng], { icon }).addTo(map);
  marker.bindTooltip('<strong>' + bp.name + '</strong>', { direction: 'top', offset: [0, -32], permanent: false });
});

// Fit bounds
const allPts = accommodations.map(a => [a.lat, a.lng])
  .concat([[BPUMP.ogikubo.lat, BPUMP.ogikubo.lng], [BPUMP.akihabara.lat, BPUMP.akihabara.lng]]);
map.fitBounds(allPts, { padding: [40, 40] });

// --- Dynamic legend ---
function buildLegend() {
  const lines = new Map();
  for (const id of Object.keys(ROUTE_DATA)) {
    for (const dest of Object.values(ROUTE_DATA[id])) {
      for (const step of dest.steps) {
        if (step.type === 'rail' && step.lineName && step.lineColor) {
          lines.set(step.lineName, step.lineColor);
        }
      }
    }
  }
  const legendEl = document.getElementById('legend');
  let html = '<div class="legend-title">노선 안내</div>';
  for (const [name, color] of lines) {
    var lc = LINE_CODES[name];
    if (lc) {
      html += '<div class="legend-item"><span class="line-badge" style="background:' + lc.bg + ';color:' + lc.fg + ';">' + lc.code + '</span>' + (lc.name || name) + '</div>';
    } else {
      html += '<div class="legend-item"><span class="legend-line" style="background:' + color + '"></span>' + name + '</div>';
    }
  }
  html += '<div class="legend-item"><span class="legend-line dashed"></span>도보</div>';
  legendEl.innerHTML = html;
}
buildLegend();

// --- Route drawing ---
let activeRouteLines = [];
let activeTooltips = [];
let activeStationMarkers = [];
let activeCardId = null;
let popupTimer = null;

function getLineWeights() {
  const z = map.getZoom();
  if (z <= 11) return { rail: 2, walk: 1.5 };
  if (z === 12) return { rail: 3, walk: 2 };
  if (z === 13) return { rail: 4, walk: 3 };
  return { rail: 5, walk: 4 };
}

function clearRoutes() {
  activeRouteLines.forEach(l => map.removeLayer(l));
  activeTooltips.forEach(t => map.removeLayer(t));
  activeStationMarkers.forEach(m => map.removeLayer(m));
  activeRouteLines = [];
  activeTooltips = [];
  activeStationMarkers = [];
  document.querySelectorAll('.card.active').forEach(c => c.classList.remove('active'));
  activeCardId = null;
}

function addStationMarker(coords, name, color) {
  if (!coords || coords.length < 2) return;
  const icon = L.divIcon({
    html: '<div class="station-marker" style="background:' + color + '"></div>',
    className: '',
    iconSize: [10, 10],
    iconAnchor: [5, 5]
  });
  const marker = L.marker(coords, { icon }).addTo(map);
  marker.bindTooltip(name, { direction: 'top', offset: [0, -8] });
  activeStationMarkers.push(marker);
}

function drawRoutes(accom, opts) {
  opts = opts || {};
  clearRoutes();
  activeCardId = accom.id;
  document.querySelector('.card[data-id="' + accom.id + '"]').classList.add('active');

  const weights = getLineWeights();
  const pts = [];
  pts.push([accom.lat, accom.lng]);
  pts.push([BPUMP.ogikubo.lat, BPUMP.ogikubo.lng]);
  pts.push([BPUMP.akihabara.lat, BPUMP.akihabara.lng]);

  ['ogikubo', 'akihabara'].forEach(function(dest) {
    const route = accom.routes[dest];
    if (!route || !route.steps) return;

    route.steps.forEach(function(seg) {
      var coords = seg.polyline;
      if (!coords || coords.length < 2) return;

      var style;
      if (seg.type === 'walk') {
        style = {
          color: '#7B9CC0',
          weight: weights.walk,
          opacity: 0.8,
          dashArray: '6 10',
          lineCap: 'round',
          lineJoin: 'round'
        };
      } else {
        style = {
          color: seg.lineColor || '#888',
          weight: weights.rail,
          opacity: 0.9,
          dashArray: null,
          lineCap: 'round',
          lineJoin: 'round'
        };
        // Station markers for rail segments
        if (seg.departureLocation) addStationMarker(seg.departureLocation, seg.departureStop, seg.lineColor || '#888');
        if (seg.arrivalLocation) addStationMarker(seg.arrivalLocation, seg.arrivalStop, seg.lineColor || '#888');
      }

      var line = L.polyline(coords, style).addTo(map);
      activeRouteLines.push(line);
      coords.forEach(function(c) { pts.push(c); });
    });

    // Route info tooltip near B-pump
    var info = dest === 'ogikubo' ? accom.toOgikubo : accom.toAkihabara;
    var bpLoc = dest === 'ogikubo' ? BPUMP.ogikubo : BPUMP.akihabara;
    var tooltipContent = '<div class="tooltip-route"><strong>' + (dest === 'ogikubo' ? 'B-pump 오기쿠보' : 'B-pump 아키하바라') + '</strong><br>도보 ' + accom.walkMin + '분 \\u2192 ' + accom.stationName + '역<br>' + (info.transfers === 0 ? '직통' : '환승 ' + info.transfers + '회') + ', 총 ' + info.time + '분</div>';
    var tooltip = L.tooltip({ permanent: true, direction: 'center', className: 'route-tooltip', offset: [0, 0] })
      .setLatLng([bpLoc.lat + 0.003, bpLoc.lng])
      .setContent(tooltipContent)
      .addTo(map);
    activeTooltips.push(tooltip);
  });

  if (opts.zoom !== false) {
    map.flyToBounds(pts, { padding: [60, 60], maxZoom: 13, duration: 0.5 });
  }
}

// Zoom-based polyline weight update
map.on('zoomend', function() {
  if (activeRouteLines.length === 0) return;
  var weights = getLineWeights();
  activeRouteLines.forEach(function(line) {
    var isDash = line.options.dashArray;
    line.setStyle({ weight: isDash ? weights.walk : weights.rail });
  });
});

// Card interactions
var hoverTimer = null;
document.querySelectorAll('.card').forEach(function(card) {
  var id = parseInt(card.dataset.id);
  var accom = accommodations.find(function(a) { return a.id === id; });

  card.addEventListener('mouseenter', function() {
    clearTimeout(hoverTimer);
    if (activeCardId !== id) {
      drawRoutes(accom, { zoom: false });
      hoverTimer = setTimeout(function() {
        if (activeCardId === accom.id) {
          var pts = [[accom.lat, accom.lng], [BPUMP.ogikubo.lat, BPUMP.ogikubo.lng], [BPUMP.akihabara.lat, BPUMP.akihabara.lng]];
          map.flyToBounds(pts, { padding: [60, 60], maxZoom: 13, duration: 0.5 });
        }
      }, 200);
    }
  });
  card.addEventListener('mouseleave', function() {
    clearTimeout(hoverTimer);
    if (activeCardId !== id) {
      clearRoutes();
      map.flyToBounds(allPts, { padding: [40, 40], duration: 0.5 });
    }
  });
  card.addEventListener('click', function(e) {
    if (e.target.closest('.dir-btn') || e.target.closest('.card-img-wrap')) return;
    if (activeCardId === id) {
      clearRoutes();
      map.flyToBounds(allPts, { padding: [40, 40], duration: 0.5 });
    } else {
      drawRoutes(accom);
    }
  });
});

// Touch support
var touchedId = null;
document.querySelectorAll('.card').forEach(function(card) {
  card.addEventListener('touchstart', function(e) {
    var id = parseInt(card.dataset.id);
    var accom = accommodations.find(function(a) { return a.id === id; });
    if (touchedId === id) {
      clearRoutes();
      map.fitBounds(allPts, { padding: [40, 40] });
      touchedId = null;
    } else {
      drawRoutes(accom);
      touchedId = id;
    }
  }, { passive: true });
});
<\/script>
</body>
</html>`;

writeFileSync(OUTPUT_FILE, html);
console.log(`HTML written to ${OUTPUT_FILE} (${(html.length / 1024).toFixed(1)} KB)`);
