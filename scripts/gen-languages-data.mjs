#!/usr/bin/env node
/**
 * 生成 **语言名数据表**（原版 128 个语言码 × 6 套本地化名）。
 *
 * 证据（**当前基线 v1.35.4**，`recovery-v1.35.4-unpack/wakaru-unpack/`）：
 * - 标准语言码表：`content_main/Yi.js` 的 `Jr`（128 个码，含 `auto`）；
 *   原版 `We()` 用它做语言码归一。
 * - 同一张码表在 UI 侧也用：`options/lo.js` 的 `pi`（128）—— 两处逐项一致
 *   （实测 128/128 相同）。
 * - 语言名：`options/lo.js` 的 `JY`（原生名）/ `x4`（英文名）/ `S4`（简体中文名）/
 *   `C4`（繁体中文名）/ `w4`（日文名）/ `M4`（韩文名）；各 133 键（128 码 + `<all>`）。
 *
 * 历史基线 v1.34.4（已归档，不再参与生成/门禁）：`content_main/Qi.js` 的 `ni`、
 * `options/Zi.js` 的 `Xj`/`v1`/`T1`/`x1`/`S1`/`C1`。两版 128 码与 6 套语言名
 * **逐项相同**（已实测），故切换证据源后产物零变化。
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
const QI = join(root, 'recovery-v1.35.4-unpack', 'wakaru-unpack', 'content_main', 'Yi.js')
const ZI = join(root, 'recovery-v1.35.4-unpack', 'wakaru-unpack', 'options', 'lo.js')
const OUT = join(root, 'src', 'shared', 'languages-data.ts')

/**
 * 从原版文件里读出语言码表与 6 套语言名。
 *
 * 导出给 `scripts/verify-config-parity.mjs` 复用 ⇒ 生成器与门禁共用一份解析。
 */
export function buildLanguageData() {
  // 证据源**不入库**（SPEC §A.5：`recovery-*/wakaru-unpack/` 是第三方解包副本，
  //   `.gitignore` 整体屏蔽），但它是**本机必有的取证目录**（见 docs/INDEX.md §6.2）。
  //   缺失说明工作区不完整 ⇒ 显式抛错并给出恢复方法，不做“跳过比对”的降级。
  for (const [label, path] of [
    ['v1.35.4 语言码表', QI],
    ['v1.35.4 语言名表', ZI],
  ]) {
    if (!existsSync(path)) {
      throw new Error(
        `缺少${label}证据：${path}\n` +
          '取证目录 recovery-v1.35.4-unpack/ 是本机必备资产（不入库），请从备份恢复：\n' +
          '  ~/translator-agent-recovery-archive/',
      )
    }
  }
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

  const codes = readStringArray(qi, 'Jr')
  const maps = {
    native: readNameMap(zi, 'JY'),
    en: readNameMap(zi, 'x4'),
    zhCN: readNameMap(zi, 'S4'),
    zhTW: readNameMap(zi, 'C4'),
    ja: readNameMap(zi, 'w4'),
    ko: readNameMap(zi, 'M4'),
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
  lines.push(' * 数据源（原版 v1.35.4）：')
  lines.push(' * - 语言码表 `Jr`：`recovery-v1.35.4-unpack/wakaru-unpack/content_main/Yi.js`')
  lines.push(' *   （与 `options/lo.js` 的 `pi` 逐项一致）')
  lines.push(' * - 语言名：`options/lo.js` 的 `JY`（原生）/ `x4`（英文）/ `S4`（简体中文）')
  lines.push(' *   / `C4`（繁体中文）/ `w4`（日文）/ `M4`（韩文）')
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
