import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { installGlobalErrorCapture, useErrorLogStore } from '@/lib/self-check'

import App from './App.tsx'
import './styles/globals.css'

// 발주서 7절 "오류 포착" — window.onerror/unhandledrejection을 여기서 한 번만 걸어 둔다.
// 화면(MapScreen)은 useErrorLogStore를 구독해 ShellNotice로 보여주고 report로 보낸다.
installGlobalErrorCapture((error) => useErrorLogStore.getState().addError(error))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
