// 글자로 쓰는 시스템·카테고리 색은 라이트 배경에서 WCAG AA(4.5:1) 미달인 것이 있다(감독 수정 발주
// 10번). tokens.ts 원본 색은 배지 배경·아이콘·테두리에는 그대로 쓰고, "글자"로 쓸 때만 이 함수로
// label-primary(라이트=검정, 다크=흰색) 쪽으로 살짝 섞어 진하게 만든다. 다크 모드에서는 이미 밝은
// 다크 전용 값이라 흰쪽으로 섞여도 대비가 줄지 않는다(오히려 더 밝아져 안전) — 그래서 라이트/다크를
// 나눠 계산할 필요 없이 label-primary 한 토큰만 참조하면 두 모드 다 안전하다.
// 비율은 node로 실측한 값(각 색의 실제 hex, 흰 배경 기준 대비 4.5:1을 넘는 최소 비율 + 여유):
// blue 15% · red 15% · green 40% · orange 40% · restaurant 15% · cafe 35% · attraction 30% ·
// culture 15% · lodging 40% · default 35%.

function readableText(colorVar: string, mixPercent: number): string {
  return `color-mix(in srgb, ${colorVar} ${100 - mixPercent}%, var(--color-label-primary) ${mixPercent}%)`
}

export const readableColor = {
  systemBlue: readableText('var(--color-system-blue)', 15),
  systemRed: readableText('var(--color-system-red)', 15),
  systemGreen: readableText('var(--color-system-green)', 40),
  systemOrange: readableText('var(--color-system-orange)', 40),
  categoryRestaurant: readableText('var(--color-category-restaurant)', 15),
  categoryCafe: readableText('var(--color-category-cafe)', 35),
  categoryAttraction: readableText('var(--color-category-attraction)', 30),
  categoryCulture: readableText('var(--color-category-culture)', 15),
  categoryLodging: readableText('var(--color-category-lodging)', 40),
  categoryDefault: readableText('var(--color-category-default)', 35),
}
