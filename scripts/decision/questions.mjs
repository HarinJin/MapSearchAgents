// Decision layer question set — shared by app/server.mjs and the benchmark
// runner (scripts/eval/decision-bench.mjs) so the benchmark always measures
// exactly what the app asks.
//
// QUESTIONS_KO drives the Claude backend prompt (Korean, unchanged from the
// 2026-09-24 sonnet baseline). JEV_QUESTIONS drives Jev: English-primary, so
// instructions are English while the user's Korean message stays verbatim in
// the state. Examples inside instructions deliberately avoid benchmark items.

export const FIELDS = ['is_simple', 'action', 'strategy', 'provider', 'category', 'location_missing', 'conditions'];

export const CONDITION_KEYS = [
  'kids_infant', 'kids_child', 'family', 'pets', 'parking', 'time_now', 'time_specific', 'open_late', 'quiet',
  'work_study', 'long_stay', 'group', 'date', 'budget', 'payment_card', 'food_gentle', 'drinking_chat', 'has_exclusion'
];

export const CONDITION_LABELS_KO = {
  kids_infant: '영유아(0~3세) 동반',
  kids_child: '아이 동반 (나이 모름 또는 미취학·초등)',
  family: '가족 동반',
  pets: '반려동물 동반',
  parking: '주차',
  time_now: '지금 영업 중',
  time_specific: '특정 시각·요일·시간대',
  open_late: '늦게까지·24시',
  quiet: '조용함',
  work_study: '작업·공부·수업',
  long_stay: '오래 머물기',
  group: '단체·모임',
  date: '데이트·기념일',
  budget: '가성비·저렴',
  payment_card: '결제 수단(카드·현금)',
  food_gentle: '속 편한 음식',
  drinking_chat: '술자리·수다',
  has_exclusion: "빼 달라는 조건('말고', '빼고')"
};

export const QUESTIONS_KO = {
  is_simple: "이 질문이 '장소 + 찾는 것(업종·키워드)'만으로 이루어져 있고, 해석이 필요한 은어·조건·경로·거리·시간 표현이 없는가? (새 검색일 때만 해당, 결과 좁히기에서는 null)",
  action: '직전 결과 안에서 고르는 말(refine)인가, 새로 찾아야 하는 말(search)인가? 범위를 넓히거나 장소를 바꾸면 search',
  strategy: '한 지점 주변(radius), 두 지점 사이 가는 길(route), 한 지점에서 실제 이동거리 기준(point_travel) 중 무엇인가',
  provider: '국내(kakao)인가 해외(google)인가',
  category: '찾는 대상의 대분류: 음식점 FD6, 카페 CE7, 관광명소 AT4, 문화시설 CT1, 숙박 AD5, 그 외 OTHER',
  location_missing: "지도에서 찾을 수 있는 기준 위치가 질문에 없는가? ('숙소', '근처'처럼 실제 위치를 알 수 없으면 true)"
};

export const CHOICES = {
  action: ['search', 'refine'],
  strategy: ['radius', 'route', 'point_travel'],
  provider: ['kakao', 'google'],
  category: ['FD6', 'CE7', 'AT4', 'CT1', 'AD5', 'OTHER']
};

const JEV_CONDITION_INSTRUCTIONS = {
  kids_infant: 'Does `user_message` mention bringing a baby or toddler (about 0 to 3 years old, e.g. 아기, 영유아, 유모차)?',
  kids_child: 'Does `user_message` mention bringing a child (a preschooler or school kid, or a child of unknown age, e.g. 아이, 애들, 7살)?',
  family: 'Does `user_message` say the visit is with family (e.g. 가족, 부모님)?',
  pets: 'Does `user_message` mention bringing a pet such as a dog or a cat?',
  parking: 'Does `user_message` ask about parking?',
  time_now: 'Does `user_message` ask for places that are open right now?',
  time_specific: 'Does `user_message` mention a specific time, day, or part of the day for the visit (e.g. tomorrow, weekend, lunch, 7 pm)?',
  open_late: 'Does `user_message` ask for places open late at night or 24 hours?',
  quiet: 'Does `user_message` ask for a quiet place?',
  work_study: 'Does `user_message` say the user will work, study, or teach a lesson there?',
  long_stay: 'Does `user_message` say the user will stay a long time, such as several hours or half a day?',
  group: 'Does `user_message` mention a group or gathering of several people (e.g. 단체, 회식, 모임)?',
  date: 'Does `user_message` mention a date or an anniversary?',
  budget: 'Does `user_message` ask for low prices, discounts, or good value for money?',
  payment_card: 'Does `user_message` mention how to pay, such as by card or in cash?',
  food_gentle: 'Does `user_message` ask for food that is gentle on the stomach?',
  drinking_chat: 'Does `user_message` ask for a place to drink alcohol or to chat over drinks?',
  has_exclusion: 'Does `user_message` ask to leave something out (e.g. 말고, 빼고, 제외)?'
};

export const JEV_QUESTIONS = {
  is_simple: {
    type: 'noul',
    instructions: 'Is `user_message` a plain new search that only names a place and a kind of business or keyword to find (like "성수 카페" or "부산역 근처 국밥집")? Answer no if it has anything that needs interpretation: slang, companions, pets, a time, budget, mood, parking, a route between two places, a walking or driving limit, or a follow-up about previous results.'
  },
  action: {
    type: 'choice',
    instructions: 'Does `user_message` need a new map search, or does it only narrow or sort the results already shown?',
    criteria: {
      search: 'A new map search: a new request, a different area, or a wider range. Always this when has_previous_results is false.',
      refine: 'Keeps only some of the results already shown, or re-sorts them (e.g. "파스타집만 남겨줘", "그중에 평점 높은 순으로").'
    }
  },
  strategy: {
    type: 'choice',
    instructions: 'Which search shape fits `user_message`?',
    criteria: {
      radius: 'Places around one point or area.',
      route: 'Places along the way from one place to another place.',
      point_travel: 'Places within a real walking or driving time or distance from one point (e.g. 걸어서 10분, 차로 20분).'
    }
  },
  provider: {
    type: 'choice',
    instructions: 'Is the place the user wants to search in South Korea or in another country?',
    criteria: {
      kakao: 'In South Korea, or there is no clue about the country.',
      google: 'Outside South Korea: a foreign city, district, landmark, or a store that exists only abroad.'
    }
  },
  category: {
    type: 'choice',
    instructions: 'What kind of place does `user_message` look for?',
    criteria: {
      FD6: 'Restaurant, bar, pub, or any place to eat a meal or drink alcohol.',
      CE7: 'Cafe or dessert cafe.',
      AT4: 'Tourist attraction or sightseeing spot.',
      CT1: 'Cultural venue such as a museum, gallery, theater, or cinema.',
      AD5: 'Lodging such as a hotel, motel, or guesthouse.',
      OTHER: 'Anything else, such as a hospital, gym, shop, park, or a mix of several kinds.'
    }
  },
  has_location: {
    type: 'noul',
    instructions: 'Can the search center be found on a map? Yes when `user_message` names a real station, neighborhood, district, city, or a named building or hotel, or when has_previous_results is true and the message keeps using the previous area. No when the only location is vague or personal (e.g. 근처, 숙소, 집, 여기) or there is no location at all, even if a city is mentioned next to an unnamed hotel. A chain store name without a specific branch does not count.'
  },
  ...Object.fromEntries(CONDITION_KEYS.map((k) => [`cond_${k}`, { type: 'noul', instructions: JEV_CONDITION_INSTRUCTIONS[k] }]))
};
