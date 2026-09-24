import * as React from 'react'

// HistoryPanel·AnswerSheet가 같이 쓰는 반응형 훅 — 넓은 화면은 Sheet(옆 패널), 좁은 화면은
// Drawer(아래 시트)로 바꿔 끼우기 위해 실제 창 폭을 안다(store 접근이 아니라 화면 렌더링 세부동작).
export function useIsNarrow(breakpointPx = 768): boolean {
  const [narrow, setNarrow] = React.useState(() =>
    typeof window === 'undefined' ? false : window.innerWidth < breakpointPx,
  )
  React.useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpointPx - 1}px)`)
    const onChange = () => setNarrow(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [breakpointPx])
  return narrow
}
