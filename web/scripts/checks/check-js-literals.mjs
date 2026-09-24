#!/usr/bin/env node
// check:tokens 보강 (수정 발주 2단계 "보통" 8-a). check-tokens.mjs는 px/ms "단위가 붙은" 생
// 리터럴(예: 300ms, 64px)만 잡는다 — 검수관이 놓친 사각지대는 단위 없는 JS 숫자를 그대로
// duration/delay로 쓰는 자리(예: MapStage의 `duration: 900`, easeTo({ duration: 600 }),
// setTimeout(fn, 900))와, Tailwind 임의값 대괄호 안에서 calc()처럼 var(--토큰)과 생 px/ms가
// 섞여 check-tokens의 "대괄호 전체가 리터럴 하나뿐" 정규식을 피해가는 자리
// (예: bottom-[calc(var(--space-float-inset)+64px)])다. 이 두 가지를 이 스크립트가 잡는다.
//
// 대상: check-tokens.mjs와 같은 범위(src/components/**, src/screens/**의 .tsx/.ts), .stories.tsx 제외.
// 정말 상수인 값(디자인 duration이 아니라 폴링 주기 같은 것)은 그 줄 끝이나 바로 위 줄에
// `js-literals-ignore: <이유>` 주석을 남기면 건너뛴다 — 파일 줄 번호로 적는 예외 목록은 위쪽
// 코드가 조금만 바뀌어도 줄이 밀려 엉뚱한 곳을 가리키게 되므로(실제 겪은 문제) 쓰지 않는다.
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const WEB_ROOT = path.resolve(__dirname, '../..')
const SCAN_ROOTS = ['src/components', 'src/screens']

// (a) duration/delay 계열 키에 단위 없는 숫자를 바로 준 자리.
//     `duration: 900`, `delay:120`, `duration={900}` 모두 잡는다. `duration: '300ms'`처럼
//     문자열(단위 포함)은 이미 스스로를 설명하고 있어 대상에서 뺀다(따옴표로 시작하면 skip).
const JS_DURATION_RE = /\b(duration|delay|debounce|throttle)\s*[:=]\s*\{?\s*(-?\d+(?:\.\d+)?)\s*\}?(?=\s*[,}\)\n;])/g
// (b) setTimeout/setInterval의 두 번째 인자로 준 생 숫자.
const TIMER_RE = /\bset(?:Timeout|Interval)\(\s*[^,]+,\s*(-?\d+(?:\.\d+)?)\s*[,)]/g
// (c) Tailwind 임의값 대괄호 안에서 var(...)과 생 px/ms가 섞인 calc류 표현.
const BRACKET_RE = /-\[([^\]]+)\]/g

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

/** 줄 번호 대신 코드 자체에 적은 마커로 찾는다 — 파일이 편집돼도 안 어긋난다. */
function isIgnoredByComment(lines, lineNumber) {
  const thisLine = lines[lineNumber - 1] ?? ''
  const prevLine = lines[lineNumber - 2] ?? ''
  return /js-literals-ignore/.test(thisLine) || /js-literals-ignore/.test(prevLine)
}

function findDurationLiterals(text) {
  const findings = []
  JS_DURATION_RE.lastIndex = 0
  let m
  while ((m = JS_DURATION_RE.exec(text))) {
    // 매치 앞이 따옴표(문자열 값)면 건너뛴다 — 예: className="duration-300"의 부분 매치 방지.
    const before = text.slice(Math.max(0, m.index - 1), m.index)
    if (before === '"' || before === "'" || before === '`') continue
    // 0은 check-tokens.mjs와 같은 이유로 봐준다 — "끄기/즉시" 값이라 토큰이 필요 없다.
    if (Number(m[2]) === 0) continue
    findings.push({ index: m.index, kind: `${m[1]} 생 숫자`, snippet: m[0].trim() })
  }
  TIMER_RE.lastIndex = 0
  while ((m = TIMER_RE.exec(text))) {
    findings.push({ index: m.index, kind: 'setTimeout/setInterval 생 숫자', snippet: m[0].trim() })
  }
  return findings
}

function findMixedCalcBrackets(text) {
  const findings = []
  BRACKET_RE.lastIndex = 0
  let m
  while ((m = BRACKET_RE.exec(text))) {
    const content = m[1]
    const hasVar = content.includes('var(')
    const rawPxMs = content.match(/(?<![\w-])\d+(?:\.\d+)?(px|ms)\b/)
    // var(--토큰)과 생 px/ms가 한 대괄호 안에 같이 있으면(calc(var(--x)+64px) 같은 자리) —
    // check-tokens.mjs의 "대괄호 전체가 리터럴 하나뿐" 정규식은 이 자리를 못 잡는다.
    if (hasVar && rawPxMs) {
      findings.push({ index: m.index, kind: 'calc 안에 섞인 생 px/ms', snippet: `-[${content}]`.slice(0, 70) })
    }
  }
  return findings
}

async function main() {
  let files = []
  for (const rel of SCAN_ROOTS) files = files.concat(await walk(path.join(WEB_ROOT, rel)))

  let failCount = 0

  for (const abs of files) {
    const rel = 'web/' + path.relative(WEB_ROOT, abs)
    if (rel.endsWith('.stories.tsx')) continue

    const text = await readFile(abs, 'utf8')
    const lines = text.split('\n')
    const findings = [...findDurationLiterals(text), ...findMixedCalcBrackets(text)]

    for (const f of findings) {
      const line = lineOf(text, f.index)
      if (isIgnoredByComment(lines, line)) {
        console.log(`[check:js-literals] 건너뜀(js-literals-ignore 주석): ${rel}:${line}`)
        continue
      }
      console.error(`  실패 ${rel}:${line}  ${f.kind}  →  ${f.snippet}`)
      failCount++
    }
  }

  console.log(`\n[check:js-literals] 검사한 파일 ${files.length}개, 실패 ${failCount}건`)
  if (failCount > 0) process.exit(1)
  process.exit(0)
}

main().catch((err) => {
  console.error('[check:js-literals] 검사 실패:', err)
  process.exit(1)
})
