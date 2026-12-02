/**
 * 设置页 ·「设置字体」浮层（原版 `nL()`，`options_v2/entry.js:133555-133730`）。
 *
 * ⚠️ 2026-12-02（用户实测「字体下拉选择差异巨大」）：原版**不是下拉**，
 * 而是一个 211px 宽的 `role=listbox` **选项列表** + 底部「+ 自定义字体」。
 * 真机实测：浮层 211×431、`padding:12px 8px`、radius 16、
 * `box-shadow: 0 3px 7px rgb(0 0 0 / 8%)`、无边框、列表 max-height 360、
 * 每项 195×33（`padding:6px 12px`、radius 8）、选中项 `--settings-hover`。
 * CSS 证据：`options-v2-webpage.css:375-445`。
 *
 * 此前实现是「输入自定义字体」勾选框 + 自绘下拉（`font-combo-*`），
 * 与原版形态完全不同 ⇒ 已整块替换。本文件按新契约重写。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>
const sent: Array<{ type: string; payload?: Record<string, unknown> }> = []

before(async () => {
  installed = installChromeMock({
    sendMessage: (message: unknown) => {
      const msg = message as { type: string; payload?: Record<string, unknown> }
      sent.push(msg)
      switch (msg.type) {
        case 'config:get':
          return {
            ok: true,
            data: {
              value: {
                generalRule: {},
                selectTranslationFont: '',
                translationFonts: [],
              },
            },
          }
        case 'config:set':
          return { ok: true, data: { value: {} } }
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

/** 按 id 取元素（断言存在）。 */
function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id)
  assert.ok(node, `缺少 #${id}`)
  return node as T
}

describe('设置页 · 设置字体（原版 nL() 列表形态）', () => {
  it('字体浮层是原版形态：211px 宽的列表 + 无标题栏', () => {
    const panel = byId('p-font-details')
    assert.equal(panel.tagName.toLowerCase(), 'div')
    assert.ok(panel.classList.contains('settings-v2-style-popover'))
    // 原版专用类名（CSS `options-v2-webpage.css:375`）
    assert.ok(
      panel.classList.contains('settings-v2-style-font-popover'),
      '缺 settings-v2-style-font-popover（决定 211px 宽 / 12px 8px 内边距）',
    )
    // 原版**没有**标题栏（点外部关闭），我方此前多了一整条 header
    assert.equal(panel.querySelector('.settings-v2-style-popover-header'), null)
  })

  it('列表容器与 listbox 角色（原版 `role=listbox`）', () => {
    const list = byId('p-font-list')
    assert.ok(list.classList.contains('settings-v2-style-font-list'))
    assert.ok(list.querySelector('[role="listbox"]'), '缺 role=listbox')
  })

  it('jsdom 无 canvas ⇒ 字体全部判定不支持 ⇒ 列表为空（原版 `if (o.length)` 口径）', () => {
    // 原版 `options_v2/entry.js:90300-90303`：
    // ```js
    // let o = e.filter((a) => xC(a, `${t("sampleTargetText").charAt(0)}at`));
    // if (o.length) { o.unshift("none"); }
    // ```
    // ⇒ 清单为空时**不插入**「默认字体」，列表就是空的。
    // jsdom 没有 canvas 2D ⇒ `isFontSupported()` 恒 false ⇒ 这里必然为空。
    const options = byId('p-font-list').querySelectorAll('button[role="option"]')
    assert.equal(options.length, 0, 'jsdom 下应渲染 0 个字体项（与原版空清单行为一致）')
  })

  it('底部是「+ 自定义字体」按钮，自定义输入行默认隐藏', () => {
    const trigger = byId('p-font-add-trigger')
    assert.ok(trigger.textContent?.includes('自定义字体'))
    // 原版 footer 默认只有这一个按钮（`:133719-133726`）
    assert.equal(byId('p-font-custom-row').hidden, true)
  })

  it('点「+ 自定义字体」展开输入行并收起触发按钮', () => {
    byId('p-font-add-trigger').click()
    assert.equal(byId('p-font-custom-row').hidden, false)
    assert.equal(byId('p-font-add-trigger').hidden, true)
  })

  it('字体不受支持时「添加」报错且不写入配置（原版 `xC()` 失败即中止）', async () => {
    // 原版 `:133600-133606`：
    // ```js
    // if (!xC(I, p)) { rn(t_1("translationFont.notSupportErrorMessage")); return; }
    // ```
    // ⇒ 不支持的字体**直接中止**，不写配置。
    sent.length = 0
    byId<HTMLInputElement>('p-font-custom-input').value = 'NoSuchFont-XYZ'
    byId('p-font-add').click()
    await flush(4)

    assert.equal(byId('p-font-error').hidden, false, '应显示错误提示')
    const set = sent.filter((msg) => msg.type === 'config:set')
    assert.equal(set.length, 0, '不应写入配置')
    // 输入行保持展开，便于用户改正
    assert.equal(byId('p-font-custom-row').hidden, false)
  })
})
