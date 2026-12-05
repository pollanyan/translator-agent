/**
 * 版本号一致性（CLAUDE.md「硬性工作方式」的自动化）。
 *
 * 规约原文：**提交前核对四处版本号一致**
 * （`grep '"version"' package.json public/manifest.json dist/manifest.json package-lock.json`）。
 *
 * 此前完全靠人工 grep —— 本项目已发生过「只改 package.json 忘改 manifest」
 * 与「只 build 不升号」两类疏漏（v0.0.240 就漏过一次，见 CHANGELOG）。
 *
 * ⚠️ `dist/manifest.json` **只在 `npm run build` 后存在**：未 build 时跳过该处
 * （不把「没 build」当成失败，否则 `npm test` 在干净 checkout 上会红）。
 */

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

const read = (rel: string): Record<string, unknown> =>
  JSON.parse(readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8'))

describe('版本号四处一致（CLAUDE.md 硬性规约）', () => {
  it('package.json / public/manifest.json / package-lock.json 版本相同', () => {
    const pkg = read('package.json')
    const manifest = read('public/manifest.json')
    const lock = read('package-lock.json')

    assert.equal(
      manifest.version,
      pkg.version,
      `public/manifest.json (${String(manifest.version)}) 应与 package.json (${String(pkg.version)}) 相同`,
    )
    assert.equal(
      lock.version,
      pkg.version,
      `package-lock.json 顶层 (${String(lock.version)}) 应与 package.json (${String(pkg.version)}) 相同`,
    )
    // package-lock 的 `packages[""]` 也带一份版本
    const packages = lock.packages as Record<string, { version?: string }> | undefined
    const rootVersion = packages?.['']?.version
    assert.equal(
      rootVersion,
      pkg.version,
      `package-lock.json packages[""].version (${String(rootVersion)}) 应与 package.json 相同`,
    )
  })

  it('dist/manifest.json 若存在，版本必须与源一致（build 未同步即失败）', () => {
    const distPath = new URL('../../dist/manifest.json', import.meta.url)
    if (!existsSync(distPath)) return // 未 build：跳过，不算失败
    const pkg = read('package.json')
    const dist = JSON.parse(readFileSync(distPath, 'utf8')) as { version?: string }
    assert.equal(
      dist.version,
      pkg.version,
      `dist/manifest.json (${String(dist.version)}) 与 package.json (${String(pkg.version)}) 不一致 —— 改完版本号要跑 npm run build`,
    )
  })

  it('版本号形如 x.y.z（patch 递增约定）', () => {
    const version = String(read('package.json').version ?? '')
    assert.match(version, /^\d+\.\d+\.\d+$/, `版本号应形如 0.0.256，实际 ${version}`)
  })
})
