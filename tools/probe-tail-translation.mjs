#!/usr/bin/env node
/**
 * 取证：原版「多译」是不是**采集器提前收工**造成的。
 *
 * 背景（2026-11-06）：
 *   Chrome / Edge 双侧矩阵里我们多译的块全部集中在**页面尾部**
 *   （P3 footer 21 段、P4 Notes+References 73 段、P1 页脚导航 8 段），
 *   且 P4-C1 原版侧重采 421 段稳定 ⇒ 不像偶发限流，更像**稳定地提前收工**。
 *   `tests/comparison/collect.ts` 的 `waitForTranslation()` 判据是
 *   「loading=0 且译文数连续 2 次不变」；F-013 只给**我们侧**补了
 *   SW `running` 信号，原版侧没有 ⇒ 分批翻译的批次间隙会被误判为完成。
 *
 * 本探针：启动一个只装原版扩展的 Edge，触发整页翻译，然后**每 3 秒**
 * 记录总译文数 / 尾部区域译文数 / loading 数，持续 90 秒；
 * 同时模拟采集器的收敛判据，标出它会在第几秒「收工」。
 * 若收工后尾部译文仍在增长 ⇒ 时序问题坐实，该修采集器而非翻译实现。
 *
 * 用法：
 *   node tools/probe-tail-translation.mjs --page=P3
 *   node tools/probe-tail-translation.mjs --page=P4 --seconds=120
 */
import puppeteer from 'puppeteer-core'
import { homedir } from 'node:os'
import { join } from 'node:path'

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a) => a.replace(/^--/, '').split('='))
    .filter(([k, v]) => k && v),
)
const PAGES = {
  P1: 'https://docs.python.org/3/tutorial/introduction.html',
  P3: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Introduction',
  P4: 'https://en.wikipedia.org/wiki/Translation',
}
const URL_ = args.url ?? PAGES[args.page ?? 'P3'] ?? PAGES.P3
const SECONDS = Number(args.seconds ?? 90)
const ORIGINAL = join(homedir(), 'translator-agent-original-plugin')
const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--disable-features=DisableLoadExtensionCommandLineSwitch',
    '--enable-unsafe-extension-debugging',
    `--disable-extensions-except=${ORIGINAL}`,
    `--load-extension=${ORIGINAL}`,
  ],
  protocolTimeout: 120_000,
})

/** 在扩展 service worker 上下文里执行一段异步函数。 */
async function inWorker(target, fnBody) {
  const worker = await target.worker()
  if (!worker) throw new Error('service worker target 未就绪')
  return worker.evaluate(`(async () => { ${fnBody} })()`)
}

const SAMPLE = () => {
  const wrappers = document.querySelectorAll('.immersive-translate-target-wrapper')
  const marked = document.querySelectorAll('[default-translate]').length
  const loading = document.querySelectorAll(
    '[data-immersive-translation-loading-id], [class*="immersive-translate-loading"]',
  ).length
  const tailAreas = []
  const footer = document.querySelector('footer:last-of-type')
  if (footer) tailAreas.push(['footer', footer])
  for (const id of ['Notes', 'References', 'notes', 'references']) {
    const heading = document.getElementById(id)
    const section = heading?.closest('section') ?? heading?.parentElement
    if (section) tailAreas.push([id, section])
  }
  const tail = {}
  for (const [name, el] of tailAreas) {
    tail[name] = el.querySelectorAll('.immersive-translate-target-wrapper').length
  }
  // 按 DOM 顺序取最后 15% 的 wrapper 所在的文本（用于判断尾部是否在增长）
  const lastTexts = []
  for (let i = Math.max(0, wrappers.length - 8); i < wrappers.length; i++) {
    lastTexts.push((wrappers[i].textContent || '').trim().slice(0, 28))
  }
  return { total: wrappers.length, marked, loading, tail, lastTexts }
}

