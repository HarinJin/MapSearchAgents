#!/usr/bin/env node
// web/src/tokens/tokens.ts(TypeScript, 브라우저·Storybook에서는 그냥 import됨)를
// 순수 Node 스크립트(build-tokens.mjs·check-tokens.mjs)에서도 읽을 수 있게
// esbuild로 JS로 옮긴 뒤 임시 파일로 동적 import한다.
// tokens.ts 쪽을 두 벌로 유지하지 않으려고 이 파일 하나만 둔다.
import { transform } from 'esbuild'
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const TOKENS_TS_PATH = path.resolve(__dirname, '../../src/tokens/tokens.ts')

/** tokens.ts를 실행해 모듈 exports(tokens, flattenAll, shadcnMappings, ...)를 돌려준다. */
export async function loadTokensModule() {
  const source = await readFile(TOKENS_TS_PATH, 'utf8')
  const { code } = await transform(source, {
    loader: 'ts',
    format: 'esm',
    target: 'es2022',
    sourcefile: 'tokens.ts',
  })
  const dir = await mkdtemp(path.join(tmpdir(), 'map-search-tokens-'))
  const outFile = path.join(dir, 'tokens.generated.mjs')
  await writeFile(outFile, code, 'utf8')
  try {
    return await import(pathToFileURL(outFile).href)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
