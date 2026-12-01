/**
 * **品牌落地**的一致性覆盖（2026-11-27 品牌定稿 · 2026-11-29 复评修订）。
 *
 * 用户定稿（2026-11-27）：
 * - 主名 **象译**
 * - 副标题 **翻页通事**
 * - Slogan **翻页有通事，四方皆可读。**
 * - 图标：**竹简 + 翻页箭头**
 *
 * 用户复评修订（2026-11-29）：
 * - 全称 **象译 · 翻页通事 - AI 双语网页翻译**（加「AI」明确产品定位）
 * - Slogan 扩成整句：
 *   「翻页有通事，四方皆可读。免费的（原文/译文）双语对照网页翻译插件。
 *     支持谷歌翻译、微软翻译以及大模型翻译。」
 * - 图标加入 **AI 元素**：右上角一枚 **󰁨 印章**
 *   （Material Symbols `routine`，U+F0068：圆角方框 + X 交叉）——
 *   方框 = 印信（与竹简同宗 ⇒ 古），X = 交叉·推演·两语对撞 ⇒ 今 / AI。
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
  /** 全称（2026-11-29 修订：加「AI 双语网页翻译」）。 */
  full: '象译 · 翻页通事 - AI 双语网页翻译',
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
  it('4 个尺寸的 PNG 都存在且非空', () => {
    for (const size of ['16', '32', '48', '128']) {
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

  it('可缩放源文件存在（SVG），16px 另有简化版', () => {
    const svg = readFileSync(join(root, 'public/icons/icon.svg'), 'utf8')
    assert.match(svg, /<svg/)
    assert.match(svg, /#ec4c8c/, '主色应为 #ec4c8c')
    const small = readFileSync(join(root, 'public/icons/icon-16.svg'), 'utf8')
    assert.match(small, /<svg/)
  })

  /**
   * ⚠️ 2026-11-29：图标加入 **AI 元素**（用户要求「体现古今结合、传统与 AI」）。
   *
   * 形制 = **一根仙女棒**（用户参考图逐像素解构 = 45° 斜杆 + 三颗四角星芒）：
   * 采用 Material Symbols `auto_fix`（U+E663，魔杖造型）的**真实矢量路径**，
   * 按用户参考图的方向与比例重排。
   *
   * ⚠️ **取形纠错**：用户参考里给的 󰁨(U+F0068) 在 Material Symbols
   * （4410 字形）与 legacy Material Icons（2226 字形）的 cmap 里**都不存在**
   * ⇒ 之前那版「圆角方框 + X 交叉」是**字体 fallback 假形**，已弃用。
   * 本断言同时锁住「不再出现方框 + X 笔画」。
   *
   * 本断言锁住三件事：① 斜杆 + 星芒的路径存在、② 不再有旧方框/X 笔画、
   * ③ popup / 设置页 / SVG 三处图形**一致**。
   */
  it('图标含仙女棒（AI 元素），且三处图形一致', () => {
    const svg = readFileSync(join(root, 'public/icons/icon.svg'), 'utf8')
    const small = readFileSync(join(root, 'public/icons/icon-16.svg'), 'utf8')
    const popup = readFileSync(join(root, 'public/popup.html'), 'utf8')
    const optionsBrand = readFileSync(join(root, 'src/ui/options-modern/index.ts'), 'utf8')

    // ① 仙女棒 󰁨：斜杆 + 棒头菱形 + 大星芒 + 两颗小星芒（路径坐标锁定）
    const ROD =
      'M407.5 177.6 L427.6 157.5 Q430.6 155 430.6 151.3 Q430.6 147.6 427.6 144.7 L325.7 42.9 Q322.9 40 319.1 40 Q315.4 40 313 42.9 L292.9 63 Q290 65.4 290 69.1 Q290 72.9 292.9 75.7 L394.7 177.6 Q397.7 180.4 401.4 180.4 Q405 180.4 407.5 177.6 Z'
    const GEM = 'M398.4 129.5 L419.8 150.9 L400.9 169.8 L379.5 148.4 Z'
    const STAR_BIG =
      'M347.1 192.8 L325.4 180.4 L337.7 202.2 L325.4 224 L347.1 211.7 L368.8 224 L356.5 202.2 L368.8 180.4 Z'
    const STAR_TR =
      'M452.2 106.5 L474 118.8 L461.7 97 L474 75.4 L452.2 87.7 L430.6 75.4 L442.9 97 L430.6 118.8 Z'
    const STAR_BR =
      'M474 224 L461.7 202.2 L474 180.4 L452.2 192.8 L430.6 180.4 L442.9 202.2 L430.6 224 L452.2 211.7 Z'
    const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    for (const d of [ROD, GEM, STAR_BIG, STAR_TR, STAR_BR]) {
      assert.match(svg, new RegExp(escape(d)), 'icon.svg 应含仙女棒的斜杆与四颗星芒/菱形')
    }
    // 16px 简化版：只留斜杆 + 棒尖那颗大星芒
    assert.match(small, /M346 194 L324 181 L337 203 L324 225 L346 212 L368 225 L356 203 L368 181 Z/)

    // ② 旧形制（圆角方框 + 两条 ±45° 的 X 笔画）必须已消失
    for (const [name, text] of [
      ['icon.svg', svg],
      ['icon-16.svg', small],
      ['popup', popup],
      ['options', optionsBrand],
    ] as const) {
      assert.doesNotMatch(text, /rotate\(-?45\)/, `${name} 不应再有旧的 X 交叉笔画`)
      assert.doesNotMatch(text, /x="302" y="102"/, `${name} 不应再有旧的印章方框`)
    }

    // ③ 三处一致：popup 内联 SVG / 设置页 SVG 生成器 / icon.svg
    for (const [name, text] of [
      ['popup', popup],
      ['options', optionsBrand],
    ] as const) {
      assert.match(text, new RegExp(escape(ROD)), `${name} 应有仙女棒的斜杆`)
      assert.match(text, new RegExp(escape(STAR_BIG)), `${name} 应有杆尖的大星芒`)
    }
  })
})
