#!/usr/bin/env node
/**
 * 判断「原版 locale 里的某条文案，v1.35.4 代码里到底用不用」。
 *
 * 为什么需要：`locales/zh-CN.json` 有 **3061** 键，其中约 **23%** 是历史版本
 * 删功能后留下的**死文案**。只查 locale 会得出「原版有这个功能」的错误结论
 * （F-215 实证：`includeSecrets` / `unknownKeys` 两条都白查了）。
 *
 * 用法：
 *   node tools/check-original-key.mjs includeSecrets
 *   node tools/check-original-key.mjs settingsV2.webpage.defaultMode
 *   node tools/check-original-key.mjs --dead-list        # 列出全部死键
 *
 * 输出四种状态：
 *   在用     代码里能找到该 key
 *   换名了   locale 里有、代码没有，但语义相近的 key 在用（需人工确认）
 *   残留     代码里零出现 ⇒ 不是缺口
 */

import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const origDir = join(root, 'recovery-v1.35.4-unpack', 'original-1354')

let code = ''
for (const f of readdirSync(origDir)) {
  if (!f.endsWith('.js')) continue
  code += readFileSync(join(origDir, f), 'utf8')
}
const locale = JSON.parse(readFileSync(join(origDir, 'locales', 'zh-CN.json'), 'utf8'))

const args = process.argv.slice(2)
if (args.includes('--dead-list')) {
  const dead = Object.keys(locale).filter((k) => typeof locale[k] === 'string' && !code.includes(k))
  console.log(`locale 共 ${Object.keys(locale).length} 键，代码零出现 ${dead.length} 个：`)
  for (const k of dead) console.log(' ', k)
  process.exit(0)
}

const key = args[0]
if (!key) {
  console.error('用法: node tools/check-original-key.mjs <key> | --dead-list')
  process.exit(2)
}

const inLocale = Object.prototype.hasOwnProperty.call(locale, key)
const inCode = code.includes(key)
const count = code.split(key).length - 1

console.log(`key: ${key}`)
console.log(`  locale: ${inLocale ? `有 →「${locale[key]}」` : '无'}`)
console.log(`  代码:   ${inCode ? `${count} 处` : '零出现'}`)

if (inCode) {
  console.log('  ⇒ ✅ **在用**（原版有这个功能）')
} else if (inLocale) {
  console.log('  ⇒ ⚠️ **文案残留**（原版已删该功能）—— 不是缺口')
  console.log('     但先确认不是「换名了」，见 ALIGNMENT F-215 的对照表')
} else {
  console.log('  ⇒ ❓ locale 与代码都没有 —— 该 key 在本项目里查错了地方')
}
