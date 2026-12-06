/**
 * 三个入口的 `init()` / `bootstrap()` 异步链**必须有 catch**（F-296 / F-297）。
 *
 * ## 为什么用静态断言而不是运行时
 *
 * 运行时测法（`file://` 打开 + 捕获 pageerror）已验证过（v0.0.322 真机复验：
 * `pageErrors: []`），但它需要真实浏览器、跑得慢、且本机驱动受限。
 *
 * 而这里要防的是一个**极易复发的结构性错误**：
 * 有人加了一个 `void someAsync()` 却忘了 `.catch()`。静态扫描一秒就能抓。
 *
 * ## 实测踩到过两次
 *
 * | 入口 | 修前 | 后果 |
 * |---|---|---|
 * | `popup/index.ts` | 裸 `void init()` | 「更多功能」点不动、下拉只剩 1-2 项、**零提示** |
 * | `options-modern/index.ts` | 裸 `void (async () => {…})()` | 文案重建链断在中途、**零提示** |
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

/** 读一份入口源码。 */
function read(rel: string): string {
  return readFileSync(join(root, rel), 'utf8')
}

describe('入口异步链必须有 catch（F-296 / F-297）', () => {
  it('popup 的 init() 调用带 .catch', () => {
    const src = read('src/ui/popup/index.ts')
    assert.match(
      src,
      /void init\(\)\.catch\(/,
      '`void init()` 必须是 `void init().catch(...)` —— 裸调用会让失败静默半死',
    )
    // 反向：不得存在裸 `void init()`（后面不跟 .catch）
    const bare = /\nvoid init\(\)\s*\n/.test(src)
    assert.equal(bare, false, '存在裸 `void init()` 调用')
  })

  it('options-modern 的 bootstrap 异步块带 .catch', () => {
    const src = read('src/ui/options-modern/index.ts')
    assert.match(
      src,
      /\}\)\(\)\.catch\(/,
      '`void (async () => {…})()` 必须是 `})().catch(...)` —— 裸调用会让文案重建链静默中断',
    )
  })

  it('background 的请求头规则同步带 .catch', () => {
    const src = read('src/background/index.ts')
    assert.match(
      src,
      /void refreshProviderHeaderRules\(\)\.catch\(/,
      '`void refreshProviderHeaderRules()` 必须带 .catch —— 裸调用会静默丢鉴权头',
    )
  })

  it('content 的启动异步块带 .catch（最关键：失败 = 整页不翻译）', () => {
    const src = read('src/content/index.ts')
    assert.match(src, /\}\)\(\)\.catch\(/, 'content 启动的 `(async () => {…})()` 必须带 .catch')
  })

  it('content 的 translatePage 调用走安全包装（F-299）', () => {
    const src = read('src/content/index.ts')
    assert.ok(
      src.includes('void translatePage(payload).catch('),
      '`translatePageSafe` 内部应 `void translatePage(payload).catch(...)`',
    )
    // 反向：调用点不得再出现裸 `void translatePage(`（注释行不算）
    const bare = src
      .split('\n')
      .filter((line) => !/^\s*(\*|\/\/)/.test(line))
      .filter((line) => line.includes('void translatePage(')).length
    assert.equal(bare, 1, `只允许包装器内部 1 处 \`void translatePage(\`，实测 ${bare}`)
  })

  it('content 的 selectionDeps.send 包了 try/catch（F-300）', () => {
    const src = read('src/content/index.ts')
    // 划词/悬停翻译的消息发送：SW 被回收时 sendMessage 会抛，
    // 不包 try 的话用户「划词后什么都不发生」。
    const idx = src.indexOf('const selectionDeps: SelectionDeps')
    assert.ok(idx > 0, '应有 selectionDeps 定义')
    // `try` 出现在该块内 1600+ 字符处（getSettings 块很长）⇒ 取到下一个顶层声明为止。
    const nextTop = src.indexOf('\n}\n', idx)
    const block = src.slice(idx, nextTop > idx ? nextTop : idx + 3000)
    assert.match(block, /try \{/, 'selectionDeps.send 必须有 try')
    assert.match(block, /send_failed/, '失败时应转成 fail()（code: send_failed）')
  })

  it('options 的 init() 有自己的错误显示（不靠 catch 兜底）', () => {
    const src = read('src/ui/options/index.ts')
    // options 的 init 内部在失败时会 `t('ui_72f524f1')` 写进 .settings-v2-status，
    // 这是它和 popup 不同的做法 —— 断言这个兜底还在。
    assert.match(
      src,
      /ui_72f524f1/,
      'options 的「无法显示当前配置」兜底文案应保留（它是 init 失败时的用户可见提示）',
    )
  })
})
