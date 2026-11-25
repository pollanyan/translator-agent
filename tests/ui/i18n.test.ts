/**
 * `src/ui/i18n.ts` 的文案读取与 DOM 替换契约。
 *
 * 覆盖：中/英双语文案、{N} 占位符（含 undefined 的行为保持）、缺键、
 * 五种 data-i18n* 属性、空消息时保留 HTML 中文 fallback、
 * 产物不得残留会被 Chrome 消费的 `$N`（2026-11-13 真浏览器回归）。
 * 文案源与 22 语言一致性由 `npm run verify:i18n` 单独校验。
 */

import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { after, before, describe, it } from 'node:test'

import { JSDOM } from 'jsdom'

import { applyI18n, loadUiLocale, setUiMessageOverride, t } from '../../src/ui/i18n.ts'
import { installChromeMock, installDom, type Installed } from '../entry/mock-env.ts'

type Messages = Record<string, { message: string }>
const read = (locale: string): Messages =>
  JSON.parse(
    readFileSync(new URL(`../../public/_locales/${locale}/messages.json`, import.meta.url), 'utf8'),
  ) as Messages

const en = read('en')
const zh = read('zh_CN')

let installed: Installed
let dom: ReturnType<typeof installDom>

type Locale = 'en' | 'zh' | 'empty'
function setLocale(locale: Locale): void {
  const table = locale === 'en' ? en : zh
  const api = (globalThis as { chrome: { i18n: { getMessage: (key: string) => string } } }).chrome
  api.i18n.getMessage = (key: string) => (locale === 'empty' ? '' : (table[key]?.message ?? ''))
}

before(() => {
  installed = installChromeMock()
  dom = installDom('<div id="root"></div>')
})

after(() => {
  setUiMessageOverride(null)
  dom.restore()
  installed.restore()
})

describe('t() 文案读取与占位符', () => {
  it('中文 locale 返回 zh_CN 文案', () => {
    setLocale('zh')
    assert.equal(t('ui_cdfab96f'), '已保存')
    assert.equal(t('ui_31cb29a4'), '当前页面不可翻译（浏览器内部页面）')
  })

  it('英文 locale 返回 en 文案', () => {
    setLocale('en')
    assert.equal(t('ui_cdfab96f'), 'Saved')
    assert.equal(t('ui_31cb29a4'), 'This page cannot be translated (browser internal page)')
  })

  it('{1}/{2} 按顺序替换，中英各自成立', () => {
    setLocale('zh')
    assert.equal(t('ui_f7534646', 3, 1), '已获取 3 个模型，新增 1 个（已保留原有目录）')
    setLocale('en')
    assert.equal(t('ui_f7534646', 3, 1), 'Fetched 3 models, added 1 (existing catalog preserved)')
  })

  it('单占位符 + HTML 标签文案保持完整', () => {
    setLocale('en')
    assert.equal(t('ui_361bb39a', 12), '<b>12</b> translated')
  })

  it('undefined 参数渲染成 "undefined"（与原模板串行为一致）', () => {
    setLocale('zh')
    assert.equal(t('ui_361bb39a', undefined), '已译 <b>undefined</b> 段')
  })

  it('参数不足时缺失位替换为空串', () => {
    setLocale('en')
    assert.equal(
      t('ui_070730ec', 'https://api.example.com'),
      'Default URL: https://api.example.com; endpoint path: ',
    )
  })

  it('getMessage 返回空串时返回键名（便于发现死键）', () => {
    setLocale('empty')
    assert.equal(t('ui_cdfab96f'), 'ui_cdfab96f')
  })

  it('未知键在任意 locale 都返回键名', () => {
    setLocale('zh')
    assert.equal(t('ui_deadbeef'), 'ui_deadbeef')
  })
})

