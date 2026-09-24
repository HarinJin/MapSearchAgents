// 임시 화면. 실제 배치(ShellOverlayFrame, MapStage 등)는 fe-assembler가 채운다.
export function MapScreen() {
  return (
    <div className="flex h-dvh w-dvw items-center justify-center bg-background text-foreground">
      <p className="text-lg">지도에 묻기</p>
    </div>
  )
}
