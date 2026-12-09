/**
 * 字体支持性判定（原版 `jm()` / `tae()`）—— 2026-11-25，F-080。
 *
 * 原版逐字证据（`recovery-v1.34.4-unpack/wakaru-unpack/options-entry-auto/entry.js:34000`）：
 * ```js
 * const QP = "Arial";
 * const jm = (e, t = "at")=>{
 *     try {
 *         if (typeof e !== "string" || !document.createElement("canvas").getContext("2d")) {
 *             return false;
 *         }
 *         if (e.toLowerCase() === QP.toLowerCase()) {
 *             return true;
 *         }
 *         return tae(QP, t).join("") !== tae(e, t).join("");
 *     } catch  { return false; }
 * };
 * ```
 * ⇒ **用该字体渲染样本文字的像素 ≠ 用 Arial（兜底）渲染的像素** ⇒ 该字体装了。
 */

import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'

import { FALLBACK_FONT, isFontSupported, resetFontCaches } from '../../src/shared/font-support.ts'

/** 造一个「渲染结果由字体名决定」的假 canvas。 */
function stubCanvas(render: (font: string) => number[]): void {
  const original = (globalThis as { document?: unknown }).document
  ;(globalThis as { document?: unknown }).document = {
    createElement(tag: string): unknown {
      if (tag !== 'canvas') return {}
      let font = ''
      return {
        width: 0,
        height: 0,
        getContext(): unknown {
          return {
            set textAlign(_v: string) {},
            set fillStyle(_v: string) {},
            set textBaseline(_v: string) {},
            clearRect() {},
            set font(value: string) {
              font = value
            },
            fillText() {},
            getImageData(): { data: Uint8ClampedArray } {
              return { data: new Uint8ClampedArray(render(font)) }
            },
          }
        },
      }
    },
  }
  ;(globalThis as { __restoreDocument?: () => void }).__restoreDocument = () => {
    ;(globalThis as { document?: unknown }).document = original
  }
}

afterEach(() => {
  ;(globalThis as { __restoreDocument?: () => void }).__restoreDocument?.()
  // ⚠️ 判定结果有进程级缓存（F-343 续：`getImageData` 88ms 的真凶），
  // 每个用例的 canvas stub 不同 ⇒ 必须清缓存，否则前一个用例的结果会污染后续。
  resetFontCaches()
})

describe('字体支持性判定（原版 jm）', () => {
  it('无 canvas 2D 上下文 ⇒ false（原版直接 return false）', () => {
    ;(globalThis as { document?: unknown }).document = {
      createElement: () => ({ getContext: () => null }),
    }
    assert.equal(isFontSupported('SimSun', '长a'), false)
  })

  it('Arial 本身恒为 true（原版的特判）', () => {
    stubCanvas(() => [1, 2, 3])
    assert.equal(isFontSupported(FALLBACK_FONT, '长a'), true)
    assert.equal(isFontSupported('arial', '长a'), true)
  })

  it('渲染像素与 Arial 不同 ⇒ 该字体已安装 ⇒ true', () => {
    stubCanvas((font) => (font.startsWith('12px Arial') ? [1, 2, 3] : [1, 2, 3, 4, 5]))
    assert.equal(isFontSupported('SimSun', '长a'), true)
  })

  it('渲染像素与 Arial 完全相同 ⇒ 字体不存在（被兜底替代）⇒ false', () => {
    stubCanvas(() => [1, 2, 3])
    assert.equal(isFontSupported('Not Installed Font', '长a'), false)
  })
})
