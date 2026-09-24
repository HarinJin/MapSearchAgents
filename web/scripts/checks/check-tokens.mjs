#!/usr/bin/env node
// 부품 코드에 토큰이 아닌 생 색(hex/rgb/hsl)·px·ms 값이 직접 쓰였는지 정적 검사.
// docs/frontend-build-spec.md 7절 3번(공통 규칙). 대상: src/components/**, src/screens/** 의 .tsx/.ts/.css.
//
// 잡는 것:
//   (a) hex / rgb() / rgba() / hsl() / hsla() 색 리터럴
//   (b) Tailwind 임의값 대괄호 안의 px·ms·색 리터럴 (예: w-[320px], duration-[300ms], bg-[#fff])
//       — var(--토큰)을 참조하는 대괄호(예: w-[var(--size-card-w)])는 토큰을 쓰는 정상적인 방법이라 통과.
//   (c) style={{ ... }} 객체 안의 px·ms 숫자 리터럴
// 봐주는 것: 0(단위 유무 상관없이), 1px 헤어라인(경고만, 나중에 hairline 토큰이 생기면 그걸 쓰라고 안내),
//           *.stories.tsx(스토리는 검사 안 함), src/components/foundation/**(shadcn 원본, 경고만).
// --strict 옵션일 때만 "정의만 되고 안 쓰이는 토큰"을 실패로 잡는다(기본은 경고).
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadTokensModule } from './_token-loader.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const WEB_ROOT = path.resolve(__dirname, '../..')
const SCAN_ROOTS = ['src/components', 'src/screens']
const STRICT = process.argv.includes('--strict')

const HEX_RE = /#[0-9a-fA-F]{3}\b|#[0-9a-fA-F]{4}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{8}\b/g
const RGB_HSL_RE = /\b(rgb|rgba|hsl|hsla)\(\s*[\d.%\s,/-]+\)/g
const BRACKET_RE = /-\[(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|hsla?\([^)]*\)|-?\d+(?:\.\d+)?(?:px|ms))\]/g
const STYLE_BLOCK_RE = /style=\{\{/g
const PX_MS_LITERAL_RE = /(-?\d+(?:\.\d+)?)(px|ms)\b/g

async function walk(dir, out = []) {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      await walk(full, out)
    } else if (/\.(tsx?|css)$/.test(entry.name)) {
      out.push(full)
    }
  }
  return out
}

function lineOf(text, index) {
  return text.slice(0, index).split('\n').length
}

function extractStyleBlocks(text) {
  const blocks = []
  let m
  STYLE_BLOCK_RE.lastIndex = 0
  while ((m = STYLE_BLOCK_RE.exec(text))) {
    const start = m.index + m[0].length - 1 // '{' 두 번째 것 위치
    let depth = 1
    let i = start + 1
    while (i < text.length && depth > 0) {
      if (text[i] === '{') depth++
      else if (text[i] === '}') depth--
      i++
    }
    blocks.push({ start, end: i, text: text.slice(start, i) })
  }
  return blocks
}

function insideAny(index, ranges) {
  return ranges.some((r) => index >= r.start && index < r.end)
}

