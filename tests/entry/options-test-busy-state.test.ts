/**
 * F-386 · 所有大模型测速 / 保存（内含测速）按钮的加载态契约。
 *
 * 用户反馈：Options → 翻译服务 → 大模型配置，点「保存」会执行测速，
 * 上游慢时像僵死。要求按钮显示转圈 + 鼠标形状变化 + 及时提示「测试中…」，
 * **所有地方的大模型测速按钮都要同样处理**。
 *
 * 本文件用可控延迟的 `service:test` 桩，在请求在途时直接断言按钮 DOM，
 * 防止「只修一个按钮 / 异步结束后才恢复」的回归。
 */
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { parseUserSettings } from '../../src/shared/schema/user-settings.ts'
import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'
import { fillBuiltinForm, fillCustomForm } from './service-form-helpers.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>
let releaseTest: (() => void) | null = null
let testingStarted: (() => void) | null = null
let testShouldFail = false

const byId = (id: string) => document.getElementById(id) as HTMLElement
const click = (id: string): void => {
  byId(id).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
}

before(async () => {
  installed = installChromeMock({
    sendMessage: (message: unknown) => {
      const msg = message as { type: string }
      switch (msg.type) {
        case 'config:get':
          return { ok: true, data: { value: parseUserSettings({}).settings } }
        case 'provider:list':
          return { ok: true, data: { providers: [], credentialIds: [], diagnostics: [] } }
        case 'services:list':
          return {
            ok: true,
            data: { services: [{ id: 'bing', name: '微软翻译', group: 'free' }] },
          }
        case 'service:test':
          return new Promise((resolve) => {
            testingStarted?.()
            releaseTest = () =>
              resolve(
                testShouldFail
                  ? { ok: false, error: { code: 'x', message: '密钥无效' } }
                  : { ok: true, data: { sample: '示例译文', latencyMs: 12 } },
              )
          })
        case 'service-ai-settings:get':
          return { ok: true, data: { value: {}, defaults: {} } }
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

/** 挂起一次慢测速，返回「在途快照」采集函数与放行函数。 */
function holdTest(): { release: () => Promise<void> } {
  let resolveStarted: () => void = () => undefined
  const started = new Promise<void>((resolve) => {
    resolveStarted = resolve
  })
  testingStarted = () => resolveStarted()
  return {
    release: async () => {
      await started
      releaseTest?.()
      releaseTest = null
      await flush(10)
    },
  }
}

function assertBusy(id: string, originalText: string): void {
  const btn = byId(id) as HTMLButtonElement
  assert.equal(btn.dataset.testing, 'true', `${id} 应有 data-testing="true"`)
  assert.equal(btn.getAttribute('aria-busy'), 'true', `${id} 应有 aria-busy`)
  assert.equal(btn.disabled, true, `${id} 应禁用重复点击`)
  assert.match(btn.textContent ?? '', /测试中/, `${id} 文字应改为「测试中…」`)
  // 上一次测试若在中途离开，按钮原始文字已是「测试中…」⇒ 仅要求有加载态属性
  if (originalText !== '测试中…') {
    assert.notEqual(btn.textContent ?? '', originalText, `${id} 文字应从原值切换`)
  }
}

function assertRestored(id: string, originalText: string): void {
  const btn = byId(id) as HTMLButtonElement
  assert.equal(btn.dataset.testing, undefined, `${id} 应清除 data-testing`)
  assert.equal(btn.getAttribute('aria-busy'), null, `${id} 应清除 aria-busy`)
  assert.equal(btn.disabled, false, `${id} 应恢复可点击`)
  assert.equal(btn.textContent, originalText, `${id} 应恢复原文字`)
}

describe('F-386 · 大模型测速按钮加载态（慢上游不僵死）', () => {
  it('自定义模型 API「保存」：测速在途时按钮转圈 + 就近提示「测试中…」，结束后恢复', async () => {
    await fillCustomForm(dom, { id: 'acme-busy' })
    const save = byId('c-submit') as HTMLButtonElement
    const original = save.textContent ?? ''
    const hold = holdTest()
    click('c-submit')
    await flush(4)
    assertBusy('c-submit', original)
    assert.equal(byId('c-test-status').textContent, '', '保存提示不应显示在「测速」按钮旁')
    assert.match(byId('c-save-status').textContent ?? '', /测试中/)
    assert.ok(
      byId('c-save-status').closest('.svc-editor-actions'),
      '提示应在保存动作条内（取消左侧）',
    )
    assert.equal(
      byId('c-save-status').parentElement?.nextElementSibling?.id,
      'c-cancel',
      '提示应在「取消」左侧',
    )
    await hold.release()
    assertRestored('c-submit', original)
    assert.equal(byId('c-save-status').textContent, '')
  })

  it('第三方模型提供商「保存」：测速在途时按钮转圈 + 提示在「取消」左侧', async () => {
    await fillBuiltinForm(dom, { key: 'sk-busy' })
    const save = byId('b-save') as HTMLButtonElement
    const original = save.textContent ?? ''
    const hold = holdTest()
    click('b-save')
    await flush(4)
    assertBusy('b-save', original)
    assert.equal(byId('b-test-status').textContent, '', '保存提示不应显示在「测速」按钮旁')
    assert.match(byId('b-save-status').textContent ?? '', /测试中/)
    assert.ok(
      byId('b-save-status').closest('.svc-editor-actions'),
      '提示应在保存动作条内（取消左侧）',
    )
    assert.equal(
      byId('b-save-status').parentElement?.nextElementSibling?.id,
      'b-cancel',
      '提示应在「取消」左侧',
    )
    await hold.release()
    assertRestored('b-save', original)
    assert.equal(byId('b-save-status').textContent, '')
  })

  it('自定义表单「测速」按钮与第三方表单「测速」按钮同样显示加载态', async () => {
    const hold = holdTest()
    const cTest = byId('c-test') as HTMLButtonElement
    const cOriginal = cTest.textContent ?? ''
    await fillCustomForm(dom, { id: 'acme-busy-test' })
    click('c-test')
    await flush(4)
    assertBusy('c-test', cOriginal)
    assert.match(byId('c-test-status').textContent ?? '', /测试中/)
    await hold.release()
    assertRestored('c-test', cOriginal)

    const bTest = byId('b-test') as HTMLButtonElement
    const bOriginal = bTest.textContent ?? ''
    await fillBuiltinForm(dom, { key: 'sk-busy-test' })
    const hold2 = holdTest()
    click('b-test')
    await flush(4)
    assertBusy('b-test', bOriginal)
    assert.match(byId('b-test-status').textContent ?? '', /测试中/)
    await hold2.release()
    assertRestored('b-test', bOriginal)
  })

  it('测速失败也恢复按钮（不卡死），并在错误区显示原因', async () => {
    testShouldFail = true
    try {
      await fillCustomForm(dom, { id: 'acme-fail-busy' })
      const save = byId('c-submit') as HTMLButtonElement
      const original = save.textContent ?? ''
      const hold = holdTest()
      click('c-submit')
      await flush(4)
      assertBusy('c-submit', original)
      await hold.release()
      assertRestored('c-submit', original)
      assert.match(byId('c-error').textContent ?? '', /密钥无效/)
      assert.equal(
        byId('c-error').parentElement?.className,
        'svc-editor-save-feedback',
        '失败提示应在取消左侧',
      )
      assert.equal(byId('c-error').parentElement?.nextElementSibling?.id, 'c-cancel')
    } finally {
      testShouldFail = false
    }
  })
})
