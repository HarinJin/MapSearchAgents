// window.onerror/unhandledrejection을 담아 두는 아주 작은 store. main.tsx가
// installGlobalErrorCapture()로 여기 적재하고, MapScreen(화면 조립)이 구독해 ShellNotice로
// 보여주고 self-check 보고에 함께 실어 보낸다(README 7절 "오류 포착").
import { create } from 'zustand'

import type { CapturedError } from './errorCapture'

interface ErrorLogState {
  errors: CapturedError[]
  addError: (error: CapturedError) => void
  clear: () => void
}

const MAX_KEPT = 20

export const useErrorLogStore = create<ErrorLogState>((set) => ({
  errors: [],
  addError: (error) =>
    set((s) => ({ errors: [...s.errors, error].slice(-MAX_KEPT) })),
  clear: () => set({ errors: [] }),
}))
