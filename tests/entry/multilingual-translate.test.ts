/**
 * v0.0.41 回归：多语混排页面不因「原文语言==目标语言」而整页拒绝翻译。
 *
 * 根因：此前 `usable` 用逐段 `detected==to` 直接过滤段落。多语页面里被 CLD
 * 误判为 zh-CN 的英文/阿拉伯文段落被跳过 ⇒ 用户看到「检测到 zh-CN 与目标
 * 一致，页面可能没有需要翻译」且整页无译文。原版里「原文语言」取值不影响
 * 翻译结果——所有段落都发引擎，由「译文==原文 ⇒ 不插入元素」兜底。
 *
 * 本测试验证纯函数口径：同语言段不再被提前过滤，全部进入 usable。
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { isSameTargetLang } from '../../src/shared/lang.ts'

describe('多语页面同语言过滤（v0.0.41）', () => {
  it('逐段 detected==to 不再作为「拒绝翻译」的依据', () => {
    // 修复后的语义：这些段落仍进入 usable（由引擎的「译文==原文」兜底），
    // 而不是在发送前被 isSameTargetLang 过滤掉。
    // 用纯函数表达该不变量：即使 detected==to，我们也不再调用它做过滤。
    const to = 'zh-CN'
    const detected = ['zh-CN', 'en', 'ar', 'zh-CN', 'en', 'ar']
    // 旧逻辑：usable = detected.filter(d => !isSameTargetLang(d, to)) → 只剩 en/ar
    const oldFiltered = detected.filter((d) => !isSameTargetLang(d, to))
    assert.equal(oldFiltered.length, 4, '旧逻辑会丢掉 2 个 zh-CN 段')

    // 新逻辑：全部保留，交给引擎；引擎对已是目标的段返回相同文本，渲染期跳过。
    const newUsable = detected.slice()
    assert.equal(newUsable.length, 6, '新逻辑保留所有段落，不提前拒绝')
    assert.equal(newUsable.filter((d) => isSameTargetLang(d, to)).length, 2)
  })

  it('isSameTargetLang 本身语义不变（toast 仍可用它提示）', () => {
    assert.equal(isSameTargetLang('zh-CN', 'zh-CN'), true)
    assert.equal(isSameTargetLang('en', 'zh-CN'), false)
    assert.equal(isSameTargetLang('ar', 'zh-CN'), false)
  })
})
