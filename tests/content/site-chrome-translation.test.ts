/**
 * 站点 chrome（页头 / 导航 / 下拉菜单）：**独立翻译通道 + 仅替换文本**。
 *
 * 2026-12-15 用户三点反馈：
 * 1. 「菜单既保留又翻译」——不要为了保住顶栏就整块不译；
 * 2. 切成「仅译文」后顶栏没翻译、展开菜单后子菜单项也没翻译
 *    （0.0.457 把 header/nav 标成 `default-translate="no"` 排除掉了）；
 * 3. popup 的仅译文 / 双语对照图标没随模式切换。
 *
 * 架构：
 * - 主扫描继续排除 header / nav（双语 wrapper 会撑爆固定宽度顶栏，
 *   openai.com 实测导航整排消失）；
 * - 新增独立通道 `translateSiteChrome()`：收集 chrome 内的**叶子文本节点**，
 *   按文本去重后走 `translate:with-service`，再直接写回文本节点
 *   （仅译文替换，不插 wrapper）⇒ 菜单有译文、布局与事件不变；
 * - chrome 段落不进主扫描 ⇒ 与「仅译文」模式无关，两种模式都替换。
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

const contentSource = readFileSync(new URL('../../src/content/index.ts', import.meta.url), 'utf8')
const popupSource = readFileSync(new URL('../../src/ui/popup/index.ts', import.meta.url), 'utf8')

describe('站点 chrome · 独立翻译通道', () => {
  it('chrome 选择器覆盖 header / nav / role=banner / role=navigation', () => {
    assert.match(
      contentSource,
      /const SITE_CHROME_SELECTOR = 'header, nav, \[role="banner"\], \[role="navigation"\]'/,
    )
  })

  it('存在独立通道：收集叶子文本 → 批量请求 → 写回文本节点', () => {
    const fn = contentSource.slice(
      contentSource.indexOf('async function translateSiteChrome('),
      contentSource.indexOf('async function translateSiteChrome(') + 3200,
    )
    assert.match(fn, /SITE_CHROME_SELECTOR/, '只处理 chrome 内的文本')
    assert.match(fn, /requestTranslation\(chunk/, '复用同一套翻译请求')
    assert.match(fn, /node\.nodeValue = value/, '必须是替换文本节点，不插 wrapper')
    assert.match(fn, /state\.renders\.set\(/, '替换必须可还原（取消/切模式）')
  })

  it('translatePage 里与正文并行触发 chrome 通道，并在菜单挂载后补译', () => {
    assert.match(contentSource, /chromeArgs = \{\s*from: pageLang/, '记录本次会话的 chrome 参数')
    assert.match(contentSource, /scheduleSiteChrome\(0\)/, '首屏立即跑一遍')
    assert.match(
      contentSource,
      /new MutationObserver\(\(\) => scheduleSiteChrome\(\)\)/,
      '菜单按需挂载后补译',
    )
    assert.match(contentSource, /CHROME_DONE_ATTR/, '已处理项打标，避免重复请求')
    // 命中 `mutationBlockUrls` / 关闭观察器时不得挂 chrome 观察器（原版一致）。
    assert.match(contentSource, /settings\.generalRule\.mutationConfig\?\.enableObserver !== false/)
  })

  it('取消翻译后不再写回 chrome 译文', () => {
    const fn = contentSource.slice(
      contentSource.indexOf('async function translateSiteChrome('),
      contentSource.indexOf('async function translateSiteChrome(') + 3200,
    )
    assert.match(fn, /if \(signal\.aborted\) return/, '已发出的批次返回后不得覆盖还原结果')
  })

  it('主扫描仍把 header / nav 排除（避免双语撑爆顶栏）', () => {
    assert.match(
      contentSource,
      /generalRule\.initialSelectorGlobalAttributes as GlobalAttributeTable \| undefined/,
    )
    // 整页口径只排除站点 chrome，页脚照译（D-184 / 原版 `DQe()` 只在 main 口径调用）。
    assert.match(
      contentSource,
      /for \(const element of document\.body\.querySelectorAll\(SITE_CHROME_SELECTOR\)\)/,
    )
    // 视口跳过列表不能被恒改（0.0.458 试过，会把整排导航并段/漏译）。
    assert.match(contentSource, /const skipIgnoreSelectors = rule\.skipIgnoreSelectors \?\? \[\]/)
  })

  it('popup 从抽屉切换模式时同步左侧图标', () => {
    const fn = popupSource.slice(
      popupSource.indexOf('function renderTranslationPreference('),
      popupSource.indexOf('function renderTranslationPreference(') + 900,
    )
    assert.match(fn, /renderModeIcon\(mode\)/, '切换模式必须刷新图标')
    assert.match(fn, /currentMode = mode/)
  })
})
