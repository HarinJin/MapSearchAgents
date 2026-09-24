#!/usr/bin/env node
// 고아 부품 검사 (docs/frontend-build-spec.md 5절 "check:orphans 스크립트가 registry.ts와
// 실제 파일을 대조한다"). 담당: fe-assembler(연결공).
//
// (a) src/components/** 아래 부품 파일(.tsx, *.stories.tsx·도우미 제외)이 대장(registry.ts)에
//     모두 있는지 — 등록 안 된 파일(고아) · 파일 없는 등록을 잡는다.
// (b) 부품마다 형제 *.stories.tsx가 있는지.
// (c) src/screens/MapScreen.tsx에서 import를 실제로 따라 내려가(정적 분석) 닿지 않는 부품을
//     찾는다 — registry의 parent 필드를 신뢰하지 않고 소스 자체를 읽는다.
// (d) knip으로 안 쓰는 파일·내보내기를 보고(실패 조건 아님, 경고만).
//
// (a)~(c) 중 하나라도 걸리면 종료코드 1.

import { readFile, readdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'
import * as esbuild from 'esbuild'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const WEB_ROOT = path.resolve(__dirname, '../..')
const COMPONENTS_ROOT = path.join(WEB_ROOT, 'src/components')
const SCREEN_ENTRY = path.join(WEB_ROOT, 'src/screens/MapScreen.tsx')

/**
 * registry.ts(+ registry.a/b/c.ts)는 TypeScript라 순수 Node가 바로 못 읽는다.
 * scripts/checks/_token-loader.mjs와 같은 방식(esbuild로 번들 → 임시 파일 → 동적 import)을
 * 여러 파일(registry.ts가 registry.a/b/c.ts를 import함)에도 쓸 수 있게 bundle 모드로 쓴다.
 */
async function loadTsModuleBundled(entryFile) {
  const result = await esbuild.build({
    entryPoints: [entryFile],
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'es2022',
    write: false,
    logLevel: 'silent',
  })
  const code = result.outputFiles[0].text
  const dir = await mkdtemp(path.join(tmpdir(), 'map-search-orphans-'))
  const outFile = path.join(dir, 'bundle.generated.mjs')
  await writeFile(outFile, code, 'utf8')
  try {
    return await import(pathToFileURL(outFile).href)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

// 부품이 아니라 도우미 모듈(스타일·로직 조각) — 형제 스토리·대장 등록을 요구하지 않는다.
const HELPER_BASENAMES = new Set([
  'eyeRig.ts',
  'usePrefersReducedMotion.ts',
  'cssVar.ts',
  'mapStyle.ts',
  'MapContext.ts',
  'textRole.ts',
  'categoryVisual.ts',
  'evidenceGlyph.ts',
])

let failed = false
const fail = (msg) => {
  failed = true
  console.error(`✗ ${msg}`)
}

// ---------------------------------------------------------------------------
// 파일 목록 수집
// ---------------------------------------------------------------------------

async function walk(dir, out = []) {
  const entries = await readdir(dir, { withFileTypes: true })
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      await walk(full, out)
    } else {
      out.push(full)
    }
  }
  return out
}

const allFiles = await walk(COMPONENTS_ROOT)
const componentFiles = allFiles
  .filter((f) => f.endsWith('.tsx') && !f.endsWith('.stories.tsx'))
  .filter((f) => !HELPER_BASENAMES.has(path.basename(f)))
  .sort()

// ---------------------------------------------------------------------------
// (a)+(b) 대장 대조 + 형제 스토리 확인
// ---------------------------------------------------------------------------

const { componentRegistry } = await loadTsModuleBundled(path.join(COMPONENTS_ROOT, 'registry.ts'))

const registryByFile = new Map(componentRegistry.map((e) => [path.join(WEB_ROOT, 'src', e.file), e]))

for (const file of componentFiles) {
  const entry = registryByFile.get(file)
  const relFromComponents = path.relative(COMPONENTS_ROOT, file)
  if (!entry) {
    fail(`대장에 없는 부품 파일: components/${relFromComponents} — registry.a/b/c.ts 중 담당 파일에 등록하세요.`)
  }
  const storiesPath = file.replace(/\.tsx$/, '.stories.tsx')
  try {
    await readFile(storiesPath)
  } catch {
    fail(`형제 스토리가 없는 부품: components/${relFromComponents} (${path.basename(storiesPath)} 없음)`)
  }
}

const componentFileSet = new Set(componentFiles)
for (const entry of componentRegistry) {
  const abs = path.join(WEB_ROOT, 'src', entry.file)
  if (!componentFileSet.has(abs)) {
    fail(`대장에 있지만 파일이 없는 등록: ${entry.name} (${entry.file})`)
  }
}

// ---------------------------------------------------------------------------
// (c) MapScreen.tsx에서 import 그래프를 실제로 따라간다
// ---------------------------------------------------------------------------

const IMPORT_RE = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?)\bfrom\s*['"]([^'"]+)['"]/g
const SIDE_EFFECT_IMPORT_RE = /import\s*['"]([^'"]+)['"]/g

