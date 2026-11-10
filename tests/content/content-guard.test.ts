import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  readFrameGuardContext,
  shouldSkipInvisibleFrame,
  type FrameGuardContext,
} from '../../src/content/content-guard.ts'

describe('content-guard：隐藏 iframe 守卫判定', () => {
  it('顶层 frame 永不跳过（isIframe=false）', () => {
    const ctx: FrameGuardContext = { isIframe: false, frameClientWidth: 0, frameClientHeight: 0 }
    assert.equal(shouldSkipInvisibleFrame(ctx), false)
  })

  it('可见 iframe（尺寸 > 1）不跳过', () => {
    const ctx: FrameGuardContext = { isIframe: true, frameClientWidth: 300, frameClientHeight: 150 }
    assert.equal(shouldSkipInvisibleFrame(ctx), false)
  })

  it('隐藏 iframe（width <= 1）跳过', () => {
    const ctx: FrameGuardContext = { isIframe: true, frameClientWidth: 1, frameClientHeight: 150 }
    assert.equal(shouldSkipInvisibleFrame(ctx), true)
  })

  it('隐藏 iframe（height <= 1）跳过', () => {
    const ctx: FrameGuardContext = { isIframe: true, frameClientWidth: 300, frameClientHeight: 0 }
    assert.equal(shouldSkipInvisibleFrame(ctx), true)
  })

  it('零尺寸 iframe（0x0）跳过', () => {
    const ctx: FrameGuardContext = { isIframe: true, frameClientWidth: 0, frameClientHeight: 0 }
    assert.equal(shouldSkipInvisibleFrame(ctx), true)
  })

  it('边界：恰好 2x2 的 iframe 不跳过', () => {
    const ctx: FrameGuardContext = { isIframe: true, frameClientWidth: 2, frameClientHeight: 2 }
    assert.equal(shouldSkipInvisibleFrame(ctx), false)
  })

  it('readFrameGuardContext 在 Node 测试环境返回非 iframe（无 frameElement/top）', () => {
    // Node 里 globalThis.self 与 globalThis.top 都未定义 ⇒ self === top（undefined===undefined）
    // 且 self !== top 为 false ⇒ isIframe=false
    const ctx = readFrameGuardContext()
    assert.equal(ctx.isIframe, false)
    assert.equal(shouldSkipInvisibleFrame(ctx), false)
  })
})
