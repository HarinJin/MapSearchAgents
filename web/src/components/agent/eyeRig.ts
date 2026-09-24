// web/wireframes/eye-rig.js를 그대로 옮긴 눈 연출 로직(발주서 5절 agent, 계획서 11-2절).
// 캐릭터 표정은 전부 눈 두 개(SVG 알약)만으로 만든다 — 입·홍조·효과 없음(하린 반려로 확정).
// DOM을 직접 다루는 명령형 코드라 React가 프레임마다 다시 그리지 않는다(rAF 루프 안에서
// setAttribute/style만 갱신). React 쪽 연결은 AgentCharacter.tsx가 useEffect로 감싼다.
import { tokens } from '@/tokens/tokens'

export type EyeRigStateName = 'idle' | 'think' | 'work' | 'pleased' | 'sheepish' | 'skipped'

interface RigTarget {
  look: [number, number]
  squash: number
  tilt: number
  dim: number
  scan: boolean
  float: number
}

// 계획서 11-2절 상태표 그대로: 쉬는 중·생각 중(통역사)·일하는 중·다 됐어요·머쓱·건너뜀.
const STATES: Record<EyeRigStateName, RigTarget> = {
  idle: { look: [0, 0], squash: 1, tilt: 0, dim: 1, scan: false, float: 1 },
  think: { look: [-0.45, -0.75], squash: 1, tilt: -3, dim: 1, scan: false, float: 0.6 },
  work: { look: [0, 0.1], squash: 1, tilt: 0, dim: 1, scan: true, float: 0.4 },
  pleased: { look: [0, -0.25], squash: 0.5, tilt: 0, dim: 1, scan: false, float: 1.6 },
  sheepish: { look: [0.3, 0.55], squash: 0.78, tilt: 6, dim: 1, scan: false, float: 0.3 },
  skipped: { look: [0, 0.3], squash: 0.9, tilt: 0, dim: 0.35, scan: false, float: 0 },
}

export interface EyeRigFace {
  cx: number
  cy: number
  rx: number
  ry: number
}

export interface EyeRigOptions {
  body: string
  face: EyeRigFace
  /** prefers-reduced-motion — 둥실·두리번을 끄고 눈 깜빡임만 남긴다(계획서 3-2절, 발주서 7절 접근성). */
  reducedMotion?: boolean
  /** 발밑 그림자 불투명도(0~1). 검색창에 걸터앉는 자리에서는 0.15로 낮춘다(검수 지시 4번). 기본 1. */
  shadowOpacity?: number
}

export interface FollowPoint {
  x: number
  y: number
}

export interface EyeRigHandle {
  set(name: EyeRigStateName): void
  look(lx: number, ly: number): void
  follow(point: FollowPoint): void
  unfollow(): void
  destroy(): void
}

const SVG_NS = 'http://www.w3.org/2000/svg'
let filterSeq = 0

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string>,
  parent?: Element,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag) as SVGElementTagNameMap[K]
  for (const key in attrs) node.setAttribute(key, attrs[key])
  if (parent) parent.appendChild(node)
  return node
}

// 하린이 eye-rig.js 주석에서 직접 못박은 눈 크기(character.eye.*, tokens.ts 참조). CSS 변수가
// 아니라 tokens.ts를 바로 읽는다 — SVG 좌표 계산에 쓸 숫자가 필요해서 CSS var()로는 못 읽는다.
const EYE_W = parseFloat(String(tokens.character.eye.w.value))
const EYE_H = parseFloat(String(tokens.character.eye.h.value))
const EYE_GAP = parseFloat(String(tokens.character.eye.gap.value))
const BLINK_MS = Number(tokens.character.expression.blinkMs.value)

