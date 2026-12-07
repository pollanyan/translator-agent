/**
 * CSS 注入与全局样式 / 属性链路单测。
 *
 * 原版契约（本机 v1.34.4 `content_main/`）：
 *   `Xn`   mK_2.js:11726 —— 注入 `<style>`，带 data-id 时先移除旧节点
 *   `$h`   entry.js:16027 —— 三层注入编排（默认 / 主题 / 动态）
 *   `T9`   entry.js:15914 —— 主题 CSS 生成（`wGe` → `$ue`）
 *   `Xue`  entry.js:15885 —— 深色页面的文字色对比度修正
 *   `E9`   entry.js:16817 —— 全局样式（首条命中键的 cssText 追加）
 *   `Q3`   entry.js:16862 —— 全局属性（首条命中键逐属性写）
 *   `Sce`  entry.js:16838 —— 初始化批处理写属性
 * 见 `src/content/style-inject.ts` 头部注释。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { JSDOM } from 'jsdom'
import {
  applyBatchGlobalAttributes,
  applyGlobalAttributes,
  applyGlobalStyles,
  buildDynamicInjectedCss,
  buildThemeCss,
  ensureContrast,
  injectCss,
  injectTranslationCss,
} from '../../src/content/style-inject.ts'

function dom(html = ''): JSDOM {
  const instance = new JSDOM(`<!doctype html><html><head></head><body>${html}</body></html>`, {
    pretendToBeVisual: true,
  })
  globalThis.document = instance.window.document
  globalThis.Node = instance.window.Node
  globalThis.NodeFilter = instance.window.NodeFilter
  globalThis.Element = instance.window.Element
  globalThis.HTMLElement = instance.window.HTMLElement
  globalThis.ShadowRoot = instance.window.ShadowRoot
  return instance
}

describe('injectCss（原版 Xn）', () => {
  it('向 head 追加 <style>，内容为传入的 CSS', () => {
    const instance = dom()
    injectCss(instance.window.document, 'body { color: red; }')
    const styles = instance.window.document.querySelectorAll('head style')
    assert.equal(styles.length, 1)
    assert.equal(styles[0].textContent, 'body { color: red; }')
  })

  it('带 data-id 时移除同 id 旧节点（幂等替换，不重复追加）', () => {
    const instance = dom()
    const doc = instance.window.document
    injectCss(doc, 'a{}', 'x-id')
    injectCss(doc, 'b{}', 'x-id')
    const styles = doc.querySelectorAll('style[data-id="x-id"]')
    assert.equal(styles.length, 1)
    assert.equal(styles[0].textContent, 'b{}')
  })

  it('不同 data-id 互不影响', () => {
    const instance = dom()
    const doc = instance.window.document
    injectCss(doc, 'a{}', 'id-a')
    injectCss(doc, 'b{}', 'id-b')
    assert.equal(doc.querySelectorAll('style[data-id="id-a"]').length, 1)
    assert.equal(doc.querySelectorAll('style[data-id="id-b"]').length, 1)
  })

  it('无 data-id 时不去重（每次都追加）', () => {
    const instance = dom()
    const doc = instance.window.document
    injectCss(doc, 'a{}')
    injectCss(doc, 'b{}')
    assert.equal(doc.querySelectorAll('head style').length, 2)
  })
})

describe('buildDynamicInjectedCss（原版 $h 第 ③ 层拼串）', () => {
  it('数组按 join("\\n") 拼接', () => {
    assert.equal(buildDynamicInjectedCss(['a{}', 'b{}'], undefined), 'a{}\nb{}')
  })

  it('字符串原样使用', () => {
    assert.equal(buildDynamicInjectedCss('body{}', undefined), 'body{}')
  })

  it('additionalInjectedCss 前置一个换行', () => {
    assert.equal(buildDynamicInjectedCss(['a{}'], ['b{}']), 'a{}\nb{}')
    assert.equal(buildDynamicInjectedCss('a{}', 'b{}'), 'a{}\nb{}')
  })

  it('两者都缺省 ⇒ 空串（不注入）', () => {
    assert.equal(buildDynamicInjectedCss(undefined, undefined), '')
  })

  it('空数组 ⇒ 拼出 "\\n"（原版 quirk：空数组是 truthy）', () => {
    // 原版 `$h()`（entry.js:16036-16050）：
    //   `if (t.rule.injectedCss || t.rule.additionalInjectedCss)` —— 空数组 truthy
    //   ⇒ 进入分支；`Array.isArray(x) && x.length > 0` 为假 ⇒ 落到
    //   `else if (t.rule.additionalInjectedCss)` ⇒ `s += "\n" + []` = "\n"。
    // ⇒ 原版会注入一个内容为 "\n" 的 <style>（无害但非空）。
    assert.equal(buildDynamicInjectedCss([], []), '\n')
  })
})

describe('injectTranslationCss（原版 $h 三层编排）', () => {
  it('三层按固定 data-id 注入，顺序为默认 → 主题 → 动态', () => {
    const instance = dom()
    const doc = instance.window.document
    injectTranslationCss(doc, {
      defaultCss: '.default{}',
      themeCss: '.theme{}',
      dynamicCss: '.dynamic{}',
    })
    const ids = Array.from(doc.querySelectorAll('style[data-id]')).map(
      (el) => (el as HTMLElement).dataset.id,
    )
    assert.deepEqual(ids, [
      'immersive-translate-default-injected-css',
      'immersive-translate-user-custom-style',
      'immersive-translate-dynamic-injected-css',
    ])
  })

  it('主题 CSS 为空时不注入主题层', () => {
    const instance = dom()
    const doc = instance.window.document
    injectTranslationCss(doc, { defaultCss: '.default{}', themeCss: '', dynamicCss: '' })
    assert.equal(doc.querySelectorAll('style[data-id]').length, 1)
  })
})

describe('buildThemeCss（原版 T9 / wGe / $ue）', () => {
  it('出厂无主题参数时只产出译文字体行', () => {
    const css = buildThemeCss('none', {}, '')
    assert.match(css, /\.immersive-translate-target-inner \{ font-family: inherit; \}/)
    assert.match(css, /:root \{/)
  })

  it('自定义字体写入字体行', () => {
    const css = buildThemeCss('none', {}, 'Arial')
    assert.match(css, /font-family: Arial;/)
  })

  it('主题属性生成 CSS 变量（borderRadius 自动补 px）', () => {
    const css = buildThemeCss(
      'dashedBorder',
      { dashedBorder: { borderColor: '#123456', borderRadius: 4 } },
      '',
    )
    assert.match(css, /--immersive-translate-theme-dashedBorder-borderColor: #123456;/)
    assert.match(css, /--immersive-translate-theme-dashedBorder-borderRadius: 4px;/)
  })

  it('marker / background 主题额外产出 rgb 变量', () => {
    const css = buildThemeCss('marker', { marker: { backgroundColor: '#fbda41' } }, '')
    assert.match(css, /--immersive-translate-theme-marker-backgroundColor: #fbda41;/)
    assert.match(css, /--immersive-translate-theme-marker-backgroundColor-rgb: 251, 218, 65;/)
  })

  it('值为 0 / 空串时不生成变量（原版 truthy 判定）', () => {
    const css = buildThemeCss('opacity', { opacity: { opacity: 0 } }, '')
    assert.doesNotMatch(css, /--immersive-translate-theme-opacity-opacity:/)
  })

  it('textColor 生成 dual / translation 两条例外规则', () => {
    const css = buildThemeCss('grey', { grey: { textColor: '#2f4f4f' } }, '')
    assert.match(
      css,
      /\[imt-state="dual"\] \.immersive-translate-target-translation-theme-grey-inner\{color: #2f4f4f;\}/,
    )
    assert.match(css, /\[imt-state="translation"\]/)
  })
})

describe('ensureContrast（原版 Xue）', () => {
  it('对比度已达标 ⇒ 原样返回', () => {
    assert.equal(ensureContrast('#ffffff', { minContrastRatio: 4.5 }), '#ffffff')
  })

  it('对比度不足 ⇒ 向白色方向修正', () => {
    const corrected = ensureContrast('#000000', { minContrastRatio: 4.5 })
    assert.notEqual(corrected, '#000000')
    assert.match(corrected, /^#[0-9a-f]{6}$/)
  })

  it('非法颜色原样返回', () => {
    assert.equal(ensureContrast('not-a-color'), 'not-a-color')
  })
})

describe('applyGlobalStyles（原版 E9）', () => {
  it('命中选择器时把 cssText 追加到既有 cssText 之后', () => {
    const instance = dom('<button class="p">x</button>')
    const el = instance.window.document.querySelector('button') as HTMLElement
    el.style.cssText = 'color: blue'
    applyGlobalStyles(el, { '.p': 'height: 100%;' })
    assert.match(el.style.cssText, /color: blue/)
    assert.match(el.style.cssText, /height: 100%/)
  })

  it('只取键顺序里第一条命中的键', () => {
    const instance = dom('<div class="a b">x</div>')
    const el = instance.window.document.querySelector('div') as HTMLElement
    applyGlobalStyles(el, { '.a': 'color: red;', '.b': 'color: blue;' })
    assert.match(el.style.cssText, /color: red/)
    assert.doesNotMatch(el.style.cssText, /blue/)
  })

  it('未命中任何选择器 ⇒ 不改样式', () => {
    const instance = dom('<div class="a">x</div>')
    const el = instance.window.document.querySelector('div') as HTMLElement
    applyGlobalStyles(el, { '.zzz': 'color: red;' })
    assert.equal(el.style.cssText, '')
  })
})

describe('applyGlobalAttributes（原版 Q3）', () => {
  it('命中选择器时逐属性写入', () => {
    const instance = dom('<x-p>x</x-p>')
    const el = instance.window.document.querySelector('x-p') as HTMLElement
    applyGlobalAttributes(el, { 'x-p': { translate: 'unset;' } })
    assert.equal(el.getAttribute('translate'), 'unset;')
  })

  it('值为 null ⇒ 移除该属性', () => {
    const instance = dom('<div class="p" translate="unset;">x</div>')
    const el = instance.window.document.querySelector('div') as HTMLElement
    applyGlobalAttributes(el, { '.p': { translate: null } })
    assert.equal(el.hasAttribute('translate'), false)
  })

  it('值与现值相同 ⇒ 不重复写入（幂等）', () => {
    const instance = dom('<div class="p" translate="unset;">x</div>')
    const el = instance.window.document.querySelector('div') as HTMLElement
    applyGlobalAttributes(el, { '.p': { translate: 'unset;' } })
    assert.equal(el.getAttribute('translate'), 'unset;')
  })

  it('只取键顺序里第一条命中的键', () => {
    const instance = dom('<div class="a b">x</div>')
    const el = instance.window.document.querySelector('div') as HTMLElement
    applyGlobalAttributes(el, { '.a': { 'data-x': '1' }, '.b': { 'data-y': '2' } })
    assert.equal(el.getAttribute('data-x'), '1')
    assert.equal(el.hasAttribute('data-y'), false)
  })
})

describe('applyBatchGlobalAttributes（原版 Sce）', () => {
  it('对 querySelectorAll 命中的全部元素写入属性', () => {
    const instance = dom('<i class="t">1</i><i class="t">2</i><i>3</i>')
    const written = applyBatchGlobalAttributes(instance.window.document.body, {
      '.t': { 'data-k': 'v' },
    })
    assert.equal(written, 2)
    const items = instance.window.document.querySelectorAll('i')
    assert.equal(items[0].getAttribute('data-k'), 'v')
    assert.equal(items[1].getAttribute('data-k'), 'v')
    assert.equal(items[2].hasAttribute('data-k'), false)
  })

  it('空表 ⇒ 不写任何东西', () => {
    const instance = dom('<i>1</i>')
    assert.equal(applyBatchGlobalAttributes(instance.window.document.body, {}), 0)
  })
})

/** 扫描阈值（出厂值，原版 generalRule 的 4 个 min* 字段）。 */
const THRESHOLDS = {
  blockMinWordCount: 4,
  blockMinTextCount: 24,
  paragraphMinTextCount: 2,
  paragraphMinWordCount: 1,
}

