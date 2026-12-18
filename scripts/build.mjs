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
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
// `BUILD_OUT_DIR` 让采集长任务期间可以把「改过 src 的新版本」构建到独立目录
// 做离线 A/B，而不动主 `dist/`（主 dist 正被 32 组同版采集加载）。
const dist = process.env.BUILD_OUT_DIR ? resolve(process.env.BUILD_OUT_DIR) : join(root, 'dist')
const watch = process.argv.includes('--watch')

/** MV3 硬约束：content script 与 service worker 必须单文件、无 import。 */
const SINGLE_FILE_BUNDLES = [
  { entry: 'src/content/index.ts', out: 'content.js', platform: 'browser' },
  { entry: 'src/background/index.ts', out: 'background.js', platform: 'browser' },
]

const UI_BUNDLES = [
  { entry: 'src/ui/popup/index.ts', out: 'popup.js', platform: 'browser' },
  { entry: 'src/ui/options/index.ts', out: 'options.js', platform: 'browser' },
  { entry: 'src/ui/options-modern/index.ts', out: 'options-modern-shell.js', platform: 'browser' },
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

/**
 * 内置注入样式（层 ①）。
 *
 * 原版把 `styles/inject.css` 的**内容**打进 content.js（`getEnv()["inject.css"]`），
 * 运行时由 `$h()` 用 `Xn()` 注入页面。本项目同样在构建期把 CSS 文本
 * 内联进 content.js（避免 MV3 单文件约束下再去 fetch 资源），
 * 运行时由 `src/content/style-inject.ts::injectRuleStyles()` 注入。
 *
 * ⚠️ 内联值通过 esbuild `define` 注入，源码侧用
 * `__DEFAULT_INJECT_CSS__` 占位（见 `src/content/style-inject.ts`）。
 */
const DEFAULT_INJECT_CSS = join(root, 'src', 'styles', 'inject.css')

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
 * 证据：recovery-v1.36.5-unpack/original-1365/default_config.json → `rules`（814 条）
 * 新增字段 `paragraphGroupingRules` 出厂空、仅 2 条规则用，无消费点 ⇒ 不进消费清单
 * 口径：docs/delivery/DESIGN.md §5.4 —— 全部迁入，不做筛选；作为 **JSON 数据文件**
 * 随扩展打包，不打进 JS 源码字符串（否则 bundle 会大 500KB+）。
 */
async function writeSiteRules() {
  const source = join(root, 'recovery-v1.36.5-unpack', 'original-1365', 'default_config.json')
  if (!existsSync(source)) {
    // ⚠️ 该文件是原版 v1.36.5 安装副本里的出厂配置（`recovery-v1.36.5-unpack/`
    //   不入库，属本机必备取证资产，见 docs/INDEX.md §6.2）。缺失只可能是
    //   「取证目录被删 / 备份未恢复」—— 静默跳过会产出**没有站点规则**的
    //   扩展（功能残缺但不报错），属于最坏的失败形态 ⇒ 直接硬失败。
    throw new Error(
      `[build] 缺少构建输入 ${source}\n` +
        '取证目录 recovery-v1.36.5-unpack/ 是本机必备资产（不入库），请从备份恢复：\n' +
        '  ~/translator-agent-recovery-archive/',
    )
  }
  const original = JSON.parse(await readFile(source, 'utf8'))
  const rules = Array.isArray(original.rules) ? original.rules : []
  await writeFile(join(dist, 'site-rules.json'), JSON.stringify(rules))
  console.log(`[build] 站点规则 ${rules.length} 条 → dist/site-rules.json`)
}

/**
 * 校验 manifest 的 `__MSG_*__` 与源码 `getMessage()` 引用的键在每个语言包里都存在。
 * Chrome 对缺失键会返回空串（界面空白）甚至让扩展加载失败；改过 manifest 后
 * 必须真机装载，但这一步先把静态错误挡在 build 阶段。
 */
async function verifyLocaleKeys(manifest) {
  const keys = new Set(
    [...JSON.stringify(manifest).matchAll(/__MSG_([A-Za-z0-9_]+)__/g)].map((m) => m[1]),
  )
  for (const file of [
    'src/background/index.ts',
    'src/ui/options/index.ts',
    'src/ui/popup/index.ts',
  ]) {
    const text = await readFile(join(root, file), 'utf8')
    for (const m of text.matchAll(/getMessage\(\s*'([A-Za-z0-9_]+)'/g)) keys.add(m[1])
  }
  const localeRoot = join(root, 'public', '_locales')
  if (!existsSync(localeRoot)) throw new Error('[build] 缺少 public/_locales/，无法生成多语言扩展')
  const dirs = (await readdir(localeRoot, { withFileTypes: true }))
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
  if (!dirs.includes('en')) throw new Error('[build] 缺少 default_locale 对应的 _locales/en/')
  for (const dir of dirs) {
    const messages = JSON.parse(await readFile(join(localeRoot, dir, 'messages.json'), 'utf8'))
    const missing = [...keys].filter((k) => !(k in messages))
    if (missing.length) {
      throw new Error(`[build] _locales/${dir}/messages.json 缺少键: ${missing.join(', ')}`)
    }
  }
  console.log(`[build] i18n 校验通过：${dirs.length} 个语言 × ${keys.size} 个引用键`)
}

async function copyStatic() {
  await mkdir(join(dist, 'styles'), { recursive: true })

  // 样式
  await cp(join(root, 'src', 'styles'), join(dist, 'styles'), { recursive: true })

  // 扩展级多语言包（Chrome MV3 的 _locales 必须位于扩展根目录）
  await cp(join(root, 'public', '_locales'), join(dist, '_locales'), { recursive: true })

  // 工具栏 / 扩展图标（public/icons/*.png）
  const iconDir = join(root, 'public', 'icons')
  if (existsSync(iconDir)) {
    await cp(iconDir, join(dist, 'icons'), { recursive: true })
  }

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

  // 层 ① 内置样式文本（构建期内联进 content.js）。
  const defaultInjectCss = await readFile(DEFAULT_INJECT_CSS, 'utf8')

  for (const bundle of [...SINGLE_FILE_BUNDLES, ...UI_BUNDLES]) {
    const options = {
      ...common,
      entryPoints: [join(root, bundle.entry)],
      outfile: join(dist, bundle.out),
      platform: bundle.platform,
      // 只有 content.js 与 options.js 需要内置样式（options 页读同一段 CSS
      // 文本取主题变量默认值，原版 `oX()` 读 `dn()["inject.css"]`）。
      ...(bundle.out === 'content.js' || bundle.out === 'options.js'
        ? { define: { ...common.define, __DEFAULT_INJECT_CSS__: JSON.stringify(defaultInjectCss) } }
        : {}),
    }
    if (watch) {
      const ctx = await context(options)
      await ctx.watch()
    } else {
      await build(options)
    }
  }

  await verifyLocaleKeys(await readManifest())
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
