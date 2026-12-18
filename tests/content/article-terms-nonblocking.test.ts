/**
 * 回归：智能提取术语**不得让首次翻译看起来「没反应」**。
 *
 * 2026-12-13 用户报告：popup 选 tokenrouter（AI 自定义服务）点「翻译」没反应。
 * 根因：`translatePage()` 先 `await extractArticleTerms(...)` 再发首批翻译 ——
 * 慢服务 / 重试会把首批翻译卡住，页面既无 loading 也无错误。
 *
 * 同一天用户又要求「首批译文就带术语」，所以契约调整为：
 * 1. 提取与正文翻译**并行启动**，不直接 `await`；
 * 2. 先给本轮全部段落插 loading（立即可见的反馈）；
 * 3. 首批请求前用 `Promise.race` **最多等** `ARTICLE_TERMS_WAIT_MS`；
 * 4. 超时后照常发请求（提取结果仍作用于后续批次）。
 *
 * 这里做源码级守卫（content 入口无法在单测里整体执行）。
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

const source = readFileSync(new URL('../../src/content/index.ts', import.meta.url), 'utf8')

describe('translatePage · 智能提取术语不阻塞首批翻译', () => {
  it('不直接 await 提取调用', () => {
    assert.doesNotMatch(source, /await\s+extractArticleTerms\(/)
  })

  it('提取以 pending promise 形式与正文翻译并行启动', () => {
    assert.match(
      source,
      /const\s+articleTermsPending\s*=\s*extractArticleTerms\(/,
      '提取必须在 translatePage 里先拿到 promise，而不是 await',
    )
  })

  it('等待有上限：Promise.race + ARTICLE_TERMS_WAIT_MS', () => {
    assert.match(source, /const ARTICLE_TERMS_WAIT_MS = \d+/, '必须声明等待上限常量')
    assert.match(
      source,
      /await Promise\.race\(\[articleTermsPending, delay\(ARTICLE_TERMS_WAIT_MS\)\]\)/,
      '只能有上限地等待术语提取',
    )
  })

  it('提取失败/异常会清空缓存键并移除 in-flight，保证后续可重试', () => {
    const fnStart = source.indexOf('async function extractArticleTerms')
    const fnEnd = source.indexOf('\n}\n', fnStart)
    assert.ok(fnStart > 0 && fnEnd > fnStart, '应能定位 extractArticleTerms')
    const body = source.slice(fnStart, fnEnd)
    assert.match(
      body,
      /if \(!response\?\.ok\)[\s\S]{0,140}state\.articleTermsKey = ''/,
      '!ok 时必须清缓存键',
    )
    assert.match(body, /catch \{[\s\S]{0,140}state\.articleTermsKey = ''/, '异常时必须清缓存键')
    assert.match(body, /articleTermsInFlight/, '并发调用应复用 in-flight Promise')
  })

  it('先插 loading，再等术语（按钮立刻有反馈）', () => {
    const loadingIndex = source.indexOf('const insertedLoading = showLoadingFor(')
    const waitIndex = source.indexOf('await Promise.race([articleTermsPending')
    // 同一文件里还有整段重译等路径也调 `requestTranslation` ⇒ 从等待点之后找首批。
    const requestIndex = source.indexOf('const translations = await requestTranslation(', waitIndex)
    assert.ok(loadingIndex > 0, '必须一次性插入本轮 loading')
    assert.ok(waitIndex > loadingIndex, 'loading 必须先于「等术语」')
    assert.ok(requestIndex > waitIndex, '首批请求必须在「等术语」之后')
  })
})