describe('扫描中的全局样式 / 属性接线（原版 E9 / Q3 的两个调用点）', () => {
  it('扫描时对元素施加 globalStyles', async () => {
    const { scanParagraphs } = await import('../../src/content/scanner.ts')
    const instance = dom('<p><button class="p">Hello world this is a button</button></p>')
    const doc = instance.window.document
    scanParagraphs({
      ...THRESHOLDS,
      root: doc.body,
      globalStyles: { '.p': 'height: 100%;' },
    })
    const el = doc.querySelector('button') as HTMLElement
    assert.match(el.style.cssText, /height: 100%/)
  })

  it('扫描时对元素施加 globalAttributes（出厂 x-p）', async () => {
    const { scanParagraphs } = await import('../../src/content/scanner.ts')
    const instance = dom('<p><x-p>Hello world this is a text</x-p></p>')
    const doc = instance.window.document
    scanParagraphs({
      ...THRESHOLDS,
      root: doc.body,
      globalAttributes: { 'x-p': { translate: 'unset;' } },
    })
    const el = doc.querySelector('x-p') as HTMLElement
    assert.equal(el.getAttribute('translate'), 'unset;')
  })

  it('块级「保留原文」元素不施加全局样式（原版过滤器先 FILTER_REJECT）', async () => {
    const { scanParagraphs } = await import('../../src/content/scanner.ts')
    const instance = dom(
      '<div class="keep"><p>Hello world this is a long enough paragraph</p></div>',
    )
    const doc = instance.window.document
    scanParagraphs({
      ...THRESHOLDS,
      root: doc.body,
      stayOriginalSelectors: ['.keep'],
      globalStyles: { '.keep': 'color: red;' },
    })
    const el = doc.querySelector('.keep') as HTMLElement
    assert.equal(el.style.cssText, '')
  })
})