async function checkFile(absPath, relForReport, isFoundation) {
  const text = await readFile(absPath, 'utf8')
  const findings = []
  const isCss = absPath.endsWith('.css')
  const styleBlocks = isCss ? [] : extractStyleBlocks(text)

  const pushFinding = (index, kind, snippet) => {
    findings.push({ line: lineOf(text, index), kind, snippet: snippet.trim().slice(0, 60) })
  }

  // (a) hex 색
  let m
  HEX_RE.lastIndex = 0
  while ((m = HEX_RE.exec(text))) pushFinding(m.index, '생 색(hex)', m[0])

  RGB_HSL_RE.lastIndex = 0
  while ((m = RGB_HSL_RE.exec(text))) pushFinding(m.index, '생 색(rgb/hsl)', m[0])

  // (b) Tailwind 임의값 대괄호
  if (!isCss) {
    BRACKET_RE.lastIndex = 0
    while ((m = BRACKET_RE.exec(text))) pushFinding(m.index, 'Tailwind 임의값', m[0])
  }

  // (c) style 객체 안 px/ms, css 파일의 px/ms
  const scanRanges = isCss ? [{ start: 0, end: text.length }] : styleBlocks
  for (const range of scanRanges) {
    const slice = isCss ? text : range.text
    const base = isCss ? 0 : range.start
    PX_MS_LITERAL_RE.lastIndex = 0
    while ((m = PX_MS_LITERAL_RE.exec(slice))) {
      const num = parseFloat(m[1])
      const unit = m[2]
      const absIndex = base + m.index
      if (num === 0) continue // 0은 단위가 있어도 무해
      if (num === 1 && unit === 'px') {
        findings.push({ line: lineOf(text, absIndex), kind: '1px 헤어라인(경고만)', snippet: m[0], soft: true })
        continue
      }
      pushFinding(absIndex, isCss ? '생 px/ms(css)' : '생 px/ms(style 객체)', m[0])
    }
  }

  const hard = findings.filter((f) => !f.soft)
  const soft = findings.filter((f) => f.soft)
  return { relForReport, hard, soft, isFoundation }
}

async function loadExceptions() {
  try {
    const raw = await readFile(path.join(__dirname, 'token-exceptions.json'), 'utf8')
    const json = JSON.parse(raw)
    return new Set((json.exceptions ?? []).map((e) => e.file))
  } catch {
    return new Set()
  }
}

async function checkUnusedTokens() {
  const { flattenAll, tokens } = await loadTokensModule()
  const flat = flattenAll(tokens).filter((t) => !t.isSpring)
  const generatedCss = path.join(WEB_ROOT, 'src/styles/tokens.css') // 정의 그 자체라 "쓰임"으로 안 친다
  const srcFiles = (await walk(path.join(WEB_ROOT, 'src'))).filter((f) => f !== generatedCss)
  let allSrcText = ''
  for (const f of srcFiles) allSrcText += (await readFile(f, 'utf8')) + '\n'

  const unused = flat.filter((t) => !allSrcText.includes(t.cssVar))
  return unused
}

async function main() {
  const exceptions = await loadExceptions()
  let files = []
  for (const rel of SCAN_ROOTS) {
    files = files.concat(await walk(path.join(WEB_ROOT, rel)))
  }

  let failCount = 0
  let warnCount = 0

  for (const abs of files) {
    const rel = 'web/' + path.relative(WEB_ROOT, abs)
    if (rel.endsWith('.stories.tsx')) continue
    if (exceptions.has(rel)) {
      console.log(`[check:tokens] 건너뜀(예외 목록): ${rel}`)
      continue
    }
    const isFoundation = rel.includes('/components/foundation/')
    const { hard, soft } = await checkFile(abs, rel, isFoundation)

    for (const f of soft) {
      console.warn(`  경고 ${rel}:${f.line}  ${f.kind}  →  ${f.snippet}`)
      warnCount++
    }
    for (const f of hard) {
      if (isFoundation) {
        console.warn(`  경고(foundation, shadcn 원본) ${rel}:${f.line}  ${f.kind}  →  ${f.snippet}`)
        warnCount++
      } else {
        console.error(`  실패 ${rel}:${f.line}  ${f.kind}  →  ${f.snippet}`)
        failCount++
      }
    }
  }

  const unused = await checkUnusedTokens()
  if (unused.length) {
    console.warn(`\n[check:tokens] 안 쓰이는 토큰 ${unused.length}개(부품이 아직 없으면 정상):`)
    for (const t of unused) console.warn(`  - ${t.cssVar}  (${t.id})`)
    if (STRICT) failCount += unused.length
  }

  console.log(`\n[check:tokens] 검사한 파일 ${files.length}개, 실패 ${failCount}건, 경고 ${warnCount}건${STRICT ? ' (--strict)' : ''}`)

  if (failCount > 0) process.exit(1)
  process.exit(0)
}

main().catch((err) => {
  console.error('[check:tokens] 검사 실패:', err)
  process.exit(1)
})