/** 滚到底；`toTop=true` 时再回顶（复现采集器 scrollThrough）。 */
const SCROLL = async (toTop) => {
  const step = window.innerHeight
  const total = Math.max(1, document.body.scrollHeight)
  for (let y = 0; y < total; y += step) {
    window.scrollTo(0, y)
    await new Promise((r) => setTimeout(r, 900))
  }
  if (toTop) {
    window.scrollTo(0, 0)
    await new Promise((r) => setTimeout(r, 800))
  }
  return { step, total, scrollY: window.scrollY }
}

/** 尾部区域逐块详情：哪些块有译文 wrapper，哪些没有，祖先链上有什么标记。 */
const TAIL_DETAIL = () => {
  const areas = []
  const footer = document.querySelector('footer:last-of-type')
  if (footer) areas.push(['footer', footer])
  for (const id of ['Notes', 'References', 'notes', 'references']) {
    const h = document.getElementById(id)
    const s = h?.closest('section') ?? h?.parentElement
    if (s) areas.push([id, s])
  }
  const out = []
  for (const [name, root] of areas) {
    const blocks = Array.from(root.querySelectorAll('li, p, span, h2, h3, div'))
      .filter((el) => (el.innerText || el.textContent || '').trim().length > 25)
      .slice(0, 40)
    const rows = blocks.map((el) => {
      const chain = []
      let n = el
      while (n && n.nodeType === 1 && n.tagName !== 'HTML') {
        const attrs = Array.from(n.attributes || [])
          .map((a) => `${a.name}=${a.value}`)
          .filter((a) => /translate|imt|notranslate|side|header/i.test(a))
        chain.push({ tag: n.tagName, cls: (n.className || '').toString().slice(0, 30), attrs })
        n = n.parentElement
      }
      const markedAncestor = chain.find((c) => c.attrs.length)
      return {
        text: (el.innerText || el.textContent || '').trim().slice(0, 45).replace(/\s+/g, ' '),
        hasWrapper:
          Boolean(el.querySelector('.immersive-translate-target-wrapper')) ||
          Boolean(el.closest('.immersive-translate-target-wrapper')),
        markedAncestor: markedAncestor
          ? `${markedAncestor.tag}.${markedAncestor.cls} ${markedAncestor.attrs.join(',')}`
          : '',
      }
    })
    out.push({
      name,
      rootTag: root.tagName,
      rootAttrs: Array.from(root.attributes || []).map((a) => `${a.name}=${a.value}`),
      blocks: rows.length,
      withWrapper: rows.filter((r) => r.hasWrapper).length,
      samples: rows.slice(0, 6),
      untranslated: rows.filter((r) => !r.hasWrapper).slice(0, 5),
    })
  }
  return out
}

