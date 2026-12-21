/**
 * 段落判定谓词 ↔ 原版 v1.36.5 源码的**逐字对账**。
 *
 * 背景：2026-12-06 我两次按「直觉」写测试期望（`#a #b #c` 当成纯 hashtag、
 * `Hi there.` 当成过短），都被单测抓出 —— 但那是**测试错**，不是实现对。
 * 为防止「测试与实现一起漂移」，这里从**原版解包产物**里取函数体做特征比对。
 *
 * 取原版实现的方式：`tools/walk-original-source.mjs --fn=<名字>`（该工具已处理
 * 「混淆后同名不同实现」—— 直接用 grep 会命中 `Pee` 的另一个定义
 * `function Pee(e){let t=new Error(e);...}`）。
 *
 * 属于**原版对齐测试**（`npm run test:align` / `npm run check:align`），日常 `npm test` 不运行。
 * 缺 `recovery-v1.36.5-unpack/original-1365/content_main.js` 时直接失败（对齐路径不静默降级）。
 */

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const CONTENT_MAIN = join(root, 'recovery-v1.36.5-unpack', 'original-1365', 'content_main.js')
assert.ok(
  existsSync(CONTENT_MAIN),
  `缺少原版 v1.36.5 取证副本：${CONTENT_MAIN}\n` +
    '请按 CONTRIBUTING.md「原版基线与同步」准备 recovery-v1.36.5-unpack/original-1365/。',
)

/** 用 walk 工具取原版函数体（已解混淆）。 */
function originalBody(fnName: string): string | null {
  try {
    const out = execFileSync(
      process.execPath,
      [join(root, 'tools', 'walk-original-source.mjs'), `--fn=${fnName}`],
      { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
    )
    // 输出形如：`\n=== Pee @1378148 (67 字符) params=(e) ===\n<函数体>`
    const m = /===\s*[^\n]*===\n([\s\S]*?)(?:\n===|$)/.exec(out)
    return m ? m[1].replace(/\s+/g, '') : null
  } catch {
    return null
  }
}

/** 我们的实现函数体（去注释/空白）。 */
function ours(fnName: string): string {
  const text = readFileSync(join(root, 'src', 'content', 'paragraph-prefilter.ts'), 'utf8')
  const start = text.indexOf(`export function ${fnName}(`)
  const idx = start === -1 ? text.indexOf(`function ${fnName}(`) : start
  assert.ok(idx !== -1, `找不到 ${fnName}`)
  const open = text.indexOf('{', idx)
  let depth = 0
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === '{') depth += 1
    else if (text[i] === '}') {
      depth -= 1
      if (depth === 0) {
        return (
          text
            .slice(open + 1, i)
            .replace(/\/\*[\s\S]*?\*\//g, '')
            // ⚠️ 只剥**行首**的 `//` —— 全局删会把 `'://'` 里的 `//` 当注释吃掉
            // （实测：`text.includes('://')` 被切成 `text.includes(':try{...`，
            //  导致 `length<512` 等真实片段「消失」）。
            .replace(/^\s*\/\/[^\n]*/gm, '')
            .replace(/\s+/g, '')
        )
      }
    }
  }
  return ''
}

/**
 * `[我方函数名, 原版函数名, 原版里必须出现的特征片段, 我方里必须出现的特征片段]`
 *
 * 用「特征片段」而非全文等值：混淆产物与我方实现的变量名/排版不同，
 * 要钉的是**判定逻辑**。两边的片段都要求命中，因此任一侧漂移都会失败。
 */
