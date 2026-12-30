/**
 * 配置界面 E2E（2026-11-07）。
 *
 * 在真实 Edge/Chrome 里加载 `dist/`，打开 options.html / popup.html，
 * 验证 SPEC §4 的配置闭环。重点覆盖两个旧缺陷：
 *   ① 自定义提供商**永远创建不了**（空 modelId 校验必然失败）；
 *   ② 创建结果只存内存、**刷新即丢**。
 *
 * 用法：
 *   MT_E2E=1 NO_SANDBOX=1 node --test --test-concurrency=1 tests/e2e/config-ui.test.ts
 */

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it, before, after } from 'node:test'
import puppeteer, { type Browser, type Page } from 'puppeteer-core'
import { startProviderMock } from './provider-mock-server.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const distDir = join(root, 'dist')

const BROWSER = process.env.BROWSER ?? 'edge'
const CANDIDATES =
  BROWSER === 'chrome'
    ? ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    : ['/usr/bin/microsoft-edge', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
const EXECUTABLE =
  process.env.BROWSER_PATH ??
  (BROWSER === 'chrome' ? process.env.CHROME_PATH : process.env.EDGE_PATH) ??
  CANDIDATES.find((path) => existsSync(path)) ??
  CANDIDATES[0]

const ARGS = [
  '--disable-dev-shm-usage',
  `--disable-extensions-except=${distDir}`,
  `--load-extension=${distDir}`,
  ...(process.env.NO_SANDBOX === '1' ? ['--no-sandbox', '--disable-gpu'] : []),
]

const describeE2E = process.env.MT_E2E === '1' ? describe : describe.skip

let browser: Browser | undefined
let extensionId = ''
let provider: Awaited<ReturnType<typeof startProviderMock>> | undefined

/** 等扩展的 service worker 出现并取出 id。 */
async function resolveExtensionId(): Promise<string> {
  assert.ok(browser)
  const deadline = Date.now() + 15_000
  while (Date.now() < deadline) {
    const target = browser
      .targets()
      .find((t) => t.type() === 'service_worker' && t.url().includes('background.js'))
    if (target) {
      const match = /^chrome-extension:\/\/([a-p]{32})\//.exec(target.url())
      if (match) return match[1]
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('未找到扩展 service worker')
}

/** 打开扩展页并等首屏渲染完成。 */
async function openExtensionPage(file: string, readySelector: string): Promise<Page> {
  assert.ok(browser)
  const page = await browser.newPage()
  await page.goto(`chrome-extension://${extensionId}/${file}`, {
    waitUntil: 'domcontentloaded',
    timeout: 20_000,
  })
  await page.waitForSelector(readySelector, { timeout: 15_000 })
  // 等待初始 `config:get` 回填完成：该行只在回填后取消 hidden（`loadGeneral()` 末尾），
  // 否则刚打开就点击开关会被随后返回的旧配置覆盖（F-338 偶发超时根因）。
  await page.waitForFunction(
    () => {
      const row = document.querySelector('[data-settings-target="advanced.translation-line-break"]')
      return !row || !row.hasAttribute('hidden')
    },
    { timeout: 20_000, polling: 50 },
  )
  // modern 布局：分区默认隐藏，先激活 readySelector 所在分区（原版行为：点导航切换）
  if (file === 'options.html') {
    const sectionId = await page.evaluate((selector) => {
      const el = document.querySelector(selector)
      const id =
        el?.closest<HTMLElement>('.settings-v2-panel[data-section]')?.dataset.section ??
        el?.closest('section.card.section')?.getAttribute('data-section') ??
        null
      if (!id) return null
      const panel = document.querySelector<HTMLElement>(`.settings-v2-panel[data-section="${id}"]`)
      // 已在当前分区（例如默认的 general）时不要再点一次导航，避免二次重排丢节点（F-333）。
      if (panel && !panel.hasAttribute('hidden')) return id
      document
        .querySelector<HTMLElement>(`.settings-v2-nav-item[data-section-target="${id}"]`)
        ?.click()
      return id
    }, readySelector)
    if (sectionId) {
      await page.waitForFunction(
        (id) => {
          const panel = document.querySelector<HTMLElement>(
            `.settings-v2-panel[data-section="${id}"]`,
          )
          return !!panel && !panel.hasAttribute('hidden')
        },
        { timeout: 20_000, polling: 100 },
        sectionId,
      )
    }
  }
  return page
}

/**
 * 切换服务编辑抽屉的页签。
 *
 * 抽屉带开启动画，`page.click` 在动画中可能判定「Node is either not clickable」；
 * 这里等页签拿到尺寸后用 DOM click，行为与点击一致且不依赖动画帧。
 */
async function clickDom(page: Page, selector: string): Promise<void> {
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector<HTMLElement>(sel)
      const rect = el?.getBoundingClientRect()
      return !!rect && rect.width > 0 && rect.height > 0
    },
    { timeout: 10_000, polling: 100 },
    selector,
  )
  await page.evaluate((sel) => {
    document.querySelector<HTMLElement>(sel)?.click()
  }, selector)
}

async function clickDrawerTab(page: Page, panel: string): Promise<void> {
  const selector = `.tab[data-panel="${panel}"]`
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector<HTMLElement>(sel)
      const rect = el?.getBoundingClientRect()
      return !!rect && rect.width > 0 && rect.height > 0
    },
    { timeout: 10_000, polling: 100 },
    selector,
  )
  await page.evaluate((sel) => {
    document.querySelector<HTMLElement>(sel)?.click()
  }, selector)
}

/** 在 modern 布局里激活目标元素所在分区（跨分区操作时用）。 */
async function activateSection(page: Page, selector: string): Promise<void> {
  await page.evaluate((sel) => {
    // ⚠️ 2026-12-03：`data-section` 已上移到 `div.settings-v2-panel`
    //（F-133/F-135 的两层化），legacy 的 `section.card.section` 包装
    // 在「基本设置」里已被 `column.replaceWith` 顶替 ⇒ 不能再靠它找分区。
    const el = document.querySelector(sel)
    const sectionId =
      el?.closest<HTMLElement>('.settings-v2-panel[data-section]')?.dataset.section ??
      el?.closest<HTMLElement>('section.card.section')?.getAttribute('data-section')
    if (!sectionId) return
    document
      .querySelector<HTMLElement>(`.settings-v2-nav-item[data-section-target="${sectionId}"]`)
      ?.click()
  }, selector)
}

