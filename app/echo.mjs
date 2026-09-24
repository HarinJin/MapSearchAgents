/**
 * Echo chips — the instant "들은 것" preview sent right after a turn starts
 * (docs/frontend-brief/README.md §4-2 `echo`). Code only, no AI, so it lands
 * within milliseconds while the decision/interpretation calls are running.
 *
 * Deliberately conservative: a chip that is missing costs nothing, a wrong
 * chip looks like the app misheard. The first `echo` goes out with
 * `anchor: null`; resolveAnchor() then looks the first place chip up and the
 * server sends `echo` again with the map pre-move point filled in.
 */

export const PLACE_STOPWORDS = new Set([
  '여기', '거기', '저기', '근처', '주변', '집', '우리집', '숙소', '호텔', '회사', '사무실', '직장', '학교', '본가', '내', '이', '그', '저',
  '이번엔', '가는', '길', '동네', '지역', '거리', '시내', '입구', '친구', '친구들', '혼자', '둘이', '가족', '아이', '아기', '애들', '부모님',
  '데이트', '회식', '모임', '운동', '산책', '여행', '출장', '야구', '농구', '축구', '이동', '출구', '가구', '쇼핑', '구경', '공부', '작업',
  '식사', '점심', '저녁', '아침', '커피', '술'
]);
// Adjective-looking tokens ("조용한", "넓은") and purposes ("놀러", "먹으러") are never place names.
const ADJECTIVE_ENDING = /(?:한|은|는|운|인|된|쁜|진|난|던|러)$/;
export const CATEGORY_WORDS = '카페|맛집|음식점|식당|술집|이자카야|라멘|디저트|브런치|국밥|해장국|죽집|빵집|베이커리|치킨|피자|고기집|횟집|분식|편의점|마트|약국|주유소|주차장|병원|동물병원|호텔|숙소|펜션|모텔|공원|박물관|미술관|서점|온천|체육관|헬스장|수영장|놀이터|키즈카페|휴게소';
const CATEGORY_ONLY = new RegExp(`^(?:${CATEGORY_WORDS})$`);

const PATTERNS = [
  // "(위치: 광교)" — the location a user gave in reply to a clarify question
  { kind: 'place', re: /\(위치:\s*([^)]{2,20})\)/g },
  // "광교에서", "잠실 근처", "홍대 주변", "강남역 쪽" — the place right before a locative word
  { kind: 'place', re: /([가-힣A-Za-z0-9]{2,12})\s*(?=에서|\s?근처|\s?주변|\s?쪽|까지)/g },
  // "판교 카페 추천해줘", "홍대 술집" — a leading token directly followed by what to find
  { kind: 'place', re: new RegExp(`^([가-힣A-Za-z0-9]{2,10})\\s+(?=(?:${CATEGORY_WORDS}))`, 'g') },
  // "판교 가는 길", "부산 가는" — destination of a route
  { kind: 'place', re: /([가-힣A-Za-z0-9]{2,12})(?:으로|로)?\s+(?=가는)/g },
  // stations / administrative suffixes anywhere
  { kind: 'place', re: /([가-힣]{1,10}(?:역|동|구))(?=\s|$|[,.?!])/g },
  { kind: 'route', re: /가는\s?길(?:에)?|가는\s?중(?:에)?|사이에|경유/g },
  { kind: 'distance', re: /(?:걸어서|도보로?|차로|운전해서)\s*\d+\s*분(?:\s*(?:이내|안|거리))?|\d+\s*(?:km|킬로|m|미터)\s*(?:이내|안)?/g },
  { kind: 'time', re: /지금|영업\s?중|문\s?연|24시|늦게까지|새벽|아침|점심|저녁|오늘\s?밤|주말|내일|평일/g },
  { kind: 'companion', re: /\d+\s?[-~]\s?\d+\s?세\s?아이|\d+\s?살\s?아이|아이랑|아이와|아이를|아기랑|아기와|애들이랑|유모차|강아지|반려견|반려동물|부모님|가족|\d+명|둘이|혼자|연인|여자친구|남자친구|\d+0대\s?(?:부부|여자|남자|커플)/g },
  { kind: 'category', re: new RegExp(CATEGORY_WORDS.split('|').sort((a, b) => b.length - a.length).join('|'), 'g') },
  { kind: 'condition', re: /조용한|주차|가성비|저렴한|노키즈|키즈|작업|공부|과외|카드|현금|속이?\s?편한|해장|뷰\s?좋은|오래/g }
];

