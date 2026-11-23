/**
 * 逐段同语言过滤（原版 `Yr()`，mK_2.js:9815 · `s2()` entry.js:24036）。
 *
 * ## 演进（三轮，各有各的教训）
 *
 * 1. **2026-11-08 及以前**：按 `detected==to` 过滤 —— 口径对，但**逐段检测不可靠**
 *    （CLD 把英文段误判成 zh-CN）⇒ 多语页面被**整页误杀**（用户报「整页拒绝翻译」）。
 * 2. **v0.0.41（2026-11-20）**：把这一步**整体删掉**，只靠渲染期
 *    「译文==原文 ⇒ 不插入元素」兜底。
 *    ⇒ **兜底不成立**：模型把中文原文「翻译」成**引号不同**的中文
 *    （`2026 年 APEC「中国年」` → `2026 年 APEC"中国年"`）
 *    ⇒ 「译文!=原文」⇒ **中文译文被插进页面**（用户 2026-11-23 截图）。
 *    ⇒ 仅译文模式下还会出现「译文元素被反复插入/移除 ⇒ 页面剧烈闪动」。
 * 3. **v0.0.49（2026-11-23）**：**恢复**这一步 ——
 *    因为逐段检测已按原版 `Tt()` + `tNe()` 投票复刻（v0.0.21），
 *    实测三语页：中文段 → `zh-CN`（判同语言 ⇒ 跳过）、
 *    英文段 → `auto`、阿语段 → `ar`（⇒ 照译）⇒ 过滤**只**命中真正的同语言段落。
 *
 * ⇒ 关键教训：**过滤本身没错，错的是当时的检测质量**。修复检测后，过滤必须恢复，
 * 而且要放在**请求级**（同语言段落根本不发给引擎），不能只靠渲染期兜底。
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { isSameTargetLang } from '../../src/shared/lang.ts'

describe('逐段同语言过滤（原版 Yr）', () => {
  it('同语言段落被跳过（不发给引擎），非同语言段落照发', () => {
    const to = 'zh-CN'
    // 实测三语页的逐段判定结果（`Tt()` + `tNe()` 投票）
    const detected = ['zh-CN', 'auto', 'zh-CN', 'auto', 'ar', 'zh-CN', 'zh-CN', 'auto']
    const usable = detected.filter((d) => !isSameTargetLang(d, to))
    // 4 个 zh-CN 段被跳过，其余 4 段照发
    assert.equal(usable.length, 4)
    assert.deepEqual(usable, ['auto', 'auto', 'ar', 'auto'])
  })

  it('英文段 / 阿语段**不会**被误杀（v0.0.41 的回归点）', () => {
    const to = 'zh-CN'
    // v0.0.41 时的坏检测：英文段被判成 zh-CN ⇒ 整页被误杀
    const badDetection = ['zh-CN', 'zh-CN', 'zh-CN', 'zh-CN']
    const badUsable = badDetection.filter((d) => !isSameTargetLang(d, to))
    assert.equal(badUsable.length, 0, '坏检测下会整页被误杀（这正是 v0.0.41 的问题）')

    // 现在的检测（`Tt()` + `tNe()` 投票）：英文段 → auto / en，阿语段 → ar
    const goodDetection = ['auto', 'en', 'ar', 'auto', 'zh-CN']
    const goodUsable = goodDetection.filter((d) => !isSameTargetLang(d, to))
    assert.equal(goodUsable.length, 4, '好检测下只有真正的中文段被跳过')
    assert.ok(goodUsable.includes('en') && goodUsable.includes('ar'))
  })

  it('isSameTargetLang 本身语义不变（toast 仍可用它提示）', () => {
    assert.equal(isSameTargetLang('zh-CN', 'zh-CN'), true)
    assert.equal(isSameTargetLang('en', 'zh-CN'), false)
    assert.equal(isSameTargetLang('ar', 'zh-CN'), false)
    // `auto` 不是任何语言 ⇒ 不判同语言（照发）
    assert.equal(isSameTargetLang('auto', 'zh-CN'), false)
  })

  it('`ignoreZhCNandZhTW` 打开时 zh-* 之间也算同语言（原版 `Yr()` 的第二个分支）', () => {
    assert.equal(isSameTargetLang('zh-CN', 'zh-TW', { ignoreZhCNandZhTW: true }), true)
    assert.equal(isSameTargetLang('zh-CN', 'zh-TW', { ignoreZhCNandZhTW: false }), false)
  })
})
