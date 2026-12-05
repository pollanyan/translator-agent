#!/usr/bin/env node
/**
 * 审计：设置页写入的配置字段，是否有**消费端**。
 * 「写了配置但没人读」= 假对齐（点开关没反应）。
 *
 * 已知白名单（每项必须写明理由）。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (p.endsWith('.ts')) out.push(p)
  }
  return out
}

const uiSrc = walk(join(root, 'src', 'ui'))
  .map((f) => readFileSync(f, 'utf8'))
  .join('\n')
// 消费端 = content + background + shared（schema 也算声明）
const consumerSrc = [
  ...walk(join(root, 'src', 'content')),
  ...walk(join(root, 'src', 'background')),
  ...walk(join(root, 'src', 'shared')),
]
  .map((f) => readFileSync(f, 'utf8'))
  .join('\n')
// 仅在诊断时使用；保留 `_` 前缀表示「有意未用」，避免 no-unused-vars 报错。
const _uiOnly = walk(join(root, 'src', 'ui'))
  .map((f) => readFileSync(f, 'utf8'))
  .join('\n')

const written = new Set()
for (const m of uiSrc.matchAll(/patch:\s*\{([\s\S]{0,400}?)\}/g)) {
  for (const k of m[1].matchAll(/([a-zA-Z][a-zA-Z0-9_]*)\s*:/g)) written.add(k[1])
}
for (const m of uiSrc.matchAll(/generalRule:\s*\{([\s\S]{0,600}?)\}/g)) {
  for (const k of m[1].matchAll(/([a-zA-Z][a-zA-Z0-9_]*)\s*:/g)) written.add(k[1])
}

/** 只在 UI 内部消费（popup/options 自用），不算缺口。 */
const UI_ONLY = new Set([
  'popupMode', // popup 自己渲染（renderSimpleMode）
  'simpleModeDisabledFeatures', // 同上
  'assistantId', // 仅配置保真；AI 专家子系统 §3.2 未实现
  'interfaceLanguage', // options 自身 i18n
])
const NOISE = new Set([
  'patch',
  'payload',
  'type',
  'ok',
  'data',
  'providerId',
  'width',
  'height',
  'name',
  'value',
  'enabled',
  'id',
  'key',
  'label',
  'theme',
  'length',
  'test',
  'mode',
  'size',
  'total',
  'default',
  'text',
  'url',
  'from',
  'to',
  'service',
])

const dead = [...written].filter(
  (k) => !NOISE.has(k) && !UI_ONLY.has(k) && !consumerSrc.includes(k),
)

console.log(`UI 写入字段 ${written.size} 个`)
console.log(`content/background/shared 零引用且未登记: ${dead.length}`)
for (const d of dead.sort()) console.log('  ', d)
if (dead.length) {
  console.log('\n要么补消费端，要么加进 UI_ONLY 并写明理由。')
  if (process.argv.includes('--strict')) process.exit(1)
} else {
  console.log('✅ 无未定性的「写了没人读」字段。')
}
