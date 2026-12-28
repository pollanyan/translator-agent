/**
 * **品牌落地**的一致性覆盖（2026-11-27 品牌定稿 · 2026-11-29 复评修订）。
 *
 * 用户定稿（2026-11-27）：
 * - 主名 **象译**
 * - 副标题 **翻页通事**
 * - Slogan **翻页有通事，四方皆可读。**
 *
 * 用户 Logo 重设计（2026-12-16，v3 定稿）：
 * - 沿用 Google Translate 折叠纸张构图：左页右缘外斜（上窄下宽）+
 *   右下角向下翻折的三角折角，右页圆角卡向右下错位且左下沿折角裁切；
 * - 左侧 **古旧竹简**（取样 Wikimedia 出土竹简照片的竹黄/暖褐/灰褐色板，
 *   5 条竖向简牍 + 2 道麻绳编连 + 绳结，包浆暗斑 / 磨损端头，白色 A）；
 * - 右侧 **宣纸卡片**（纯白微暖 + 帘纹 / 云片 / 纤维丝）；
 * - 「文」：**Google Translate 官方 SVG 字形路径**等比缩放，颜色 #52606e；
 * - 文上方 **双重四角星**：大星偏红空心（太阳）、小星偏蓝实心（地球）；
 * - `icon.svg` 与 `icon-16.svg` 内容完全一致（避免两处预览不一致）。
 *
 * 用户复评修订（2026-11-29）：
 * - 全称 **象译 · 翻页通事 - AI 双语网页翻译｜网页翻译 划词翻译 双语对照**（加「AI」明确产品定位；2026-12-28 加搜索关键词）
 * - Slogan 扩成整句：
 *   「翻页有通事，四方皆可读。免费的（原文/译文）双语对照网页翻译插件。
 *     支持谷歌翻译、微软翻译以及大模型翻译。」
 *
 * 本文件断言「各处品牌信息彼此一致」——
 * manifest 的 `__MSG_*__` 键、22 份语言包、popup / 设置页的可见文案、
 * 以及图标文件本身（存在且是合法 PNG）。
 */

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const readJson = (rel: string): Record<string, unknown> =>
  JSON.parse(readFileSync(join(root, rel), 'utf8')) as Record<string, unknown>

const manifest = readJson('public/manifest.json') as {
  name?: string
  description?: string
  icons?: Record<string, string>
}

const zh = readJson('public/_locales/zh_CN/messages.json') as Record<string, { message?: string }>
const en = readJson('public/_locales/en/messages.json') as Record<string, { message?: string }>

/** 品牌常量（与 `tools/i18n-source.json` / `_locales` 同步）。 */
const BRAND = {
  main: '象译',
  sub: '翻页通事',
  /** 全称（2026-11-29 加「AI 双语网页翻译」；2026-12-28 加搜索关键词提升商店检索）。 */
  full: '象译 · 翻页通事 - AI 双语网页翻译｜网页翻译 划词翻译 双语对照',
  /** Slogan 首句（旧版短句仍在前缀里，是新整句的一部分）。 */
  slogan: '翻页有通事，四方皆可读。',
}

describe('品牌：名称与全称', () => {
  it('manifest 用 __MSG_ 键取名与描述（不写死文案）', () => {
    assert.equal(manifest.name, '__MSG_extensionName__')
    assert.equal(manifest.description, '__MSG_extensionDescription__')
  })

  it('中文语言包：全称 / 主名 / 描述都含品牌', () => {
    assert.equal(zh.extensionName?.message, BRAND.full)
    assert.equal(zh.extensionShortName?.message, BRAND.main)
    const desc = zh.extensionDescription?.message ?? ''
    assert.match(desc, /象译/)
    assert.match(desc, /翻页通事/)
    // 2026-11-29 修订：描述扩成整句，点明「免费 / 原文译文对照 / 三种引擎」。
    assert.match(desc, /免费/)
    assert.match(desc, /原文\/译文/)
    assert.match(desc, /谷歌翻译/)
    assert.match(desc, /微软翻译/)
    assert.match(desc, /大模型翻译/)
  })

  it('英文语言包有对应的英文品牌（22 语言里 3 个中文、19 个英文）', () => {
    assert.match(en.extensionName?.message ?? '', /XiangYi/)
    assert.match(en.extensionShortName?.message ?? '', /XiangYi/)
  })

  it('22 份语言包都有 extensionName / extensionShortName / extensionDescription，且与 manifest 一致', () => {
    const dir = join(root, 'public/_locales')
    const names = readdirSync(dir).filter(
      (n) => readFileSync(join(dir, n, 'messages.json'), 'utf8').length > 0,
    )
    assert.equal(names.length, 22, '应有 22 份语言包')
    for (const locale of names) {
      const messages = readJson(`public/_locales/${locale}/messages.json`) as Record<
        string,
        { message?: string }
      >
      for (const key of ['extensionName', 'extensionShortName', 'extensionDescription']) {
        const message = messages[key]?.message
        assert.ok(message, `${locale} 缺 ${key}`)
        assert.ok(message.length > 0, `${locale} 的 ${key} 不应为空串`)
      }
    }
  })
})

