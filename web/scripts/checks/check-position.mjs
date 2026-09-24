#!/usr/bin/env node
// 상대좌표 위반 검사 (수정 발주 2단계 "보통" 8-b). docs/frontend-build-spec.md 5절은 화면
// 배치를 슬롯(ShellOverlayFrame·ShellSheet)과 지도 좌표 부품(map-layer/*, MapLibre가 실좌표를
// 화면 픽셀로 계산해 붙인다)에만 맡기고, 그 밖에서는 화면이든 부품이든 fixed/absolute + 생
// 픽셀 좌표로 스스로 배치를 계산하지 않아야 한다는 원칙을 코드로 지킨다.
//
// 실제 있었던 위반(검수 지적 2026-09-25 6번): MapScreen.tsx가 가이드 진행 알림·목 모드 표시를
// `fixed bottom-[calc(...+64px)]`/`fixed bottom-2 left-2`로 화면 위에 직접 띄웠다 — 카드 밑
// ControlSlot 안(정상 흐름)으로 옮겨 고쳤다. 이 검사는 같은 종류의 회귀를 잡는다.
//
// 잡는 것:
//   (a) `fixed` + 생 px 좌표(Tailwind 임의값 top/right/bottom/left-[Npx] 또는 spacing 스케일
//       숫자 클래스, 퍼센트(%)·inset-0류는 제외) — 허용 목록(SLOT_ALLOWLIST) 밖이면 실패.
//   (b) src/screens/** 안의 `absolute` + 생 px 좌표 — 화면은 슬롯 props로만 배치를 받아야
//       하므로 실패. src/components/** 안의 같은 패턴은 "부품 안 장식용"일 수 있어 경고만
//       (발주서 말대로 나중에 대장 비고로 개별 허용하기 전까지는 경고에 머문다).
//   (c) style={{ position: 'fixed' | 'absolute', top/left/right/bottom: <숫자> }} 형태.
//
// 봐주는 것: *.stories.tsx, SLOT_ALLOWLIST(아래).
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const WEB_ROOT = path.resolve(__dirname, '../..')
const SCAN_ROOTS = ['src/components', 'src/screens']

// 슬롯 부품 — 화면 전체 격자·시트 틀을 스스로 세우는 게 일이라 fixed+좌표가 정상이다.
// 대장(registry.ts)에 "비고"로 이 허용을 표시하는 일은 2단계(부품공 registry 담당)로 미룬다 —
// 이번 라운드는 web/src/lib·screens·scripts/checks만 고칠 수 있어 정적 목록으로 둔다.
const SLOT_ALLOWLIST = [
  'web/src/components/shell/ShellOverlayFrame.tsx',
  'web/src/components/shell/ShellNotice.tsx',
  // shadcn 원본(foundation) — 모달·시트의 화면 중앙/전체 오버레이는 fixed가 정상 용법이다.
  'web/src/components/foundation/dialog.tsx',
  'web/src/components/foundation/sheet.tsx',
  'web/src/components/foundation/drawer.tsx',
  // MapLibre가 실좌표를 프로젝션해 direct DOM에 붙이는 마커류 — absolute는 라이브러리 몫이다.
  'web/src/components/map-layer/MapStage.tsx',
  'web/src/components/map-layer/MapLayerPlaceMarker.tsx',
  'web/src/components/map-layer/MapLayerClusterMarker.tsx',
]

const PIXEL_BRACKET_RE = /-\[(-?\d+(?:\.\d+)?)(px)\]/ // top-[64px], left-[-8px] 등
const SPACING_SCALE_RE = /^(top|right|bottom|left)-(\d+(\.\d+)?|px)$/ // top-4, left-2.5, top-px
const STYLE_POS_RE = /position\s*:\s*['"](fixed|absolute)['"]/g

async function walk(dir, out = []) {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) await walk(full, out)
    else if (/\.tsx?$/.test(entry.name)) out.push(full)
  }
  return out
}

function lineOf(text, index) {
  return text.slice(0, index).split('\n').length
}

