#!/usr/bin/env node
/**
 * 生成 `public/_locales/<locale>/messages.json`（Chrome MV3 标准扩展级 i18n）。
 *
 * 参考原插件 v1.34.4（不是照搬）：
 *   - `_locales/<locale>/messages.json`：61 个扩展级键、22 语言；
 *     这里只取网页翻译相关的标准功能名译文。
 *   - `locales.json`：1884 个 UI 键 × 22 语言；这里只借 `cancel` 等通用词。
 *   - 品牌相关三键由本项目自定文案，不使用原版品牌名。
 *
 * 语言目录数量与原版一致（22 个），每个目录都包含全部键，避免「有目录、
 * 无译文」的假覆盖。原版目录用下划线，UI 字典用连字符，在此做映射。
 *
 * 用法：node tools/generate-locales.mjs
 * 来源目录可用 ORIGINAL_PLUGIN_DIR 覆盖。
 */
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises'
import { join, resolve, dirname } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const original =
  process.env.ORIGINAL_PLUGIN_DIR || join(homedir(), 'translator-agent-original-plugin')
const outRoot = join(root, 'public', '_locales')

const ORIGINAL_LOCALE_DIR = join(original, '_locales')
const UI_DICT = join(original, 'locales.json')

/** 本项目自己的品牌文案（不复刻原插件品牌名/图标/标语）。 */
const BRAND = {
  zh: {
    extensionShortName: '网页翻译',
    extensionName: '网页翻译（translator-agent）',
    extensionDescription: '双语沉浸式网页翻译扩展',
  },
  other: {
    extensionShortName: 'Webpage Translator',
    extensionName: 'Webpage Translator (translator-agent)',
    extensionDescription: 'Bilingual immersive webpage translation extension',
  },
}

/**
 * 键 → 来源。['extension', key] 取原版 _locales；['ui', key] 取 locales.json。
 * 原版 _locales 的命令描述里 `legacyShortcut_*` 带 [Deprecated] 前缀，
 * 故统一取不带前缀的标准键。
 */
const KEY_SOURCES = {
  cmdToggleTranslatePage: ['extension', 'toggleTranslatePageOfficialPage'],
  cmdToggleTranslateWholePage: ['extension', 'toggleTranslateTheWholePage'],
  cmdToggleOnlyTranslation: ['extension', 'toggleOnlyTransation'],
  cmdToggleTranslateToPageEnd: ['extension', 'toggleTranslateToThePageEndImmediately'],
  cmdToggleTranslateMainPage: ['extension', 'toggleTranslateTheMainPage'],
  menuTranslatePage: ['extension', 'toggleTranslatePageOfficialPage'],
  menuTranslateMain: ['extension', 'toggleTranslateTheMainPage'],
  menuTranslateToEnd: ['extension', 'toggleTranslateToThePageEndImmediately'],
  menuToggleMode: ['extension', 'toggleOnlyTransation'],
  menuOpenOptions: ['extension', 'openOptionsPage'],
  menuCancelTranslate: ['ui', 'cancel'],
  // 2026-11-13：右键菜单改为原版口径的**单条动态翻转**菜单，
  // 「已翻译」态的标题用这个键（原版 popup 用 `show-original`）。
  menuShowOriginal: ['ui', 'showOriginal'],
}

const localeDirs = (await readdir(ORIGINAL_LOCALE_DIR, { withFileTypes: true }))
  .filter((e) => e.isDirectory())
  .map((e) => e.name)
  .sort()
const uiDict = JSON.parse(await readFile(UI_DICT, 'utf8'))
const uiLocaleKey = (dir) => dir.replace('_', '-')

/** 取某语言某个来源键的译文，缺失时回退英文。 */
function pick(localeDir, source, key, messages) {
  if (source === 'extension') return messages[key]?.message ?? ''
  const dict = uiDict[uiLocaleKey(localeDir)] ?? {}
  return String(dict[key] ?? uiDict.en?.[key] ?? '')
}

const englishMessages = JSON.parse(
  await readFile(join(ORIGINAL_LOCALE_DIR, 'en', 'messages.json'), 'utf8'),
)

let totalKeys = 0
for (const dir of localeDirs) {
  const messages = JSON.parse(
    await readFile(join(ORIGINAL_LOCALE_DIR, dir, 'messages.json'), 'utf8'),
  )
  const isZh = dir.startsWith('zh')
  const brand = isZh ? BRAND.zh : BRAND.other
  const out = {}
  for (const [name, text] of Object.entries(brand)) out[name] = { message: text }
  for (const [name, [source, key]] of Object.entries(KEY_SOURCES)) {
    const text =
      pick(dir, source, key, messages) || englishMessages[key]?.message || uiDict.en?.[key] || name
    out[name] = { message: String(text) }
  }
  await mkdir(join(outRoot, dir), { recursive: true })
  await writeFile(join(outRoot, dir, 'messages.json'), `${JSON.stringify(out, null, 2)}\n`, 'utf8')
  totalKeys += Object.keys(out).length
}

console.log(
  `[generate-locales] ${localeDirs.length} 个语言目录 × ${Object.keys(KEY_SOURCES).length + 3} 键 = ${totalKeys} 条 → public/_locales/`,
)
console.log(`[generate-locales] 语言: ${localeDirs.join(', ')}`)
