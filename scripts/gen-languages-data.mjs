#!/usr/bin/env node
/**
 * 生成 **语言名数据表**（原版 128 个语言码 × 6 套本地化名）。
 *
 * 证据：
 * - 标准语言码表：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/Qi.js`
 *   的 `ni`（128 个码，含 `auto`）；`jV.js:4` `import { bs, ni } from "./Qi.js"`，
 *   原版 `We()`（jV.js:326-367）用它做语言码归一。
 * - 同一张码表在 UI 侧也用：`options/Zi.js` 的 `mi`（128）、`popup/popup.js:10005`
 *   的 `Kr`（128）—— 三处列表逐项一致。
 * - 语言名：`options/Zi.js` 的 `Xj`（原生名）/ `v1`（英文名）/ `T1`（简体中文名）/
 *   `x1`（繁体中文名）/ `S1`（日文名）/ `C1`（韩文名）；
 *   popup 侧同名副本见 `popup/popup.js:55335` 的 `Xi()`（`v8`/`f1`/`h1`/`y1`/`b1`/`A1`）。
 *
 * 为什么要有这张表：本项目此前只有 12 种语言（`src/shared/languages.ts`），
 * 且 `normalizeLangCode()` 拿 70 项的 `GOOGLE_LANG_MAP` 当「标准码表」⇒
 * 原版 128 个码里有 **58 个被折叠成 `auto`**，导致
 * ① UI 选不到这些语言；② 同语言判定 `Yr()` 对这些码产生假阳性
 * （源/目标都变 `auto` ⇒ 误判同语言 ⇒ 段落被跳过）。
 *
 * ⚠️ **本脚本是「一次性代码生成」**：生成结果提交进 `src/`，
 * 由 `npm run verify:config` 的逐字比对守住（与站点规则同一思路）。
 *
 * 用法：node scripts/gen-languages-data.mjs
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const QI = join(root, 'recovery-v1.34.4-unpack', 'wakaru-unpack', 'content_main', 'Qi.js')
const ZI = join(root, 'recovery-v1.34.4-unpack', 'wakaru-unpack', 'options', 'Zi.js')
const OUT = join(root, 'src', 'shared', 'languages-data.ts')

/**
 * 从原版文件里读出语言码表与 6 套语言名。
 *
 * 导出给 `scripts/verify-config-parity.mjs` 复用 ⇒ 生成器与门禁共用一份解析。
 */
