#!/usr/bin/env node
// web/src/tokens/tokens.ts(원본)에서 web/src/styles/tokens.css를 만든다.
// npm run tokens 로 실행. predev/prebuild/prestorybook/prebuild-storybook에 걸려 있어 항상 최신을 보장한다.
// docs/frontend-build-spec.md 3절 / redesign-plan 2-2절 / wireframe 6절.
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadTokensModule } from './_token-loader.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const OUT_FILE = path.resolve(__dirname, '../../src/styles/tokens.css')

// 이 그룹들은 CSS 변수 이름이 이미 Tailwind v4 theme 네임스페이스와 같아서(--color-*, --radius-*, --shadow-*,
// --breakpoint-*) @theme 블록 안에만 선언한다. 나머지 그룹은 :root에 원래 이름으로 선언하고,
// 필요한 것만 아래 ALIASES로 Tailwind 네임스페이스에 별도로 연결한다.
const TAILWIND_NATIVE_GROUPS = new Set(['color', 'radius', 'shadow', 'breakpoint'])

function cssValue(v) {
  return typeof v === 'number' ? String(v) : v
}

function indent(line) {
  return '  ' + line
}

async function main() {
  const mod = await loadTokensModule()
  const { flattenAll, tokens } = mod
  const flat = flattenAll(tokens).filter((t) => !t.isSpring)
  const springTokens = flattenAll(tokens).filter((t) => t.isSpring)

  const nativeLight = []
  const nativeDark = []
  const rootLight = []
  const rootDark = []

  for (const t of flat) {
    const line = `${t.cssVar}: ${cssValue(t.value)};`
    if (TAILWIND_NATIVE_GROUPS.has(t.path[0])) {
      nativeLight.push(line)
      if (t.dark !== undefined) nativeDark.push(`${t.cssVar}: ${cssValue(t.dark)};`)
    } else {
      rootLight.push(line)
      if (t.dark !== undefined) rootDark.push(`${t.cssVar}: ${cssValue(t.dark)};`)
    }
  }

  // 저사양/투명도 감소 대체값: material.<tier>.{blur,background,border} -> material.lowPower.{같은 필드}
  const glassTiers = ['ultraThin', 'thin', 'regular', 'thick']
  const glassFields = ['blur', 'background', 'border']
  const lowPowerOverrides = []
  for (const tier of glassTiers) {
    for (const field of glassFields) {
      const target = flat.find((t) => t.path.join('.') === `material.${tier}.${field}`)
      const source = flat.find((t) => t.path.join('.') === `material.lowPower.${field}`)
      if (target && source) lowPowerOverrides.push(`${target.cssVar}: ${cssValue(source.value)};`)
    }
  }

  // Tailwind v4 @theme 별칭: 그룹 이름이 Tailwind 네임스페이스와 다른 것만 var() 참조로 연결한다.
  const aliasLines = []
  aliasLines.push('  /* space -> spacing (그룹명이 달라서 별칭 연결) */')
  for (const t of flat.filter((x) => x.path[0] === 'space')) {
    aliasLines.push(`  --spacing-${t.path.slice(1).map(mod.toKebab).join('-')}: var(${t.cssVar});`)
  }
  aliasLines.push('  /* type -> font/text (와이어프레임 h3=title3, body=body, annotation=footnote, caption=caption1) */')
  aliasLines.push(`  --font-sans: var(--type-font-family);`)
  for (const step of Object.keys(tokens.type)) {
    if (step === 'fontFamily' || step === 'inputMinSize') continue
    const kebab = mod.toKebab(step)
    aliasLines.push(`  --text-${kebab}: var(--type-${kebab}-size);`)
    aliasLines.push(`  --text-${kebab}--line-height: var(--type-${kebab}-line-height);`)
    aliasLines.push(`  --text-${kebab}--letter-spacing: var(--type-${kebab}-tracking);`)
  }
  aliasLines.push('  /* motion.easing -> ease */')
  for (const t of flat.filter((x) => x.path[0] === 'motion' && x.path[1] === 'easing')) {
    aliasLines.push(`  --ease-${t.path.slice(2).map(mod.toKebab).join('-')}: var(${t.cssVar});`)
  }
  aliasLines.push('  /* z -> z-index (Tailwind v4 z-index 테마 네임스페이스) */')
  for (const t of flat.filter((x) => x.path[0] === 'z')) {
    aliasLines.push(`  --z-index-${t.path.slice(1).map(mod.toKebab).join('-')}: var(${t.cssVar});`)
  }
  aliasLines.push('  /* material.<등급>.blur -> blur / backdrop-blur 유틸리티 */')
  for (const tier of glassTiers) {
    aliasLines.push(`  --blur-${mod.toKebab(tier)}: var(--material-${mod.toKebab(tier)}-blur);`)
  }

  const generatedNotice = `/* ────────────────────────────────────────────────────────────────
 * 생성물입니다. 손으로 고치지 마세요.
 * 원본: web/src/tokens/tokens.ts
 * 생성기: web/scripts/checks/build-tokens.mjs (npm run tokens)
 * ──────────────────────────────────────────────────────────────── */`

  const springComment = springTokens.length
    ? `\n/* motion.spring 값(${springTokens.map((t) => t.id).join(', ')})은 CSS 변수로 만들 수 없어 여기 없다.\n   컴포넌트에서 import { tokens } from '@/tokens/tokens'로 tokens.motion.spring.*을 직접 쓴다. */\n`
    : ''

  const css = `${generatedNotice}
${springComment}
:root {
${rootLight.map(indent).join('\n')}
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) {
${rootDark.map(indent).join('\n')}
  }
}

[data-theme='dark'],
.dark {
${rootDark.map(indent).join('\n')}
}

[data-glass='off'] {
${lowPowerOverrides.map(indent).join('\n')}
}

@media (prefers-reduced-transparency: reduce) {
  :root {
${lowPowerOverrides.map(indent).join('\n')}
  }
}

/* Tailwind v4 테마. --color-*, --radius-*, --shadow-*, --breakpoint-*는 이름이 이미 Tailwind
   네임스페이스와 같아서 여기 직접 선언한다(다크 값은 위 선택자들이 같은 변수 이름을 덮어쓴다).
   나머지는 :root의 원래 토큰을 var()로 그대로 연결한다. */
@theme {
${nativeLight.map(indent).join('\n')}

${aliasLines.join('\n')}
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) {
${nativeDark.map(indent).join('\n')}
  }
}

[data-theme='dark'],
.dark {
${nativeDark.map(indent).join('\n')}
}
`

  await writeFile(OUT_FILE, css, 'utf8')
  console.log(`[tokens] ${flat.length}개 CSS 변수 + ${springTokens.length}개 JS 전용(spring) 값 -> ${path.relative(process.cwd(), OUT_FILE)}`)
}

main().catch((err) => {
  console.error('[tokens] 생성 실패:', err)
  process.exit(1)
})