const CASES: [string, string, string[], string[]][] = [
  // ⚠️ 特征片段**不含引号**：原版用双引号、我方用单引号，
  // 去空白后仍不同 ⇒ 只钉「判定逻辑」（方法名 + 比较式），不钉字符串字面量的引号风格。
  //
  // ⚠️ 2026-12-11（F-353）：原版函数名随版本漂移 —— 本表原先写的是
  // **v1.34.4** 的名字（`Pee`/`kee`/`Lee`/`Iee`/`Dee`/`Nee`/`F0`/`$Ne`）。
  // 切到 v1.35.4 基线后这些名字指向**完全不相干**的函数（例如 v1.35.4 的
  // `Pee` 是 `new Error` 构造器、`Nee` 是 `matchMedia` 包装）⇒ 断言会
  // 「缺片段」失败，或更糟：**比对到错误的函数却通过**。
  // 现按 v1.35.4 `content_main.js` 逐个重新定位（offset 见下），
  // 且每个 needle 都对**该函数自己的实现**成立。
  [
    'isMentionOnly',
    'j1e', // @1390198：e.startsWith("@") && e.indexOf(" ")===-1
    ['startsWith(', 'indexOf(', '===-1'],
    ['startsWith(', 'indexOf(', '=== -1'],
  ],
  [
    'isUrlOnly',
    'O1e', // @1389806：includes("://") && !includes(" ") && length<512 && new URL(e)
    ['includes(', 'length<512', 'new URL('],
    ['includes(', 'length < 512', 'new URL('],
  ],
  [
    'isHashtagOnly',
    'U1e', // @1390076：startsWith("#") && split("#").length>2 && indexOf(" ")===-1
    ['startsWith(', 'split(', 'length>2', 'indexOf(', '===-1'],
    ['startsWith(', 'split(', 'length > 2', 'indexOf(', '=== -1'],
  ],
  ['isEmailOnly', 'B1e', ['[a-zA-Z0-9._-]+@', '[a-zA-Z]{2,4}$'], ['EMAIL.test']], // @1389893
  ['isDigitsPunctOnly', 'F1e', ['[_\\d:\\-+\\.。，,% ]+$'], ['DIGITS_PUNCT_CN.test']], // @1390021
  ['isAscii', 'V1e', ['charCodeAt(', '>127'], ['charCodeAt(', '> 127']], // @1389782
  [
    'f0',
    'X4', // @1389970：!V1e(r)&&r.length>=n||r.length>=t
    ['!V1e(', 'r.length>=n', 'r.length>=t'],
    ['!isAscii(trimmed)', 'trimmed.length >= minWordCount', 'trimmed.length >= minTextCount'],
  ],
]

describe('段落判定谓词 ↔ 原版逐字对账', () => {
  for (const [mine, theirs, theirNeedles, ourNeedles] of CASES) {
    it(`${mine} ≡ ${theirs}`, () => {
      const body = originalBody(theirs)
      assert.ok(body, `原版 ${theirs} 未取到（walk 工具无输出）`)
      const missingTheirs = theirNeedles.filter((n) => !body.includes(n.replace(/\s+/g, '')))
      assert.deepEqual(missingTheirs, [], `原版 ${theirs} 缺片段：${missingTheirs.join(' | ')}`)

      const oursBody = ours(mine)
      assert.ok(oursBody.length > 0, `${mine} 实现为空`)
      const missingOurs = ourNeedles.filter((n) => !oursBody.includes(n.replace(/\s+/g, '')))
      assert.deepEqual(missingOurs, [], `${mine} 缺片段：${missingOurs.join(' | ')}`)
    })
  }

  it('emoji 正则的 Unicode 范围与原版一致', () => {
    // 2026-12-19：v1.36.5 bundle 对应函数为 `yft`（@1383811：/^[\u{1f300}-…]+$/ug.test(e)）。
    const body = originalBody('yft')
    assert.ok(body, '原版 yft 未取到')
    // 原版函数体形如 `/^[<范围>]+$/.test(e)`
    const m = /\[([\s\S]*?)\]\+/.exec(body)
    assert.ok(m, '原版 emoji 正则未找到')
    const original = m[1]
    const src = readFileSync(join(root, 'src', 'content', 'paragraph-prefilter.ts'), 'utf8')
    const ourRe = /const EMOJI_ONLY =\s*\/\^\[([\s\S]*?)\]\+\$\//.exec(src)
    assert.ok(ourRe, '我方 EMOJI_ONLY 未找到')
    assert.equal(ourRe[1].replace(/\s+/g, ''), original.replace(/\s+/g, ''))
  })
})
