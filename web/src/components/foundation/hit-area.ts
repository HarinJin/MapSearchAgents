// 44px 최소 터치 영역(HIG hitMin) 공용 유틸 — 검수 지적(2026-09-25) 9번 항목.
// 보이는 크기는 그대로 두고, 투명 눌림 영역(::before)만 hit-min(44px)으로 넓힌다.
//
// 사용법: 클릭 가능한 요소에 `relative`와 이 클래스를 같이 넣는다.
//   <button className={cn('relative', HIT_AREA_BEFORE)}>...작은 칩·아이콘...</button>
// before가 부모 자신의 크기와 무관하게 항상 부모 가운데에 44×44로 뜬다
// (inset 50% + 고정 size + -50% translate로 중심을 맞추는 방식이라, 부모가 25px든 38px든
// 계산 없이 그대로 쓸 수 있다). B·C 폴더의 부품도 이 상수를 그대로 가져다 쓰면 된다.
export const HIT_AREA_BEFORE =
  "before:absolute before:left-1/2 before:top-1/2 before:size-[var(--size-hit-min)] before:-translate-x-1/2 before:-translate-y-1/2 before:content-['']"
