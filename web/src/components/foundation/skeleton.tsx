import { cn } from "@/lib/utils"

// ShellSkeleton(카드·줄 모양 뼈대, 발주서 5절 shell)의 기본 재료. bg-accent는 이미
// color.fill.tertiary(tokens.ts)에 연결돼 있다(globals.css shadcnMappings).
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-sm bg-accent", className)}
      {...props}
    />
  )
}

export { Skeleton }
