import * as React from "react"
import { cn } from "@/lib/utils"

// 애플 토큰 입힘(발주서 5절 foundation): 글자 16px 이상 고정(iOS 사파리가 포커스 시 확대하지
// 않게 하는 최소값, tokens.ts type.inputMinSize) — 데스크톱에서도 줄이지 않는다(md:text-sm 제거).
// 높이 44px(HIG hitMin), 모서리 rounded-sm(= radius.field 12px).
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full min-w-0 rounded-sm border border-input bg-transparent px-3 py-1 text-[length:var(--type-input-min-size)] shadow-xs transition-[color,box-shadow] outline-none selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30",
        "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
        "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  )
}

export { Input }
