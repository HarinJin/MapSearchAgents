// 오류 포착 (README 7절 5행): window.onerror·unhandledrejection을 잡되, 흐름을
// 막지 않는 알림(ShellNotice, 2차 조립)만 띄우고 보고는 reportClient로 보낸다.

export interface CapturedError {
  message: string
  source?: string
  stack?: string
}

export type ErrorCaptureCallback = (error: CapturedError) => void

/** 앱 부트스트랩에서 한 번 부른다. 반환값을 호출하면 리스너를 뗀다(테스트·언마운트용). */
export function installGlobalErrorCapture(onError: ErrorCaptureCallback): () => void {
  const handleError = (event: ErrorEvent) => {
    onError({ message: event.message, source: event.filename, stack: event.error instanceof Error ? event.error.stack : undefined })
  }
  const handleRejection = (event: PromiseRejectionEvent) => {
    const reason = event.reason as unknown
    onError({
      message: reason instanceof Error ? reason.message : String(reason),
      stack: reason instanceof Error ? reason.stack : undefined,
    })
  }

  window.addEventListener('error', handleError)
  window.addEventListener('unhandledrejection', handleRejection)

  return () => {
    window.removeEventListener('error', handleError)
    window.removeEventListener('unhandledrejection', handleRejection)
  }
}
