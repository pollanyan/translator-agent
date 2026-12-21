#!/usr/bin/env node
/**
 * 把原版 v1.36.5 的**对齐基线数据**同步进仓库（`data/align/`），
 * 并重建扩展运行时数据 `data/site-rules.json`。
 *
 * ## 为什么有这个脚本
 *
 * 取证资产（`recovery-v1.36.5-unpack/`）是原版对齐的参考源，不入库。
 * 扩展正常构建、检查与测试**不读取证资产，也不读对齐基线**：
 * `data/site-rules.json` 是本扩展的运行时数据（随仓库分发，构建直接读取）。
 *
 * 其余原版快照只服务于**原版对齐路径**（`CONTRIBUTING.md`「原版基线与同步」）：
 *
 * | 文件 | 内容 | 消费方 |
 * | --- | --- | --- |
 * | `data/site-rules.json` | 814 条站点规则（扩展运行时数据） | `npm run build`、规则单测 |
 * | `data/align/original-config.json` | 原版出厂配置（不含 `rules`） | 对齐检查 `verify:config` |
 * | `data/align/original-languages.json` | 128 语言码 + `<all>` × 6 套语言名 | 对齐检查 `verify:config` / `test:align` |
 * | `data/align/original-zh-cn.json` | 已建立映射的原版中文文案 | 对齐检查 `audit:text` / `test:align` |
 * | `data/align/baseline.json` | 来源版本 / 文件哈希 / 条目数 | 溯源与 `--check` |
 *
 * ## 什么时候跑
 *
 * **修 BUG、补复刻遗漏或原版发布新版本、决定对齐时**（不是每次日常构建）：
 *
 * ```sh
 * # 1. 准备新版本解包副本（见 tools/prepare-original-plugin.mjs / docs/process/HANDOFF.md）
 * # 2. 改 tools/lib/original-plugin.mjs 的 BASELINE_VERSION
 * # 3. 重新生成基线数据，并查看变更摘要
 * npm run sync:original
 * # 4. 逐条评估变更，决定是否把有价值的更新纳入本项目
 * # 5. 跑对齐门禁（需要本机取证资产）
 * npm run check:align
 * ```
 *
 * `--check` 只比较、不写盘：仓库内数据与当前取证副本不一致时退出码 1
 * （`npm run check:align` 的第一步就是它，防止「取证副本换了、仓库数据没更新」）。
 */

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { resolveOriginalPluginDir } from '../tools/lib/original-plugin.mjs'
import { buildLanguageData } from './gen-languages-data.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dataDir = join(root, 'data')
const alignDir = join(dataDir, 'align')
const checkOnly = process.argv.includes('--check')
if (!checkOnly) {
  mkdirSync(dataDir, { recursive: true })
  mkdirSync(alignDir, { recursive: true })
}

const sha256 = (text) => createHash('sha256').update(text).digest('hex')
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))

/** 把对象写成稳定的 2 空格 JSON（末尾带换行，便于逐行 diff）。 */
function writeJsonIfChanged(rel, value) {
  const path = join(dataDir, rel)
  const next = `${JSON.stringify(value, null, 2)}\n`
  const prev = existsSync(path) ? readFileSync(path, 'utf8') : null
  if (prev === next) return { rel, changed: false, prev: null, next: value }
  if (!checkOnly) {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, next)
  }
  return { rel, changed: true, prev: prev === null ? null : JSON.parse(prev), next: value }
}

/** 按 `id` 比较两组规则的增删改。 */
function diffRules(prev, next) {
  const before = new Map((prev ?? []).map((rule) => [rule.id, JSON.stringify(rule)]))
  const after = new Map(next.map((rule) => [rule.id, JSON.stringify(rule)]))
  const added = [...after.keys()].filter((id) => !before.has(id))
  const removed = [...before.keys()].filter((id) => !after.has(id))
  const changed = [...after.keys()].filter(
    (id) => before.has(id) && before.get(id) !== after.get(id),
  )
  return { added, removed, changed }
}

/** 按顶层键比较两份配置。 */
function diffTopLevel(prev, next) {
  const added = []
  const removed = []
  const changed = []
  for (const key of new Set([...Object.keys(prev ?? {}), ...Object.keys(next)])) {
    if (!(key in (prev ?? {}))) added.push(key)
    else if (!(key in next)) removed.push(key)
    else if (JSON.stringify(prev[key]) !== JSON.stringify(next[key])) changed.push(key)
  }
  return { added, removed, changed }
}

