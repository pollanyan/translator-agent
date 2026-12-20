#!/usr/bin/env node
/**
 * UI 冒烟：把 options / popup 装进真实浏览器渲染，验证扩展页样式链路。
 *
 * 背景（第三十六轮）：此前几十轮验证全部集中在翻译质量矩阵，扩展页从没被
 * 渲染过一次，导致「popup.html 引用不存在的 styles/common.css」和
 * 「options 是一张裸表格」直到用户打开才发现。本脚本把这条验证固化下来。
 *
 * 用法：
 *   NO_SANDBOX=1 node tools/ui-smoke.mjs --ext=dist --out=/tmp/ui-shots
 *   NO_SANDBOX=1 node tools/ui-smoke.mjs --ext=dist --browser=edge
 *
 * 退出码：断言全通过 0；有断言失败 1；浏览器环境彻底不可用 2。
 *
 * `--browser=cft157`（默认）用 Chrome for Testing 157 —— 品牌版 Edge/Chrome
 * 156 的 `--load-extension` 命令行开关会被 DisableLoadExtensionCommandLineSwitch
 * 吞掉，采集器踩过同一个坑。
 */

import { createRequire } from 'node:module'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const require = createRequire(import.meta.url)
const puppeteer = require('puppeteer-core')

const CFT157 =
  '/tmp/cft-157/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
const EDGE = '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'

function arg(name, fallback) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}

const ext = resolve(arg('ext', 'dist'))
const out = resolve(arg('out', '/tmp/ui-shots'))
const browserKind = arg('browser', 'edge')
// 2026-11-14：默认浏览器改 **Edge**。CFT 157 在本机会因 GPU 进程崩溃
// （`GPU process isn't usable. Goodbye.` ⇒ 启动即 FATAL 退出）而不可用；
// Edge 在同一沙箱下稳定（E2E 全部跑在 Edge 上）。
// --lang=<BCP47> 只传给浏览器命令行并记录到 report；实测（2026-11-13）它**不会**
// 改变 Chrome 扩展的 UI locale（chrome.i18n.getUILanguage() 仍返回浏览器 UI 语言）。
// 想验证文案来自 chrome.i18n 而非 HTML 中文 fallback，用 _locales 哨兵值法，见 HANDOFF。
const lang = arg('lang', '')
const executablePath = browserKind === 'edge' ? EDGE : CFT157

if (!existsSync(ext)) {
  console.error(`扩展目录不存在：${ext}`)
  process.exit(2)
}
if (!existsSync(executablePath)) {
  console.error(`浏览器二进制不存在：${executablePath}`)
  process.exit(2)
}
mkdirSync(out, { recursive: true })

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  protocolTimeout: 90_000,
  // 与 tests/comparison/collect.ts 同口径：用 puppeteer 的 userDataDir 选项，
  // 而不是 `--user-data-dir` 命令行参数（后者在 CFT 157 上会漏掉扩展加载）。
  userDataDir: mkdtempSync(join(tmpdir(), 'ui-smoke-')),
  args: [
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--disable-features=DisableLoadExtensionCommandLineSwitch',
    // Chrome 137+ 加载未打包扩展必需；采集器踩过同一个坑。
    '--enable-unsafe-extension-debugging',
    `--disable-extensions-except=${ext}`,
    `--load-extension=${ext}`,
    ...(lang ? [`--lang=${lang}`] : []),
  ],
})

const report = {
  ext,
  browser: browserKind,
  lang: lang || '(browser default)',
  at: new Date().toISOString(),
  mode: 'extension',
  pages: {},
  ok: false,
}

