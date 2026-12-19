#!/usr/bin/env node
/**
 * 生成 **语言名数据表**（原版 128 个语言码 × 6 套本地化名）。
 *
 * 证据（**当前基线 v1.36.5**，`recovery-v1.36.5-unpack/original-1365/content_main.js`）：
 * - 标准语言码表：`bi`（128 个码，含 `auto`）；原版用它做语言码归一。
 * - 同一张码表在 UI 侧也用：`options_v2.js` 的 `qi`（128）—— 两处逐项一致。
 * - 语言名（同文件，紧跟码表之后的对象字面量）：`nx`（英文名）/ `Hge`（原生名）/
 *   `rx`（简体中文名）/ `ix`（繁体中文名）/ `ox`（日文名）/ `ax`（韩文名）；
 *   各 132 键（128 码 + `<all>` + `placeholder`，生成时去掉 `placeholder`）。
 *
 * 历史基线 v1.35.4（已归档，不再参与生成/门禁）：`wakaru-unpack/options/lo.js`
 * 的 `JY`/`x4`/`S4`/`C4`/`w4`/`M4` 与 `content_main/Yi.js` 的 `Jr`。两版 128 码与
 * 6 套语言名 **逐项相同**（2026-12-19 实测），故切换证据源后产物零变化。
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
const SOURCE = join(root, 'recovery-v1.36.5-unpack', 'original-1365', 'content_main.js')
const OUT = join(root, 'src', 'shared', 'languages-data.ts')

/** 从 `open` 处的 `[` / `{` 读到配对闭合符（跳过字符串字面量）。 */
function readBalanced(source, open, openCh, closeCh) {
  let depth = 0
  let inStr = null
  let esc = false
  for (let i = open; i < source.length; i++) {
    const ch = source[i]
    if (inStr) {
      if (esc) esc = false
      else if (ch === '\\') esc = true
      else if (ch === inStr) inStr = null
      continue
    }
    if (ch === '"' || ch === "'") {
      inStr = ch
      continue
    }
    if (ch === openCh) depth++
    else if (ch === closeCh) {
      depth--
      if (depth === 0) return source.slice(open, i + 1)
    }
  }
  throw new Error('对象/数组字面量没有闭合')
}

/** 从原版文件里读出语言码表与 6 套语言名。
 *
 * 导出给 `scripts/verify-config-parity.mjs` 复用 ⇒ 生成器与门禁共用一份解析。
 */
export function buildLanguageData() {
  // 证据源**不入库**（SPEC §A.5：`original-1365/content_main.js` 是第三方解包副本，
  //   `.gitignore` 整体屏蔽，只放行 default_config.json），但它是**本机必有的取证目录**。
  //   缺失说明工作区不完整 ⇒ 显式抛错并给出恢复方法，不做“跳过比对”的降级。
  if (!existsSync(SOURCE)) {
    throw new Error(
      `缺少 v1.36.5 原版语言表证据：${SOURCE}\n` +
        '取证目录 recovery-v1.36.5-unpack/original-1365/ 是本机必备资产（不入库），' +
        '请从完整解包备份恢复（需 content_main.js）。',
    )
  }
  const source = readFileSync(SOURCE, 'utf8')

  // 语言码表：`bi=["auto","zh-CN","zh-TW",…]`（options_v2 的 `qi` 同内容）
  const codesMatch = /=\["auto","zh-CN","zh-TW"/.exec(source)
  if (!codesMatch) throw new Error('原版 content_main.js 里找不到语言码表 ["auto","zh-CN",…]')
  const codesOpen = source.indexOf('[', codesMatch.index)
  const codes = JSON.parse(readBalanced(source, codesOpen, '[', ']'))
  if (!Array.isArray(codes) || codes.length !== 128) {
    throw new Error(`语言码表应为 128 项，实际 ${codes.length}`)
  }

  // 六套语言名：紧跟码表之后的 6 个连续对象字面量（顺序固定：
  // 英文 / 原生 / 简中 / 繁中 / 日文 / 韩文）。用语义特征定位，不依赖压缩变量名。
  const order = ['en', 'native', 'zhCN', 'zhTW', 'ja', 'ko']
  const maps = {}
  let pos = codesOpen + readBalanced(source, codesOpen, '[', ']').length
  for (const name of order) {
    const mapRe = /\{(?:placeholder:"(?:[^"\\]|\\.)*",\s*)?af:/g
    mapRe.lastIndex = pos
    const match = mapRe.exec(source)
    if (!match) throw new Error(`找不到语言名映射（${name}）`)
    const literal = readBalanced(source, match.index, '{', '}')
    // 原版是可信的本地 JS 对象字面量；`Function` 能正确解析 \xE9 / \uXXXX 转义。
    const obj = Function(`"use strict"; return (${literal})`)()
    const map = new Map(Object.entries(obj).filter(([key]) => key !== 'placeholder'))
    for (const code of codes) {
      if (!map.has(code)) throw new Error(`${name} 缺少语言码 ${code}`)
    }
    maps[name] = map
    pos = match.index + literal.length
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
  // `<all>`（全部语言）：原版 `bi` 码表里**没有**它，但 6 套语言名表里都有
  // （`nx["<all>"] = "All Languages"` …），且原版设置页的语言多选器会把它追加进候选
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
  lines.push(' * 数据源（原版 v1.36.5）：')
  lines.push(' * - 语言码表 `bi`：`recovery-v1.36.5-unpack/original-1365/content_main.js`')
  lines.push(' *   （与 `options_v2.js` 的 `qi` 逐项一致）')
  lines.push(' * - 语言名（同文件）：`nx`（英文）/ `Hge`（原生）/ `rx`（简体中文）')
  lines.push(' *   / `ix`（繁体中文）/ `ox`（日文）/ `ax`（韩文）')
  lines.push(' *')
  lines.push(' * 标签合成规则复刻原版 `Ht()`（`options/nn.js:28-58`）与 popup 的同名副本')
  lines.push(' * `Xi()`（`popup/popup.js:55335`）：界面语言命中 6 种本地化时用该语言的名称，')
  lines.push(' * 且语言码 ≠ 界面语言时追加「(原生名)」；否则用英文名 + 「(原生名)」。')
  lines.push(' */')
  lines.push('')
  lines.push('export interface LanguageNameEntry {')
  lines.push('  /** 语言码（如 `zh-CN`）。 */')
  lines.push('  code: string')
  lines.push('  /** 原生名（`Hge`）。 */')
  lines.push('  native: string')
  lines.push('  /** 英文名（`nx`）。 */')
  lines.push('  en: string')
  lines.push('  /** 简体中文名（`rx`）。 */')
  lines.push('  zhCN: string')
  lines.push('  /** 繁体中文名（`ix`，`zh-TW` 与 `zh-HK` 共用）。 */')
  lines.push('  zhTW: string')
  lines.push('  /** 日文名（`ox`）。 */')
  lines.push('  ja: string')
  lines.push('  /** 韩文名（`ax`）。 */')
  lines.push('  ko: string')
  lines.push('}')
  lines.push('')
  lines.push('/** 原版标准语言码表（`bi`，含 `auto`）。 */')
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
