/**
 * Cast for the wireframes: one character per real AI agent in the app
 * (app/server.mjs claudeJson calls + app/recommender.mjs). Code-only stages
 * (echo, search, route, guide.collect, reviews) get no character; the dock
 * shows their status line only.
 *
 * Face geometry is in % of the character box (see eye-rig.js). A null body
 * means the head order is not in yet.
 */
(function () {
  const RAW = '../assets-src/agents/';
  window.CAST = [
    {
      id: 'interpreter', name: '통역사', object: '사전',
      stage: 'understand', job: '질문을 알아듣고 검색 계획으로 옮겨요',
      body: RAW + 'interpreter/raw/head-20260924-131345.png',
      face: { cx: 53, cy: 55, rx: 12, ry: 9 },
    },
    {
      id: 'inspector', name: '검수원', object: '돋보기',
      stage: 'verify', job: '장소마다 조건을 확인하고 답을 적어요',
      body: RAW + 'inspector/raw/head-20260924-133742.png',
      face: { cx: 50, cy: 50, rx: 6, ry: 7 },
    },
    {
      id: 'advisor', name: '조언가', object: '말풍선',
      stage: 'recommend', job: '놓친 조건이나 다른 질문 방법을 권해요',
      body: RAW + 'advisor/raw/head-20260924-133928.png',
      face: { cx: 50, cy: 53, rx: 12, ry: 8 },
    },
    {
      id: 'recorder', name: '기록원', object: '수첩',
      stage: 'guide.write', job: '리뷰를 읽고 가이드로 정리해요',
      body: RAW + 'recorder/raw/head-20260924-134104.png',
      face: { cx: 46, cy: 56, rx: 8, ry: 11 },
    },
  ];
  window.STAGE_CAST = Object.fromEntries(window.CAST.map(c => [c.stage, c.id]));
  window.castById = id => window.CAST.find(c => c.id === id);
})();
