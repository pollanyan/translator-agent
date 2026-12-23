#!/usr/bin/env node
/**
 * UI 文案同步器：`tools/i18n-source.json` 是唯一文案源，22 份
 * `public/_locales/<locale>/messages.json` 由本脚本派生。
 *
 * 口径（SPEC §A.1 / §A.5）：原插件 `locales.json`（4.18 MB、22 语言）是
 * **第三方素材，不搬运**；popup/options 的 UI 文案为本项目自有创作。
 * 因此这里只维护中文 + 英文两套自有文案：
 *   - zh_CN / zh_TW / zh_HK → 中文（共用同一套中文源，当前不区分简繁）
 *   - 其余 19 个非中文 locale → 英文（含 en 自身；即 18 个非中英语言
 *                              走英文回退，等价 default_locale="en" 回退，
 *                              但不依赖浏览器实现差异，行为确定）
 * manifest 级 19 个键（extensionName / 快捷键命令 / 右键菜单等）由各语言文件自带，
 * 本脚本只管理 `ui_*` 前缀的键，其余原样保留。
 *
 * 用法：
 *   node scripts/sync-locales.mjs --write   生成/修正 22 份 messages.json
 *   node scripts/sync-locales.mjs --check   只校验，不一致退出码 1（门禁）
 */

import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const sourcePath = join(root, 'tools/i18n-source.json')
const localesDir = join(root, 'public/_locales')
const uiFiles = [
  'public/popup.html',
  'public/options.html',
  'src/ui/popup/index.ts',
  'src/ui/options/index.ts',
  // options-modern 外壳（设置页搜索弹层等）也持有 UI 文案。
  'src/ui/options-modern/index.ts',
  // 卡片/场景页的行与选项文案（`SELECTION_MODES` 等映射表）。
  'src/ui/options-modern/general-layout.ts',
  // 内容脚本的划词弹窗 / 浮标文案（content 独立 bundle 走 `loadContentLocale`）。
  'src/content/selection/ui.ts',
  'src/content/selection/index.ts',
  // 文章术语手动卡片与内容脚本提示文案（content 共用 loadActiveContentLocale）。
  'src/content/article-terminology/manual-card.ts',
  'src/content/index.ts',
  // 扩展上下文失效提示（刷新页面弹窗）。
  'src/content/extension-context.ts',
  // ⚠️ 2026-12-06（F-265）：Service Worker 的右键菜单文案走
  // `chrome.i18n.getMessage(原版键名)`（SW 读不到 `_locales/<用户语言>`，
  // 只能拿 `default_locale` = en 那一份）。
  'src/background/index.ts',
]

/**
 * 测试专用 key：产品 UI 不引用，但 i18n 单测用它们验证占位符替换 / HTML 文案
 * （`tests/ui/i18n.test.ts`）。不计入「残留」告警，也不要求出现在产品 UI 里。
 */
const TEST_FIXTURE_KEYS = new Set(['ui_361bb39a', 'ui_028d3d3d'])

const mode = process.argv.includes('--write') ? 'write' : 'check'
const source = JSON.parse(readFileSync(sourcePath, 'utf8'))

const fail = (msg) => {
  console.error(`[i18n] ${msg}`)
  process.exitCode = 1
}

/** 占位符集合（$1..$9），zh/en 必须一致，否则运行时替换会丢参数。 */
const placeholders = (text) => [...new Set(String(text).match(/\$[1-9]/g) ?? [])].sort().join(',')

/**
 * Chrome i18n 会把 message 里的 `$1..$9` 当**原生 substitutions**消费：
 * `chrome.i18n.getMessage(key)` 未传 substitutions 时占位符被替换成空串。
 * 2026-11-13 真浏览器 E2E 实测：options 显示「内置规则共  条」（801 丢失），
 * 而单测桩直接读 messages.json（保留 `$1`）所以一直全绿 —— 桩与真实实现不一致。
 *
 * 因此写入 messages.json 时转成 `{1}`（Chrome 不处理该标记），由
 * `src/ui/i18n.ts::t()` 自行插值。文案源仍以 `$N` 为唯一真值、键名
 * hash 仍按原始中文计算，HTML / TS 引用零改动。
 */
const escapePlaceholders = (text) => String(text).replace(/\$([1-9])/g, '{$1}')

for (const [key, value] of Object.entries(source)) {
  if (!key.startsWith('ui_')) fail(`文案源键名必须以 ui_ 开头：${key}`)
  if (typeof value.zh !== 'string' || typeof value.en !== 'string') {
    fail(`文案源缺少 zh/en：${key}`)
  } else if (placeholders(value.zh) !== placeholders(value.en)) {
    fail(`中英占位符不一致：${key} zh=[${placeholders(value.zh)}] en=[${placeholders(value.en)}]`)
  }
}