describe('injectCss 的三条边界分支', () => {
  it('ShadowRoot ⇒ 直接 appendChild，不带 data-id 也不去重', () => {
    const dom2 = new JSDOM('<!doctype html><html><body><div id="h"></div></body></html>')
    // 让源码里的 `root instanceof ShadowRoot` 命中 jsdom 的实现
    ;(globalThis as Record<string, unknown>).ShadowRoot = dom2.window.ShadowRoot
    const host = dom2.window.document.getElementById('h')!
    const shadow = host.attachShadow({ mode: 'open' })
    injectCss(shadow, 'a{color:red}', 'x')
    const styles = shadow.querySelectorAll('style')
    assert.equal(styles.length, 1, '影子根内应有一个 style')
    assert.equal(styles[0].textContent, 'a{color:red}')
    assert.equal(styles[0].getAttribute('data-id'), null, 'ShadowRoot 分支不写 data-id')
  })

  it('元素无 head ⇒ 新建 head 再挂 style', () => {
    const dom2 = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>')
    const host = dom2.window.document.getElementById('host')!
    injectCss(host as unknown as Element, 'b{margin:0}')
    const head = host.querySelector('head')
    assert.ok(head, '应新挂一个 head')
    assert.equal(head?.querySelector('style')?.textContent, 'b{margin:0}')
  })

  it('root 为 null ⇒ 打印警告且不抛错', () => {
    const warnings: unknown[] = []
    const orig = console.warn
    console.warn = (...args: unknown[]) => warnings.push(args)
    try {
      assert.doesNotThrow(() => injectCss(null, 'c{}'))
    } finally {
      console.warn = orig
    }
    assert.equal(warnings.length, 1, '应打印一次警告')
  })

  it('root 为 undefined ⇒ 同样走警告分支', () => {
    const orig = console.warn
    console.warn = () => {}
    try {
      assert.doesNotThrow(() => injectCss(undefined, 'd{}'))
    } finally {
      console.warn = orig
    }
  })

  it('内部抛错（head.appendChild 抛）⇒ 捕获后只警告，不冒泡', () => {
    const orig = console.warn
    console.warn = () => {}
    const broken = {
      head: {
        appendChild: () => {
          throw new Error('boom')
        },
      },
    } as unknown as Document
    try {
      assert.doesNotThrow(() => injectCss(broken, 'e{}'))
    } finally {
      console.warn = orig
    }
  })
})