describe('applyI18n() 静态文案替换', () => {
  const markup = `<div id="r">
    <span id="text" data-i18n="ui_cdfab96f">已保存</span>
    <span id="html" data-i18n-html="ui_028d3d3d"><b>已翻译</b></span>
    <button id="btn" title="立即翻译到页面底部" data-i18n-title="ui_40acfe5f" aria-label="模型 ID" data-i18n-aria-label="ui_2b7c96b2">按钮</button>
    <input id="input" placeholder="模型 ID（必填）" data-i18n-placeholder="ui_986874ac" />
    <span id="untouched">不参与替换</span>
  </div>`

  function render(): Document {
    return new JSDOM(markup).window.document
  }

  it('英文 locale 下替换 text / html / title / placeholder / aria-label', () => {
    setLocale('en')
    const document = render()
    const count = applyI18n(document)
    assert.equal(count, 5)
    assert.equal(document.getElementById('text')?.textContent, 'Saved')
    assert.equal(document.getElementById('html')?.innerHTML, '<b>Translated</b>')
    assert.equal(
      document.getElementById('btn')?.getAttribute('title'),
      'Translate to the page bottom immediately',
    )
    assert.equal(document.getElementById('btn')?.getAttribute('aria-label'), 'Model ID')
    assert.equal(
      document.getElementById('input')?.getAttribute('placeholder'),
      'Model ID (required)',
    )
    assert.equal(document.getElementById('untouched')?.textContent, '不参与替换')
  })

  it('中文 locale 下替换为 zh_CN 文案', () => {
    setLocale('zh')
    const document = render()
    applyI18n(document)
    assert.equal(document.getElementById('text')?.textContent, '已保存')
    assert.equal(document.getElementById('btn')?.getAttribute('title'), '立即翻译到页面底部')
  })

  it('getMessage 返回空串时跳过，保留 HTML 里的中文 fallback', () => {
    setLocale('empty')
    const document = render()
    const count = applyI18n(document)
    assert.equal(count, 0)
    assert.equal(document.getElementById('text')?.textContent, '已保存')
    assert.equal(document.getElementById('btn')?.getAttribute('title'), '立即翻译到页面底部')
  })

  it('幂等：连续替换两次结果一致', () => {
    setLocale('en')
    const document = render()
    applyI18n(document)
    applyI18n(document)
    assert.equal(document.getElementById('text')?.textContent, 'Saved')
  })

  it('只替换传入的 root 子树', () => {
    setLocale('en')
    const document = render()
    const root = document.getElementById('text') as HTMLElement
    const count = applyI18n(root)
    // root 自身不在 querySelectorAll 结果里 ⇒ 0 次替换
    assert.equal(count, 0)
    assert.equal(root.textContent, '已保存')
  })
})

describe('messages.json 占位符不能是 $N（Chrome 会消费）', () => {
  const locales = readdirSync(new URL('../../public/_locales/', import.meta.url), {
    withFileTypes: true,
  })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)

  it('22 语言产物的 ui_ 文案都不含 $1..$9', () => {
    assert.equal(locales.length, 22)
    for (const locale of locales) {
      for (const [key, value] of Object.entries(read(locale))) {
        if (!key.startsWith('ui_')) continue
        assert.doesNotMatch(
          value.message,
          /\$[1-9]/,
          `${locale}/${key} 含 $N：chrome.i18n.getMessage 未传 substitutions 时会把参数吞掉`,
        )
      }
    }
  })

  it('占位符改为 {N} 后 t() 仍能把规则总数插进去', () => {
    assert.match(zh['ui_dedb95fc'].message, /\{1\}/)
    setLocale('zh')
    assert.equal(t('ui_dedb95fc', 801), '内置规则共 801 条')
    setLocale('en')
    assert.equal(t('ui_dedb95fc', 801), '801 built-in rules')
  })
})

/**
 * 2026-11-25（F-078）：界面语言覆盖表（原版 `config.interfaceLanguage` 的等价物）。
 *
 * 原版：`background/KC.js:1692-1698`（未配置 ⇒ 浏览器界面语言）+
 * `options/entry.js:204076` 附近（面板文案语言由配置决定）。
 */
describe('界面语言覆盖表（loadUiLocale）', () => {
  const originalFetch = globalThis.fetch

  after(() => {
    globalThis.fetch = originalFetch
    setUiMessageOverride(null)
  })

  it('载入指定 locale 的 messages.json 后 t() 优先取覆盖表', async () => {
    setLocale('en')
    assert.equal(t('ui_e686eb75'), 'Target Language')
    let requested = ''
    globalThis.fetch = (async (url: string) => {
      requested = String(url)
      return {
        ok: true,
        json: async () => ({ ui_e686eb75: { message: '目标语言（覆盖）' } }),
      } as unknown as Response
    }) as unknown as typeof fetch
    const ok = await loadUiLocale('zh-CN')
    assert.equal(ok, true)
    // 目录名用下划线（Chrome 要求 `zh_CN` 这种形式）
    assert.match(requested, /_locales\/zh_CN\/messages\.json$/)
    assert.equal(t('ui_e686eb75'), '目标语言（覆盖）')
  })

  it('载入失败时保持原覆盖表不变（不退回浏览器语言）', async () => {
    setLocale('en')
    globalThis.fetch = (async () =>
      ({ ok: false, json: async () => ({}) }) as unknown as Response) as unknown as typeof fetch
    const ok = await loadUiLocale('ja')
    assert.equal(ok, false)
    // 上一次成功载入的覆盖表仍在（失败不应清空已生效的语言）
    assert.equal(t('ui_e686eb75'), '目标语言（覆盖）')
  })

  it('setUiMessageOverride(null) 清空覆盖表 ⇒ 回到浏览器界面语言', () => {
    setLocale('en')
    setUiMessageOverride(new Map([['ui_e686eb75', '覆盖值']]))
    assert.equal(t('ui_e686eb75'), '覆盖值')
    setUiMessageOverride(null)
    assert.equal(t('ui_e686eb75'), 'Target Language')
  })
})
