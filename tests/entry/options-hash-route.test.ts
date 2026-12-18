/**
 * options 的 hash 深链定位（2026-11-13）。
 *
 * 入口模块状态是**模块级**（`applyI18n()` 在顶层执行、DOM 引用在模块作用域），
 * 因此需要不同初始条件（带 hash 打开）的场景必须放**独立测试文件**
 * （各自独立进程 ⇒ 独立模块实例），否则模块不会重新执行。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

before(async () => {
  installed = installChromeMock({
    sendMessage: (message: unknown) => {
      const msg = message as { type: string }
      if (msg.type === 'config:get') {
        return {
          ok: true,
          data: {
            value: {
              generalRule: { translationTheme: 'none' },
              glossaries: [],
              translationLanguagePairs: [],
              translationService: 'bing',
            },
          },
        }
      }
      if (msg.type === 'ai-settings:get') {
        return { ok: true, data: { settings: { enableAiContext: false } } }
      }
      return { ok: true, data: {} }
    },
  })
  // 带 hash 的 URL ⇒ 触发 `applyHashRoute()`
  dom = installDom('options.html', 'https://example.com/options.html#services')
  await import('../../src/ui/options/index.ts')
  await flush(10)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('hash 深链（#services）', () => {
  it('定位到翻译服务分区（services）并高亮', () => {
    // 2026-11-14：分区 id 改用**原版 hash 名**（general/services/ai/terms/shortcuts）
    const target = document.getElementById('mt-services')
    assert.ok(target, '应有 services 分区')
    assert.ok(target!.classList.contains('config-hit'), '目标分区应高亮')
  })

  it('侧栏导航同步高亮对应项', () => {
    const active = document.querySelector('.nav-item.active')
    assert.ok(active, '侧栏应有高亮项')
    assert.equal(active!.getAttribute('data-nav'), 'services')
  })
})
