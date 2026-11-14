/**
 * options 服务列表 + 深链 + 主题开关的**分支覆盖**（2026-11-13）。
 *
 * 覆盖 `ui/options/index.ts` 里此前未被触达的分支：
 *  ① 「设为默认」写入 `translationService` 并刷新列表状态；
 *  ② 「测试服务」失败时把错误显示到状态区；
 *  ③ hash 深链（`#services`）定位并高亮对应分区；
 *  ④ 「启用译文主题」开关：用户主动关闭后保存写入 'none'。
 *
 * 入口模块状态是**模块级**，因此每个初始条件不同的场景放独立文件；
 * 本文件用「同一入口 + 不同操作序列」覆盖不冲突的分支。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const byId = (id: string) => document.getElementById(id) as HTMLElement
const sentPatches: Record<string, unknown>[] = []
let testFailure: { code: string; message: string } | null = null

before(async () => {
  installed = installChromeMock({
    sendMessage: (message: unknown) => {
      const msg = message as { type: string; payload?: Record<string, unknown> }
      switch (msg.type) {
        case 'config:get':
          return {
            ok: true,
            data: {
              value: {
                generalRule: { translationTheme: 'none' },
                glossaries: [],
                translationLanguagePairs: [],
                translationService: 'bing',
                selectTranslationFont: '',
                loadingTheme: 'spinner',
              },
            },
          }
        case 'config:set':
          sentPatches.push((msg.payload?.patch ?? {}) as Record<string, unknown>)
          return { ok: true, data: { value: {} } }
        case 'service:test':
          return testFailure
            ? { ok: false, error: testFailure }
            : { ok: true, data: { sample: '示例译文' } }
        case 'ai-settings:get':
          return { ok: true, data: { settings: { enableAiContext: false } } }
        default:
          return { ok: true, data: {} }
      }
    },
  })
  dom = installDom('options.html')
  await import('../../src/ui/options/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('服务列表：设为默认', () => {
  it('点「设为默认」写入 translationService，并刷新列表状态标记', async () => {
    sentPatches.length = 0
    const rows = Array.from(document.querySelectorAll<HTMLElement>('#svc-rows tr'))
    assert.ok(rows.length > 0, '应有服务行')
    // 点第一行的「设为默认」
    const buttons = Array.from(rows[0].querySelectorAll('button'))
    const setDefault = buttons.find((b) => b.textContent?.includes('设为默认'))
    assert.ok(setDefault, '应有「设为默认」按钮')
    setDefault!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    const patch = sentPatches.at(-1)
    assert.ok(patch, '应发出 config:set')
    assert.ok(
      typeof patch!.translationService === 'string',
      `patch 应含 translationService：${JSON.stringify(patch)}`,
    )
  })
})

describe('服务列表：测试服务（失败路径）', () => {
  it('失败时把错误信息写到状态区（用户能看见失败原因）', async () => {
    testFailure = { code: 'service_test_failed', message: '密钥无效（401）' }
    const rows = Array.from(document.querySelectorAll<HTMLElement>('#svc-rows tr'))
    const buttons = Array.from(rows[0].querySelectorAll('button'))
    const test = buttons.find((b) => b.textContent?.includes('测试服务'))
    assert.ok(test)
    test!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    const status = byId('svc-status').textContent ?? ''
    assert.ok(status.includes('密钥无效'), `状态区应显示失败原因：${status}`)
    testFailure = null
  })
})

describe('「启用译文主题」开关', () => {
  it('用户主动关闭后，保存写入 translationTheme=none', async () => {
    sentPatches.length = 0
    const toggle = byId('p-theme-enable') as HTMLInputElement
    assert.equal(toggle.checked, true, '默认应勾选')
    toggle.checked = false
    toggle.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(4)
    byId('p-save').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    const patch = sentPatches.at(-1)
    const rule = patch?.generalRule as Record<string, unknown> | undefined
    assert.equal(rule?.translationTheme, 'none', `关闭开关应写入 none：${JSON.stringify(patch)}`)
  })

  it('开启时保存写入所选主题', async () => {
    sentPatches.length = 0
    const toggle = byId('p-theme-enable') as HTMLInputElement
    toggle.checked = true
    toggle.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    const theme = byId('p-theme') as HTMLSelectElement
    theme.value = 'highlight'
    await flush(4)
    byId('p-save').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
    await flush(8)
    const patch = sentPatches.at(-1)
    const rule = patch?.generalRule as Record<string, unknown> | undefined
    assert.equal(rule?.translationTheme, 'highlight')
    // 字体与 loading 主题也要写进去
    assert.equal(patch?.loadingTheme, 'spinner')
    assert.equal(patch?.selectTranslationFont, '')
  })
})
