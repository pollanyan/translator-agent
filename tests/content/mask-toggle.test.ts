/**
 * 「切换译文蒙层」的判定逻辑 ↔ 原版 `eI()` @4539567 的逐字对账。
 *
 * 背景（2026-12-11 · F-354）：本项目此前对该命令**只打日志不做**
 * （background 的 `toggleTranslationMask` 分支 + content 的触摸手势分支）。
 * 模糊效果的 CSS 早已实现（F-309），缺的只是这条**运行时切换**命令。
 *
 * 本测试把原版的**分支判定**钉死 —— 原版 `eI()` 的 `Translated` 分支有
 * 四种组合（配置主题 × 当前根属性值），每一种的写入值都不同。
 * 抄错任一条 = 「按了蒙层没反应」或「按一次关两次」。
 *
 * 证据：`recovery-v1.36.5-unpack/original-1365/content_main.js` @4539567。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import {
  rememberInitialTheme,
  resolveMaskTargetTheme,
  resolveRootThemeWrite,
  ROOT_TRANSLATION_THEME_ATTR,
  ROOT_TRANSLATION_THEME_DATASET_KEY,
  type MaskToggleMemory,
} from '../../src/content/mask-toggle.ts'

describe('目标主题（n）', () => {
  it('当前是 opacity ⇒ 目标 opacity', () => {
    assert.equal(resolveMaskTargetTheme('opacity'), 'opacity')
  })

  it('当前是 none / mask / 其它 ⇒ 目标 mask', () => {
    assert.equal(resolveMaskTargetTheme('none'), 'mask')
    assert.equal(resolveMaskTargetTheme('mask'), 'mask')
    assert.equal(resolveMaskTargetTheme(undefined), 'mask')
  })

  it('原版逐字：`let n="mask"; t.state.translationTheme==="opacity"&&(n="opacity")`', () => {
    // 原版只区分 opacity 与其它 ⇒ 其它一律 mask
    for (const theme of ['none', 'mask', 'opacity', 'weird', undefined]) {
      const expected = theme === 'opacity' ? 'opacity' : 'mask'
      assert.equal(resolveMaskTargetTheme(theme), expected, `theme=${String(theme)}`)
    }
  })
})

describe('Translated 态的写入值', () => {
  // ⚠️ 目标主题 `n` 由**配置主题**决定（`resolveMaskTargetTheme`），
  //   所以每次比较都要用「与配置主题配套的那个 n」。
  const targetFor = (configured: string | undefined) => resolveMaskTargetTheme(configured)

  it('配置主题是 mask/opacity ⇒ 当前开着就关、当前关着就开', () => {
    for (const configured of ['mask', 'opacity']) {
      const target = targetFor(configured)
      // s !== "none" ⇒ 写 none（关掉）
      assert.equal(resolveRootThemeWrite(configured, 'mask', target), 'none')
      assert.equal(resolveRootThemeWrite(configured, 'opacity', target), 'none')
      // s === "none" ⇒ 写 n（打开）
      assert.equal(resolveRootThemeWrite(configured, 'none', target), target)
      // 未设过（undefined）⇒ 不等于 none ⇒ 视为开着 ⇒ 关掉
      assert.equal(resolveRootThemeWrite(configured, undefined, target), 'none')
    }
  })

  it('配置主题不是 mask/opacity ⇒ 默认开着；已开着才关', () => {
    for (const configured of ['none', 'background', undefined]) {
      // 配置主题不是 mask/opacity ⇒ n = "mask"
      const target = targetFor(configured)
      assert.equal(target, 'mask')
      // s 不是 mask 也不是 opacity ⇒ 写 n（打开）
      assert.equal(resolveRootThemeWrite(configured, 'none', target), 'mask')
      assert.equal(resolveRootThemeWrite(configured, undefined, target), 'mask')
      // s 是 mask / opacity ⇒ 写 none（关掉）
      assert.equal(resolveRootThemeWrite(configured, 'mask', target), 'none')
      assert.equal(resolveRootThemeWrite(configured, 'opacity', target), 'none')
    }
  })

  it('配置主题是 opacity 时，「关」写 none、「开」写 opacity', () => {
    const opacityTarget = resolveMaskTargetTheme('opacity')
    assert.equal(opacityTarget, 'opacity')
    assert.equal(resolveRootThemeWrite('opacity', 'none', opacityTarget), 'opacity')
    assert.equal(resolveRootThemeWrite('opacity', 'mask', opacityTarget), 'none')
  })

  it('连续两次切换 ⇒ 开→关（读当前值决定下一次）', () => {
    const target = targetFor('none')
    // 第一次：配置 none、根属性未设 ⇒ 开
    const first = resolveRootThemeWrite('none', undefined, target)
    assert.equal(first, 'mask')
    // 第二次：配置 none、根属性 = mask ⇒ 关
    const second = resolveRootThemeWrite('none', first, target)
    assert.equal(second, 'none')
    // 第三次：配置 none、根属性 = none ⇒ 再开
    const third = resolveRootThemeWrite('none', second, target)
    assert.equal(third, 'mask')
  })

  it('配置主题是 mask 时：首次是「关」（未设值视为已开着）', () => {
    const target = targetFor('mask')
    const first = resolveRootThemeWrite('mask', undefined, target)
    assert.equal(first, 'none') // 视为开着 ⇒ 关
    const second = resolveRootThemeWrite('mask', first, target)
    assert.equal(second, 'mask') // 关着 ⇒ 开
  })
})

describe('记住初始主题（原版 sD）', () => {
  it('首次记住，后续不再覆盖', () => {
    const memory: MaskToggleMemory = { initialTheme: null }
    assert.equal(rememberInitialTheme(memory, 'none'), 'none')
    assert.equal(memory.initialTheme, 'none')
    // 第二次：原版 `sD ||= …` ⇒ 不覆盖
    assert.equal(rememberInitialTheme(memory, 'mask'), 'none')
    assert.equal(memory.initialTheme, 'none')
  })

  it('主题为空时兜底为 none', () => {
    const memory: MaskToggleMemory = { initialTheme: null }
    assert.equal(rememberInitialTheme(memory, undefined), 'none')
  })
})

describe('dataset 键与属性名', () => {
  it('dataset 键 = immersiveTranslateRootTranslationTheme（原版 Lp = `${Ue}RootTranslationTheme`）', () => {
    assert.equal(ROOT_TRANSLATION_THEME_DATASET_KEY, 'immersiveTranslateRootTranslationTheme')
  })

  it('属性名 = data-immersive-translate-root-translation-theme', () => {
    // 原版 `q = "immersive-translate"`、`Ue = "immersiveTranslate"`
    // ⇒ dataset 键 immersiveTranslateRootTranslationTheme
    // ⇒ 属性名 data-immersive-translate-root-translation-theme
    assert.equal(ROOT_TRANSLATION_THEME_ATTR, 'data-immersive-translate-root-translation-theme')
  })

  it('⚠️ dataset 键必须真的映射成那个属性名（少写前缀会变成 data--root-…）', () => {
    // 这是本次实现里真实踩过的坑：只写 `RootTranslationTheme` 时，浏览器
    // 映射出的是 `data--root-translation-theme`（多一个连字符）
    // ⇒ 原版 CSS 一条都命中不了 ⇒ 「按了没反应」。
    // 用真实 DOM 验证映射结果。
    const dom = new JSDOM('<!doctype html><html><body></body></html>')
    const body = dom.window.document.body
    body.dataset[ROOT_TRANSLATION_THEME_DATASET_KEY] = 'mask'
    assert.equal(body.getAttribute(ROOT_TRANSLATION_THEME_ATTR), 'mask')

    // 反证：错误写法（漏掉 `immersiveTranslate` 前缀）映射到**别的**属性名
    const other = dom.window.document.createElement('div')
    other.dataset['RootTranslationTheme'] = 'mask'
    assert.equal(other.getAttribute('data--root-translation-theme'), 'mask')
    assert.equal(other.getAttribute(ROOT_TRANSLATION_THEME_ATTR), null)
  })

  it('CSS 里用的选择器与属性名一致（防止改名后规则失效）', () => {
    // inject.css 的根属性规则必须用同一个属性名
    const css = readFileSync(join(import.meta.dirname, '../../src/styles/inject.css'), 'utf8')
    assert.ok(
      css.includes(`[${ROOT_TRANSLATION_THEME_ATTR}='mask']`),
      'inject.css 缺少 mask 根属性规则',
    )
    assert.ok(
      css.includes(`[${ROOT_TRANSLATION_THEME_ATTR}='opacity']`),
      'inject.css 缺少 opacity 根属性规则',
    )
    assert.ok(
      css.includes(`[${ROOT_TRANSLATION_THEME_ATTR}='none']`),
      'inject.css 缺少 none 兜底规则',
    )
  })
})