export function buildLanguageData() {
  // ⚠️ 证据源**不入库**（SPEC §A.5：`recovery-*/wakaru-unpack/` 是第三方解包副本，
  //   `.gitignore` 整体屏蔽）⇒ 干净克隆里这两个文件不存在。
  //   门禁（`verify:config`）复用本函数做逐字比对，若直接 `readFileSync` 会抛
  //   ENOENT ⇒ **整个 `npm run check` 崩溃**（缺的只是证据，不是产物）。
  //   产物 `src/shared/languages-data.ts` 已入库 ⇒ 证据缺失时回退「无期望值」，
  //   由调用方跳过这一节并显式记 notVerifiable，而不是失败。
  if (!existsSync(QI) || !existsSync(ZI)) return null
  const qi = readFileSync(QI, 'utf8')
  const zi = readFileSync(ZI, 'utf8')

  /** 取 `name = {` 起始的对象字面量块（按缩进找配对的 `}`）。 */
  function readObjectBlock(source, name) {
    const match = new RegExp(`(?<![A-Za-z0-9_$])${name} = \\{`).exec(source)
    if (!match) throw new Error(`原版文件里找不到 ${name} = {`)
    const start = match.index
    const rest = source.slice(start)
    const end = /\n(\s*)\}/.exec(rest)
    if (!end) throw new Error(`${name} 的对象块没有闭合`)
    return rest.slice(0, end.index + end[0].length)
  }

  /** 取 `name = [` 起始的字符串数组。 */
  function readStringArray(source, name) {
    const match = new RegExp(`(?<![A-Za-z0-9_$])${name} = \\[`).exec(source)
    if (!match) throw new Error(`原版文件里找不到 ${name} = [`)
    const start = match.index
    const open = source.indexOf('[', start)
    const end = source.indexOf(']', open)
    if (open < 0 || end < 0) throw new Error(`${name} 的数组没有闭合`)
    return source
      .slice(open + 1, end)
      .split(',')
      .map((item) => item.trim().replace(/^"|"$/g, ''))
      .filter(Boolean)
  }

  /** 解析原版的对象字面量（只接受 `key: "value"` 形态）。 */
  function readNameMap(source, name) {
    const map = new Map()
    for (const line of readObjectBlock(source, name).split('\n')) {
      const match = /^\s*(?:"([^"]+)"|([A-Za-z0-9_]+))\s*:\s*"((?:[^"\\]|\\.)*)"\s*,?\s*$/.exec(
        line,
      )
      if (!match) continue
      map.set(match[1] ?? match[2], match[3])
    }
    return map
  }

  const codes = readStringArray(qi, 'ni')
  const maps = {
    native: readNameMap(zi, 'Xj'),
    en: readNameMap(zi, 'v1'),
    zhCN: readNameMap(zi, 'T1'),
    zhTW: readNameMap(zi, 'x1'),
    ja: readNameMap(zi, 'S1'),
    ko: readNameMap(zi, 'C1'),
  }
  for (const code of codes) {
    for (const [label, map] of Object.entries(maps)) {
      if (!map.has(code)) throw new Error(`${label} 缺少语言码 ${code}`)
    }
  }
  const entries = codes.map((code) => ({
    code,
    native: maps.native.get(code),
    en: maps.en.get(code),
    zhCN: maps.zhCN.get(code),
    zhTW: maps.zhTW.get(code),
    ja: maps.ja.get(code),
    ko: maps.ko.get(code),
  }))
  // `<all>`（全部语言）：原版 `ni` 码表里**没有**它，但 6 套语言名表里都有
  // （`options/Zi.js`：`Xj["<all>"] = "All Languages"`、`T1["<all>"] = "所有语言"` …），
  // 且原版设置页的语言多选器会把它追加进候选
  // （`N4()`：`languages.concat("<all>")`，options/entry.js:33070）。
  // ⇒ 这里补进数据表，让 `languageLabel('<all>')` 能出原版的名字。
  if (maps.native.has('<all>')) {
    entries.push({
      code: '<all>',
      native: maps.native.get('<all>'),
      en: maps.en.get('<all>'),
      zhCN: maps.zhCN.get('<all>'),
      zhTW: maps.zhTW.get('<all>'),
      ja: maps.ja.get('<all>'),
      ko: maps.ko.get('<all>'),
    })
  }
  return entries
}

/** 生成 `src/shared/languages-data.ts` 的文本。 */
export function renderModule(entries) {
  const lines = []
  lines.push('/**')
  lines.push(
    ' * **语言名数据表**（原版 128 个语言码 × 6 套本地化名 + `<all>`，**自动生成，勿手改**）。',
  )
  lines.push(' *')
  lines.push(' * 生成命令：`node scripts/gen-languages-data.mjs`')
  lines.push(' *')
  lines.push(' * 数据源（原版 v1.34.4）：')
  lines.push(' * - 语言码表 `ni`：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/Qi.js`')
  lines.push(' *   （与 `options/Zi.js` 的 `mi`、`popup/popup.js:10005` 的 `Kr` 逐项一致）')
  lines.push(' * - 语言名：`options/Zi.js` 的 `Xj`（原生）/ `v1`（英文）/ `T1`（简体中文）')
  lines.push(' *   / `x1`（繁体中文）/ `S1`（日文）/ `C1`（韩文）')
  lines.push(' *')
  lines.push(' * 标签合成规则复刻原版 `Ht()`（`options/nn.js:28-58`）与 popup 的同名副本')
  lines.push(' * `Xi()`（`popup/popup.js:55335`）：界面语言命中 6 种本地化时用该语言的名称，')
  lines.push(' * 且语言码 ≠ 界面语言时追加「(原生名)」；否则用英文名 + 「(原生名)」。')
  lines.push(' */')
  lines.push('')
  lines.push('export interface LanguageNameEntry {')
  lines.push('  /** 语言码（如 `zh-CN`）。 */')
  lines.push('  code: string')
  lines.push('  /** 原生名（`Xj`）。 */')
  lines.push('  native: string')
  lines.push('  /** 英文名（`v1`）。 */')
  lines.push('  en: string')
  lines.push('  /** 简体中文名（`T1`）。 */')
  lines.push('  zhCN: string')
  lines.push('  /** 繁体中文名（`x1`，`zh-TW` 与 `zh-HK` 共用）。 */')
  lines.push('  zhTW: string')
  lines.push('  /** 日文名（`S1`）。 */')
  lines.push('  ja: string')
  lines.push('  /** 韩文名（`C1`）。 */')
  lines.push('  ko: string')
  lines.push('}')
  lines.push('')
  lines.push('/** 原版标准语言码表（`ni`，含 `auto`）。 */')
  lines.push('export const LANGUAGE_NAME_DATA: readonly LanguageNameEntry[] = Object.freeze([')
  for (const entry of entries) {
    const fields = Object.entries(entry)
      .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
      .join(', ')
    lines.push(`  { ${fields} },`)
  }
  lines.push('])')
  lines.push('')
  return lines.join('\n')
}

// —— 主流程（仅直接运行时执行）——
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const entries = buildLanguageData()
  writeFileSync(OUT, renderModule(entries))
  console.log(`已生成 ${OUT}（${entries.length} 个语言码，含 <all>）`)
}