describe('品牌：界面可见文案', () => {
  it('popup 的标题是全称（含「AI 双语网页翻译」）', () => {
    const html = readFileSync(join(root, 'public/popup.html'), 'utf8')
    assert.match(html, /<title[^>]*data-i18n="ui_9c4e7b28"/)
    assert.match(html, /象译 · 翻页通事 - AI 双语网页翻译/, 'popup 标题应含新全称')
    assert.match(html, /data-i18n="ui_2c5f9a71"/, 'popup 应显示主名「象译」')
    assert.match(html, /data-i18n="ui_7b3e1d64"/, 'popup 应显示副标题「翻页通事」')
  })

  /**
   * ⚠️ 2026-11-29（用户定稿）：**Slogan 不在界面上显示**。
   *
   * 用户截图对比原版后指出：「翻页有通事，四方皆可读。免费的（原文/译文）双语对照
   * 网页翻译插件。支持谷歌翻译、微软翻译以及大模型翻译。」这句话不要直接显示在
   * 界面上，建议与原插件对齐，删除。
   *
   * ⇒ popup 里不再有 `.brand-slogan` 段落（文案仍保留在
   * `extensionDescription` / README / 扩展详情页里）。
   */
  it('popup 不显示 Slogan 段落（用户 2026-11-29 定稿）', () => {
    const html = readFileSync(join(root, 'public/popup.html'), 'utf8')
    assert.doesNotMatch(html, /class="brand-slogan"/, 'popup 不应有 Slogan 段落')
    assert.doesNotMatch(html, /ui_4e8a2c39/, 'popup 不应引用 Slogan 的 i18n 键')
  })

  it('popup 的品牌行用了本扩展自己的图标（不再是通用盾牌）', () => {
    const html = readFileSync(join(root, 'public/popup.html'), 'utf8')
    // 旧图标是盾牌路径（`M12 2 4 6v6c0 5 3.4 8.7 8 10…`）⇒ 不应再出现。
    assert.doesNotMatch(html, /M12 2 4 6v6c0 5 3\.4 8\.7/)
    assert.match(html, /viewBox="0 0 512 512"/, '品牌图标应是 512 视框的竹简图形')
  })

  it('设置页标题含品牌', () => {
    const html = readFileSync(join(root, 'public/options.html'), 'utf8')
    assert.match(html, /<title[^>]*data-i18n="ui_6d2f8a45"/)
  })
})

