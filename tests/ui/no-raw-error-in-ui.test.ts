/**
 * 「不把内部错误甩给用户」门禁。
 *
 * 背景（F-213）：`patchConfig()` 保存失败时曾直接
 * `statusEl.textContent = response.error.message` ⇒ 设置页会显示
 * `Cannot read properties of undefined` 这类技术细节。
 *
 * 原版 `settingsV2.general.saveError` = 固定文案「保存未完成，请重试。」
 * （`options_v2.js:2400701` 的 `data-state="error"` 分支）。
 * 全仓**只有 2 处**文案带 `{error}` 插值（导入部分失败 / 删除术语快照失败）
 * —— 那两类用户需要知道细节，其余一律固定文案。
 *
 * 规则范围收窄（2026-12-05 二次校正）：
 * - ❌ 禁：**保存类**操作失败（`config:set` / `credential:set`）—— 用户不需要
 *   看到内部异常，统一「保存未完成，请重试。」
 * - ✅ 允许：**用户主动查询类**（拉取模型列表、测试凭证连通性）—— 原版没有
 *   这些功能（本项目自加），且用户需要知道原因（如「密钥无效」）。
 *
 * ⚠️ 第一版规则写成「src/ui 里一律禁止」，抓出 14 处，其中多数是查询类
 * ⇒ 属于**误报**。门禁必须贴着真实语义，否则会被当噪音忽略（同 F-208 的教训）。
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

/**
 * 允许暴露细节的**查询类**调用类型（用户主动发起、需要知道原因）。
 * 保存类（config:set / credential:set / provider:delete …）不在其中。
 */
const QUERY_TYPES = [
  'provider:fetch-models', // 拉取模型列表（本项目自加）
  'credential:test', // 测试凭证
  'provider:test',
  'service:test', // 测试翻译服务连通性（用户要知道「密钥无效」这类原因）
]

/** 从赋值语句往上找最近的 `send({ type: '…' })` 判定操作类别。 */
function surroundingType(lines: string[], idx: number): string {
  for (let i = idx; i >= Math.max(0, idx - 30); i -= 1) {
    const m = /type:\s*'([^']+)'/.exec(lines[i])
    if (m) return m[1]
  }
  return ''
}

function scan(file: string, src: string): string[] {
  const offenders: string[] = []
  const lines = src.split('\n')
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (!/(textContent|innerHTML|title)\s*=\s*[^;]*\berror\.message\b/.test(line)) continue
    // 显式豁免（必须写明理由）
    if (/ALLOWED-RAW-ERROR/.test(line) || /ALLOWED-RAW-ERROR/.test(lines[i - 1] ?? '')) continue
    // 查询类操作：允许把原因告诉用户
    const type = surroundingType(lines, i)
    if (QUERY_TYPES.includes(type)) continue
    offenders.push(`${file}:${i + 1}  [${type || '?'}]  ${line.trim().slice(0, 110)}`)
  }
  return offenders
}

describe('不把内部错误甩给用户', () => {
  it('src/ui 里不得把 error.message 直接写进可见元素', () => {
    const targets = [
      join(root, 'src', 'ui', 'options', 'index.ts'),
      join(root, 'src', 'ui', 'popup', 'index.ts'),
    ]
    const offenders: string[] = []
    for (const file of targets) {
      offenders.push(...scan(file, readFileSync(file, 'utf8')))
    }
    assert.deepEqual(
      offenders,
      [],
      `以下位置把内部错误直接显示给用户（应改成固定文案，见 F-213）：\n  ${offenders.join('\n  ')}`,
    )
  })
})