describeE2E('配置界面 E2E（options / popup）', () => {
  before(async () => {
    if (!existsSync(distDir)) throw new Error('dist/ 不存在，请先 npm run build')
    provider = await startProviderMock()
    browser = await puppeteer.launch({
      executablePath: EXECUTABLE,
      headless: process.env.HEADED !== '1',
      args: ARGS,
      protocolTimeout: 60_000,
    })
    // 先打开一个普通页，确保 popup 的 chrome.tabs.query 有目标
    const warmup = await browser.newPage()
    await warmup.goto('about:blank')
    extensionId = await resolveExtensionId()
  })

  after(async () => {
    await browser?.close()
    await provider?.close()
  })

  /**
   * 基本设置页的**交互行为**回归（2026-12-08，F-333~F-336）。
   *
   * ⚠️ 为什么必须有这组：此前的对比只查「渲染出的静态 DOM」，
   *   而这 4 个缺陷全是**点击之后**的行为，静态 diff 一个都抓不到。
   */
  it('基本设置：清除缓存/重置设置弹原版两键确认框（F-333）', async () => {
    // ⚠️ **不能**再调 `activateSection()`：`openExtensionPage()` 内部已按
    //   `readySelector` 点过导航；再点一次会触发 modern 外壳二次重排，
    //   而 `#cache-clear`（legacy 的隐藏转发载体）在重排中会被丢弃
    //   ⇒ 实测 `exists:false`、维护条只剩 2 个按钮（应为 3）。
    // `#general` 是默认分区 ⇒ `openExtensionPage` 不会触发额外的导航重排。
    const page = await openExtensionPage('options.html', '#mt-general')
    await page.waitForFunction(() => document.getElementById('cache-clear') !== null, {
      timeout: 20_000,
    })
    // ⚠️ 真实结构（`buildGeneralSections` 末尾）：
    //   `bar.prepend(cacheClear)` —— `#cache-clear` 被**搬进**维护条，
    //   但节点上仍带 `hidden`（它只是视觉隐藏的转发载体）。
    //   modern 维护条里那个可见按钮点下去就是 `#cache-clear.click()` 转发
    //   ⇒ 这里直接触发 `#cache-clear` 的点击，与真实点击等价。
    const trigger = async (id: string): Promise<void> => {
      await page.evaluate((elementId) => {
        document.getElementById(elementId)?.click()
      }, id)
    }

    const readDialog = async (): Promise<{ title: string; buttons: string[] } | null> =>
      page.evaluate(() => {
        const dialog = document.querySelector('dialog.settings-v2-confirm-dialog')
        if (!dialog) return null
        return {
          title: (dialog.querySelector('h2')?.textContent ?? '').trim(),
          buttons: [...dialog.querySelectorAll('.settings-v2-confirm-dialog-actions button')].map(
            (b) => (b.textContent ?? '').trim(),
          ),
        }
      })

    // ① 清除缓存
    const diag = await page.evaluate(() => {
      const cc = document.getElementById('cache-clear')
      return {
        exists: !!cc,
        hidden: cc?.hidden ?? null,
        inBar: !!cc?.closest('.settings-v2-general-maintenance'),
        barButtons:
          document.querySelector('.settings-v2-general-maintenance')?.querySelectorAll('button')
            .length ?? 0,
        generalVisible: !document
          .querySelector<HTMLElement>('.settings-v2-panel[data-section="general"]')
          ?.hasAttribute('hidden'),
      }
    })
    console.log('[F-333 diag]', JSON.stringify(diag))
    await trigger('cache-clear')
    await page.waitForSelector('dialog.settings-v2-confirm-dialog', { timeout: 15_000 })
    const clear = await readDialog()
    assert.ok(clear, '点「清除缓存」应弹出确认对话框')
    assert.match(clear.title, /清除本地翻译缓存/, `清除缓存文案应对齐原版：${clear.title}`)
    assert.deepEqual(clear.buttons, ['取消', '确定'], '应是两键「取消 / 确定」')
    // 点「取消」⇒ 关闭，且不清
    await page.evaluate(() => {
      document
        .querySelectorAll<HTMLElement>('.settings-v2-confirm-dialog-actions button')[0]
        ?.click()
    })
    await page.waitForFunction(() => !document.querySelector('dialog.settings-v2-confirm-dialog'), {
      timeout: 5000,
    })

    // ② 重置设置（不同文案、同一组件）
    await trigger('ie-reset')
    await page.waitForSelector('dialog.settings-v2-confirm-dialog', { timeout: 15_000 })
    const reset = await readDialog()
    assert.ok(reset, '点「重置设置」应弹出确认对话框')
    assert.match(reset.title, /重置所有设置并清理本地缓存/, `重置文案应对齐原版：${reset.title}`)
    await page.evaluate(() => {
      document
        .querySelectorAll<HTMLElement>('.settings-v2-confirm-dialog-actions button')[0]
        ?.click()
    })
    await page.close()
  })

  it('基本设置：长段落自动换行打开后出现「每句最大字符数」行（F-334）', async () => {
    const page = await openExtensionPage('options.html', '#ad-line-break')
    await activateSection(page, '#ad-line-break')

    // 初始关闭 ⇒ 数字行隐藏
    await page.waitForFunction(
      () => {
        const row = document.getElementById('ad-line-break-count-row')
        const sw = document.getElementById('ad-line-break') as HTMLInputElement | null
        return !!row && !!sw && !sw.checked
      },
      { timeout: 10_000 },
    )

    await page.click('#ad-line-break')
    // ⚠️ 关键断言：开关注入的 change 必须作用到**当前文档里的**行。
    //   历史缺陷（F-334）：`options.js` 顶层 `el()` 抓的是转换前的旧节点，
    //   于是 checked 变 true 但行仍 hidden。
    await page.waitForFunction(
      () =>
        (document.getElementById('ad-line-break-count-row') as HTMLElement | null)?.hidden ===
        false,
      { timeout: 5000 },
    )
    const value = await page.evaluate(
      (__sel) => ((el) => (el as HTMLInputElement).value)(document.querySelector(__sel)),
      '#ad-line-break-count',
    )
    assert.equal(value, '280', '数字框默认值应为 280（原版 WBe() 的 onChange 写 280）')

    // 关回去 ⇒ 行再次隐藏
    await page.click('#ad-line-break')
    await page.waitForFunction(
      () =>
        (document.getElementById('ad-line-break-count-row') as HTMLElement | null)?.hidden === true,
      { timeout: 5000 },
    )
    await page.close()
  })

  it('基本设置：「仅译文」禁用学习模式与阅读子项（F-335）', async () => {
    const page = await openExtensionPage('options.html', '#s-mode')
    await activateSection(page, '#s-mode')

    const readDisabled = async (): Promise<{ lm: boolean; details: boolean }> =>
      page.evaluate(() => {
        const lm = document.querySelector<HTMLInputElement>(
          '[data-settings-target="advanced.learning-mode"] input[type="checkbox"]',
        )
        const details = document.querySelector<HTMLFieldSetElement>(
          '.settings-v2-webpage-reading-details',
        )
        return { lm: lm?.disabled === true, details: details?.disabled === true }
      })

    // 切「仅译文」⇒ 两者禁用（原版 `A = … || translationMode !== "dual"`）
    await page.select('#s-mode', 'translation')
    await page.waitForFunction(
      () => {
        const lm = document.querySelector<HTMLInputElement>(
          '[data-settings-target="advanced.learning-mode"] input[type="checkbox"]',
        )
        return lm?.disabled === true
      },
      { timeout: 5000 },
    )
    const off = await readDisabled()
    assert.equal(off.lm, true, '仅译文模式下学习模式应禁用')
    assert.equal(off.details, true, '仅译文模式下阅读子项应禁用')

    // 切回「双语对照」⇒ 恢复可交互
    await page.select('#s-mode', 'dual')
    await page.waitForFunction(
      () => {
        const lm = document.querySelector<HTMLInputElement>(
          '[data-settings-target="advanced.learning-mode"] input[type="checkbox"]',
        )
        return lm?.disabled === false
      },
      { timeout: 5000 },
    )
    const on = await readDisabled()
    assert.equal(on.lm, false, '双语对照模式下学习模式应可交互')
    assert.equal(on.details, false, '双语对照模式下阅读子项应可交互')
    await page.close()
  })

  it('基本设置：学习模式强制译文显示样式为「模糊效果」并禁用近似语言项（F-338）', async () => {
    const page = await openExtensionPage('options.html', '#mt-general')
    await page.waitForFunction(() => document.getElementById('p-theme') !== null, {
      timeout: 20_000,
    })
    const read = async (): Promise<{
      theme: string
      previewFilter: string
      sameLangDisabled: boolean
    }> =>
      page.evaluate(() => {
        const theme = (document.getElementById('p-theme') as HTMLSelectElement).value
        const inner = document.getElementById('p-theme-preview-inner')
        const sameLang = document.getElementById(
          'same-language-family-translation-theme',
        ) as HTMLInputElement | null
        return {
          theme,
          previewFilter: inner ? getComputedStyle(inner).filter : '',
          sameLangDisabled: sameLang?.disabled ?? false,
        }
      })

    // 关 → 开
    await page.evaluate(() => {
      const sw = document.querySelector<HTMLInputElement>(
        '[data-settings-target="advanced.learning-mode"] input[type="checkbox"]',
      )
      if (sw && !sw.checked) sw.click()
    })
    await page.waitForFunction(
      () => (document.getElementById('p-theme') as HTMLSelectElement).value === 'mask',
      { timeout: 5000 },
    )
    const on = await read()
    // 原版真机：下拉显示「模糊效果（学习模式）」、预览变糊、近似语言项禁用。
    assert.equal(on.theme, 'mask', '学习模式开 ⇒ translationTheme 应为 mask')
    assert.match(on.previewFilter, /blur/, `预览应变糊：${on.previewFilter}`)
    assert.equal(on.sameLangDisabled, true, '近似语言译文区分应被禁用')

    // 关 → 回落默认样式
    await page.evaluate(() => {
      const sw = document.querySelector<HTMLInputElement>(
        '[data-settings-target="advanced.learning-mode"] input[type="checkbox"]',
      )
      if (sw && sw.checked) sw.click()
    })
    await page.waitForFunction(
      () => (document.getElementById('p-theme') as HTMLSelectElement).value === 'none',
      { timeout: 5000 },
    )
    const off = await read()
    assert.equal(off.theme, 'none', '关闭学习模式 ⇒ 回落默认样式')
    assert.equal(off.sameLangDisabled, false, '关闭后近似语言项恢复可交互')
    await page.close()
  })

  it('基本设置：段落最少字符数 0 存成 1，并联动 paragraphMinWordCount（F-339）', async () => {
    const page = await openExtensionPage('options.html', '#mt-general')
    await page.waitForFunction(() => document.getElementById('ad-min-count') !== null, {
      timeout: 20_000,
    })
    const setMin = async (value: string): Promise<void> => {
      await page.evaluate((v) => {
        const el = document.getElementById('ad-min-count') as HTMLInputElement
        el.value = v
        el.dispatchEvent(new Event('change', { bubbles: true }))
      }, value)
      await page.waitForFunction(() => true, { timeout: 1000 })
      await new Promise((r) => setTimeout(r, 600))
    }
    const readSaved = async (): Promise<{ min: number; word: number }> =>
      page.evaluate(async () => {
        const response = (await chrome.runtime.sendMessage({
          type: 'config:get',
          payload: {},
        })) as { data?: { value?: { generalRule?: Record<string, number> } } }
        const rule = response?.data?.value?.generalRule ?? {}
        return {
          min: Number(rule.paragraphMinTextCount),
          word: Number(rule.paragraphMinWordCount),
        }
      })

    // 原版 `M === 0 ? 1 : M` ⇒ 输入 0 **存 1**（永远不存 0）
    await setMin('0')
    const zero = await readSaved()
    assert.equal(zero.min, 1, '输入 0 应存成 1（原版 M===0?1:M）')
    assert.equal(zero.word, 1, '0 时 paragraphMinWordCount 也应为 1')

    // 输入 10 ⇒ min=10、word=max(2, floor(10/2))=5
    await setMin('10')
    const ten = await readSaved()
    assert.equal(ten.min, 10, '输入 10 应存 10')
    assert.equal(ten.word, 5, 'paragraphMinWordCount 应联动为 max(2, floor(10/2))')
    await page.close()
  })

  it('基本设置：「管理规则」跳到翻译规则分区（F-336）', async () => {
    const page = await openExtensionPage('options.html', '#mt-general')
    await activateSection(page, '#mt-general')

    const href = await page.evaluate(() => {
      const link = [...document.querySelectorAll<HTMLAnchorElement>('a')].find(
        (a) => (a.textContent ?? '').trim() === '管理规则',
      )
      return link?.getAttribute('href') ?? null
    })
    // 原版 href = `#translation-rules?target=translation-rules.webpage`
    assert.ok(href?.startsWith('#translation-rules'), `管理规则 href 应对齐原版：${href}`)

    await page.evaluate(() => {
      const link = [...document.querySelectorAll<HTMLElement>('a')].find(
        (a) => (a.textContent ?? '').trim() === '管理规则',
      )
      link?.click()
    })
    // 分区真的切过去（面板可见 + 侧栏高亮）
    await page.waitForFunction(
      () => {
        const panel = document.querySelector<HTMLElement>(
          '.settings-v2-panel[data-section="rules"]',
        )
        return !!panel && !panel.hasAttribute('hidden')
      },
      { timeout: 10_000 },
    )
    const active = await page.evaluate(() =>
      (
        document.querySelector<HTMLElement>(
          '.settings-v2-nav-item.is-active, .settings-v2-nav-item.active, .nav-item.active',
        )?.textContent ?? ''
      ).trim(),
    )
    assert.match(active, /翻译规则/, `侧栏应高亮「翻译规则」：${active}`)
    await page.close()
  })

  it('options 页加载出 7 家内置提供商与模型目录', async () => {
    const page = await openExtensionPage('options.html', '#svc-add')
    // 2026-11-14：编辑表单默认隐藏 ⇒ 先展开，再切到「第三方模型提供商」Tab
    // ⚠️ 偶发 `Node is either not clickable`（实测同一条先失败后通过）：
    //   `openExtensionPage` 等的是 `#svc-add` 出现，但它所在的「翻译服务」页
    //   刚切过来时按钮可能还没完成布局（0×0）⇒ 先等它拿到尺寸再点。
    await page.waitForFunction(
      () => {
        const el = document.getElementById('svc-add')
        const r = el?.getBoundingClientRect()
        return !!r && r.width > 0 && r.height > 0
      },
      { timeout: 10_000 },
    )
    await clickDom(page, '#svc-add')
    await page.waitForSelector('#svc-editor[open]', { timeout: 10_000 })
    await clickDrawerTab(page, 'pane-catalog')
    await page.waitForSelector('#pane-catalog.active')
    const providerCount = await page.evaluate(
      (__sel) => ((els) => els.length)(Array.from(document.querySelectorAll(__sel))),
      '#b-provider option',
    )
    assert.equal(providerCount, 7, 'SPEC §4.3 首批内置 7 家')
    const modelRows = await page.evaluate(
      (__sel) => ((els) => els.length)(Array.from(document.querySelectorAll(__sel))),
      '#b-models tr',
    )
    assert.ok(modelRows > 0, '应渲染默认模型清单')
    const envHint = await page.evaluate(
      (__sel) => ((el) => el.textContent ?? '')(document.querySelector(__sel)),
      '#b-env-hint',
    )
    assert.match(envHint, /环境变量|已在本机保存/, '应给出密钥/环境变量提示')
    // 2026-12-13：恢复「AI 专家」下拉 —— 后台确实按 `assistantId` 做专家投影
    // （`background/index.ts`：`assistantId !== 'common'` 命中专家后覆盖提示词
    // 与 aiBatch），原版 `options/dt.js` 在装了专家时也渲染该 select。
    // 选项至少有「通用（common）」与「更多 AI 专家（more）」。
    const assistantOptions = await page.evaluate(
      (__sel) =>
        ((els) => els.map((el) => (el as HTMLOptionElement).value))(
          Array.from(document.querySelectorAll(__sel)),
        ),
      '#a-assistant option',
    )
    assert.ok(assistantOptions.includes('common'), 'AI 专家下拉应含「通用」')
    assert.ok(assistantOptions.includes('more'), 'AI 专家下拉应含「更多 AI 专家」')
    const unavailable = await page.evaluate(
      (__sel) =>
        ((els) => els.filter((el) => (el.textContent ?? '').includes('未启用 AI 专家')).length)(
          Array.from(document.querySelectorAll(__sel)),
        ),
      '.hint',
    )
    assert.equal(unavailable, 0, '不再显示「未启用 AI 专家」说明')
    await page.close()
  })

  it('自定义提供商能创建，且刷新后仍然存在', async () => {
    const page = await openExtensionPage('options.html', '#svc-add')
    // 2026-11-14 方案 §1.3：编辑表单默认隐藏 ⇒ 先点「+ 添加模型提供商」进入第二态
    await clickDom(page, '#svc-add')
    // 2026-12-16：默认进入「第三方模型提供商」页签；自定义走页签切换。
    await page.waitForSelector('#pane-catalog.active', { timeout: 60_000 })
    await clickDrawerTab(page, 'pane-custom')
    await page.waitForSelector('#pane-custom.active', { timeout: 60_000 })

    // 2026-11-29（用户要求 8）：删除「已创建的提供商」列表 ⇒ 创建结果显示在
    // 「翻译服务」服务行里（单一入口）。Provider ID 由显示名称派生。
    // 2026-12-12（F-360）后保存前校验「API 密钥 + 模型目录非空」并先测速通过；
    // 这里接本地 OpenAI 兼容 mock，走真实「校验 → 测速 → 保存」链路。
    await page.type('#c-name', 'Acme Gateway')
    await page.type('#c-url', `${provider!.url}/v1`)
    await page.type('#c-key', 'sk-accept-123')
    await clickDom(page, '#c-add')
    await page.waitForSelector('#c-models .m-id', { timeout: 10_000 })
    await page.evaluate((__sel) => {
      const el = document.querySelector(__sel)
      {
        const input = el as HTMLInputElement
        input.value = 'acme-large'
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }
    }, '#c-models .m-id')
    await clickDom(page, '#c-submit')

    // 等待服务行出现（创建成功）
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('#svc-list .settings-v2-service strong')].some(
          (s) => s.textContent === 'Acme Gateway',
        ),
      { timeout: 15_000 },
    )
    const errorText = await page.evaluate(
      (__sel) => ((el) => el.textContent ?? '')(document.querySelector(__sel)),
      '#c-error',
    )
    assert.equal(errorText.trim(), '', `不应报错：${errorText}`)

    // **关键**：刷新页面，验证配置确实落盘（旧实现只存内存）
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('#svc-list .settings-v2-service strong')].some(
          (s) => s.textContent === 'Acme Gateway',
        ),
      { timeout: 15_000 },
    )
    await page.close()
  })

  it('自定义提供商可编辑与删除', async () => {
    const page = await openExtensionPage('options.html', '#svc-add')
    await clickDom(page, '#svc-add')
    await page.waitForSelector('#pane-catalog.active', { timeout: 60_000 })
    await clickDrawerTab(page, 'pane-custom')
    await page.waitForSelector('#pane-custom.active', { timeout: 60_000 })

    // ⚠️ 2026-12-05：**本用例自己创建被编辑的提供商**，不再依赖上一条用例。
    // 之前依赖「上一条先建好 Acme Gateway」⇒ 上一条失败/慢会连带本用例挂，
    // 表现为「等 #pane-custom.active 超时」（实测全量并发跑偶发）。
    const existing = await page.evaluate(() =>
      [...document.querySelectorAll('#svc-list .settings-v2-service strong')].some(
        (s) => s.textContent === 'Acme Gateway',
      ),
    )
    if (!existing) {
      await page.type('#c-name', 'Acme Gateway')
      await page.type('#c-url', `${provider!.url}/v1`)
      await page.type('#c-key', 'sk-accept-123')
      await clickDom(page, '#c-add')
      await page.waitForSelector('#c-models .m-id', { timeout: 10_000 })
      await page.evaluate((__sel) => {
        const el = document.querySelector(__sel)
        {
          const input = el as HTMLInputElement
          input.value = 'acme-large'
          input.dispatchEvent(new Event('input', { bubbles: true }))
        }
      }, '#c-models .m-id')
      await clickDom(page, '#c-submit')
      await page.waitForFunction(
        () =>
          [...document.querySelectorAll('#svc-list .settings-v2-service strong')].some(
            (s) => s.textContent === 'Acme Gateway',
          ),
        { timeout: 30_000 },
      )
    }

    // 编辑：2026-11-29 起在服务行点「配置」进入编辑（服务列表仍可见）。
    // ⚠️ 必须按**服务名**定位 —— 服务行里还有免费引擎（谷歌翻译），
    // 点它进的是「第三方模型提供商」Tab。
    await page.evaluate(() => {
      const rows = [...document.querySelectorAll('#svc-list .settings-v2-service')]
      const row = rows.find((r) => r.querySelector('strong')?.textContent === 'Acme Gateway')
      ;[...(row?.querySelectorAll('button') ?? [])]
        .find((b) => (b.textContent ?? '').trim() === '配置')
        ?.click()
    })
    await page.waitForSelector('#pane-custom.active')
    await page.evaluate(
      (__sel) =>
        ((el) => ((el as HTMLInputElement).value = 'Acme V2'))(document.querySelector(__sel)),
      '#c-name',
    )
    // 2026-11-29：保存后自动测速 ⇒ 不再等「已保存」，等弹窗关闭 + 服务行改名。
    await clickDom(page, '#c-submit')
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('#svc-list .settings-v2-service strong')].some(
          (s) => s.textContent === 'Acme V2',
        ),
      { timeout: 15_000 },
    )

    // 删除：服务行「配置」后面的「删除」（2026-11-29 新增）。
    await page.evaluate(() => {
      const rows = [...document.querySelectorAll('#svc-list .settings-v2-service')]
      const row = rows.find((r) => r.querySelector('strong')?.textContent === 'Acme V2')
      ;[...(row?.querySelectorAll('button') ?? [])]
        .find((b) => (b.textContent ?? '').trim() === '删除')
        ?.click()
    })
    // F-362 后删除前有确认框（取消 / 删除）。
    await page.waitForSelector('dialog.settings-v2-confirm-dialog', { timeout: 10_000 })
    await page.evaluate(() => {
      const buttons = [
        ...document.querySelectorAll<HTMLElement>('.settings-v2-confirm-dialog-actions button'),
      ]
      ;(buttons.find((b) => (b.textContent ?? '').trim() === '删除') ?? buttons[1])?.click()
    })
    await page.waitForFunction(
      () =>
        ![...document.querySelectorAll('#svc-list .settings-v2-service strong')].some(
          (s) => s.textContent === 'Acme V2',
        ),
      { timeout: 15_000 },
    )
    await page.close()
  })

  it('AI 通用设置可保存并在刷新后读回（2026-11-14：随模型配置 · 服务级）', async () => {
    const page = await openExtensionPage('options.html', '#svc-add')
    // AI 通用设置随模型配置 ⇒ 在编辑表单里（默认隐藏，先展开）
    // ⚠️ 偶发 `Node is either not clickable`（实测同一条先失败后通过）：
    //   `openExtensionPage` 等的是 `#svc-add` 出现，但它所在的「翻译服务」页
    //   刚切过来时按钮可能还没完成布局（0×0）⇒ 先等它拿到尺寸再点。
    await page.waitForFunction(
      () => {
        const el = document.getElementById('svc-add')
        const r = el?.getBoundingClientRect()
        return !!r && r.width > 0 && r.height > 0
      },
      { timeout: 10_000 },
    )
    await clickDom(page, '#svc-add')
    await page.waitForSelector('#svc-editor[open]', { timeout: 10_000 })
    await clickDrawerTab(page, 'pane-catalog')
    await page.waitForSelector('#pane-catalog.active')
    // 2026-11-29（用户要求 1）：翻译通用设置默认收起 ⇒ 先展开。
    await page.evaluate(
      (__sel) => ((el) => ((el as HTMLDetailsElement).open = true))(document.querySelector(__sel)),
      '#b-ai-settings',
    )
    // 2026-11-30（要求 5）：富文本出厂默认 = 开启（原版 ai 基类 default: true）
    // ⇒ 不要再点击（那会关掉它），只断言默认态并显式置为开启。
    const richDefault = await page.evaluate(
      (__sel) => ((el) => (el as HTMLInputElement).checked)(document.querySelector(__sel)),
      '#a-rich',
    )
    assert.equal(richDefault, true, '富文本翻译应默认开启（原版 ai 基类默认）')
    await page.evaluate(
      (__sel) => ((el) => ((el as HTMLInputElement).value = '3.2'))(document.querySelector(__sel)),
      '#a-rate',
    )
    await page.evaluate(
      (__sel) => ((el) => ((el as HTMLInputElement).value = '9'))(document.querySelector(__sel)),
      '#a-concurrency',
    )
    await page.evaluate(
      (__sel) => ((el) => ((el as HTMLInputElement).value = '12'))(document.querySelector(__sel)),
      '#a-batch-size',
    )
    // F-360 后保存前会先校验密钥/地址并测速；接本地 mock 走通完整保存链路。
    await page.evaluate((__sel) => {
      const el = document.querySelector(__sel)
      {
        const input = el as HTMLInputElement
        input.value = 'sk-accept-123'
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }
    }, '#b-key')
    await page.evaluate(
      (__sel, url) => {
        const el = document.querySelector(__sel)
        {
          const input = el as HTMLInputElement
          input.value = url
          input.dispatchEvent(new Event('input', { bubbles: true }))
        }
      },
      '#b-url',
      `${provider!.url}/v1`,
    )
    // 2026-11-29（用户要求 2）：底部统一「保存」⇒ b-save（同时保存提供商配置）。
    await clickDom(page, '#b-save')
    // 保存会串行写配置 + 自动测速，测速成功后关闭抽屉。
    await page.waitForFunction(
      () => (document.getElementById('svc-editor') as HTMLDialogElement | null)?.open === false,
      { timeout: 30_000 },
    )
    await page.reload({ waitUntil: 'domcontentloaded' })
    // 刷新后编辑态收起 ⇒ 先展开再回读
    await page.waitForSelector('#svc-add', { timeout: 10_000 })
    // ⚠️ 偶发 `Node is either not clickable`（实测同一条先失败后通过）：
    //   `openExtensionPage` 等的是 `#svc-add` 出现，但它所在的「翻译服务」页
    //   刚切过来时按钮可能还没完成布局（0×0）⇒ 先等它拿到尺寸再点。
    await page.waitForFunction(
      () => {
        const el = document.getElementById('svc-add')
        const r = el?.getBoundingClientRect()
        return !!r && r.width > 0 && r.height > 0
      },
      { timeout: 10_000 },
    )
    await clickDom(page, '#svc-add')
    await page.waitForSelector('#svc-editor[open]', { timeout: 10_000 })
    await clickDrawerTab(page, 'pane-catalog')
    await page.evaluate(
      (__sel) => ((el) => ((el as HTMLDetailsElement).open = true))(document.querySelector(__sel)),
      '#b-ai-settings',
    )
    await page.waitForFunction(
      () =>
        ((document.getElementById('a-system') as HTMLTextAreaElement | null)?.value.length ?? 0) >
        0,
      { timeout: 10_000 },
    )
    // 抽屉打开后 AI 通用设置（服务级）异步读回：等自定义速率落盘值出现再断言，
    // 否则会读到默认值 10（F-360 保存即测速/串行写入后的竞态）。
    await page.waitForFunction(
      () => (document.getElementById('a-rate') as HTMLInputElement | null)?.value === '3.2',
      { timeout: 10_000, polling: 50 },
    )
    const rate = await page.evaluate(
      (__sel) => ((el) => (el as HTMLInputElement).value)(document.querySelector(__sel)),
      '#a-rate',
    )
    const rich = await page.evaluate(
      (__sel) => ((el) => (el as HTMLInputElement).checked)(document.querySelector(__sel)),
      '#a-rich',
    )
    const size = await page.evaluate(
      (__sel) => ((el) => (el as HTMLInputElement).value)(document.querySelector(__sel)),
      '#a-batch-size',
    )
    const concurrency = await page.evaluate(
      (__sel) => ((el) => (el as HTMLInputElement).value)(document.querySelector(__sel)),
      '#a-concurrency',
    )
    assert.ok(Math.abs(Number(rate) - 3.2) < 0.2, `每秒请求数应回读 3.2，实际 ${rate}`)
    assert.equal(rich, true)
    assert.equal(size, '12')
    assert.equal(concurrency, '9', '并发数应回读 9')
    await page.close()
  })

  it('翻译偏好：主题 / 术语库 / 语言对 / 站点规则可保存与查询', async () => {
    const page = await openExtensionPage('options.html', '#p-theme option')
    const themeCount = await page.evaluate(
      (__sel) => ((els) => els.length)(Array.from(document.querySelectorAll(__sel))),
      '#p-theme option',
    )
    assert.ok(themeCount >= 12, '主题下拉应包含 inject.css 定义的全部主题')

    await activateSection(page, '#p-theme')
    await page.select('#p-theme', 'underline')
    // ⚠️ v0.0.149：`#p-theme` 属于「基本设置」分区，而术语库控件在
    // 「AI 术语库」分区 ⇒ 必须先切过去，否则 `#p-terms-add` 是 0×0、
    // 点击落在空处（实测 glossaries 一直为空）。
    await page.evaluate(() => {
      document
        .querySelector<HTMLElement>('.settings-v2-nav-item[data-section-target="terms"]')
        ?.click()
    })
    await page.waitForFunction(() => !!document.getElementById('p-terms-enable'))
    // v0.0.149：术语库总开关按原版结构不再占页面行（原版该开关在
    // `terms.result-behavior` 段里，且本页无保存按钮）⇒ 用 DOM 事件驱动，
    // 不依赖可见性/可点击。
    await page.evaluate((__sel) => {
      const el = document.querySelector(__sel)
      {
        const input = el as HTMLInputElement
        input.checked = true
        input.dispatchEvent(new Event('change', { bubbles: true }))
      }
    }, '#p-terms-enable')
    // 2026-12-13：术语库改为「我的/内置库列表 + 编辑抽屉」（原版 `lLe()` 行）。
    // 「+ 新建术语库」打开抽屉 ⇒ 在抽屉里加词条并保存。
    await page.evaluate(
      (__sel) => ((el) => (el as HTMLElement).click())(document.querySelector(__sel)),
      '#p-terms-add',
    )
    await page.waitForFunction(() => !!document.getElementById('term-editor-add-term'))
    await page.evaluate(
      (__sel) => ((el) => (el as HTMLElement).click())(document.querySelector(__sel)),
      '#term-editor-add-term',
    )
    await page.waitForFunction(() => document.querySelectorAll('.term-row-input').length >= 2, {
      timeout: 5000,
      polling: 100,
    })
    await page.evaluate(() => {
      const inputs = [...document.querySelectorAll<HTMLInputElement>('.term-row-input')]
      inputs[0].value = 'Transformer'
      inputs[1].value = '变换器'
      // 提交行内编辑（保存按钮是 actionCell 第一个按钮）。
      document.querySelector<HTMLElement>('.term-row-actions button')?.click()
    })
    await page.waitForFunction(() => document.querySelectorAll('.term-row-input').length === 0, {
      timeout: 5000,
      polling: 100,
    })
    await page.evaluate(() => {
      const input = document.querySelector<HTMLInputElement>(
        '#term-editor-body .settings-v2-catalog-drawer-field input[type="text"]',
      )
      if (input) {
        input.value = '测试术语库'
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }
    })
    await page.evaluate(
      (__sel) => ((el) => (el as HTMLElement).click())(document.querySelector(__sel)),
      '#term-editor-save',
    )
    await page.evaluate((__sel) => {
      const el = document.querySelector(__sel)
      {
        const area = el as HTMLTextAreaElement
        area.value = 'en:zh-CN'
        area.dispatchEvent(new Event('change', { bubbles: true }))
      }
    }, '#p-pairs')
    // 等配置真的落库（`termLibraries` 里出现该词条），而不是等按钮回显。
    const saved = await page.evaluate(
      () =>
        new Promise<{ k: string; v: string }[]>((resolve) => {
          chrome.runtime.sendMessage({ type: 'config:get', payload: {} }, (response) => {
            const libraries = (response?.data?.value?.termLibraries ?? []) as {
              glossaries?: { k: string; v: string }[]
            }[]
            resolve(libraries.flatMap((library) => library.glossaries ?? []))
          })
        }),
    )
    assert.ok(
      saved.some((t) => t.k === 'Transformer' && t.v === '变换器'),
      `术语应已保存：${JSON.stringify(saved)}`,
    )

    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForFunction(
      () => (document.getElementById('p-theme') as HTMLSelectElement | null)?.value === 'underline',
      { timeout: 10_000 },
    )
    // 重新打开该术语库的编辑抽屉，确认词条持久化。
    await page.waitForFunction(
      () => document.querySelectorAll('#terms-mine-list .settings-v2-catalog-row').length > 0,
      { timeout: 10_000 },
    )
    await page.evaluate(() => {
      const rows = [...document.querySelectorAll('#terms-mine-list .settings-v2-catalog-row')]
      const row = rows.find(
        (item) => item.querySelector('strong')?.textContent?.trim() === '测试术语库',
      )
      row?.querySelector<HTMLElement>('.settings-v2-catalog-actions button')?.click()
    })
    await page.waitForFunction(
      () => {
        const body = document.getElementById('term-editor-body')
        return !!body && (body.textContent ?? '').includes('Transformer')
      },
      { timeout: 10_000, polling: 100 },
    )
    const termText = await page.evaluate(
      (__sel) => ((el) => el.textContent ?? '')(document.querySelector(__sel)),
      '#term-editor-body',
    )
    assert.match(termText, /Transformer/)
    assert.match(termText, /变换器/)
    const pairs = await page.evaluate(
      (__sel) => ((el) => (el as HTMLTextAreaElement).value)(document.querySelector(__sel)),
      '#p-pairs',
    )
    assert.equal(pairs, 'en:zh-CN')

    // rule:match 不再是空数组 stub：应返回内置规则总数。
    // 规则总数基线 = v1.36.5 出厂配置（814 条）。
    // ⚠️ v0.0.158：原版 v2「高级选项」段**没有**「查询当前页面命中的规则」行
    //（那是本项目自加的诊断工具）⇒ UI 已按「复刻原版」移除。
    // 消息本身保留（翻译规则页在用）⇒ 直接断言 `rule:match` 的返回。
    const ruleMatch = await page.evaluate(
      () =>
        new Promise<{ total: number }>((resolve) => {
          chrome.runtime.sendMessage({ type: 'rule:match', payload: { url: '' } }, (response) => {
            resolve((response?.data ?? { total: 0 }) as { total: number })
          })
        }),
    )
    assert.equal(ruleMatch.total, 814, `规则总数应为 814，实际：${ruleMatch.total}`)
    await page.close()
  })

  it('popup 按原版结构：主按钮 / [A] / 2 个功能按钮 / More 动作 / footer', async () => {
    const page = await openExtensionPage('popup.html', '#mt-translate-button')
    // 2026-11-14 按用户验收截图重做：主按钮 + 独立 [A] 模式按钮 +
    // 功能按钮只剩「鼠标悬停 / 划词翻译」（文档/文本翻译属 SPEC §3.2 排除）。
    // 2026-11-17 Popup 精修：删除「翻译正文/取消翻译/更多翻译服务」，
    // 「本站翻译」控件已删除（对齐原版）；新增纯展示品牌行（.brand-mark）。
    for (const id of [
      '#mt-translate-button',
      '#toggle-mode',
      '#hover-translate',
      '#selection-translate',
      '#to-page-end',
      '#ai-terms-setting',
      '#mt-open-options',
      '#open-more',
      '#ai-context',
      '#ai-context-info',
      '#accurate-preset-row',
      '#accurate-preset',
      '#popup-version',
      '.brand-mark',
    ]) {
      assert.equal((await page.$(id)) !== null, true, `应存在控件 ${id}`)
    }
    // 2026-12-19：站点精翻预设行在未命中 `accurateConfigs.matches` 时必须真正隐藏
    // （`.service-line { display:flex }` 会盖掉 UA `[hidden]{display:none}` ⇒ 需显式兜底），
    // 且按原版 `tpe()` 该行没有 `?` 图标。
    const accurateRow = await page.evaluate(
      (__sel) =>
        ((el) => ({
          hidden: (el as HTMLElement).hidden,
          display: getComputedStyle(el).display,
        }))(document.querySelector(__sel)),
      '#accurate-preset-row',
    )
    assert.equal(accurateRow.hidden, true, '未命中站点时精翻预设行应 hidden')
    assert.equal(accurateRow.display, 'none', '精翻预设行 hidden 时 computed display 必须是 none')
    assert.equal(await page.$('#accurate-preset-info'), null, '精翻预设行不应渲染 ? 图标')
    // 2026-12-19 用户截图（v0.0.481）：开启态轨道仍灰、行底色/文字色偏离原版、卡片底部直角。
    // 原版证据：
    //   - 开关 `:checked` → `--switch-checked-background-color: var(--primary)`（tailwind-compat.css:164）
    //   - 行底色 `--popup-trial-pro-background-color`（popup.css:7/35：亮 #f9fbfc / 暗 #222222）
    //   - 标签 `.text-label`（tailwind-compat.css:591/601：亮 #666 / 暗 #9ca3af）
    //   - 未命中预设时原版无该行节点，最后可见行命中 `:last-child` 的 10px 下圆角
    const readAiRowStyle = () =>
      page.evaluate(() => {
        const row = document.getElementById('ai-context-row') as HTMLElement
        const sw = document.getElementById('ai-context') as HTMLInputElement
        const label = row.querySelector('.popup-ai-context-label') as HTMLElement
        // 当前是扩展页（非可翻译页）⇒ 行处于禁用态；这里只验 CSS 视觉不验业务态。
        row.classList.remove('is-disabled')
        sw.disabled = false
        // 开关带 160ms 背景过渡 ⇒ 去掉过渡以读取终态。
        sw.style.transition = 'none'
        sw.checked = true
        const swStyle = getComputedStyle(sw)
        const rowStyle = getComputedStyle(row)
        const labelStyle = getComputedStyle(label)
        return {
          switchBg: swStyle.backgroundColor,
          switchBorder: swStyle.borderTopColor,
          switchWidth: swStyle.width,
          switchHeight: swStyle.height,
          rowBg: rowStyle.backgroundColor,
          rowBottomLeftRadius: rowStyle.borderBottomLeftRadius,
          rowBottomRightRadius: rowStyle.borderBottomRightRadius,
          labelColor: labelStyle.color,
        }
      })
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }])
    const lightStyle = await readAiRowStyle()
    assert.equal(lightStyle.switchBg, 'rgb(234, 76, 137)', '亮色开启态开关应为品牌色 #ea4c89')
    assert.equal(lightStyle.switchBorder, 'rgb(234, 76, 137)', '亮色开启态开关边框应为品牌色')
    assert.equal(lightStyle.switchWidth, '29.25px', '开关宽应来自 width:2.25em（13px 字号）')
    assert.equal(lightStyle.switchHeight, '16.25px', '开关高应来自 height:1.25em（13px 字号）')
    assert.equal(lightStyle.rowBg, 'rgb(249, 251, 252)', '亮色 AI 精翻行底色应为 #f9fbfc')
    assert.equal(lightStyle.labelColor, 'rgb(102, 102, 102)', '亮色标签文字色应为 #666')
    assert.equal(lightStyle.rowBottomLeftRadius, '10px', '预设行隐藏时最后可见行应有 10px 下圆角')
    assert.equal(lightStyle.rowBottomRightRadius, '10px', '预设行隐藏时最后可见行应有 10px 下圆角')
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }])
    const darkStyle = await readAiRowStyle()
    assert.equal(darkStyle.switchBg, 'rgb(226, 60, 124)', '暗色开启态开关应为品牌色 #e23c7c')
    assert.equal(darkStyle.switchBorder, 'rgb(226, 60, 124)', '暗色开启态开关边框应为品牌色')
    assert.equal(darkStyle.rowBg, 'rgb(34, 34, 34)', '暗色 AI 精翻行底色应为 #222222')
    assert.equal(darkStyle.labelColor, 'rgb(156, 163, 175)', '暗色标签文字色应为 #9ca3af')
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }])
    // 明确排除项不得出现在 UI 里（用户 2026-11-14 逐条点名 + 11-17 删除的冗余）
    for (const selector of [
      '#doc-translate',
      '#text-translate',
      '.popup-head',
      '.footer-privacy',
      '#restore',
      '#main-only',
      '#cancel',
      '#open-services',
      '#mode', // 译文偏好已移到设置页
    ]) {
      assert.equal((await page.$(selector)) === null, true, `不应出现 ${selector}`)
    }
    assert.equal(
      await page.evaluate(
        (__sel) => ((els) => els.length)(Array.from(document.querySelectorAll(__sel))),
        '.widget-item',
      ),
      2,
    )
    // 2026-11-24 修正陈旧断言：More 抽屉里有**两个**动作按钮 ——
    // 「立即翻译到页面底部」（原版 popup.js:94051-94054）与
    // 「AI 术语库设置」（原版 popup.js:94055-94059 → `oe()` popup.js:93753-93760）。
    // 「AI 术语库设置」是 v0.0.50~v0.0.52（commit d7a744e）按原版补上的，
    // 但这条断言还停在只有一个动作按钮的旧版本 ⇒ 一直失败（e2e 不在 `npm test` 里）。
    assert.equal(
      await page.evaluate(
        (__sel) => ((els) => els.length)(Array.from(document.querySelectorAll(__sel))),
        '.drawer-action',
      ),
      2,
    )
    // 版本号由 manifest 注入（patch 只递增最后一位，断言「vX.Y.Z」格式且非空，
    // 不硬编码具体值 —— 否则每次升版本都要改测试）。
    const version = await page.evaluate(
      (__sel) => ((el) => el.textContent ?? '')(document.querySelector(__sel)),
      '#popup-version',
    )
    assert.match(version, /^V\s?\d+\.\d+\.\d+$/, `popup 版本号应形如 V X.Y.Z：${version}`)
    // 2026-11-25（D-028）：源语言改为可搜索自定义下拉（不再是原生 <select>）⇒
    // 改读组件的列表钩子 `data-lang-items`（组件根节点自己就是 #source-lang-cell）。
    const sourceOptions = await page.evaluate(
      (__sel) =>
        ((el) => (JSON.parse(el.getAttribute('data-lang-items') ?? '[]') as unknown[]).length)(
          document.querySelector(__sel),
        ),
      '#source-lang-cell[data-lang-items]',
    )
    assert.ok(sourceOptions >= 10, '源语言下拉应完整')
    // 2026-12-13：footer 中栏不再有「已译 N 段」（原版 popup 无此状态），
    // 只保留版本号 + 右侧「更多功能」。
    //
    // ⚠️ 扩展页不是翻译目标：`resolveTab()` 过滤掉扩展页 ⇒ `currentTabId === null`，
    //   页面 gate 判为受限页 ⇒ 错误卡片 `#page-error` 可见（原版 `Wde`）。
    const versionText = await page.evaluate(
      (__sel) => ((el) => (el.textContent ?? '').trim())(document.querySelector(__sel)),
      '#popup-version',
    )
    assert.match(versionText, /\d+\.\d+\.\d+/, 'footer 应显示版本号')
    const compactGone = await page.$('#page-status-compact')
    assert.equal(compactGone, null, 'footer 不应再有 #page-status-compact')
    const errorText = await page.evaluate(
      (__sel) => ((el) => (el.textContent ?? '').trim())(document.querySelector(__sel)),
      '#page-error-text',
    )
    assert.match(errorText, /此页面为浏览器内置页面|built-in browser page/i)
    await page.close()
  })

  it('「更多功能」抽屉展开后所有元素完整可见（430px 高视口 · 2026-12-13）', async () => {
    const page = await openExtensionPage('popup.html', '#mt-translate-button')
    await page.setViewport({ width: 316, height: 430 })
    // 模拟真实网页：两条条件行可见（原版按 URL 可翻译性 / 页面语言决定显隐）。
    await page.evaluate(() => {
      document.getElementById('site-translate-setting')?.removeAttribute('hidden')
      document.getElementById('always-translate-lang-row')?.removeAttribute('hidden')
    })
    await page.click('#open-more')
    await page.waitForFunction(() => document.getElementById('more-drawer')?.hidden === false)
    const m = await page.evaluate(() => {
      const drawer = document.getElementById('more-drawer') as HTMLElement
      const body = drawer.querySelector('.drawer-body') as HTMLElement
      const ai = document.getElementById('ai-terms-setting')!.getBoundingClientRect()
      return {
        overflow: body.scrollHeight - body.clientHeight,
        aiBottom: ai.bottom,
        drawerBottom: drawer.getBoundingClientRect().bottom,
      }
    })
    // 裁切态的特征：内容比抽屉可视区高，最后一个动作按钮落在抽屉底部之外。
    assert.ok(m.overflow <= 1, `抽屉内容不应溢出可视区：${m.overflow}px`)
    assert.ok(m.aiBottom <= m.drawerBottom + 1, 'AI 术语库设置按钮必须完整落在抽屉内')
    await page.close()
  })
})
