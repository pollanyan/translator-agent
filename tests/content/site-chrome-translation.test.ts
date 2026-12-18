/**
 * 站点 chrome（页头 / 导航 / 下拉菜单）：**按原版 1.36.5 扫描口径处理**。
 *
 * 2026-12-18 用户反馈：
 * - 原版 1.36.5 顶部菜单栏及其动态下拉菜单在「仅译文」「双语对照」下都正常；
 * - 新插件此前用独立通道 `translateSiteChrome()` 无条件替换页头/导航文本节点，
 *   等于把顶部菜单和动态下拉强制成「仅译文」（且加宽/替换触发 OpenAI 顶栏折叠）。
 *
 * 对齐后的架构（原版 `Si` / `DQe` / `GEt`）：
 * - `main` 口径：应用 `initialSelectorGlobalAttributes`（header / nav 打
 *   `default-translate="no"`）⇒ 页头导航保持站点原样，不翻译也不插 wrapper；
 * - `body` 口径：不额外排除 header/nav，交给普通主扫描 + 动态重扫，
 *   由当前 `translationMode` 走正常双语 wrapper / 仅译文 in-place 渲染；
 * - 不再存在独立的 chrome 替换通道。
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

const contentSource = readFileSync(new URL('../../src/content/index.ts', import.meta.url), 'utf8')
const popupSource = readFileSync(new URL('../../src/ui/popup/index.ts', import.meta.url), 'utf8')

describe('站点 chrome · 对齐原版扫描口径', () => {
  it('不得保留强制仅译文的独立 chrome 通道', () => {
    assert.doesNotMatch(contentSource, /async function translateSiteChrome/)
    assert.doesNotMatch(contentSource, /const SITE_CHROME_SELECTOR/)
    assert.doesNotMatch(contentSource, /function scheduleSiteChrome/)
    assert.doesNotMatch(contentSource, /CHROME_DONE_ATTR/)
    assert.doesNotMatch(contentSource, /scheduleSiteChrome\(0\)/)
  })

  it('main 口径只应用 initialSelectorGlobalAttributes 排除页头/导航', () => {
    assert.match(
      contentSource,
      /generalRule\.initialSelectorGlobalAttributes as GlobalAttributeTable \| undefined/,
    )
  })

  it('body 口径不得手工给 header / nav 打 default-translate=no', () => {
    assert.doesNotMatch(
      contentSource,
      /document\.body\.querySelectorAll\([^)]*\)[\s\S]{0,120}default-translate/,
    )
    assert.doesNotMatch(contentSource, /element\.setAttribute\('default-translate', 'no'\)/)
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
