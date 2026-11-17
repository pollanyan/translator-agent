/**
 * 右键菜单文案的「i18n 缺键 → 内置中文 fallback」分支。
 *
 * 入口模块只加载一次且状态是模块级（见 mock-env.ts 约定），要改变
 * `chrome.i18n.getMessage` 的初始行为必须用**独立测试文件**（独立进程
 * ⇒ 独立模块实例；同 URL 在覆盖率里仍正确合并）。主测试文件
 * `background-entry.test.ts` 覆盖 i18n 有值的主路径，这里覆盖空串回退。
 */

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, type Installed } from './mock-env.ts'

let installed: Installed

before(async () => {
  installed = installChromeMock({ getMessage: () => '' })
  await import('../../src/background/index.ts')
  await flush()
})

after(() => installed.restore())

describe('右键菜单 i18n 空串回退', () => {
  it('getMessage 返回空串时仍用内置中文默认标题（2026-11-17：单条 + 状态翻转）', () => {
    const menus = installed.state.createdMenus
    // 2026-11-17：原版 qm 的 page 上下文只有 1 条；id 带项目前缀避免冲突。
    assert.equal(menus.length, 1)
    assert.equal(menus[0]?.id, 'imt-agent-toggle-page')
    // 标题用**内置**字面文案（用户图1「翻译当前网页」，不依赖 chrome.i18n）
    assert.match(String(menus[0]?.title ?? ''), /^翻译当前网页/)
  })
})
