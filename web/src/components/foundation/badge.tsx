import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

// 애플 토큰 입힘(발주서 5절 foundation). chip(칩) 반경은 rounded-full(≈radius.chip 999px).
// condition-* 4종은 AnswerConditionBadge(충족/부분/확인 필요/불충족, tokens.ts color.condition)가 쓴다.
const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a&]:hover:bg-primary/90",
        secondary:
          "bg-secondary text-secondary-foreground [a&]:hover:bg-secondary/90",
        destructive:
          "bg-destructive text-white focus-visible:ring-destructive/20 dark:bg-destructive/60 dark:focus-visible:ring-destructive/40 [a&]:hover:bg-destructive/90",
        outline:
          "border-border text-foreground [a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
        ghost: "[a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
        link: "text-text-link underline-offset-4 [a&]:hover:underline",
        /** 지도 위 유리 칩(에코 칩·이해 줄 등). */
        glass:
          "border-[var(--material-regular-border)] bg-[var(--material-regular-background)] text-foreground backdrop-blur-[var(--material-regular-blur)]",
        /** 조건 충족 — tokens.ts color.condition.met */
        "condition-met": "border-condition-met-border bg-condition-met-bg text-condition-met-text",
        /** 조건 부분 충족 — color.condition.partial */
        "condition-partial": "border-condition-partial-border bg-condition-partial-bg text-condition-partial-text",
        /** 조건 확인 필요 — color.condition.unknown */
        "condition-unknown": "border-condition-unknown-border bg-condition-unknown-bg text-condition-unknown-text",
        /** 조건 불충족 — color.condition.unmet */
        "condition-unmet": "border-condition-unmet-border bg-condition-unmet-bg text-condition-unmet-text",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