try {
  await new Promise((r) => setTimeout(r, 3500))
  const swTargets = browser
    .targets()
    .filter((t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'))
  console.log(
    '原版 SW targets:',
    swTargets.map((t) => t.url().slice(0, 90)),
  )
  if (!swTargets.length) throw new Error('未找到原版 service worker')
  const sw = swTargets[0]

  const page = await browser.newPage()
  await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await new Promise((r) => setTimeout(r, 6000))

  // 清「已翻译 URL」缓存 + 建上下文 + 发整页翻译（口径与采集器一致）
  console.log(
    '清缓存:',
    await inWorker(
      sw,
      `const all=await chrome.storage.local.get(null);
       const kill=Object.keys(all).filter(k=>/activeTabTranslated/i.test(k));
       if(kill.length)await chrome.storage.local.remove(kill);
       return JSON.stringify(kill)`,
    ),
  )
  const tabs = await inWorker(
    sw,
    `const t=await chrome.tabs.query({url:${JSON.stringify(URL_)}});
     return JSON.stringify(t.map(x=>({id:x.id,url:x.url})))`,
  )
  console.log('tabs:', tabs)
  const tabId = JSON.parse(tabs)[0]?.id
  if (!tabId) throw new Error('找不到目标 tabId')

  await inWorker(
    sw,
    `await chrome.tabs.sendMessage(${tabId},{to:'content:main',from:'popup:main',
      payload:{method:'updateContextState',data:{targetLanguage:'zh-CN',trigger:'popup'}}},{frameId:0});
     return 'ok'`,
  )
  console.log(
    '触发 translateTheWholePage:',
    await inWorker(
      sw,
      `const r=await chrome.tabs.sendMessage(${tabId},{to:'content:main',from:'popup:main',
        payload:{method:'translateTheWholePage',data:{trigger:'popup',startedAt:Date.now(),currentPageStatus:'Original'}}},{frameId:0});
       return 'sent:'+JSON.stringify(r??null)`,
    ),
  )

  console.log(`\n页面: ${URL_} | 采样 ${SECONDS}s（每 3s，含滚动）`)
  console.log('t(s)  total  marked  loading  footer  Notes  References | 采集器判据')
  let previous = -1
  let stable = 0
  let collectorStoppedAt = null
  let scrolled = false
  let returned = false
  let translationStartedAt = null
  const start = Date.now()
  for (let elapsed = 0; elapsed <= SECONDS; elapsed += 3) {
    // 先等翻译真正启动（探针冷启动偶尔几秒都发不出请求）
    const before = await page.evaluate(SAMPLE).catch(() => ({ total: -1, tail: {} }))
    if (translationStartedAt === null && before.total > 5) translationStartedAt = elapsed
    // A：翻译启动 9 秒后滚到底**不回顶**，观察尾部译文
    if (!scrolled && translationStartedAt !== null && elapsed >= translationStartedAt + 9) {
      scrolled = true
      console.log(
        '  ↕ A: 滚到底、停在底部:',
        JSON.stringify(await page.evaluate(SCROLL, false).catch(() => ({}))),
      )
    }
    // B：再过 15 秒回顶（复现采集器 scrollThrough），看尾部译文是否被撤回
    if (
      scrolled &&
      !returned &&
      translationStartedAt !== null &&
      elapsed >= translationStartedAt + 24
    ) {
      returned = true
      console.log(
        '  ↕ B: 回顶（复现采集器）:',
        JSON.stringify(
          await page
            .evaluate(() => {
              window.scrollTo(0, 0)
              return { scrollY: window.scrollY }
            })
            .catch(() => ({})),
        ),
      )
    }
    const s = await page
      .evaluate(SAMPLE)
      .catch(() => ({ total: -1, marked: -1, loading: -1, tail: {} }))
    const t = Math.round((Date.now() - start) / 1000)
    const busy = s.loading === 0 && s.total === previous && collectorStoppedAt === null
    if (busy) stable += 1
    else stable = 0
    if (stable >= 2 && collectorStoppedAt === null) collectorStoppedAt = t
    previous = s.total
    console.log(
      `${String(t).padStart(4)}  ${String(s.total).padStart(5)}  ${String(s.marked ?? '-').padStart(6)}  ` +
        `${String(s.loading).padStart(7)}  ${String(s.tail.footer ?? '-').padStart(6)}  ` +
        `${String(s.tail.Notes ?? '-').padStart(5)}  ${String(s.tail.References ?? '-').padStart(10)} | ` +
        (collectorStoppedAt === t
          ? '★ 采集器会在此收工'
          : collectorStoppedAt !== null
            ? '（已过收工点）'
            : `stable=${stable}`),
    )
    if (elapsed < SECONDS) await new Promise((r) => setTimeout(r, 3000))
  }
  console.log(
    `\n结论：采集器会在第 ${collectorStoppedAt ?? '未触发'} 秒收工；` +
      `当时 total=${previous}。若此后 total / 尾部仍在增长 ⇒ 提前收工坐实。`,
  )
  const detail = await page.evaluate(TAIL_DETAIL).catch((e) => ({ error: e.message }))
  console.log('\n=== 尾部区域逐块详情 ===')
  console.log(JSON.stringify(detail, null, 1).slice(0, 6000))
  await page.close().catch(() => undefined)
} catch (e) {
  console.log('❌ 探针失败:', e.message?.slice(0, 300) ?? e)
} finally {
  await browser.close().catch(() => undefined)
}
