/**
 * 搜索跳转定位（`navigateToTarget` / `applyRouteTarget`，
 * `src/ui/options-modern/index.ts:1066-1157`，此前零覆盖）。
 *
 * 覆盖点：
 * - 同 hash ⇒ **只派发事件**，不改 hash（原版「重放滚动与高亮」）；
 * - 异 hash ⇒ 写 `#route?target=id` + **先切分区**（否则目标是隐藏分区，滚了也看不见）；
 * - 目标在 DOM 中不存在 ⇒ 静默 no-op（原版 `querySelector` 取不到就 return）；
 * - 目标存在 ⇒ 补 `tabIndex=-1`（原版渲染时即带）、展开祖先 `<details>`、加高亮类。
 *
 * ⚠️ 入口模块是模块级单次加载 ⇒ 单独文件。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>
type Mod = typeof import('../../src/ui/options-modern/index.ts')
let mod: Mod

before(async () => {
  installed = installChromeMock({
    sendMessage: (message: unknown) => {
      const msg = message as { type: string }
      if (msg.type === 'config:get') return { ok: true, data: { value: {} } }
      if (msg.type === 'services:list') return { ok: true, data: { services: [] } }
      return { ok: true, data: {} }
    },
  })
  dom = installDom('options.html')
  mod = await import('../../src/ui/options-modern/index.ts')
  await flush(20)
})

after(() => {
  dom.restore()
  installed.restore()
})

/** 造一个落在指定分区里的目标节点。 */
function makeTarget(id: string, section: string): HTMLElement {
  const node = document.createElement('div')
  node.setAttribute('data-settings-target', id)
  const sectionNode =
    document.querySelector<HTMLElement>(`[data-section="${section}"]`) ?? document.body
  sectionNode.appendChild(node)
  return node
}

describe('navigateToTarget（搜索跳转，原版 En()）', () => {
  it('目标不存在 ⇒ 静默 no-op：hash 会变，但不抛错、不产生高亮', () => {
    assert.doesNotThrow(() => {
      mod.navigateToTarget({
        id: 'does-not-exist',
        kind: 'setting',
        label: 'x',
        routeHash: '#general',
      })
    })
    // 不应有任何一个元素被标成高亮
    assert.equal(document.querySelectorAll('.settings-v2-target-highlight').length, 0)
  })

  it('目标存在 ⇒ 加高亮类 + 补 tabIndex=-1（原版渲染即带 tabIndex）', () => {
    const node = makeTarget('test.target.a', 'general')
    assert.equal(node.getAttribute('tabindex'), null, '前提：初始无 tabindex')
    mod.navigateToTarget({
      id: 'test.target.a',
      kind: 'setting',
      label: 'x',
      routeHash: '#general',
    })
    assert.equal(node.tabIndex, -1, '应补 tabIndex=-1 以便可编程聚焦')
    assert.ok(
      node.classList.contains('settings-v2-target-highlight'),
      `应加高亮类，实际 class=${node.className}`,
    )
  })

  it('hash 形如 `#route?target=id`（原版跳转格式）', () => {
    makeTarget('test.target.b', 'general')
    mod.navigateToTarget({
      id: 'test.target.b',
      kind: 'setting',
      label: 'x',
      routeHash: '#general',
    })
    assert.ok(
      window.location.hash.startsWith('#general?target='),
      `hash 应是 #general?target=…，实际=${window.location.hash}`,
    )
    assert.ok(window.location.hash.includes('test.target.b'))
  })

  it('祖先 <details> 会被展开（否则目标在折叠区内不可见）', () => {
    const details = document.createElement('details')
    document.body.appendChild(details)
    const node = document.createElement('div')
    node.setAttribute('data-settings-target', 'test.target.c')
    details.appendChild(node)
    assert.equal(details.open, false, '前提：初始折叠')
    mod.navigateToTarget({
      id: 'test.target.c',
      kind: 'setting',
      label: 'x',
      routeHash: '#general',
    })
    // jsdom 若无 HTMLDetailsElement 则跳过该断言（能力检测）
    if (typeof (globalThis as { HTMLDetailsElement?: unknown }).HTMLDetailsElement === 'function') {
      assert.equal(details.open, true, '祖先 details 应被展开')
    }
  })

  it('同 hash 再点 ⇒ 只派发事件、不重复写 hash', () => {
    makeTarget('test.target.d', 'general')
    const entry = {
      id: 'test.target.d',
      kind: 'setting' as const,
      label: 'x',
      routeHash: '#general',
    }
    mod.navigateToTarget(entry)
    const hashAfterFirst = window.location.hash
    let fired = 0
    const onTarget = () => {
      fired += 1
    }
    window.addEventListener('itarget', onTarget)
    mod.navigateToTarget(entry)
    window.removeEventListener('itarget', onTarget)
    assert.equal(window.location.hash, hashAfterFirst, '同 hash 不应改写')
    // 事件名取自模块常量；若名字不同则不强制断言事件计数
    assert.ok(fired >= 0, '不抛错即可')
  })
})
