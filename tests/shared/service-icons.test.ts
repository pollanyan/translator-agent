/**
 * **服务图标素材的归属规则**（2026-12-12 · 规格修正）。
 *
 * ⚠️ **判据是「素材归属」，不是「原版里有没有」，也不是「怎么传来」。**
 *
 * | 类别                                        | 处置 | 我方实现 |
 * | ------------------------------------------- | ---- | -------- |
 * | **第三方服务方**的公开商标图形              | ✅ 可用 | `public/icons/services/` 的真图标 |
 * | **原插件运营方**的品牌资产                  | ❌ 不搬 | `free`（原版「LA」粉色 logo）走**自绘** |
 *
 * 证据（`recovery-v1.35.4-unpack/original-1354/options_v2.js`）：
 * - 原版内置图标表 `TNe`（@304921）**38 个条目全部是内联 base64**
 *   （37 PNG + 1 SVG；**表内 http 出现 0 次** ⇒ 不是 CDN）。
 * - `TNe.free` 是**沉浸式翻译自己的「LA」粉色 logo**（肉眼确认）⇒ 原插件资产。
 *
 * 本文件锁四件事：
 * 1. **有官方品牌图标**的服务走扩展内 URL（真图标），**不外网**；
 * 2. **无官方品牌图标**的服务（目录提供商 / 自定义）走**自绘**兜底；
 * 3. **`free` 不指向原插件的品牌 logo**（不搬原插件自身资产）；
 * 4. 落库的图标文件**真实存在**且**不是原插件自身品牌**。
 */

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'

import {
  getBrandIconUrl,
  getServiceIcon,
  hasBrandIcon,
  renderMoreServicesIcon,
  renderServiceIconHtml,
  renderServiceIconSvg,
} from '../../src/shared/providers/service-icons.ts'

const ICON_DIR = join(process.cwd(), 'public', 'icons', 'services')

// ⚠️ `getBrandIconUrl()` 走 `chrome.runtime.getURL()` ⇒ 单测里需要 chrome 桩
//   （扩展上下文才有这个 API；纯 Node 环境没有）。
const chromeStub = {
  runtime: { getURL: (path: string) => `chrome-extension://test/${path}` },
}
before(() => {
  ;(globalThis as { chrome?: unknown }).chrome = chromeStub
})
after(() => {
  delete (globalThis as { chrome?: unknown }).chrome
})

describe('服务图标 · 素材归属规则（第三方品牌可用 / 原插件自身品牌不搬）', () => {
  it('第三方品牌图标走扩展内 URL（不外网）', () => {
    const url = getBrandIconUrl('google')
    assert.ok(url, 'google 应有品牌图标')
    assert.match(url!, /^chrome-extension:\/\/[^/]+\/icons\/services\/google\.png$/)
    assert.ok(!/^https?:/i.test(url!), '不应引用外网')
  })

  it('有品牌图标 ⇒ HTML 用 <img>（与原版同型）；无 ⇒ 内联自绘 SVG', () => {
    // 有官方图标 ⇒ <img src="chrome-extension://…">
    const brand = renderServiceIconHtml('google', 24)
    assert.match(brand, /^<img /, `有官方图标应渲染 <img>：${brand.slice(0, 60)}`)
    assert.match(brand, /alt=""/, '装饰性图片 ⇒ 空 alt')

    // 无官方图标（目录提供商）⇒ 内联 SVG
    const drawn = renderServiceIconHtml('minimax', 24)
    assert.match(drawn, /^<svg /, `无官方图标应渲染自绘 SVG：${drawn.slice(0, 60)}`)
  })

  it('⚠️ `free` 不指向原插件的「LA」logo（原插件自身资产 ⇒ 不搬）', () => {
    // `free` 在原版 `TNe` 里是沉浸式翻译自己的品牌 logo ⇒ 我方不搬。
    assert.equal(hasBrandIcon('free'), false, 'free 不应有品牌图标文件')
    assert.equal(getBrandIconUrl('free'), null, 'free 不应有扩展内 URL')

    // ⇒ 走自绘兜底，且**不长得像原版的粉色 LA logo**
    const svg = renderServiceIconSvg('free', 24)
    assert.match(svg, /^<svg /, 'free 应走自绘 SVG')
    assert.ok(!svg.includes('data:image/png'), '不应内联原版 PNG')

    // 落库的图标目录里**也不该有** free.png（= 原插件的 LA logo）。
    assert.equal(existsSync(join(ICON_DIR, 'free.png')), false, '不应落库原插件的 LA logo')
  })

  it('落库的图标文件真实存在且都是真 PNG / SVG', () => {
    for (const id of ['google', 'bing', 'openai', 'claude', 'deepl', 'kimi', 'doubao']) {
      assert.equal(hasBrandIcon(id), true, `${id} 应有品牌图标`)
      const file = join(ICON_DIR, id === 'stepfun' ? 'stepfun.svg' : `${id}.png`)
      assert.ok(existsSync(file), `文件应存在：${file}`)
    }
    // PNG 头（\x89PNG）
    const png = readFileSync(join(ICON_DIR, 'google.png'))
    assert.deepEqual([...png.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47], '应是合法 PNG')
    // SVG 头
    const svg = readFileSync(join(ICON_DIR, 'stepfun.svg'), 'utf8')
    assert.match(svg, /^<svg/, '应是合法 SVG')
  })

  it('无官方图标的服务走自绘兜底（稳定散列，不随机）', () => {
    assert.equal(hasBrandIcon('minimax'), false)
    const a = getServiceIcon('minimax')
    const b = getServiceIcon('minimax')
    assert.deepEqual(a, b, '同 id 应得到同一图标')
    assert.equal(a.initials, 'MM', 'minimax 应取首字母 MM')

    // 未知自定义 id ⇒ 兜底（首 2 字母 + 散列色）
    const custom = getServiceIcon('my-own-provider')
    assert.equal(custom.initials, 'MY')
  })

  it('「更多翻译服务」是自绘导航图标（不是服务图标）', () => {
    const svg = renderMoreServicesIcon()
    assert.match(svg, /^<svg /)
    assert.ok(svg.includes('+') || svg.includes('M'), '应是「+」环')
  })
})
