/**
 * 「切换译文蒙层」的 **DOM 侧** ↔ 原版 `eI()` @4539567 的 `Translated` 分支。
 *
 * 原版逐字：
 * ```js
 * let r = ls().filter(a => a.contentDocument?.body).map(a => a.contentDocument.body);
 * let i = [t.mainFrame, ...r];
 * for (let a of i) { … ei(a, Lp, value, true) }
 * ```
 *
 * 三个易踩的点，本测试逐个钉死：
 * 1. 写的是 **body** 的 dataset（不是 `documentElement`、不是 `setAttribute`）；
 * 2. **同源 iframe 的 body 也要写**（原版 `ls()` + 过滤 `contentDocument?.body`）；
 * 3. 每次写前**重读该 frame 的当前值** ⇒ 连续切换能正确交替。
 *
 * ⚠️ jsdom 不支持 iframe 的 `contentDocument` 跨文档访问细节，
 * 故同源 iframe 用**注入伪 iframe**（提供 `contentDocument.body`）验证。
 */
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { describe, it } from 'node:test'
import {
  applyRootThemeToggle,
  clearRootTheme,
  collectFrameBodies,
  readRootTheme,
  writeRootTheme,
} from '../../src/content/mask-toggle-dom.ts'
import {
  ROOT_TRANSLATION_THEME_ATTR,
  ROOT_TRANSLATION_THEME_DATASET_KEY as KEY,
} from '../../src/content/mask-toggle.ts'

/** 构造一个带伪同源 iframe 的文档。 */
function makeDoc(): Document {
  const dom = new JSDOM(
    '<!doctype html><html><body><div id="host"></div><iframe id="f1"></iframe></body></html>',
  )
  const doc = dom.window.document
  // 伪同源 iframe：给 iframe 挂一个 contentDocument.body
  const frame = doc.getElementById('f1') as HTMLIFrameElement & {
    contentDocument?: Document
  }
  const inner = new JSDOM('<!doctype html><html><body></body></html>')
  Object.defineProperty(frame, 'contentDocument', {
    value: inner.window.document,
    configurable: true,
  })
  return doc
}

describe('读写根主题', () => {
  it('写的是 dataset（对应原版 ei(e, t, n, true) = e.dataset[t] = n）', () => {
    const dom = new JSDOM('<!doctype html><html><body></body></html>')
    const body = dom.window.document.body
    writeRootTheme(body as unknown as { dataset: Record<string, string | undefined> }, 'mask')
    assert.equal(body.dataset[KEY], 'mask')
    // ⇒ 属性名也随之产生（CSS 用后代选择器命中）
    assert.equal(body.getAttribute(ROOT_TRANSLATION_THEME_ATTR), 'mask')
  })

  it('读回刚写的值', () => {
    const dom = new JSDOM('<!doctype html><html><body></body></html>')
    const body = dom.window.document.body
    const host = body as unknown as { dataset: Record<string, string | undefined> }
    assert.equal(readRootTheme(host), undefined)
    writeRootTheme(host, 'opacity')
    assert.equal(readRootTheme(host), 'opacity')
  })
})

describe('同源 iframe 的收集', () => {
  it('收集有 contentDocument.body 的 iframe', () => {
    const doc = makeDoc()
    const bodies = collectFrameBodies(doc)
    assert.equal(bodies.length, 1)
  })

  it('跨源 iframe 不被收集（原版 d1()：src 的 origin 不等于页面 origin ⇒ 跳过）', () => {
    const dom = new JSDOM(
      '<!doctype html><html><body><iframe src="https://example.com/x"></iframe></body></html>',
    )
    const doc = dom.window.document
    // 页面 origin 是 about:blank ⇒ 该 iframe 跨源
    assert.equal(collectFrameBodies(doc, 'https://page.example/').length, 0)
  })

  it('同源 iframe 被收集', () => {
    const dom = new JSDOM('<!doctype html><html><body><iframe src="/rel"></iframe></body></html>')
    const doc = dom.window.document
    // 基准 origin 与 src 解析出的 origin 相同 ⇒ 同源
    assert.equal(collectFrameBodies(doc, 'https://page.example/a/b').length, 1)
  })
})

describe('applyRootThemeToggle', () => {
  it('主 frame + 同源 iframe 都被写入', () => {
    const doc = makeDoc()
    const frame = doc.getElementById('f1') as HTMLIFrameElement & { contentDocument?: Document }
    // 配置主题 none ⇒ 默认开着 ⇒ 写 mask
    const written = applyRootThemeToggle('none', doc)
    assert.equal(written, 2) // body + 1 个 iframe body
    assert.equal(doc.body.dataset[KEY], 'mask')
    assert.equal(frame.contentDocument?.body.dataset[KEY], 'mask')
  })

  it('连续切换：开→关（读当前值决定下一次）', () => {
    const doc = makeDoc()
    applyRootThemeToggle('none', doc)
    assert.equal(doc.body.dataset[KEY], 'mask')
    applyRootThemeToggle('none', doc)
    assert.equal(doc.body.dataset[KEY], 'none')
    applyRootThemeToggle('none', doc)
    assert.equal(doc.body.dataset[KEY], 'mask')
  })

  it('配置主题是 mask 时，首次切换是「关」（未设值视为开着）', () => {
    const doc = makeDoc()
    applyRootThemeToggle('mask', doc)
    assert.equal(doc.body.dataset[KEY], 'none')
  })

  it('配置主题是 opacity 时：首次是「关」（未设值视为已开着），再按是「开」', () => {
    const doc = makeDoc()
    // 原版：配置主题是 mask/opacity ⇒ 未设值（≠ "none"）⇒ 视为开着 ⇒ 写 "none"
    applyRootThemeToggle('opacity', doc)
    assert.equal(doc.body.dataset[KEY], 'none')
    // 再按一次：当前是 none ⇒ 写目标主题 n = "opacity"
    applyRootThemeToggle('opacity', doc)
    assert.equal(doc.body.dataset[KEY], 'opacity')
  })

  it('主 frame 可被覆盖（原版 rule.mainFrameSelector 可改 mainFrame）', () => {
    const doc = makeDoc()
    const host = doc.getElementById('host') as HTMLElement
    applyRootThemeToggle(
      'none',
      doc,
      host as unknown as { dataset: Record<string, string | undefined> },
    )
    assert.equal(host.dataset[KEY], 'mask')
    // 默认的 body 没被写
    assert.equal(doc.body.dataset[KEY], undefined)
  })
})

describe('clearRootTheme', () => {
  it('清掉所有 frame 的根属性', () => {
    const doc = makeDoc()
    applyRootThemeToggle('none', doc)
    assert.ok(doc.body.dataset[KEY])
    clearRootTheme(doc)
    assert.equal(doc.body.dataset[KEY], undefined)
  })
})