describe('applyGlobalStyles：非法选择器被跳过（matchesAnySelector 的 catch）', () => {
  it('表中混入非法选择器 ⇒ 不抛错，合法条目仍生效', () => {
    const dom2 = new JSDOM('<!doctype html><html><body><div class="hit"></div></body></html>')
    const el = dom2.window.document.querySelector('.hit') as HTMLElement
    assert.doesNotThrow(() =>
      applyGlobalStyles(el, {
        // 非法选择器（未闭合的括号）⇒ element.matches 抛 ⇒ catch 跳过
        '.broken[[': 'color:red',
        '.hit': 'margin:0',
      } as never),
    )
    assert.match(el.style.cssText, /margin:\s*0/, '合法条目仍应写入')
  })
})

describe('applyGlobalAttributes：非法选择器被跳过', () => {
  it('表中混入非法选择器 ⇒ 不抛错，合法条目仍写入属性', () => {
    const dom2 = new JSDOM('<!doctype html><html><body><div class="hit"></div></body></html>')
    const el = dom2.window.document.querySelector('.hit') as HTMLElement
    assert.doesNotThrow(() =>
      applyGlobalAttributes(el, {
        '.broken[[': { 'data-bad': '1' },
        '.hit': { 'data-good': '1' },
      } as never),
    )
    assert.equal(el.getAttribute('data-good'), '1', '合法条目仍应写属性')
    assert.equal(el.getAttribute('data-bad'), null, '非法条目不生效')
  })
})