describe('品牌：图标文件', () => {
  it('5 个尺寸的 PNG 都存在且非空', () => {
    for (const size of ['16', '32', '48', '64', '128']) {
      const path = join(root, 'public/icons', `${size}.png`)
      const buf = readFileSync(path)
      assert.ok(buf.length > 0, `${size}.png 不应为空`)
      // PNG 魔数
      assert.deepEqual([...buf.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47])
    }
  })

  it('manifest 声明的图标路径都真实存在', () => {
    for (const rel of Object.values(manifest.icons ?? {})) {
      const buf = readFileSync(join(root, 'public', rel))
      assert.ok(buf.length > 0, `${rel} 不应为空`)
    }
  })

  it('可缩放源文件存在（SVG），icon-16.svg 与 icon.svg 内容完全一致', () => {
    const svg = readFileSync(join(root, 'public/icons/icon.svg'), 'utf8')
    const small = readFileSync(join(root, 'public/icons/icon-16.svg'), 'utf8')
    assert.match(svg, /<svg/)
    assert.equal(small, svg, 'icon-16.svg 应与 icon.svg 完全一致（避免两处预览不一致）')
  })

  /**
   * ⚠️ 2026-12-16：Logo 重设计 v3 定稿：
   *   - 折叠纸张：Google Translate 同款轮廓（斜边左页 + 下垂三角折角 + 右页错位圆角卡）；
   *   - 竹简：取样 Wikimedia 出土竹简照片的旧化竹黄/褐棕色板，5 条简牍 + 2 道麻绳 + 包浆；
   *   - 宣纸：纯白微暖 + 帘纹 / 云片 / 纤维；
   *   - 「文」：直接采用 Google Translate 官方 SVG 字形路径（等比缩放），颜色 #52606e；
   *   - 双星：大星偏红空心（太阳）、小星偏蓝实心（地球）。
   */
  it('图标为新 Logo（古旧竹简 A + 宣纸 Google 字形 文 + 红空心/蓝实心双重四角星），且多处图形一致', () => {
    const svg = readFileSync(join(root, 'public/icons/icon.svg'), 'utf8')
    const small = readFileSync(join(root, 'public/icons/icon-16.svg'), 'utf8')
    const popup = readFileSync(join(root, 'public/popup.html'), 'utf8')
    const optionsBrand = readFileSync(join(root, 'src/ui/options-modern/index.ts'), 'utf8')

    const FULL_A = 'M228.03266331658293 307.0C225.32412060301507'
    const FULL_WEN = 'M 442.06 291.42 L 442.06 274.83 L 362.04 274.83'
    const FULL_STAR_BIG = 'M 346 130 C 351 164 362 175 396 180'
    const FULL_STAR_SMALL = 'M 418 123 C 420.7 141.36 426.64 147.3 445 150'
    for (const [name, snippet] of [
      ['A', FULL_A],
      ['文（Google 官方字形）', FULL_WEN],
      ['大四角星', FULL_STAR_BIG],
      ['小四角星', FULL_STAR_SMALL],
    ] as const) {
      assert.ok(svg.includes(snippet), `icon.svg 应含新 Logo 的${name}路径`)
    }

    // 旧化竹简色板（出土竹简照片取样）+ 包浆
    assert.match(svg, /#a0805d/, '竹简主色应为古旧暖褐 #a0805d')
    assert.match(svg, /#c4a886/, '竹简高光应为褪旧竹黄 #c4a886')
    assert.match(svg, /#7b5c3f/, '竹简暗部应为深褐 #7b5c3f')
    assert.match(svg, /#4a3422/, '简缝/端头应为深古褐 #4a3422')
    assert.match(svg, /id="xy-age"/, '竹简应有包浆暗斑渐变层')
    assert.match(svg, /stroke="#3a2a1c"/, '竹简应有深色竹纤维与细裂')

    // 「文」：Google 官方字形 + 贴近官方 #607988 且略深的 #52606e
    assert.match(svg, /fill="#52606e"/, '文应为贴近 Google Logo 的深灰蓝 #52606e')
    // 位置按 Google 官方布局：文绘制在竹简页之前，左下角被前方竹简页/折角遮住
    assert.ok(
      svg.indexOf('M 442.06 291.42') < svg.indexOf('<g clip-path="url(#xy-slip-clip)">'),
      '文应绘制在竹简页之前（左下角被前方竹简页自然遮住）',
    )
    assert.doesNotMatch(svg, /M446\.3235294117647/, '不应保留旧印刷体文路径')
    assert.doesNotMatch(svg, /M 371 271 L 383 279/, '不应保留旧手绘圆头文字形')

    // 折叠纸张（Google Translate 同款）：左页斜边 + 底部下垂三角折角、右页圆角卡错位
    assert.ok(svg.includes('M 78 46 H 204 Q 230 46 238 68 L 326 380'), '左页应为右缘外斜轮廓')
    assert.ok(svg.includes('M 236 380 L 326 380 L 266 458'), '左页底部应有向下翻折的三角折角')
    assert.ok(svg.includes('M 274 118 H 440 Q 482 118 482 160'), '右页应为右下错位的圆角宣纸卡')
    assert.ok(
      svg.includes('H 266 L 236 380 V 156'),
      '右页左下角应沿折角左缘裁切（不露白、折角与纸底齐平）',
    )

    // 竹简：5 条简牍 + 2 道编绳
    assert.equal((svg.match(/fill="url\(#xy-slip\)"/g) ?? []).length, 5, '竹简应有 5 条竖向简牍')
    assert.ok(svg.includes('M 36 136 C 100 144 190 144 260 134'), '应有上道编绳')
    assert.ok(svg.includes('M 36 356 C 120 364 230 364 322 352'), '应有下道编绳')

    // 宣纸：纯白微暖 + 帘纹（平行细线）+ 云片 + 纤维丝
    assert.match(svg, /stroke="#c6ae86"/, '宣纸应有帘纹细线')
    assert.match(svg, /id="xy-yun"/, '宣纸应有云片纹渐变')
    assert.match(svg, /stroke="#b79d75"/, '宣纸应有纤维丝')
    assert.match(svg, /#fffdf8/, '宣纸底色应为纯白微暖 #fffdf8')

    // 双星：大星偏红空心（太阳）、小星偏蓝实心（地球）
    assert.match(svg, /fill="none" stroke="url\(#xy-sun\)"/, '大星应为偏红空心描边')
    assert.match(svg, /fill="url\(#xy-earth\)"/, '小星应为偏蓝实心')

    // 简化版（icon-16.svg）与 popup / 设置页内联图形共享同一套几何与主色
    for (const [name, text] of [
      ['icon-16.svg', small],
      ['popup', popup],
      ['options', optionsBrand],
    ] as const) {
      for (const [label, snippet] of [
        ['A', FULL_A],
        ['文', FULL_WEN],
        ['大四角星', FULL_STAR_BIG],
        ['小四角星', FULL_STAR_SMALL],
        ['斜边竹简页', 'M 78 46 H 204 Q 230 46 238 68 L 326 380'],
        ['下垂折角', 'M 236 380 L 326 380 L 266 458'],
      ] as const) {
        assert.ok(text.includes(snippet), `${name} 应与主图标共享同一条 ${label} 路径`)
      }
      assert.ok(text.includes('#52606e'), `${name} 文应为贴近 Google Logo 的深灰蓝`)
      if (name === 'icon-16.svg') {
        assert.ok(
          text.includes('#a0805d') && text.includes('#c4a886'),
          `${name} 竹简应为古旧暖褐色板`,
        )
      } else {
        assert.ok(
          text.includes('#b99a76') && text.includes('#9d7d59'),
          `${name} 竹简应为古旧暖褐色板`,
        )
      }
      assert.ok(text.includes('#4a3422'), `${name} 简缝应为深古褐`)
      if (name === 'icon-16.svg') {
        assert.match(text, /#d62f3f/, `${name} 应有红色空心大星`)
        assert.match(text, /#1a55c4/, `${name} 应有蓝色实心小星`)
      } else {
        assert.match(text, /#d9433f/, `${name} 应有红色空心大星`)
        assert.match(text, /#3f86e0/, `${name} 应有蓝色实心小星`)
      }
    }

    // 旧版 Logo（三根竖条 + 仙女棒 + 翻页箭头）必须已消失
    for (const [name, text] of [
      ['icon.svg', svg],
      ['icon-16.svg', small],
      ['popup', popup],
      ['options', optionsBrand],
    ] as const) {
      assert.doesNotMatch(text, /M407\.5 177\.6/, `${name} 不应再有旧仙女棒路径`)
      assert.doesNotMatch(text, /x="52" y="180"/, `${name} 不应再有旧三根竹简`)
      assert.doesNotMatch(text, /M300 300 L300 372/, `${name} 不应再有旧翻页折角`)
      assert.doesNotMatch(text, /rotate\(-?45\)/, `${name} 不应再有旧的 X 交叉笔画`)
    }
  })
})