export function createEyeRig(host: HTMLElement, opts: EyeRigOptions): EyeRigHandle {
  const face = opts.face
  const reducedMotion = Boolean(opts.reducedMotion)
  const eye = { w: EYE_W, h: EYE_H, gap: EYE_GAP }

  if (!host.style.position) host.style.position = 'relative'

  const stage = document.createElement('div')
  stage.style.cssText = 'position:absolute;inset:0;transform-origin:50% 85%;will-change:transform'
  const shadow = document.createElement('div')
  // 그림자는 반투명 채움 토큰을 그대로 쓴다(생 rgba 금지 — check:tokens 참조).
  shadow.style.cssText =
    'position:absolute;left:22%;right:22%;bottom:4%;height:7%;border-radius:50%;background:var(--color-fill-primary)'
  shadow.style.opacity = String(opts.shadowOpacity ?? 1)
  const body = document.createElement('img')
  body.src = opts.body
  body.alt = ''
  body.draggable = false
  body.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;user-select:none'

  const svg = svgEl('svg', {
    viewBox: '0 0 100 100',
    style: 'position:absolute;inset:0;width:100%;height:100%;overflow:visible',
  })
  const fid = 'agent-eye-rough-' + ++filterSeq
  const defs = svgEl('defs', {}, svg)
  const filter = svgEl('filter', { id: fid, x: '-20%', y: '-20%', width: '140%', height: '140%' }, defs)
  svgEl('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.9', numOctaves: '2', seed: String(filterSeq * 7), result: 'n' }, filter)
  svgEl('feDisplacementMap', { in: 'SourceGraphic', in2: 'n', scale: '0.9' }, filter)
  // 머리 그림은 테마와 무관하게 항상 검정 선 + 흰 채움이라, 눈도 라이트/다크에 안 뒤집히는
  // character.eyeColor(다크 오버라이드 없음)를 쓴다 — color-label-primary를 쓰면 다크 모드에서
  // 흰색으로 뒤집혀 흰 머리 위에서 눈이 사라진다(2026-09-25 스토리 확인 중 발견, tokens.ts 참조).
  const eyes = [0, 1].map(() =>
    svgEl('rect', { rx: String(eye.w / 2), ry: String(eye.w / 2), fill: 'var(--character-eye-color)', filter: `url(#${fid})` }, svg),
  )

  host.append(shadow, stage)
  stage.append(body, svg)

  const cur = { lx: 0, ly: 0, squash: 1, tilt: 0, dim: 1 }
  let target: RigTarget = { ...STATES.idle }
  let follow: FollowPoint | null = null
  const t0 = performance.now()
  let nextBlink = t0 + 1500 + Math.random() * 2500
  let blinkUntil = 0
  let alive = true
  let rafHandle = 0

  function lookFromPoint(): [number, number] {
    const r = host.getBoundingClientRect()
    const dx = (follow!.x - (r.left + r.width / 2)) / (r.width * 1.6)
    const dy = (follow!.y - (r.top + r.height / 2)) / (r.height * 1.6)
    const clamp = (v: number) => Math.max(-1, Math.min(1, v))
    return [clamp(dx), clamp(dy)]
  }

  function frame(now: number) {
    if (!alive) return
    const t = (now - t0) / 1000
    let [tx, ty] = follow ? lookFromPoint() : target.look
    if (target.scan && !follow && !reducedMotion) tx = Math.sin(t * 3.2) * 0.85
    // 대각선으로 볼 때 둥근 얼굴 범위를 벗어나지 않게 한다(계획서 11-2-3절 눈 로직 수정 사항).
    const reach = Math.hypot(tx, ty)
    if (reach > 1) {
      tx /= reach
      ty /= reach
    }
    const k = reducedMotion ? 1 : 0.14
    cur.lx += (tx - cur.lx) * k
    cur.ly += (ty - cur.ly) * k
    cur.squash += (target.squash - cur.squash) * (reducedMotion ? 1 : 0.18)
    cur.tilt += (target.tilt - cur.tilt) * (reducedMotion ? 1 : 0.1)
    cur.dim += (target.dim - cur.dim) * (reducedMotion ? 1 : 0.1)

    if (now > nextBlink && target.dim === 1) {
      blinkUntil = now + BLINK_MS
      nextBlink = now + 2200 + Math.random() * 3200
    }
    const blink = now < blinkUntil ? 0.08 : 1

    const ax = Math.abs(cur.lx)
    const ay = Math.abs(cur.ly)
    const fx = 1 - 0.38 * ax * ax
    const fy = 1 - 0.22 * ay * ay
    const cx = face.cx + cur.lx * face.rx
    const cy = face.cy + cur.ly * face.ry
    const gap = eye.gap * (1 - 0.3 * ax)
    const w = eye.w * fx
    const h = eye.h * fy * cur.squash * blink

    eyes.forEach((e, i) => {
      const side = i === 0 ? -1 : 1
      const far = side === Math.sign(cur.lx) ? 1 - 0.12 * ax : 1
      const ew = w * far
      const eh = h * far
      e.setAttribute('x', (cx + (side * gap) / 2 - ew / 2).toFixed(2))
      e.setAttribute('y', (cy - eh / 2 - (1 - cur.squash) * 2).toFixed(2))
      e.setAttribute('width', ew.toFixed(2))
      e.setAttribute('height', Math.max(0.8, eh).toFixed(2))
      const r = Math.min(ew, eh) / 2
      e.setAttribute('rx', String(r))
      e.setAttribute('ry', String(r))
    })

    if (reducedMotion) {
      stage.style.transform = ''
      shadow.style.transform = ''
    } else {
      const bob = Math.sin(t * 2.1) * 1.2 * target.float
      stage.style.transform = `translate(${(-cur.lx * 1.5).toFixed(2)}%, ${bob.toFixed(2)}%) rotate(${(cur.tilt + cur.lx * 3).toFixed(2)}deg) scale(${(1 + (1 - cur.squash) * 0.04).toFixed(3)}, ${(1 - (1 - cur.squash) * 0.03).toFixed(3)})`
      shadow.style.transform = `translateX(${(cur.lx * 4).toFixed(1)}%) scaleX(${(1 - bob / 30).toFixed(3)})`
    }
    host.style.opacity = cur.dim.toFixed(3)
    rafHandle = requestAnimationFrame(frame)
  }
  rafHandle = requestAnimationFrame(frame)

  return {
    set(name) {
      target = { ...STATES[name] }
      follow = null
      if (name === 'pleased') blinkUntil = 0
    },
    look(lx, ly) {
      target = { ...target, look: [lx, ly], scan: false }
      follow = null
    },
    follow(point) {
      follow = point
    },
    unfollow() {
      follow = null
    },
    destroy() {
      alive = false
      cancelAnimationFrame(rafHandle)
      shadow.remove()
      stage.remove()
      host.style.opacity = ''
    },
  }
}