const locales = readdirSync(localesDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort()

for (const locale of locales) {
  const path = join(localesDir, locale, 'messages.json')
  if (!existsSync(path)) {
    fail(`缺少 ${locale}/messages.json`)
    continue
  }
  const current = JSON.parse(readFileSync(path, 'utf8'))
  const manifestKeys = Object.fromEntries(
    Object.entries(current).filter(([key]) => !key.startsWith('ui_')),
  )
  const useChinese = locale.startsWith('zh')
  const expectedUi = {}
  for (const [key, value] of Object.entries(source)) {
    expectedUi[key] = {
      message: escapePlaceholders(useChinese ? value.zh : value.en),
      // description 保留中文原文（含 $N），便于 hash 键可读、也便于后续补翻译；
      // 它不参与运行时读取，不会被 Chrome 消费。
      description: value.zh,
    }
  }
  const expected = { ...manifestKeys, ...expectedUi }

  if (Object.keys(manifestKeys).length === 0) fail(`${locale} 没有 manifest 级键`)

  const actualUi = Object.fromEntries(
    Object.entries(current).filter(([key]) => key.startsWith('ui_')),
  )
  const missing = Object.keys(expectedUi).filter((key) => !(key in actualUi))
  const extra = Object.keys(actualUi).filter((key) => !(key in expectedUi))
  const wrong = Object.keys(expectedUi).filter(
    (key) => actualUi[key]?.message !== expectedUi[key].message,
  )
  const descWrong = Object.keys(expectedUi).filter(
    (key) => actualUi[key]?.description !== expectedUi[key].description,
  )

  if (missing.length || extra.length || wrong.length || descWrong.length) {
    const detail = `缺 ${missing.length} / 多 ${extra.length} / 文案不符 ${wrong.length} / description 不符 ${descWrong.length}`
    if (mode === 'check') {
      fail(
        `${locale}/messages.json 与文案源不同步（${detail}）；请跑 node scripts/sync-locales.mjs --write`,
      )
    } else {
      writeFileSync(path, `${JSON.stringify(expected, null, 2)}\n`, 'utf8')
      console.log(`[i18n] 已同步 ${locale}/messages.json（${detail}）`)
    }
  }
}

/** 静态引用校验：HTML 的 data-i18n* 与 TS 的 t('ui_...') 不得指向死键。 */
const referenced = new Set()
for (const file of uiFiles) {
  const text = readFileSync(join(root, file), 'utf8')
  // `data-i18n-aria-label` 这类属性名含多段连字符，用 `[a-z-]+` 才能覆盖。
  for (const match of text.matchAll(
    /(?:data-i18n(?:-[a-z-]+)?|t\()\s*=?\s*["'](ui_[0-9a-f]{8})["']/g,
  )) {
    referenced.add(match[1])
  }
  for (const match of text.matchAll(/data-i18n(?:-[a-z-]+)?="(ui_[0-9a-f]{8})"/g)) {
    referenced.add(match[1])
  }
  // 映射表里的动态 t(key) 调用（如主题名 THEME_LABEL_KEYS）：
  // 键以字符串字面量出现在 TS 里，由 t(key) 间接使用，静态 t('ui_...') 正则扫不到。
  for (const match of text.matchAll(/["'](ui_[0-9a-f]{8})["']/g)) {
    referenced.add(match[1])
  }
  // ⚠️ `swText('原版键名', '中文回退')` —— 调用方用了**原版键名**而不是
  // `ui_` 哈希键（Service Worker 直接走 `chrome.i18n.getMessage`）。
  // 这些键同样在 `tools/i18n-source.json` 里，必须计入引用。
  for (const match of text.matchAll(/swText\(\s*'([^']+)'/g)) {
    referenced.add(match[1])
  }
  // 「码 → i18n 键」映射表（`POPUP_ERROR_KEYS` / `FETCH_ERROR_KEYS` 等）：
  // 键以 `ui_` 明文字面量出现在表里，但被 `t(key)` 间接使用。
  for (const match of text.matchAll(/:\s*'(ui_[a-z0-9_]+)'/g)) {
    referenced.add(match[1])
  }
}
const deadRefs = [...referenced].filter((key) => !(key in source))
if (deadRefs.length) fail(`代码/HTML 引用了不存在的文案键：${deadRefs.join(', ')}`)
const unused = Object.keys(source).filter(
  (key) => !referenced.has(key) && !TEST_FIXTURE_KEYS.has(key),
)
if (unused.length)
  fail(`文案源有 ${unused.length} 个键未被引用（疑似残留）：${unused.slice(0, 8).join(', ')}`)

if (!process.exitCode) {
  console.log(
    `[i18n] ${mode === 'write' ? '同步完成' : '校验通过'}：${locales.length} 语言 × ${Object.keys(source).length} UI 键，` +
      `代码引用 ${referenced.size} 个键，0 死键 / 0 残留。`,
  )
}