async function resolveImport(fromFile, specifier) {
  if (!specifier.startsWith('.') && !specifier.startsWith('@/')) return null // 외부 패키지·fixtures는 안 따라감
  const base = specifier.startsWith('@/') ? path.join(WEB_ROOT, 'src', specifier.slice(2)) : path.resolve(path.dirname(fromFile), specifier)
  const candidates = [
    base,
    `${base}.tsx`,
    `${base}.ts`,
    path.join(base, 'index.tsx'),
    path.join(base, 'index.ts'),
  ]
  for (const candidate of candidates) {
    try {
      await readFile(candidate)
      return candidate
    } catch {
      // 다음 후보
    }
  }
  return null
}

async function collectReachable(entryFile) {
  const seen = new Set()
  const queue = [entryFile]
  while (queue.length) {
    const current = queue.pop()
    if (seen.has(current)) continue
    seen.add(current)
    let content
    try {
      content = await readFile(current, 'utf8')
    } catch {
      continue
    }
    const specifiers = new Set()
    for (const re of [IMPORT_RE, SIDE_EFFECT_IMPORT_RE]) {
      re.lastIndex = 0
      let m
      while ((m = re.exec(content))) specifiers.add(m[1])
    }
    for (const spec of specifiers) {
      const resolved = await resolveImport(current, spec)
      if (resolved && !seen.has(resolved)) queue.push(resolved)
    }
  }
  return seen
}

const reachable = await collectReachable(SCREEN_ENTRY)

for (const file of componentFiles) {
  if (!reachable.has(file)) {
    const relFromComponents = path.relative(COMPONENTS_ROOT, file)
    fail(`MapScreen.tsx에서 닿지 않는 부품(고아): components/${relFromComponents}`)
  }
}

// ---------------------------------------------------------------------------
// (d) knip 보고(실패 조건 아님)
// ---------------------------------------------------------------------------

console.log('')
console.log('[check:orphans] knip 보고 (참고용 — 실패 조건 아님):')
try {
  const output = execFileSync('npx', ['knip', '--no-exit-code'], { cwd: WEB_ROOT, encoding: 'utf8' })
  console.log(output)
} catch (err) {
  // knip 자체 설정 문제 등으로 못 돌면 건너뛴다 — orphan 검사 결과에는 영향 없음.
  console.log(`  (knip 실행 실패 — 건너뜀: ${err.message.split('\n')[0]})`)
}

// ---------------------------------------------------------------------------
// 결과
// ---------------------------------------------------------------------------

console.log('')
if (failed) {
  console.error(`[check:orphans] 실패 — 위 항목을 고치세요. (검사한 부품 ${componentFiles.length}개)`)
  process.exit(1)
}
console.log(`[check:orphans] 통과 — 부품 ${componentFiles.length}개 모두 대장에 등록되고, 스토리가 있고, MapScreen에서 닿습니다.`)
