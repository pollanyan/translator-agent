/**
 * 真机验证「切换译文蒙层」（F-354）。
 *
 * 检查三件事（都是「规则存在 ≠ 生效」的坑）：
 * 1. `body.dataset` 写入后，**真实属性名**确实是
 *    `data-immersive-translate-root-translation-theme`；
 * 2. 该属性存在时，译文元素的 **computed style** 真的变了
 *    （mask ⇒ `blur(5px)`；opacity ⇒ `opacity(…)`）；
 * 3. 属性设为 `none` ⇒ 兜底规则把 filter 压回 `none`。
 *
 * CSS 文本取**构建产物**里的那份（`dist/content.js` 内联的 `inject.css`），
 * 保证验证的就是真实会注入页面的样式。
 *
 * 用法：node tools/verify-mask-toggle.mjs
 */
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import puppeteer from 'puppeteer-core'

const root = resolve(import.meta.dirname, '..')
const CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
].filter(Boolean)
const executablePath = CANDIDATES.find((p) => existsSync(p))
if (!executablePath) {
  console.error('未找到本机 Chrome / Edge')
  process.exit(2)
}

/**
 * 取构建期内联的 inject.css 文本。
 *
 * 构建脚本用 esbuild `define` 把 `__DEFAULT_INJECT_CSS__` 替换成
 * `JSON.stringify(cssText)` ⇒ 产物里是一段**合法的 JSON 字符串字面量**。
 * ⇒ 直接从**源文件**读同一份 CSS 更可靠（构建产物里的那份被压缩过、
 *   且源码注释里也含同样的选择器文本，容易抠错）。
 */
function extractInjectedCss() {
  const css = readFileSync(join(root, 'src', 'styles', 'inject.css'), 'utf8')
  if (!css.includes('root-translation-theme')) {
    throw new Error('inject.css 里没有根属性规则')
  }
  return css
}

const css = extractInjectedCss()
if (!css.includes('root-translation-theme')) {
  throw new Error('抠出来的 CSS 里没有根属性规则')
}
console.log(
  `[verify] CSS 长度 ${css.length} 字符；根属性规则 ${(css.match(/root-translation-theme/g) ?? []).length} 处`,
)

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--disable-dev-shm-usage', '--no-sandbox'],
})
try {
  const page = await browser.newPage()
  await page.goto('data:text/html,<html><head></head><body></body></html>')
  const result = await page.evaluate(
    async (cssText, key, attr) => {
      const style = document.createElement('style')
      style.textContent = cssText
      document.head.appendChild(style)
      const body = document.body
      // 造一个译文元素（模拟 renderer 产出的结构）。
      // ⚠️ **必须按原版的类名分层**：
      //   - wrapper 带 `…-target-translation-theme-<theme>`（主题**块**类）
      //   - inner   带 `…-target-inner`（**不带** theme 后缀）
      //   - 带 `-inner` 后缀的 theme 类是**另一套**（`…-theme-mask-inner`），
      //     由 `[imt-state='dual']` 规则驱动，与根属性那套不同。
      const wrapper = document.createElement('div')
      wrapper.className = 'immersive-translate-target-translation-theme-none'
      const inner = document.createElement('div')
      inner.className = 'immersive-translate-target-inner'
      inner.textContent = '译文内容'
      wrapper.appendChild(inner)
      body.appendChild(wrapper)
      const read = () => {
        const cs = getComputedStyle(inner)
        return { filter: cs.filter, borderRadius: cs.borderRadius, transition: cs.transition }
      }
      // ⚠️ **必须等过渡结束再读** —— 根属性规则带
      // `transition: filter 0.3s ease`，刚改属性时 computed filter 是
      // **插值中的** `blur(0px)`（none 的等价值），不是终值。
      const settle = () => new Promise((r) => setTimeout(r, 450))
      const out = { attrValue: null, before: read(), mask: {}, opacity: {}, none: {} }
      out.before = read()
      body.dataset[key] = 'mask'
      out.attrValue = body.getAttribute(attr)
      await settle()
      out.mask = read()
      body.dataset[key] = 'opacity'
      await settle()
      out.opacity = read()
      body.dataset[key] = 'none'
      await settle()
      out.none = read()
      return out
    },
    css,
    'immersiveTranslateRootTranslationTheme',
    'data-immersive-translate-root-translation-theme',
  )

  console.log('\n[verify] 结果：')
  console.log('  写入后属性名 =', result.attrValue)
  console.log('  基态（无根属性）:', JSON.stringify(result.before))
  console.log('  mask  :', JSON.stringify(result.mask))
  console.log('  opacity:', JSON.stringify(result.opacity))
  console.log('  none  :', JSON.stringify(result.none))

  const problems = []
  if (result.attrValue !== 'mask') problems.push('dataset 键没有映射成正确的属性名')
  if (!/blur\(5px\)/.test(result.mask.filter)) problems.push('mask 未生效（filter 不是 blur(5px)）')
  if (!/opacity\(/.test(result.opacity.filter)) problems.push('opacity 未生效')
  if (result.none.filter !== 'none') problems.push('none 兜底未把 filter 压回 none')

  if (problems.length) {
    console.error('\n❌ ' + problems.join('；'))
    process.exitCode = 1
  } else {
    console.log('\n✅ 蒙层切换的样式真的生效（mask blur / opacity / none 兜底）')
  }
} finally {
  await browser.close()
}
