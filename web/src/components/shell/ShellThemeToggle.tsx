// 밝게/어둡게 전환 버튼(하린 지시 2026-09-27: "밝은 톤도 보고 싶다, 모드 전환 버튼"). 처음에는
// 기기 설정(prefers-color-scheme)을 따르고, 누르면 html에 data-theme="light|dark"를 붙여 그쪽으로
// 고정한다. 색은 tokens.css의 [data-theme] 선택자가, 지도 색은 MapStage가 data-theme 변화를
// 스스로 감지해 바꾼다 — 이 버튼은 속성 하나만 바꾼다.
// 고른 값은 이 브라우저에만 기억한다(localStorage, 막혀 있으면 기억만 못 하고 전환은 된다).
// 새로고침 때 깜빡이지 않도록 index.html의 짧은 스크립트가 같은 키를 먼저 읽어 붙인다.
import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'

import { cn } from '@/lib/utils'

export type ShellTheme = 'light' | 'dark'

/** index.html의 초기화 스크립트와 같은 키. */
export const THEME_STORAGE_KEY = 'map-search-theme'

function currentTheme(): ShellTheme {
  if (typeof document === 'undefined') return 'light'
  const attr = document.documentElement.dataset.theme
  if (attr === 'light' || attr === 'dark') return attr
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export interface ShellThemeToggleProps {
  className?: string
}

export function ShellThemeToggle({ className }: ShellThemeToggleProps) {
  const [theme, setTheme] = useState<ShellTheme>(currentTheme)

  // 고정하기 전에는 기기 설정이 바뀌면 아이콘도 따라 바꾼다.
  useEffect(() => {
    const mql = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!mql) return
    const onChange = () => setTheme(currentTheme())
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])

  const toggle = () => {
    const next: ShellTheme = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // 저장이 막힌 브라우저(사생활 보호 창 등) — 전환은 됐고 다음 방문에 기억만 못 한다.
    }
    setTheme(next)
  }

  const label = theme === 'dark' ? '밝게 보기' : '어둡게 보기'
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={cn(
        // ShellOverlayFrame이 조상에 pointer-events:none을 두므로 뿌리에서 다시 켠다.
        'pointer-events-auto grid place-items-center rounded-[var(--radius-button)] border border-[var(--material-regular-border)] bg-[var(--material-regular-background)] text-[var(--color-label-primary)] shadow-[var(--shadow-elevation1)] backdrop-blur-[var(--material-regular-blur)] transition-transform active:scale-95',
        className,
      )}
      style={{ width: 'var(--size-hit-min)', height: 'var(--size-hit-min)' }}
    >
      {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
    </button>
  )
}
