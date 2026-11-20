import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  readFrameGuardContext,
  readIframeSize,
  shouldSkipInvisibleFrame,
  type FrameGuardContext,
} from '../../src/content/content-guard.ts'

describe('content-guard：隐藏 iframe 守卫判定', () => {
  it('顶层 frame 永不跳过（isIframe=false）', () => {
    const ctx: FrameGuardContext = {
      isIframe: false,
      frameClientWidth: 0,
      frameClientHeight: 0,
      sizeKnown: false,
    }
    assert.equal(shouldSkipInvisibleFrame(ctx), false)
  })

  it('可见 iframe（尺寸 > 1）不跳过', () => {
    const ctx: FrameGuardContext = {
      isIframe: true,
      frameClientWidth: 300,
      frameClientHeight: 150,
      sizeKnown: true,
    }
    assert.equal(shouldSkipInvisibleFrame(ctx), false)
  })

  it('隐藏 iframe（width <= 1）跳过', () => {
    const ctx: FrameGuardContext = {
      isIframe: true,
      frameClientWidth: 1,
      frameClientHeight: 150,
      sizeKnown: true,
    }
    assert.equal(shouldSkipInvisibleFrame(ctx), true)
  })

  it('隐藏 iframe（height <= 1）跳过', () => {
    const ctx: FrameGuardContext = {
      isIframe: true,
      frameClientWidth: 300,
      frameClientHeight: 0,
      sizeKnown: true,
    }
    assert.equal(shouldSkipInvisibleFrame(ctx), true)
  })

  it('零尺寸 iframe（0x0）跳过', () => {
    const ctx: FrameGuardContext = {
      isIframe: true,
      frameClientWidth: 0,
      frameClientHeight: 0,
      sizeKnown: true,
    }
    assert.equal(shouldSkipInvisibleFrame(ctx), true)
  })

  it('边界：恰好 2x2 的 iframe 不跳过', () => {
    const ctx: FrameGuardContext = {
      isIframe: true,
      frameClientWidth: 2,
      frameClientHeight: 2,
      sizeKnown: true,
    }
    assert.equal(shouldSkipInvisibleFrame(ctx), false)
  })

  it('跨域 iframe 尺寸未知（sizeKnown=false）→ 放行不跳过（v0.0.43）', () => {
    const ctx: FrameGuardContext = {
      isIframe: true,
      frameClientWidth: 0,
      frameClientHeight: 0,
      sizeKnown: false,
    }
    assert.equal(shouldSkipInvisibleFrame(ctx), false)
  })

  it('isolated world：非 HTMLIFrameElement 实例但有 IFRAME 形状，仍能读出尺寸（v0.0.42）', () => {
    // 模拟内容脚本 isolated world：frameElement 来自主世界 DOM，与 isolated 的
    // HTMLIFrameElement 构造器不是同一个对象 ⇒ instanceof 会失败。
    // 伪造一个普通对象（原型链里没有 HTMLIFrameElement），但 nodeType/tagName/
    // clientWidth/clientHeight 都正确 —— 新实现必须靠这些读出尺寸。
    const crossWorldFrame = {
      nodeType: 1,
      tagName: 'IFRAME',
      clientWidth: 1184,
      clientHeight: 600,
    }
    const size = readIframeSize(crossWorldFrame)
    assert.deepEqual(size, { width: 1184, height: 600 })
    assert.equal(
      shouldSkipInvisibleFrame({
        isIframe: true,
        frameClientWidth: size.width,
        frameClientHeight: size.height,
        sizeKnown: true,
      }),
      false,
    )
  })

  it('非 IFRAME 元素返回 0 尺寸', () => {
    assert.deepEqual(
      readIframeSize({ nodeType: 1, tagName: 'DIV', clientWidth: 300, clientHeight: 200 }),
      { width: 0, height: 0 },
    )
    assert.deepEqual(readIframeSize(null), { width: 0, height: 0 })
  })

  it('readFrameGuardContext 在 Node 测试环境返回非 iframe（无 frameElement/top）', () => {
    // Node 里 globalThis.self 与 globalThis.top 都未定义 ⇒ self === top（undefined===undefined）
    // 且 self !== top 为 false ⇒ isIframe=false
    const ctx = readFrameGuardContext()
    assert.equal(ctx.isIframe, false)
    assert.equal(shouldSkipInvisibleFrame(ctx), false)
  })
})