export function buildEcho(message) {
  const found = [];
  for (const { kind, re } of PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(message))) {
      const text = (m[1] || m[0]).trim();
      if (!text) continue;
      if (kind === 'place' && (PLACE_STOPWORDS.has(text) || ADJECTIVE_ENDING.test(text) || CATEGORY_ONLY.test(text) || /^\d+\s?(?:시|분|살|세|명|km|m)$/.test(text))) continue;
      // "숙소에서 걸어서 10분", "공원 근처" — a category word used as the reference point is not what the user wants to find.
      if (kind === 'category' && /^\s*(?:에서|까지|기준|근처|주변|쪽)/.test(message.slice(m.index + m[0].length))) continue;
      // Inside a longer word ("스마트폰" → "마트") it is not a category.
      if (kind === 'category' && /[가-힣]/.test(message[m.index - 1] || '')) continue;
      found.push({ kind, text, index: m.index });
    }
  }
  found.sort((a, b) => a.index - b.index);
  const seen = new Set();
  const chips = [];
  for (const chip of found) {
    // Skip duplicates and chips fully inside an earlier chip ("강남역" vs "강남").
    if (seen.has(chip.text) || chips.some((c) => c.text.includes(chip.text) || chip.text.includes(c.text))) continue;
    seen.add(chip.text);
    chips.push({ kind: chip.kind, text: chip.text });
    if (chips.length >= 6) break;
  }
  return { chips, anchor: null };
}

// Where the map may move before the plan exists. Only a subway station or an
// administrative area counts: a bare token can also be a same-named shop in
// Seoul ("시부야" the restaurant), which would move the map wrongly for an
// overseas question.
const REGION_SUFFIX = /(?:동|구|시|군|읍|면)$/;
const REGION_TYPES = new Set(['REGION', 'REGION_ADDR']);

async function stationPoint(name, keywordSearch) {
  const found = await keywordSearch(name, { size: 5 });
  const hit = (found?.results || []).find((r) => r.category_code === 'SW8' && r.place_name.startsWith(name));
  return hit ? { lat: hit.y, lng: hit.x, name, source: 'station' } : null;
}

// "신사동" (강남·관악·은평) and "중구" (several cities) name different places;
// those get no anchor. Sub-areas of one district ("망원동", "망원1동",
// "망원2동" in 마포구) are the same place.
async function regionPoint(name, geocode) {
  const found = await geocode(name);
  const hits = found?.success ? found.results.filter((r) => REGION_TYPES.has(r.type)) : [];
  const parents = new Set(hits.map((r) => String(r.address || '').split(' ').slice(0, -1).join(' ')));
  return hits.length && parents.size === 1 ? { lat: hits[0].y, lng: hits[0].x, name, source: 'region' } : null;
}

/**
 * @param {Array<{kind: string, text: string}>} chips from buildEcho()
 * @param {{clientLocation?: {lat: number, lng: number}, keywordSearch: Function, geocode: Function, timeoutMs?: number}} deps
 * @returns {Promise<{lat, lng, name, source: 'station'|'region'|'device'} | null>}
 */
export async function resolveAnchor(chips, { clientLocation = null, keywordSearch, geocode, timeoutMs = 1500 }) {
  const place = chips.find((c) => c.kind === 'place')?.text.replace(/\s+/g, '');
  if (!place) return clientLocation ? { lat: clientLocation.lat, lng: clientLocation.lng, name: '내 위치', source: 'device' } : null;
  const lookup = async () => {
    if (place.endsWith('역')) return stationPoint(place, keywordSearch);
    // "홍대입구", "건대입구" end in 구 but are stations.
    if (place.endsWith('입구')) return stationPoint(`${place}역`, keywordSearch);
    // "합정동" (마포·평택), "판교동" (성남·서천): an ambiguous 동 falls back to
    // its station — "합정역", or "목동역" when the short form is too short.
    if (REGION_SUFFIX.test(place)) {
      const region = await regionPoint(place, geocode);
      if (region || !place.endsWith('동')) return region;
      for (const station of [...(place.length > 2 ? [`${place.slice(0, -1)}역`] : []), `${place}역`]) {
        const hit = await stationPoint(station, keywordSearch);
        if (hit) return hit;
      }
      return null;
    }
    return (await stationPoint(`${place}역`, keywordSearch)) || regionPoint(place, geocode);
  };
  let timer;
  const timeout = new Promise((resolve) => { timer = setTimeout(resolve, timeoutMs, null); });
  try {
    return await Promise.race([lookup().catch(() => null), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