try {
  await new Promise((r) => setTimeout(r, 6000))
  const targets = browser.targets()
  const sw = targets.find(
    (t) => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'),
  )
  const anyExt = targets.find((t) => t.url().startsWith('chrome-extension://'))
  let id = (sw ?? anyExt)?.url().split('/')[2]

  // Chrome 137+ 的 MV3 service worker 是惰性的：没有事件触发时可能根本不产生
  // `service_worker` target，命令行 `--load-extension` 也可能被静默忽略。
  // 所以拿不到 id 时先用 CDP `Extensions.loadUnpacked` 显式装载一次。
  if (!id) {
    try {
      const client = await browser.target().createCDPSession()
      const res = await client.send('Extensions.loadUnpacked', { path: ext })
      id = res?.id ?? null
      if (id) console.log(`[ui-smoke] CDP Extensions.loadUnpacked → ${id}`)
    } catch (e) {
      console.warn(`[ui-smoke] CDP loadUnpacked 不可用：${e.message}`)
    }
  }
  if (!id) {
    // 扩展没加载成功时仍用 file:// 渲染看视觉，但报告明确标为降级口径，
    // 绝不把「样式好看」当成「扩展可用」。
    report.mode = 'file-fallback'
    report.verifiedScope = 'visual-only'
    report.note = '命令行与 CDP 均未装载成功，仅验证 HTML/CSS 视觉，JS 运行时未验证'
    console.warn('[ui-smoke] ⚠️ 扩展装载失败，降级为 file:// 视觉验证')
  } else {
    report.verifiedScope = 'extension'
  }
  report.extensionId = id ?? null

  const checks = {
    options: () => ({
      // 真实扩展页里 chrome.i18n 才存在；file:// 降级时返回空对象。
      i18n: (() => {
        try {
          return {
            available: !!globalThis.chrome?.i18n,
            lang: globalThis.chrome?.i18n?.getUILanguage?.() ?? '',
            brand: globalThis.chrome?.i18n?.getMessage?.('extensionName') ?? '',
            menu: globalThis.chrome?.i18n?.getMessage?.('menuTranslatePage') ?? '',
          }
        } catch {
          return { available: false, lang: '', brand: '', menu: '' }
        }
      })(),
      // 静态文案是否已被 applyI18n() 替换成当前 locale 的 getMessage 值。
      // 哨兵值验证：临时把该键的 zh_CN message 改成 __I18N_SENTINEL__，
      // 页面文本随之变化即证明文案由 chrome.i18n 驱动（不是 HTML 中文 fallback）。
      uiLocalized: (() => {
        const node = document.querySelector('[data-i18n]')
        if (!node) return { key: '', text: '', message: '', match: false }
        const key = node.getAttribute('data-i18n') ?? ''
        const message = globalThis.chrome?.i18n?.getMessage?.(key) ?? ''
        const text = (node.textContent ?? '').trim()
        return { key, text, message, match: text === message }
      })(),
      sidebar: !!document.querySelector('.settings-v2-sidebar'),
      // modern 布局的卡片是 `.settings-v2-section`；legacy `.card.section` 仅剩兼容分支。
      cards: document.querySelectorAll('.settings-v2-section, .card.section').length,
      navItems: document.querySelectorAll('.settings-v2-nav-item').length,
      // modern 布局：侧栏导航（只列已实现分区）
      navOrder: [...document.querySelectorAll('.settings-v2-nav-item')].map((n) => n.dataset.navId),
      sectionOrder: [...document.querySelectorAll('.card.section')].map((s) => s.dataset.section),
      // 现代布局的页面容器（`div.settings-v2-panel[data-section]`，12 个路由）。
      panelSections: new Set(
        [...document.querySelectorAll('.settings-v2-panel[data-section]')].map(
          (p) => p.dataset.section,
        ),
      ).size,
      // v0.0.87（F-095）：原版 v2 的「基本设置」页由 **8 张卡片**组成
      // （通用偏好 / 阅读方式 / 译文样式 / 段落与加载 / 翻译范围 /
      //  连续翻译 / 规则与例外 / 高级选项；`options_v2/entry.js:134474-135000`）。
      // ⚠️ 只取**基本设置分区**里的卡片 —— 快捷键分区也有 3 张同 class 的卡片
      // （v0.0.87 F-098 按原版拆成 3 组）⇒ 用选择器限定在 general section 内。
      // ⚠️ 2026-12-05（F-183）：原选择器 `section.settings-v2-webpage-section`
      // 已不存在 —— 现在「基本设置」是 **2 个 panel**（`settings-v2-general-page` +
      // `settings-v2-webpage-page`，都带 `data-section="general"`，
      // 照原版 `entry.js:144232-144251` 的 `div.settings-v2-basic-page` 结构）。
      // 卡片是 `section.settings-v2-section`，共 **8 张**。
      generalCards: document.querySelectorAll(
        '.settings-v2-panel[data-section="general"] .settings-v2-section',
      ).length,
      /** 真实扩展里为 true；`file://` 降级（ui-smoke 拿不到 loadUnpacked）时为 false。 */
      hasChromeI18n:
        typeof chrome !== 'undefined' &&
        !!chrome?.i18n &&
        typeof chrome.i18n.getMessage === 'function',
      generalCardTitles: [
        ...document.querySelectorAll(
          '.settings-v2-panel[data-section="general"] .settings-v2-section',
        ),
      ].map((s) => s.querySelector('.settings-v2-section-title')?.textContent?.trim() ?? ''),
      /**
       * ⚠️ F-291（2026-12-06）：`buildGeneralSections()` 会被调用两次（首建 + 语言包
       * 到位后重建）。修前每次重建都再插一个 `settings-v2-webpage-page`
       * ⇒ 用户看到「阅读方式/译文样式/…」整段两遍。此处在**所有路由**上检查
       * 「同一个 panel 类名是否出现多次」，作为该 BUG 的回归哨兵。
       */
      panelDeepLinks: (() => {
        const out = []
        for (const p of document.querySelectorAll('.settings-v2-panel[data-section]')) {
          const cls = [...p.classList].filter(
            (c) => c.startsWith('settings-v2-') && c !== 'settings-v2-panel',
          )
          out.push({ sec: p.dataset.section, cls: cls[0] ?? '' })
        }
        return out
      })(),
      sectionDividers: document.querySelectorAll('.settings-v2-general-card').length,
      hasPanelTitle: !!document.getElementById('panel-title'),
      hasTopbar: !!document.querySelector('.topbar'),
      // modern 布局：搜索框在侧栏（.settings-v2-search）
      topSearch: !!document.querySelector('.settings-v2-search'),
      svcAdd: !!document.querySelector('#svc-add'),
      svcEditor: !!document.querySelector('#svc-editor'),
      aiSettingsBlocks: document.querySelectorAll('.ai-settings-block').length,
      cssLoaded: getComputedStyle(document.body).fontFamily.includes('system-ui'),
      // ⚠️ v0.0.83（ALIGNMENT F-091）：modern 页的**分区不再是卡片**
      // （原版 `.settings-v2-section` 无边框 / 无阴影 / 无圆角，
      //  `options-v2.css:341-342`）⇒ 「卡片有圆角」这条断言改查
      // **仍然有圆角的元素**：服务分组（`.settings-v2-service-group`，12px）
      // 与按钮（`.settings-v2-action`，8px）。
      cardRadius: (() => {
        const group = document.querySelector('.settings-v2-service-group')
        if (group) return getComputedStyle(group).borderRadius
        const action = document.querySelector('.settings-v2-action')
        return action ? getComputedStyle(action).borderRadius : '0px'
      })(),
      // 分区**不应**再有卡片外观（边框 + 阴影 + 圆角）⇒ 断言为扁平。
      sectionFlat: (() => {
        const section = document.querySelector('.settings-v2-section')
        if (!section) return false
        const style = getComputedStyle(section)
        return style.boxShadow === 'none' && style.borderTopWidth === '0px'
      })(),
      // 关键配置控件不能被重排弄丢
      // 2026-11-25（D-028）：目标语言改为可搜索自定义下拉 ⇒ 断言组件已挂载。
      sTarget: !!document.querySelector('#s-target [data-lang-items]'),
      // ⚠️ 2026-12-05（F-183）：原版 v2 **没有全局「保存」按钮**（改即存）
      // ⇒ 旧断言 `#p-save` 指向已删除元素，永远 false（假失败）。
      // 改量「设置页可交互控件数 > 0」，证明页面不是空壳。
      pSave: document.querySelectorAll('input, select, button').length > 50,
      visibleInputs: document.querySelectorAll('input,select,textarea,button').length,
    }),
    popup: () => ({
      // 2026-11-17：按用户确认加「纯展示品牌行」（图标+名称，无登录态/简洁模式）。
      // 旧断言「无品牌顶栏」作废 —— 现要求品牌行存在，且无会员入口。
      hasBrandHead: !!document.querySelector('.brand-mark'),
      noMembershipEntry:
        !document.getElementById('login') && !document.querySelector('.popup-head'),
      langPair: !!document.querySelector('.lang-pair'),
      serviceBlock: !!document.querySelector('.service-block'),
      modeSwitch: !!document.getElementById('toggle-mode'),
      mainButtonColor: (() => {
        const btn = document.getElementById('mt-translate-button')
        return btn ? getComputedStyle(btn).backgroundColor : ''
      })(),
      mainButtonHeight: (() => {
        const btn = document.getElementById('mt-translate-button')
        return btn ? btn.getBoundingClientRect().height : 0
      })(),
      widgetItems: document.querySelectorAll('.widget-item').length,
      noExcludedWidgets:
        !document.getElementById('doc-translate') && !document.getElementById('text-translate'),
      noPrivacyEntry: !document.querySelector('.footer-privacy'),
      footerVersion: !!document.getElementById('popup-version'),
      drawerActions: document.querySelectorAll('.drawer-action').length,
      // 2026-11-24 修正：陈旧计数把 v0.0.52 新增的「总是翻译 {语言} 页面」行
      // （#always-translate-lang-row，默认 hidden，v0.0.52 commit d7a744e）也数进去了
      // ⇒ 实际 5 个 checkbox，而断言写的是 4 个。
      // 这里数「4 个真开关」：强制翻译所有内容 / 直接翻译侧边导航 / 翻译缓存 / 临时译文编辑。
      devBadges: document.querySelectorAll('.drawer-item .dev-badge').length,
      devSwitches: document.querySelectorAll(
        '.drawer-item input[type="checkbox"]:not(#always-translate-lang)',
      ).length,
      devBadgeText: document.querySelector('.dev-badge')?.textContent?.trim() ?? '',
      cssLoaded: getComputedStyle(document.body).fontFamily.includes('system-ui'),
      bodyWidth: document.body.getBoundingClientRect().width,
      translate: !!document.getElementById('mt-translate-button'),
      openOptions: !!document.getElementById('mt-open-options'),
      visibleInputs: document.querySelectorAll('input,select,textarea,button').length,
    }),
  }

  // —— 多语言包静态完整性（第三十七轮 B 项）——
  // 有目录 ≠ 有译文：逐语言比对其消息键集合与 default_locale(en) 完全一致。
  const localeRoot = join(ext, '_locales')
  let localeDirs = []
  let enKeys = []
  let incomplete = ['读取失败']
  try {
    localeDirs = existsSync(localeRoot)
      ? readdirSync(localeRoot, { withFileTypes: true })
          .filter((e) => e.isDirectory())
          .map((e) => e.name)
      : []
    enKeys = Object.keys(
      JSON.parse(readFileSync(join(localeRoot, 'en', 'messages.json'), 'utf8')),
    ).sort()
    incomplete = localeDirs.filter((dir) => {
      const keys = Object.keys(
        JSON.parse(readFileSync(join(localeRoot, dir, 'messages.json'), 'utf8')),
      ).sort()
      return keys.length !== enKeys.length || keys.some((k, i) => k !== enKeys[i])
    })
  } catch (e) {
    console.warn(`[ui-smoke] ⚠️ _locales 读取失败：${e.message}`)
  }
  report.i18n = { localeDirs: localeDirs.length, keysPerLocale: enKeys.length, incomplete }

  for (const [name, w, h] of [
    ['options', 1280, 1000],
    ['popup', 360, 620],
  ]) {
    const page = await browser.newPage()
    const errors = []
    const failed = []
    page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 300)}`)
    })
    page.on('requestfailed', (r) => failed.push(`${r.url()} :: ${r.failure()?.errorText ?? ''}`))
    page.on('response', (r) => {
      if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`)
    })
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 2 })

    const url = id ? `chrome-extension://${id}/${name}.html` : `file://${join(ext, `${name}.html`)}`
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 30_000 }).catch((e) => {
      errors.push(`goto: ${e.message}`)
    })
    await new Promise((r) => setTimeout(r, 1200))

    // ⚠️ 2026-12-05（F-183）：设置页是**单页多路由**，`goto` 后只渲染默认路由
    // （`setup` / `import_export`）。下面的 `generalCards` / 卡片数断言量的是
    // **「基本设置」页**，必须先点该导航项再取值 —— 否则永远读到默认页的空结构，
    // 表现为「卡片 1、分区 1、generalCards 0」这类**假失败**。
    // （此前该工具的 options 断言一直因此报 5 条失败，但页面本身没问题。）
    if (name === 'options') {
      // 导航是 hash 路由（`activate(sectionId)` 由 `hashchange` 驱动），
      // 直接改 hash 比模拟 click 可靠（`.settings-v2-nav-item` 是 `<a>`，
      // 原生 `click()` 在部分环境下不触发 hashchange）。
      await page.evaluate(() => {
        window.location.hash = '#general'
        window.dispatchEvent(new HashChangeEvent('hashchange'))
      })
      await new Promise((r) => setTimeout(r, 700))
    }

    const info = await page.evaluate(() => ({
      title: document.title,
      bodyChars: document.body?.innerText?.length ?? 0,
      bg: getComputedStyle(document.body).backgroundColor,
      font: getComputedStyle(document.body).fontFamily,
    }))
    // ⚠️ 2026-12-05（F-217）：设置页是**渐进渲染**的（各分区 deflect/懒挂载）。
    // 固定 sleep 在高负载下读到中间态 ⇒ 控件数在 353 / 414 之间抖动
    // （实测 3 次：414 / 353 / 414）。改为**轮询到控件数稳定**再采集。
    await page
      .waitForFunction(
        () => {
          const n = document.querySelectorAll('input,select,textarea,button').length
          const w = window
          // ⚠️ 2026-12-05（F-221）：只「连续 3 次不变」不够 —— 渐进渲染有
          // **平台期**（某分区挂载完、下一个还没开始），会误判收敛（实测 378）。
          // 改为「稳定 ≥ 6 次（1.2s）**且** 已过 3s 观察期」。
          if (w.__imtLastCount === n) {
            w.__imtStable = (w.__imtStable || 0) + 1
          } else {
            w.__imtLastCount = n
            w.__imtStable = 0
            w.__imtFirstSeen = performance.now()
          }
          const settleMs = performance.now() - (w.__imtFirstSeen || 0)
          return (w.__imtStable || 0) >= 6 && settleMs >= 3000
        },
        { timeout: 15_000, polling: 200 },
      )
      .catch(() => {})

    const shape = await page.evaluate(checks[name])

    /**
     * ⚠️ F-291（2026-12-06）回归哨兵：**逐路由**扫描同一 panel 类是否重复。
     *
     * `buildGeneralSections()` 在「语言包到位后」会被**第二次**调用去重建文案；
     * 修前它每次新建 `settings-v2-webpage-page` 却不清理旧节点 ⇒ 「基本设置」
     * 整段出现两遍（用户可见 BUG，2310 条单测全绿也没抓到）。
     *
     * 单测只跑一次组装 ⇒ 抓不到；只有**真实渲染后再触发一次重建**才复现。
     * 这里在真实浏览器里遍历全部 hash 路由，断言每个 `(data-section, panelClass)`
     * 组合唯一。
     */
    let routeScan = null
    if (name === 'options') {
      const routes = await page.evaluate(() =>
        [...document.querySelectorAll('.settings-v2-nav-item a, a.settings-v2-nav-item')]
          .map((a) => new URL(a.href, location.href).hash)
          .filter(Boolean),
      )
      const dups = []
      const seenRoutes = []
      for (const hash of routes.length ? routes : ['#general']) {
        await page.evaluate((h) => {
          window.location.hash = h
          window.dispatchEvent(new HashChangeEvent('hashchange'))
        }, hash)
        await new Promise((r) => setTimeout(r, 350))
        const found = await page.evaluate(() => {
          const m = new Map()
          const d = []
          for (const p of document.querySelectorAll('.settings-v2-panel[data-section]')) {
            const cls = [...p.classList].filter(
              (c) => c.startsWith('settings-v2-') && c !== 'settings-v2-panel',
            )[0]
            const k = `${p.dataset.section}::${cls}`
            if (m.has(k)) d.push(k)
            else m.set(k, 1)
          }
          return d
        })
        seenRoutes.push({ hash, dups: found })
        dups.push(...found)
      }
      routeScan = { routes: seenRoutes, dups }
    }
    // 两页都截全页：popup 内容比 620 视口高时，footer 也必须在截图里可见，
    // 才能和用户给的 7 张对比图逐项核对（2026-11-14 用户验收）。
    await page.screenshot({ path: join(out, `${name}.png`), fullPage: true })

    const assertions = []
    if (name === 'options') {
      assertions.push(['侧栏存在', shape.sidebar])
      // 2026-11-14：左侧导航按原版 pit() 逐项过滤（16 项 − SPEC §3.2 排除项）= 10 项；
      // v0.0.87（F-095）删掉「进阶设置」（原版 v2 无此路由）⇒ **9 项**。
      // 基本设置 8 张卡 + 其它页各自的分区 ⇒ 总量远大于 9；用 panel 数做下界。
      assertions.push(['卡片 >= 9', shape.cards >= 9])
      assertions.push(['导航项 >= 9', shape.navItems >= 9])
      // ⚠️ **v0.0.87（F-095）**：原版 v2 **没有独立的「进阶设置」路由**
      // （全部 `advanced.*` 项的 `route` 都是 `"general"`，
      // `options_v2/entry.js:39586-39690`）⇒ 进阶项并入「基本设置」页
      // ⇒ 配置分区从 10 个变成 **9 个**。
      assertions.push(['分区数量 >= 9', shape.panelSections >= 9])
      assertions.push(['「进阶设置」不再是独立分区', !shape.sectionOrder.includes('advanced')])
      assertions.push(['基本设置 = 原版 8 张卡片', shape.generalCards === 8])
      // F-291 回归哨兵：同一路由下不允许两个 panel 类名相同（重复渲染）。
      {
        const seen = new Map()
        const dups = []
        for (const { sec, cls } of shape.panelDeepLinks) {
          const k = `${sec}::${cls}`
          if (seen.has(k)) dups.push(k)
          else seen.set(k, 1)
        }
        assertions.push(['无重复 panel（F-291）', dups.length === 0])
      }
      assertions.push([
        `全路由无重复 panel（F-291，扫描 ${routeScan.routes.length} 个路由）`,
        routeScan.dups.length === 0,
      ])
      // ⚠️ `file://` 降级模式下没有 `chrome.i18n` ⇒ `t()` 返回 key 本身
      //   （`src/ui/i18n.ts:79` 的 `if (!raw) return key`），标题会显示 `ui_xxxx`。
      //   这不是产品缺陷：真实扩展里 `_locales` 永远可用。
      //   ⇒ 有 `chrome.i18n` 时才断言中文标题；否则降级为**结构断言** ——
      //   8 个标题互不相同、且都是非空字符串（能抓「卡片重复/缺标题」）。
      const titles = shape.generalCardTitles
      if (shape.hasChromeI18n) {
        assertions.push([
          '基本设置卡片标题与原版一致',
          titles.join(',') ===
            '通用偏好,阅读方式,译文样式,段落与加载,翻译范围,连续翻译,规则与例外,高级选项',
        ])
      } else {
        assertions.push([
          '基本设置 8 个标题非空且唯一（file:// 降级：无 chrome.i18n）',
          titles.length === 8 &&
            titles.every((t) => typeof t === 'string' && t.length > 0) &&
            new Set(titles).size === 8,
        ])
      }
      assertions.push(['modern 字段卡片存在', shape.sectionDividers >= 1])
      assertions.push([
        '无「设置」统领页头（原版无此、规格顶栏不做）',
        shape.hasPanelTitle === false && shape.hasTopbar === false,
      ])
      assertions.push(['顶部搜索条存在', shape.topSearch])
      assertions.push(['模型两态：添加按钮 + 编辑表单容器', shape.svcAdd && shape.svcEditor])
      assertions.push(['AI 设置随模型展示', shape.aiSettingsBlocks >= 2])
      assertions.push(['共享 CSS 已加载', shape.cssLoaded])
      assertions.push(['卡片有圆角', shape.cardRadius !== '0px'])
      // v0.0.83：modern 页分区改为**扁平**（原版 `.settings-v2-section`）。
      assertions.push(['分区为扁平样式（无卡片边框与阴影）', shape.sectionFlat === true])
      assertions.push(['关键控件未丢失（目标语言 + 可交互控件）', shape.sTarget && shape.pSave])
      assertions.push(['22 个语言包齐全', report.i18n.localeDirs === 22])
      assertions.push(['每个语言包含全部消息键', report.i18n.incomplete.length === 0])
      if (report.mode === 'extension') {
        assertions.push(['chrome.i18n 运行时可用', shape.i18n.available === true])
        assertions.push(['静态文案按当前 locale 替换', shape.uiLocalized.match === true])
        assertions.push([
          '品牌名与菜单文案可取到',
          shape.i18n.brand.length > 0 && shape.i18n.menu.length > 0,
        ])
      }
    } else {
      assertions.push([
        '纯展示品牌行存在、无登录/会员入口',
        shape.hasBrandHead && shape.noMembershipEntry,
      ])
      assertions.push([
        '语言对 + 服务块 + 独立 [A] 模式按钮',
        shape.langPair && shape.serviceBlock && shape.modeSwitch,
      ])
      // ⚠️ 2026-11-29（F-104）：品牌色改为跟随原版两档色阶
      // （`styles/base.css`：亮色 `--p-main: #ea4c89`、暗色 `--p-main: #e23c7c`），
      // 原版 popup 的主题判定 = `matchMedia("(prefers-color-scheme: dark)")`
      // （`popup/popup.js:55991-55997` 的 `Nk()`）。
      // ⇒ 断言接受两档原版值，不再硬编码亮色。
      assertions.push([
        '主按钮品牌纯色为原版色阶（亮 #ea4c89 / 暗 #e23c7c）且高 48px',
        ['rgb(234, 76, 137)', 'rgb(226, 60, 124)'].includes(shape.mainButtonColor) &&
          shape.mainButtonHeight === 48,
      ])
      assertions.push([
        '功能按钮只保留 2 项，无文档/文本翻译入口',
        shape.widgetItems === 2 && shape.noExcludedWidgets,
      ])
      assertions.push([
        'footer 无「隐私持续保护中」、保留版本号',
        shape.noPrivacyEntry && shape.footerVersion,
      ])
      // 2026-11-17：删「翻译正文/取消翻译」（原版无），只剩「立即翻译到页面底部」。
      assertions.push(['More 抽屉动作按钮 >= 1（立即翻译到页面底部）', shape.drawerActions >= 1])
      assertions.push([
        'More 抽屉 4 个开关已接线（不再标「开发中」，ALIGNMENT F-055）',
        shape.devSwitches === 4 && shape.devBadges === 0,
      ])
      assertions.push(['共享 CSS 已加载', shape.cssLoaded])
      assertions.push(['弹窗宽度合理', shape.bodyWidth >= 280 && shape.bodyWidth <= 400])
      assertions.push(['关键控件未丢失', shape.translate && shape.openOptions])
    }
    // 样式文件 404 / 请求失败是硬失败（旧版 popup 就是栽在这里）
    const resourceFailures = failed.filter((f) => /\.css|404|ERR_FILE/.test(f))
    assertions.push(['无样式资源失败', resourceFailures.length === 0])
    // file:// 降级口径下 chrome.* 未定义属预期，不计入失败
    const runtimeErrors = report.mode === 'extension' ? errors : []
    assertions.push(['无运行时错误', runtimeErrors.length === 0])

    const passed = assertions.filter(([, ok]) => ok).length
    report.pages[name] = {
      url,
      info,
      shape,
      assertions: assertions.map(([label, ok]) => ({ label, ok })),
      passed,
      total: assertions.length,
      errors: errors.slice(0, 8),
      failed: failed.slice(0, 8),
    }
    console.log(
      `[${name}] ${passed}/${assertions.length} 断言通过 · 卡片 ${shape.cards ?? '-'} · 控件 ${shape.visibleInputs}`,
    )
    for (const [label, ok] of assertions) if (!ok) console.log(`   ❌ ${label}`)
    for (const e of runtimeErrors.slice(0, 4)) console.log(`   ⚠️ ${e}`)
    await page.close()
  }

  report.ok = Object.values(report.pages).every((p) => p.passed === p.total)
  writeFileSync(join(out, 'report.json'), `${JSON.stringify(report, null, 2)}\n`)
  console.log(
    `\n[ui-smoke] ${report.ok ? '✅ 全部通过' : '❌ 存在失败'} · 报告 ${join(out, 'report.json')}`,
  )
  process.exitCode = report.ok ? 0 : 1
} finally {
  await browser.close()
}