/** className 문자열(템플릿 리터럴 포함) 후보를 뽑아 그 안에서 fixed/absolute + 좌표 클래스를 찾는다. */
function findClassViolations(text) {
  const findings = []
  // className="..." / className={cn(...)} 안의 문자열 리터럴을 전부 훑는다 — cn()/cx() 호출의
  // 정확한 인자 경계까지 파싱하지 않고, 문자열 리터럴 단위로 클래스 토큰을 스캔한다(check-tokens.mjs와
  // 같은 실용적 타협).
  const STRING_LITERAL_RE = /(['"`])((?:\\.|(?!\1)[^\\])*)\1/g
  let m
  while ((m = STRING_LITERAL_RE.exec(text))) {
    const literal = m[2]
    if (!/\bfixed\b|\babsolute\b/.test(literal)) continue
    const classes = literal.split(/\s+/)
    const hasFixed = classes.includes('fixed')
    const hasAbsolute = classes.includes('absolute')
    if (!hasFixed && !hasAbsolute) continue

    for (const cls of classes) {
      const bracketMatch = cls.match(PIXEL_BRACKET_RE)
      const isCoordClass = /^(top|right|bottom|left)-/.test(cls)
      if (isCoordClass && bracketMatch) {
        findings.push({ index: m.index, kind: hasFixed ? 'fixed' : 'absolute', snippet: cls })
      } else if (isCoordClass && SPACING_SCALE_RE.test(cls)) {
        findings.push({ index: m.index, kind: hasFixed ? 'fixed' : 'absolute', snippet: cls })
      }
    }
  }
  return findings
}

function findStyleViolations(text) {
  const findings = []
  STYLE_POS_RE.lastIndex = 0
  let m
  while ((m = STYLE_POS_RE.exec(text))) {
    // position 선언 뒤 200자 안에서 top/left/right/bottom: 숫자 가 있으면 픽셀 좌표를 준 것으로 본다.
    const windowText = text.slice(m.index, m.index + 200)
    const coordMatch = windowText.match(/(top|right|bottom|left)\s*:\s*(-?\d+(?:\.\d+)?)/)
    if (coordMatch) findings.push({ index: m.index, kind: m[1], snippet: `style position:${m[1]} + ${coordMatch[0]}` })
  }
  return findings
}

async function main() {
  let files = []
  for (const rel of SCAN_ROOTS) files = files.concat(await walk(path.join(WEB_ROOT, rel)))

  let failCount = 0
  let warnCount = 0

  for (const abs of files) {
    const rel = 'web/' + path.relative(WEB_ROOT, abs)
    if (rel.endsWith('.stories.tsx')) continue
    if (SLOT_ALLOWLIST.includes(rel)) continue

    const text = await readFile(abs, 'utf8')
    const isScreen = rel.includes('/src/screens/')
    const classFindings = findClassViolations(text)
    const styleFindings = findStyleViolations(text)

    for (const f of [...classFindings, ...styleFindings]) {
      const line = lineOf(text, f.index)
      // fixed는 항상 실패(허용 목록 밖이면 화면 전체를 잡아먹는 배치라 봐줄 이유가 없다).
      // absolute는 화면(screens/**)에서는 실패, 부품(components/**) 안에서는 장식용일 수
      // 있어 경고(발주서 지시 — 대장 비고로 개별 허용이 생기기 전까지).
      if (f.kind === 'fixed' || isScreen) {
        console.error(`  실패 ${rel}:${line}  ${f.kind} + 좌표  →  ${f.snippet}`)
        failCount++
      } else {
        console.warn(`  경고(부품 안 장식용일 수 있음) ${rel}:${line}  ${f.kind} + 좌표  →  ${f.snippet}`)
        warnCount++
      }
    }
  }

  console.log(`\n[check:position] 검사한 파일 ${files.length}개, 실패 ${failCount}건, 경고 ${warnCount}건`)
  if (failCount > 0) process.exit(1)
  process.exit(0)
}

main().catch((err) => {
  console.error('[check:position] 검사 실패:', err)
  process.exit(1)
})
