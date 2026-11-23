/**
 * popup「总是翻译 {语言} 页面」（v0.0.52 · ALIGNMENT F-068）。
 *
 * 覆盖原版 `Fm()` More 抽屉第三行（popup.js:93982-93988）：
 *  ① 整行**仅在「当前页语言 ≠ auto」时出现**（原版 `Ae`，popup.js:93922）；
 *  ② 标签 = `t_1("alwaysTranslateSomeLanguage", {language})`，language 取
 *     `Xi(currentLang, interfaceLanguage, false, true)`（本地化语言名）；
 *  ③ 勾选态 = `translationLanguagePattern.matches.includes(currentLang)`（原版 `P`）；
 *  ④ 勾上 ⇒ `matches` 加该语言 + `excludeMatches` 删该语言；
 *     取消 ⇒ 两个列表都删该语言（原版 `O()`）。
 *
 * 注：popup 的配置只在 init 时读一次（无 onMessage/storage 监听），
 * 所以初始状态用 `config:get` 的返回值构造，后续状态由 `config:set` 的回包更新。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

const byId = (id: string) => document.getElementById(id) as HTMLElement
const configSets: Record<string, unknown>[] = []
const pageLanguage: string | undefined = 'en'
let pattern: { matches: string[]; excludeMatches: string[] } = {
  matches: ['en'],
  excludeMatches: ['en'],
}

async function click(id: string): Promise<void> {
  byId(id).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  await flush(8)
}

before(async () => {
  installed = installChromeMock({
    sendMessage: (message: unknown) => {
      const msg = message as { type: string; payload?: Record<string, unknown> }
      switch (msg.type) {
        case 'services:list':
          return { ok: true, data: { services: [{ id: 'bing', name: '微软翻译', group: 'free' }] } }
        case 'config:get':
          return {
            ok: true,
            data: {
              value: {
                translationService: 'bing',
                translationLanguagePattern: pattern,
              },
            },
          }
        case 'status:query':
          return {
            ok: true,
            data: {
              translated: false,
              mode: 'dual',
              translatedCount: 0,
              running: false,
              ...(pageLanguage ? { sourceLanguage: pageLanguage } : {}),
            },
          }
        case 'config:set': {
          const patch = (msg.payload?.patch ?? {}) as Record<string, unknown>
          configSets.push(patch)
          if (patch.translationLanguagePattern) {
            pattern = patch.translationLanguagePattern as typeof pattern
          }
          return { ok: true, data: { value: { translationLanguagePattern: pattern } } }
        }
        default:
          return { ok: true, data: {} }
      }
    },
    tabsSendMessage: async () => undefined,
  })
  dom = installDom('popup.html')
  await import('../../src/ui/popup/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('popup：总是翻译 {语言} 页面（原版 More 抽屉第三行）', () => {
  it('整行存在，且当前页语言 ≠ auto 时显示', async () => {
    const row = byId('always-translate-lang-row')
    assert.ok(row, '抽屉里应有「总是翻译 {语言} 页面」开关行')
    const toggle = byId('always-translate-lang') as HTMLInputElement
    assert.equal(toggle.getAttribute('role'), 'switch')
    await click('open-more')
    assert.equal(row.hidden, false, '页面语言为 en ⇒ 整行应出现（原版 Ae）')
  })

  it('标签用本地化语言名（原版 Xi()，不带原生名后缀）', () => {
    const text = byId('always-translate-lang-text').textContent ?? ''
    assert.ok(text.includes('总是翻译'), `标签应含「总是翻译」，实际：${text}`)
    assert.ok(text.includes('英语'), `标签应含本地化语言名，实际：${text}`)
    assert.ok(!text.includes('English'), '原版此处用本地化名，不带原生名后缀')
  })

  it('勾选态回填 translationLanguagePattern.matches（原版 P）', () => {
    const toggle = byId('always-translate-lang') as HTMLInputElement
    assert.equal(toggle.checked, true, 'matches 含页面语言 ⇒ 已勾选')
  })

  it('取消 ⇒ 两个列表都删该语言（原版 O 的 false 分支）', async () => {
    configSets.length = 0
    const toggle = byId('always-translate-lang') as HTMLInputElement
    toggle.checked = false
    toggle.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(10)
    const patch = configSets.at(-1)
    assert.ok(patch, '应发出 config:set')
    assert.deepEqual(patch?.translationLanguagePattern, {
      matches: [],
      excludeMatches: [],
    })
  })

  it('勾上 ⇒ matches 加该语言、excludeMatches 删该语言（原版 O 的 true 分支）', async () => {
    configSets.length = 0
    const toggle = byId('always-translate-lang') as HTMLInputElement
    toggle.checked = true
    toggle.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await flush(10)
    const patch = configSets.at(-1)
    assert.ok(patch, '应发出 config:set')
    assert.deepEqual(patch?.translationLanguagePattern, {
      matches: ['en'],
      excludeMatches: [],
    })
  })
})
