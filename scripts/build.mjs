#!/usr/bin/env node
/**
 * 构建脚本：esbuild 打包 + 静态资源拷贝。
 *
 * 产物（DESIGN §1.2）：
 *   dist/content.js    内容脚本（MV3 要求单文件、无 import）
 *   dist/background.js Service Worker（同上）
 *   dist/popup.js      工具栏弹窗
 *   dist/options.js    设置页
 *   dist/manifest.json manifest
 *   dist/styles/*.css  注入样式
 *
 * `tsc --noEmit` 只做类型门禁，不产出运行代码（SPEC §5.2）。
 *
 * 用法：
 *   node scripts/build.mjs
 *   node scripts/build.mjs --watch
 */

import { build, context } from 'esbuild'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const watch = process.argv.includes('--watch')

/** MV3 硬约束：content script 与 service worker 必须单文件、无 import。 */
const SINGLE_FILE_BUNDLES = [
  { entry: 'src/content/index.ts', out: 'content.js', platform: 'browser' },
  { entry: 'src/background/index.ts', out: 'background.js', platform: 'browser' },
]

const UI_BUNDLES = [
  { entry: 'src/ui/popup/index.ts', out: 'popup.js', platform: 'browser' },
  { entry: 'src/ui/options/index.ts', out: 'options.js', platform: 'browser' },
]

/** esbuild 公共配置。 */
const common = {
  bundle: true,
  format: 'iife',
  target: ['chrome120'],
  charset: 'utf8',
  legalComments: 'none',
  logLevel: 'info',
  define: {
    'process.env.NODE_ENV': '"production"',
  },
}

/** 读取 manifest 并注入版本号。 */
async function readManifest() {
  const raw = await readFile(join(root, 'public', 'manifest.json'), 'utf8')
  const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  const manifest = JSON.parse(raw)
  manifest.version = pkg.version
  return manifest
}

/**
 * 生成站点规则数据文件。
 *
 * 证据：recovery/original-default-config.json → `rules`（801 条）
 * 口径：docs/DESIGN.md §5.4 —— 全部迁入，不做筛选；作为 **JSON 数据文件**
 * 随扩展打包，不打进 JS 源码字符串（否则 bundle 会大 500KB+）。
 */
async function writeSiteRules() {
  const source = join(root, 'recovery', 'original-default-config.json')
  if (!existsSync(source)) {
    console.warn('[build] 缺少 recovery/original-default-config.json，跳过站点规则生成')
    return
  }
  const original = JSON.parse(await readFile(source, 'utf8'))
  const rules = Array.isArray(original.rules) ? original.rules : []
  await writeFile(join(dist, 'site-rules.json'), JSON.stringify(rules))
  console.log(`[build] 站点规则 ${rules.length} 条 → dist/site-rules.json`)
}

async function copyStatic() {
  await mkdir(join(dist, 'styles'), { recursive: true })

  // 样式
  await cp(join(root, 'src', 'styles'), join(dist, 'styles'), { recursive: true })

  // HTML
  for (const name of ['popup.html', 'options.html']) {
    const from = join(root, 'public', name)
    if (existsSync(from)) {
      await cp(from, join(dist, name))
    }
  }

  // manifest
  const manifest = await readManifest()
  await writeFile(join(dist, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
}

async function run() {
  await rm(dist, { recursive: true, force: true })
  await mkdir(dist, { recursive: true })

  for (const bundle of [...SINGLE_FILE_BUNDLES, ...UI_BUNDLES]) {
    const options = {
      ...common,
      entryPoints: [join(root, bundle.entry)],
      outfile: join(dist, bundle.out),
      platform: bundle.platform,
    }
    if (watch) {
      const ctx = await context(options)
      await ctx.watch()
    } else {
      await build(options)
    }
  }

  await copyStatic()
  await writeSiteRules()

  if (watch) {
    console.log('[build] watch 模式已启动')
  } else {
    console.log('[build] 完成 → dist/')
  }
}

run().catch((error) => {
  console.error('[build] 失败：', error)
  process.exit(1)
})
