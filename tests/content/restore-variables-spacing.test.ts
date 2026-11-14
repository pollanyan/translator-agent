/**
 * 第三十轮：**变量还原时的空格补齐**差分测试。
 *
 * 原版证据（v1.34.4 `content_main.js`）：
 *   - `Lce()` @2247950 —— 分隔符形态 token（`{0}` / `@0#`）
 *   - `WGe()` @2255771 —— 标签形态 token（`<b0></b0>`）
 *
 * 两者在把占位符换回原元素时都会**无条件补两侧空格**：
 * ```js
 * let L = Jt.sanitize(N.value.outerHTML, ...);
 * return w || (L = " " + L), A || (L = L + " "), L;
 * ```
 *
 * 本文件把这两段原版 JS 原样移植成参考实现，与
 * `src/content/rich-text.ts::restoreRichVariables()` 做固定用例 + 随机对拍。
 * 参考实现不做实体反转义，所以用例文本里不含 `%26%26` / `%3C` / `%3E`。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { restoreRichVariables, type RichVariable } from '../../src/content/rich-text.ts'

/** 原版 `Lce()` 的还原段（分隔符形态），逐字移植。 */
function originalLceRestore(
  targetText: string,
  variables: RichVariable[],
  delimiters: [string, string],
): string {
  const [p, f] = delimiters
  const y = targetText
  const b = new RegExp(`${p}(\\d+)${f}`, 'g')
  return y.replace(b, (S) => {
    const C = y.indexOf(S)
    const w = y[C - 1] === ' '
    const A = y[C + S.length] === ' '
    const k = S.replace(new RegExp(p, 'g'), '').replace(new RegExp(f, 'g'), '')
    const R = Number(k)
    if (Number.isNaN(R)) return S
    const N = variables[R]
    if (!N) return S
    let L = N.html
    if (!w) L = ` ${L}`
    if (!A) L = `${L} `
    return L
  })
}

/** 原版 `WGe()` 的还原段（标签形态），逐字移植。 */
function originalWgeRestore(targetText: string, variables: RichVariable[], tag: string): string {
  const p = targetText
  const f = new RegExp(`<${tag}(\\d+)>(.*?)</${tag}\\d+>`, 'g')
  const h = new RegExp(`<${tag}(\\d+)>`)
  return p.replace(f, (v) => {
    const x = p.indexOf(v)
    const S = p[x - 1] === ' '
    const C = p[x + v.length] === ' '
    const w = v.match(h)
    if (!w) return v
    const E = Number(w[1])
    if (Number.isNaN(E)) return v
    const k = variables[E]
    if (!k) return v
    let R = k.html
    if (!S) R = ` ${R}`
    if (!C) R = `${R} `
    return R
  })
}

const VARS: RichVariable[] = [
  { id: 0, html: '<sup>[1]</sup>' },
  { id: 1, html: '<code>x=1</code>' },
]

describe('restoreRichVariables：原版 Lce() 的分隔符形态', () => {
  it('两侧都没有空格 → 两侧都补（P4 上标引用 `.[1]` 的真实回归）', () => {
    const text = '含义.@0#英语'
    assert.equal(restoreRichVariables(VARS, text, ['@', '#']), '含义. <sup>[1]</sup> 英语')
    assert.equal(
      restoreRichVariables(VARS, text, ['@', '#']),
      originalLceRestore(text, VARS, ['@', '#']),
    )
  })

  it('实际回归样本：`含义 .@0#英语` → `含义 . <sup>[1]</sup> 英语`', () => {
    const text = '含义 .@0#英语'
    assert.equal(restoreRichVariables(VARS, text, ['@', '#']), '含义 . <sup>[1]</sup> 英语')
    assert.equal(
      restoreRichVariables(VARS, text, ['@', '#']),
      originalLceRestore(text, VARS, ['@', '#']),
    )
  })

  it('两侧本来就是空格 → 不再重复补', () => {
    const text = '含义 . @0# 英语'
    assert.equal(restoreRichVariables(VARS, text, ['@', '#']), '含义 . <sup>[1]</sup> 英语')
    assert.equal(
      restoreRichVariables(VARS, text, ['@', '#']),
      originalLceRestore(text, VARS, ['@', '#']),
    )
  })

  it('token 在开头 / 结尾 → 补到边界（原版 `y[-1]` / `y[len]` 为 undefined）', () => {
    for (const text of ['@0#英语', '含义@0#', '@0#']) {
      assert.equal(
        restoreRichVariables(VARS, text, ['@', '#']),
        originalLceRestore(text, VARS, ['@', '#']),
        text,
      )
    }
  })

  it('换行 / NBSP 不算空格，仍然补一个字面空格', () => {
    const text = '含义\n@0#英语'
    assert.equal(
      restoreRichVariables(VARS, text, ['@', '#']),
      originalLceRestore(text, VARS, ['@', '#']),
    )
  })

  it('多个变量 + 同一 token 多次出现 → 与原版 indexOf 口径一致', () => {
    const text = 'A{0}B {1} C{0}D'
    assert.equal(
      restoreRichVariables(VARS, text, ['{', '}']),
      originalLceRestore(text, VARS, ['{', '}']),
    )
  })

  it('token 不存在 → 原样返回', () => {
    assert.equal(restoreRichVariables(VARS, '没有占位符', ['@', '#']), '没有占位符')
  })
})

