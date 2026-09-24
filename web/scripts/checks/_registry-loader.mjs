// src/components/registry.ts(+ registry.a/b/c.ts)를 순수 Node 스크립트에서 읽는다.
// check-orphans.mjs의 loadTsModuleBundled와 같은 방식(esbuild bundle 모드 — registry.ts가
// registry.a/b/c.ts를 import하므로 _token-loader.mjs의 단일 파일 transform으로는 부족하다)을
// 이 파일 하나로 모아 여러 검사 스크립트(check-orphans.mjs, check-position.mjs)가 나눠 쓴다.
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as esbuild from 'esbuild'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const REGISTRY_TS_PATH = path.resolve(__dirname, '../../src/components/registry.ts')

export async function loadTsModuleBundled(entryFile) {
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
  const dir = await mkdtemp(path.join(tmpdir(), 'map-search-registry-'))
  const outFile = path.join(dir, 'bundle.generated.mjs')
  await writeFile(outFile, code, 'utf8')
  try {
    return await import(pathToFileURL(outFile).href)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

/** componentRegistry 배열을 돌려준다(check-position.mjs 등이 씀). */
export async function loadComponentRegistry() {
  const mod = await loadTsModuleBundled(REGISTRY_TS_PATH)
  return mod.componentRegistry
}