/** 打印一组差异（只列前 10 个，避免刷屏）。 */
function describe(label, diff) {
  const parts = []
  for (const kind of ['added', 'removed', 'changed']) {
    const list = diff[kind]
    if (!list?.length) continue
    const sample = list.slice(0, 10).join(', ')
    parts.push(
      `${kind} ${list.length}${list.length > 10 ? `（前 10：${sample}）` : `（${sample}）`}`,
    )
  }
  return parts.length ? `${label}：${parts.join('；')}` : null
}

// —— 读取取证副本 ——
const originalDir = resolveOriginalPluginDir()
const configPath = join(originalDir, 'default_config.json')
const contentPath = join(originalDir, 'content_main.js')
const localePath = join(originalDir, 'locales', 'zh-CN.json')

for (const [label, path] of [
  ['出厂配置', configPath],
  ['content 主包', contentPath],
  ['中文语言包', localePath],
]) {
  if (!existsSync(path)) {
    throw new Error(`缺少${label}：${path}\n请恢复完整的 v1.36.5 解包副本后再同步。`)
  }
}

const configRaw = readFileSync(configPath, 'utf8')
const config = JSON.parse(configRaw)
const rules = Array.isArray(config.rules) ? config.rules : []
if (rules.length === 0) throw new Error('原版出厂配置里没有 rules 数组')

const configWithoutRules = { ...config }
delete configWithoutRules.rules

const languages = buildLanguageData()
const mapping = readJson(join(root, 'docs', 'process', 'i18n-key-mapping.json'))
const zhCN = readJson(localePath)
const mappedText = {}
for (const key of Object.values(mapping.mapping ?? {})) {
  if (typeof zhCN[key] === 'string') mappedText[key] = zhCN[key]
}

const baseline = {
  baselineVersion: '1.36.5',
  source: 'recovery-v1.36.5-unpack/original-1365/',
  sourceSha256: {
    defaultConfig: sha256(configRaw),
    contentMain: sha256(readFileSync(contentPath, 'utf8')),
  },
  counts: {
    rules: rules.length,
    configTopLevelKeys: Object.keys(configWithoutRules).length,
    languages: languages.length,
    mappedTexts: Object.keys(mappedText).length,
  },
}

// —— 生成 / 比较 ——
const results = [
  writeJsonIfChanged('site-rules.json', rules),
  writeJsonIfChanged('align/original-config.json', configWithoutRules),
  writeJsonIfChanged('align/original-languages.json', languages),
  writeJsonIfChanged('align/original-zh-cn.json', mappedText),
  writeJsonIfChanged('align/baseline.json', baseline),
]

const changed = results.filter((r) => r.changed)
const mode = checkOnly ? '检查' : '同步'
console.log(`[${mode}] 基线数据来源：v${baseline.baselineVersion}（${originalDir}）`)
console.log(
  `[${mode}] 规则 ${baseline.counts.rules} 条 · 配置顶层 ${baseline.counts.configTopLevelKeys} 项 · ` +
    `语言 ${baseline.counts.languages} 条 · 映射文案 ${baseline.counts.mappedTexts} 条`,
)

if (changed.length === 0) {
  console.log(`[${mode}] ✅ 基线数据与当前取证副本一致`)
  process.exit(0)
}

for (const result of changed) {
  if (result.rel === 'site-rules.json') {
    const message = describe('站点规则', diffRules(result.prev, result.next))
    if (message) console.log(`[${mode}] ${message}`)
  } else if (result.rel === 'align/original-config.json') {
    const message = describe('出厂配置', diffTopLevel(result.prev, result.next))
    if (message) console.log(`[${mode}] ${message}`)
  } else if (result.rel === 'align/original-languages.json') {
    const before = new Map((result.prev ?? []).map((entry) => [entry.code, JSON.stringify(entry)]))
    const after = new Map(result.next.map((entry) => [entry.code, JSON.stringify(entry)]))
    const diff = {
      added: [...after.keys()].filter((code) => !before.has(code)),
      removed: [...before.keys()].filter((code) => !after.has(code)),
      changed: [...after.keys()].filter(
        (code) => before.has(code) && before.get(code) !== after.get(code),
      ),
    }
    const message = describe('语言表', diff)
    if (message) console.log(`[${mode}] ${message}`)
  } else if (result.rel === 'align/original-zh-cn.json') {
    const message = describe('原版中文文案', diffTopLevel(result.prev, result.next))
    if (message) console.log(`[${mode}] ${message}`)
  } else {
    console.log(`[${mode}] ${result.rel} 有变化`)
  }
}

if (checkOnly) {
  console.error(
    `[检查] ❌ 基线数据与当前取证副本不一致（${changed.length} 个文件）\n` +
      '  取证副本已更新？运行 `npm run sync:original` 重新生成并逐条评估变更。',
  )
  process.exit(1)
}

console.log(`[同步] ✅ 已更新 ${changed.length} 个文件：${changed.map((r) => r.rel).join(', ')}`)