describe('restoreRichVariables：原版 WGe() 的标签形态', () => {
  const delimiters = ['<code>', '</code>', 'b']

  it('紧邻中文时两侧补空格', () => {
    const text = '含义.<b0></b0>英语'
    assert.equal(restoreRichVariables(VARS, text, delimiters), '含义. <sup>[1]</sup> 英语')
    assert.equal(restoreRichVariables(VARS, text, delimiters), originalWgeRestore(text, VARS, 'b'))
  })

  it('标签对内允许引擎塞内容，整对被替换', () => {
    const text = 'A <b0>噪声</b0> B'
    assert.equal(restoreRichVariables(VARS, text, delimiters), originalWgeRestore(text, VARS, 'b'))
  })

  it('两侧已有空格不重复补', () => {
    const text = 'A <b1></b1> B'
    assert.equal(restoreRichVariables(VARS, text, delimiters), 'A <code>x=1</code> B')
    assert.equal(restoreRichVariables(VARS, text, delimiters), originalWgeRestore(text, VARS, 'b'))
  })
})

describe('与原版参考实现的随机差分', () => {
  /** 确定性伪随机，避免测试不稳定。 */
  function rng(seed: number): () => number {
    let state = seed
    return () => {
      state = (state * 1103515245 + 12345) & 0x7fffffff
      return state / 0x7fffffff
    }
  }

  it('分隔符形态 400 组随机文本逐字符一致', () => {
    const random = rng(20261109)
    const chunks = ['含义', '。', ' ', '英语', 'A', '  ', '\n', '，', '1', '@', '译']
    for (let i = 0; i < 400; i += 1) {
      let text = ''
      const n = 2 + Math.floor(random() * 8)
      for (let j = 0; j < n; j += 1) {
        text += chunks[Math.floor(random() * chunks.length)]
        if (random() < 0.35) text += `{${Math.floor(random() * 2)}}`
      }
      assert.equal(
        restoreRichVariables(VARS, text, ['{', '}']),
        originalLceRestore(text, VARS, ['{', '}']),
        `第 ${i} 组：${JSON.stringify(text)}`,
      )
    }
  })

  it('标签形态 400 组随机文本逐字符一致', () => {
    const random = rng(20261110)
    const chunks = ['含义', '。', ' ', '英语', 'A', '  ', '\n', '，', '1', '译']
    const delimiters = ['<code>', '</code>', 'b']
    for (let i = 0; i < 400; i += 1) {
      let text = ''
      const n = 2 + Math.floor(random() * 8)
      for (let j = 0; j < n; j += 1) {
        text += chunks[Math.floor(random() * chunks.length)]
        if (random() < 0.35) {
          const id = Math.floor(random() * 2)
          const inner = random() < 0.25 ? '噪声' : ''
          text += `<b${id}>${inner}</b${id}>`
        }
      }
      assert.equal(
        restoreRichVariables(VARS, text, delimiters),
        originalWgeRestore(text, VARS, 'b'),
        `第 ${i} 组：${JSON.stringify(text)}`,
      )
    }
  })
})
