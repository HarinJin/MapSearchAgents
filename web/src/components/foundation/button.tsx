import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

// 애플 토큰 입힘(발주서 5절 foundation): 버튼 3종(채움·유리·텍스트) + 최소 터치 44px(HIG hitMin) +
// 둥근 모서리(rounded-sm = --radius-button, tokens.ts의 radius.button/field = 12px와 같은 값으로
// globals.css @theme가 이미 매핑해 둠). 지도 위 아이콘 버튼(ControlSlot 등)은 variant="glass"를 쓴다.
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-sm text-sm font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow,transform] duration-[var(--motion-duration-short)] ease-standard outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        /** 채움 — 시스템 파랑. 1차 행동(보내기 등)에만 쓴다(W17 단일 1차 행동). */
        default: "bg-primary text-primary-foreground shadow-elevation1 hover:bg-primary/90",
        /** 유리 — 지도 위 떠 있는 아이콘 버튼(ControlSlot, 🕘 등). material.regular 재질. */
        glass:
          "border border-[var(--material-regular-border)] bg-[var(--material-regular-background)] text-foreground shadow-elevation1 backdrop-blur-[var(--material-regular-blur)] hover:bg-[var(--material-thick-background)]",
        /** 텍스트 — 밑줄 없는 링크형 2차 행동("다시 고르기", "전체 카드로" 등). system.blue를
         * 글자로 쓰면 흰 배경 4.02:1로 AA(4.5) 미달이라(검수 지적 2026-09-25 10번) text.link를 쓴다. */
        text: "text-text-link hover:bg-fill-tertiary",
        destructive:
          "bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:bg-destructive/60 dark:focus-visible:ring-destructive/40",
        outline:
          "border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost:
          "hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50",
        link: "text-text-link underline-offset-4 hover:underline",
      },
      size: {
        /** 최소 터치 44px(HIG hitMin) 보장. */
        default: "h-11 px-5 py-2 has-[>svg]:px-4",
        xs: "h-6 gap-1 rounded-sm px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-9 gap-1.5 px-3 has-[>svg]:px-2.5",
        lg: "h-12 px-6 has-[>svg]:px-5",
        /** 44×44 — 지도 조작·아이콘 버튼 기본. */
        icon: "size-11",
        "icon-xs": "size-6 rounded-sm [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-9",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
