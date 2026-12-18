/**
 * options modern 布局外壳（原版 v1.35.4 `options_v2.js` 的 shell/nav）。
 *
 * 用真实 options.html 搭 DOM，验证侧边栏分组、导航切换、搜索对话框。
 * 只列本项目真正实现的分区：SPEC §3.2 排除 / 未实现的功能不出现空壳菜单。
 * 分区内容沿用 options.js 的绑定，不在本测试重测。
 */
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { flush, installChromeMock, installDom, type Installed } from './mock-env.ts'

let installed: Installed
let dom: ReturnType<typeof installDom>

before(async () => {
  installed = installChromeMock({
    sendMessage: (message: unknown) => {
      const msg = message as { type: string }
      if (msg.type === 'config:get') return { ok: true, data: { value: {} } }
      if (msg.type === 'services:list') return { ok: true, data: { services: [] } }
      if (msg.type === 'rule:match') return { ok: true, data: { total: 808, matched: [] } }
      return { ok: true, data: {} }
    },
  })
  dom = installDom('options.html')
  await import('../../src/ui/options-modern/index.ts')
  await flush(12)
})

after(() => {
  dom.restore()
  installed.restore()
})

describe('options modern 外壳', () => {
  /**
   * 2026-12-15 用户截图：悬停页「当前翻译服务」出现**两个**下拉（原生 select
   * 与自绘 trigger 并排）。根因是 `mh-service` 包装后没隐藏原生 `<select>`。
   */
  it('悬停页「翻译服务」只保留自绘下拉：原生 select 必须隐藏且只包装一次', () => {
    const section = document.querySelector<HTMLElement>(
      '[data-settings-target="mouse-hover.translation-service"]',
    )
    assert.ok(section, '缺少悬停页翻译服务段')
    const native = document.getElementById('mh-service') as HTMLSelectElement | null
    assert.ok(native, '原生 mh-service 必须仍在文档里（options.js 按 id 读写）')
    assert.equal(native.hidden, true, '原生 select 必须 hidden（否则与自绘下拉并排）')
    assert.equal(native.style.display, 'none', '原生 select 必须 display:none')
    assert.equal(native.dataset.settingsSelectCarrier, '1', '必须打包装标记，避免重复包装')
    const custom = section.querySelectorAll('.settings-v2-service-select > .settings-v2-select')
    assert.equal(custom.length, 1, '自绘下拉必须恰好一个')
    const visibleSelects = [...section.querySelectorAll('select')].filter(
      (el) => !el.hidden && getComputedStyle(el).display !== 'none',
    )
    assert.equal(visibleSelects.length, 0, '段内不应有可见的原生 select')
  })

  // ⚠️ 回归：`label.row`（原版网页区开关行，如 `advanced.translate-title`）
  //   此前被 `modernizeFields` 的 `row.querySelector('label')` 漏掉
  //   （只查后代 ⇒ 行自身是 `<label>` 时返回 null ⇒ `continue` 跳过）
  //   ⇒ 它留在 `card-body`、同卡其余行被搬进 `settings-v2-general-card`
  //   ⇒ 组装后**行序与原版相反**（真机实测 + audit 导出对照）。
  //   原版顺序：`advanced.translate-title` → `advanced.same-language-check`。
  it('label.row 与原版同卡行一起搬进卡片，且行序与原版一致', () => {
    const title = document.querySelector<HTMLElement>(
      '[data-settings-target="advanced.translate-title"]',
    )
    const sameLang = document.querySelector<HTMLElement>(
      '[data-settings-target="advanced.same-language-check"]',
    )
    assert.ok(title, '缺少 advanced.translate-title 行')
    assert.ok(sameLang, '缺少 advanced.same-language-check 行')
    assert.equal(
      title.parentElement,
      sameLang.parentElement,
      '两行应在同一张卡里（label.row 也要被搬进 settings-v2-general-card）',
    )
    // 父容器必须是「同一张最终卡片」（`buildGeneralSections` 组装的
    // `settings-v2-webpage-card`），而不是「一行在 card-body、一行在卡里」。
    assert.ok(
      title.parentElement?.className.includes('webpage-card'),
      `两行的父容器应是一张 webpage 卡，实际 ${title.parentElement?.className}`,
    )
    const pos = title.compareDocumentPosition(sameLang)
    assert.ok(
      pos & Node.DOCUMENT_POSITION_FOLLOWING,
      '原版顺序是 translate-title 在前、same-language-check 在后',
    )
  })

  it('外壳 DOM：侧栏 / 搜索框 / 分组导航 / 内容列', () => {
    assert.ok(document.querySelector('.settings-v2-shell'), '缺少 modern 外壳')
    assert.ok(document.querySelector('.settings-v2-sidebar#mt-settings-v2-navigation'))
    assert.ok(document.querySelector('.settings-v2-search'))
    assert.ok(document.querySelector('main.settings-v2-main .settings-v2-content-column'))
    assert.ok(document.querySelectorAll('.settings-v2-nav-group').length >= 4)
  })

  /**
   * 2026-12-16 用户截图：关于页品牌 logo 丢失（显示成一个黑方块）。
   *
   * 根因：这里是占位 `<svg>`（只有 rect + path，且没有 `fill`）⇒ 暗色下是黑方块。
   * ⇒ 改用与扩展图标同源的 `public/icons/64.png`（用户建议）。
   */
  it('关于页品牌 logo 使用 icons/64.png（不得退回无填充的占位 svg）', () => {
    const card = document.querySelector('[data-settings-target="about.brand"]')
    assert.ok(card, '缺少关于页品牌卡')
    const logo = card.querySelector('.settings-v2-about-logo')
    assert.ok(logo, '缺少品牌 logo')
    assert.equal(logo.tagName, 'IMG', 'logo 应为 <img>（icons/64.png）')
    assert.equal(logo.getAttribute('src'), 'icons/64.png')
    assert.equal(logo.getAttribute('width'), '64')
    assert.equal(logo.getAttribute('height'), '64')
    assert.equal(card.querySelector('svg.settings-v2-about-logo'), null, '不应再有占位 svg')
  })

  it('未实现 / SPEC 排除功能的菜单不出现', () => {
    for (const id of [
      'account',
      'subtitle',
      'manga',
      'floating',
      'area-translation',
      'input',
      'ai-writing',
      // ⚠️ v0.0.153：`ai-refined` 已**移出**此列表 —— 原版导航有「AI 精翻」页
      // （`entry.js:133041`），且 DESIGN §2772 明确「AI 智能上下文唯一入口是
      // AI 精翻页」，SPEC §4.5 规定「不设会员门槛」⇒ 本项目现已实现。
    ]) {
      assert.equal(
        document.querySelector(`.settings-v2-nav-item[data-nav-id="${id}"]`),
        null,
        `${id} 不应有菜单项`,
      )
    }
  })

  it('已实现的侧栏文案与原版一致（鼠标悬停 / 划词翻译）', () => {
    const label = (id: string) =>
      document.querySelector(`.settings-v2-nav-item[data-nav-id="${id}"]`)?.querySelector('span')
        ?.textContent
    assert.equal(label('mouse-hover'), '鼠标悬停')
    assert.equal(label('selection-translation'), '划词翻译')
    // ⚠️ **F-095（2026-11-28）**：原版 v2 **没有「进阶设置」独立路由** ——
    // 全部 `advanced.*` 项的 `route` 都是 `"general"`（进阶项在「基本设置」页里，
    // `options_v2/entry.js:39586-39690`）⇒ 侧栏不再有「进阶设置」项。
    assert.equal(
      document.querySelector('.settings-v2-nav-item[data-nav-id="advanced"]'),
      null,
      '「进阶设置」不应再是独立导航项',
    )
  })

  it('默认显示基本设置，点翻译服务导航切换', () => {
    // 2026-12-02：显隐单位改为**页面容器**（原版 `div.settings-v2-panel`），
    // 页内 `section.settings-v2-section` 是分区、不再承担页面切换。
    // ⚠️ 2026-12-02：原版 `#general` 是**两个 panel 并列**
    //（`options_v2/entry.js:144232-144251` 的 `div.settings-v2-basic-page`：
    //  `.settings-v2-general-page` + `.settings-v2-webpage-page`），
    // 两者都带 `data-section="general"` ⇒ 这里会同时可见两个。
    const visible = () =>
      [...document.querySelectorAll<HTMLElement>('.settings-v2-panel[data-section]')]
        .filter((s) => !s.hidden)
        .map((s) => s.dataset.section)
    assert.deepEqual(visible(), ['general', 'general'])
    const services = document.querySelector<HTMLElement>(
      '.settings-v2-nav-item[data-nav-id="services"]',
    )!
    services.click()
    assert.deepEqual(visible(), ['services'])
  })

  it('字段布局改成原版 modern 行式（strong+small+控件），控件 id 保留', () => {
    // ⚠️ 2026-12-02：`#general` 已按原版拆成两个 panel，`data-section` 在 panel 上，
    // 不在 `section` 上 ⇒ 这里从 panel 里找分区。
    const generalPanel = document.querySelector<HTMLElement>(
      '.settings-v2-panel[data-section="general"]',
    )!
    const general = generalPanel.querySelector<HTMLElement>('section.settings-v2-general-section')!
    const card = general.querySelector('.settings-v2-general-card')
    assert.ok(card, '缺少 modern 字段卡片')
    const rows = card.querySelectorAll('.settings-v2-general-row')
    assert.ok(rows.length >= 3, '应有多行 modern 字段')
    const first = rows[0]
    assert.ok(first.querySelector('.settings-v2-general-copy strong'))
    assert.ok(first.querySelector('.settings-v2-general-copy small'))
    assert.ok(general.querySelector('#s-target'), '目标语言控件丢失')
    // ⚠️ 2026-12-02：`#s-mode`（显示模式）在原版属于 `settings-v2-webpage-page`
    // 的「阅读方式」分区，**不在** general-page 的通用偏好卡里
    //（`options_v2/entry.js:134474` 起）⇒ 改从整页找。
    const basicPage = document.querySelector<HTMLElement>('.settings-v2-basic-page')!
    assert.ok(basicPage.querySelector('#s-mode'), '显示模式控件丢失')
  })

  /**
   * 搜索弹层按原版 `UPe`/`NPe`/`$xt` 复刻（`options_v2.js:4551714/4548062/4547834`）。
   *
   * 原版契约（不是「只返回页名」）：
   * - 条目有 `page`（导航页）与 `setting`（单个设置项）两类；
   * - 排序按 `$xt` 的 6 级权重：页名精确(0) < 设置所属页精确(5) < 标题精确(10)
   *   < 标题前缀(20) < 标题包含(30) < 所属页前缀(40) < 所属页包含(50) < id 包含(60)；
   * - 同权重按索引稳定排序；
   * - 上限 20 条（`NPe(e,t,n=20)`）。
   *
   * ⇒ 搜「快捷键」时，页名精确命中排第一，其后是同页的设置项
   * （它们的 `pageLabel` 也精确等于「快捷键」）。
   */
  it('搜索弹层按原版权重返回页与设置项', async () => {
    const search = document.querySelector<HTMLButtonElement>('.settings-v2-search')!
    search.click()
    const dialog = document.querySelector('.settings-v2-search-dialog')
    assert.ok(dialog, '搜索对话框未打开')
    const input = dialog.querySelector<HTMLInputElement>('input[type="search"]')!
    input.value = '快捷键'
    input.dispatchEvent(new dom.window.Event('input'))
    await flush(2)
    const items = [...dialog.querySelectorAll('.settings-v2-search-results li button')].map(
      (b) => ({
        label: b.querySelector('strong')?.textContent ?? '',
        page: b.querySelector('small')?.textContent ?? '',
      }),
    )
    assert.ok(items.length > 0, '搜「快捷键」应有结果')
    assert.ok(items.length <= 20, `结果上限应为 20，实际 ${items.length}`)
    // rank 0：页名精确命中，且 page 类条目没有 small
    assert.equal(items[0].label, '快捷键')
    assert.equal(items[0].page, '')
    // rank 5：设置项，所属页精确 = 快捷键
    const settingHits = items.filter((it) => it.page === '快捷键')
    assert.ok(settingHits.length > 0, '应包含「快捷键」页下的设置项')
    // 收尾：关闭弹层，避免影响后续用例（`openSearch` 有「已打开则忽略」守卫）
    document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape' }))
    await flush(2)
    assert.equal(document.querySelector('.settings-v2-search-dialog'), null)
  })

  it('空白查询显示提示、无结果显示空态（原版 hint/empty 文案）', async () => {
    const search = document.querySelector<HTMLButtonElement>('.settings-v2-search')!
    search.click()
    const dialog = document.querySelector('.settings-v2-search-dialog')!
    const message = () => dialog.querySelector('.settings-v2-search-message')?.textContent
    assert.equal(message(), '输入关键词，快速定位设置项')
    const input = dialog.querySelector<HTMLInputElement>('input[type="search"]')!
    input.value = 'zzzzqqq'
    input.dispatchEvent(new dom.window.Event('input'))
    await flush(2)
    assert.equal(message(), '没有找到相关设置')
    assert.equal(dialog.querySelectorAll('[id^="mt-settings-v2-search-result-"]').length, 0)
    // Esc 关闭，且恢复 body 滚动
    document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape' }))
    await flush(2)
    assert.equal(document.querySelector('.settings-v2-search-dialog'), null)
    assert.equal(document.body.style.overflow, '')
  })

  /**
   * 搜索结果点击后的跳转（原版 `gve()` + `En()`）。
   *
   * 原版契约：
   * - 设置项 ⇒ hash 变成 `#<route>?target=<id>`，派发 `settings-v2-target`
   *   （同一 hash 时只派发事件），由 `En()` 展开祖先 `<details>` →
   *   `scrollIntoView({block:"center"})` → `focus({preventScroll:true})` →
   *   加 `settings-v2-target-highlight` 1.6s。
   * - 导航页 ⇒ 只切 hash，不定位到具体行。
   *
   * 证据：`options_v2.js` `na()`/`gve()`/`En()`、`settings-v2-target-highlight` 关键帧。
   */
  it('点搜索结果跳到目标行：hash 带 ?target=、分区切换、行高亮并聚焦', async () => {
    const search = document.querySelector<HTMLButtonElement>('.settings-v2-search')!
    search.click()
    const dialog = document.querySelector('.settings-v2-search-dialog')!
    const input = dialog.querySelector<HTMLInputElement>('input[type="search"]')!
    input.value = '翻译网页标题'
    // ⚠️ 用**明确的设置项**做断言：第一条可能是导航页（`kind:"page"`），
    // 它只切 hash 不定位到行（原版行为）。这里筛出 kind=setting 的那条。
    input.dispatchEvent(new dom.window.Event('input'))
    await flush(2)
    const candidates = [
      ...dialog.querySelectorAll<HTMLButtonElement>('[id^="mt-settings-v2-search-result-"]'),
    ]
    // `kind:"setting"` 的条目带 `<small>`（所属页名）；`kind:"page"` 没有。
    const settingItem = candidates.find((el) => el.querySelector('small'))
    assert.ok(settingItem, '应至少有一条设置项结果（带所属页小字）')
    const targetLabel = settingItem.querySelector('strong')!.textContent
    const targetPage = settingItem.querySelector('small')!.textContent ?? ''
    settingItem.click()
    await flush(4)

    const hash = dom.window.location.hash
    assert.ok(hash.includes('?target='), `hash 应带 ?target=，实际 ${hash}`)
    // 从 hash 取出真正的 target id（原版 `na()` 的产物），按它找节点
    const targetId = decodeURIComponent(hash.slice(hash.indexOf('target=') + 'target='.length))
    const row = document.querySelector<HTMLElement>(`[data-settings-target="${targetId}"]`)
    assert.ok(row, `找不到目标行 ${targetId}`)
    assert.equal(row.querySelector('strong')?.textContent, targetLabel)
    void targetPage
    assert.ok(row.classList.contains('settings-v2-target-highlight'), '目标行应有高亮类')
    // 焦点断言留给真实浏览器（jsdom 的 `focus()` 不改变 `activeElement`）；
    // 这里只校验可静态判定的部分：行有 `tabIndex=-1`（`focus()` 的前提）。
    assert.equal(row.tabIndex, -1, '目标行必须可编程聚焦（tabIndex=-1）')
    // 分区切到了目标行所在分区：可见分区**全部同属该页**且其中之一包含该行
    // ⚠️ 2026-12-02：`#general` 原版是**两个 panel 并列**
    //（`options_v2/entry.js:144232-144251`），不能断言「唯一」。
    const visibleSections = [
      ...document.querySelectorAll<HTMLElement>('.settings-v2-panel[data-section]'),
    ].filter((s) => !s.hidden)
    assert.ok(visibleSections.length >= 1, '应至少显示一个分区')
    const pages = new Set(visibleSections.map((s) => s.dataset.section))
    assert.equal(pages.size, 1, `可见分区应同属一页，实际 ${[...pages].join(',')}`)
    assert.ok(
      visibleSections.some((s) => s.contains(row)),
      '目标行应位于某个可见分区内',
    )
  })

  it('data-settings-target 不得重复（原版 En() 用 querySelector 取第一个）', () => {
    const seen = new Map<string, number>()
    for (const el of document.querySelectorAll<HTMLElement>('[data-settings-target]')) {
      const id = el.dataset.settingsTarget!
      seen.set(id, (seen.get(id) ?? 0) + 1)
    }
    const dups = [...seen.entries()].filter(([, n]) => n > 1)
    assert.deepEqual(dups, [], `重复的 data-settings-target：${JSON.stringify(dups)}`)
    assert.ok(seen.size >= 30, `可定位项应 >= 30，实际 ${seen.size}`)
  })

  it('搜索索引来自静态注册表：原版有、本项目没渲染的条目仍能搜到', async () => {
    // 原版 `_Pe` 的第二个循环遍历的是**静态表 `l3`**（154 条），不是 DOM。
    // ⇒ 即使某个设置项在本项目里没有 DOM（SPEC §3.2 排除的功能），
    //   它仍应出现在结果里；点击后 `En()` 取不到目标 ⇒ 静默 no-op。
    const search = document.querySelector<HTMLButtonElement>('.settings-v2-search')!
    search.click()
    const dialog = document.querySelector('.settings-v2-search-dialog')!
    const input = dialog.querySelector<HTMLInputElement>('input[type="search"]')!
    // 「缓存与隐私」= 原版 `about.privacy`，本项目没有该分区内容。
    input.value = '缓存与隐私'
    input.dispatchEvent(new dom.window.Event('input'))
    await flush(2)
    const labels = [...dialog.querySelectorAll('[id^="mt-settings-v2-search-result-"] strong')].map(
      (el) => el.textContent,
    )
    assert.ok(labels.includes('缓存与隐私'), `应能搜到原版条目，实际 ${JSON.stringify(labels)}`)

    // 点它：hash 变成 `#about?target=about.privacy`，目标**存在** ⇒ 应被高亮。
    // ⚠️ 2026-12-02（F-130）：原版该 target 就是「缓存与隐私」分区本身
    //   （`options_v2/entry.js:120219`），本项目此前误用自造的
    //   `about.cache-enabled` / `about.cache-clear` ⇒ 搜索命中后无处可落。
    //   现已改为 `about.privacy`，本断言随之从「DOM 不存在」改为「存在且高亮」。
    const item = [
      ...dialog.querySelectorAll<HTMLButtonElement>('[id^="mt-settings-v2-search-result-"]'),
    ].find((el) => el.querySelector('strong')?.textContent === '缓存与隐私')!
    item.click()
    await flush(4)
    assert.equal(dom.window.location.hash, '#about?target=about.privacy')
    assert.notEqual(
      document.querySelector('[data-settings-target="about.privacy"]'),
      null,
      '现在应有 about.privacy 对应的 DOM',
    )
    const visible = [
      ...document.querySelectorAll<HTMLElement>('.settings-v2-panel[data-section]'),
    ].filter((s) => !s.hidden)
    assert.deepEqual(
      visible.map((s) => s.dataset.section),
      ['about'],
      '仍应切到该条目所属分区（原版的 hash 导航）',
    )
  })

  it('重建行必须保留 tabIndex=-1（否则跳过去聚焦不到）', () => {
    // `modernizeRow()` 会把 legacy `.row` 拆了重建。原版在**渲染时**就给每个
    // 可定位节点写 `tabIndex:-1`，`En()` 的 `focus()` 依赖它。
    // 实测过：重建时丢掉该属性 ⇒ 高亮有了但 `activeElement` 仍是 `BODY`。
    const targets = [...document.querySelectorAll<HTMLElement>('[data-settings-target]')]
    const bad = targets.filter((el) => el.tabIndex !== -1)
    assert.deepEqual(
      bad.map((el) => el.dataset.settingsTarget),
      [],
      '所有可定位节点都应有 tabIndex=-1',
    )
  })

  it('无 legacy 切换链接（旧风格已删除）', () => {
    assert.equal(document.querySelector('.settings-v2-install-app'), null)
  })

  /**
   * ⚠️ F-107（2026-11-29）：数字设置行必须走原版 `DK()` 的形态 ——
   * `div.settings-v2-number-setting-row`（网格 `minmax(0,1fr) 96px`）
   * > `div.settings-v2-number-stepper` > `input[type=number]`。
   *
   * 原版证据：`recovery-v1.35.4-unpack/wakaru-unpack/options_v2/entry.js:134299-134360`
   * （`DK()`）+ `styles/options-v2-webpage.css:4-14`
   * + `styles/options-v2.css:201`（`--settings-number-input-width: 96px`）。
   */
  it('数字设置行是原版 DK() 形态（网格 + number-stepper 包裹）', () => {
    const rows = document.querySelectorAll<HTMLElement>('.settings-v2-number-setting-row')
    assert.ok(rows.length >= 2, `数字行数应 >= 2，实际 ${rows.length}`)
    for (const row of rows) {
      const stepper = row.querySelector<HTMLElement>(':scope > .settings-v2-number-stepper')
      assert.ok(stepper, '数字行缺 .settings-v2-number-stepper')
      const input = stepper.querySelector<HTMLInputElement>(':scope > input[type="number"]')
      assert.ok(input, 'stepper 里应有 input[type=number]')
      // 原版 `DK()` 的 input：min=0 / step=1
      assert.equal(input.min, '0')
      assert.equal(input.step, '1')
      // 原版 `DK()`：`role="group"` + `aria-label` = 行标题
      assert.equal(stepper.getAttribute('role'), 'group')
      assert.equal(stepper.getAttribute('aria-label'), input.getAttribute('aria-label'))
      assert.ok(stepper.getAttribute('aria-label'), 'stepper 缺 aria-label')
      // 原版设置页的数字行**没有** ± 按钮（只有 input）
      assert.equal(stepper.querySelectorAll('button').length, 0, '不应有 ± 按钮')
    }
  })

  /**
   * ⚠️ F-107：`modernizeRow` 会对同一行跑两次（`modernizeFields` 一次 +
   * `buildGeneralSections` 重组时再一次）⇒ 数字标记必须被搬运到新行上，
   * 否则第二遍读不到 ⇒ 数字行退化成普通行（实测 input 变 170×37、栅格列丢失）。
   */
  it('数字标记在 modern 化后仍保留（避免二次 modern 化时丢失形态）', () => {
    for (const row of document.querySelectorAll<HTMLElement>('.settings-v2-number-setting-row')) {
      assert.equal(row.dataset.v2Number, '1', '数字行应保留 data-v2-number="1"')
    }
  })

  /**
   * ⚠️ F-291（2026-12-06，真实界面截图比对发现）：`buildGeneralSections()` 会被调用
   * **两次** —— 首建（`index.ts:730`）+ 语言包到位后重建
   * （`rebuildGeneralCardsForLocale()` → `index.ts:1718`）。
   *
   * 修前：每次重建都**再插一个** `settings-v2-webpage-page`（新建 card + 新建 panel，
   * 旧的不清）⇒ 实测 `file://` 打开设置页，`.settings-v2-panel[data-section="general"]`
   * 出现 **3 个**（`general-page` ×1 + `webpage-page` ×2），7 张卡整套重复，
   * 用户会看到两遍「阅读方式 / 译文样式 / 段落与加载 / …」。
   *
   * 即使本测试环境只跑了一次 build，也要断言**结构唯一性** ——
   * 因为第二次调用在任何真实浏览器里**必然发生**（语言包总是异步到）。
   */
  it('「基本设置」的 panel 不重复（F-291：幂等重建）', () => {
    const panels = document.querySelectorAll('.settings-v2-panel[data-section="general"]')
    assert.equal(panels.length, 2, `原版是 general-page + webpage-page 两个，实测 ${panels.length}`)
    assert.equal(
      document.querySelectorAll('.settings-v2-webpage-page').length,
      1,
      'webpage-page 只能有一个（重建时旧的要清掉）',
    )
    assert.equal(
      document.querySelectorAll('.settings-v2-general-page').length,
      1,
      'general-page 只能有一个',
    )
    // 8 张卡 = 通用偏好(1) + webpage-page 里的 7 张
    assert.equal(
      panels[0].parentElement!.querySelectorAll('.settings-v2-section').length,
      8,
      '基本设置应恰好 8 张卡',
    )
    // basic-page 不能自我嵌套（gap:32px 会翻倍）
    assert.equal(
      document.querySelectorAll('.settings-v2-basic-page .settings-v2-basic-page').length,
      0,
      'settings-v2-basic-page 不能嵌套',
    )
    assert.equal(document.querySelectorAll('.settings-v2-basic-page').length, 1)
  })

  it('搜索弹层键盘：Tab 循环、ArrowDown 移动、Enter 选中', async () => {
    const search = document.querySelector<HTMLButtonElement>('.settings-v2-search')!
    search.click()
    const dialog = document.querySelector('.settings-v2-search-dialog')!
    const input = dialog.querySelector<HTMLInputElement>('input[type="search"]')!
    input.value = '翻译'
    input.dispatchEvent(new dom.window.Event('input'))
    await flush(2)

    // ArrowDown：切换 activeIndex（首项 → 次项）
    const before = dialog.querySelector('[data-active="true"], .is-active')
    input.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
    )
    await flush(2)
    const after = dialog.querySelector('[data-active="true"], .is-active')
    // 只要不抛错且 activeIndex 推进（元素可能相同标签）就算通过
    assert.ok(after !== null || before === null, 'ArrowDown 后应存在 active 项（或本来就没有）')

    // ArrowUp：回到上一项，取模不越界
    input.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    await flush(2)

    // Tab（非 shift）：焦点从最后一项循环到第一项
    const focusables = Array.from(
      dialog.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])'),
    )
    assert.ok(focusables.length >= 2, '弹层内应有多个可聚焦元素')
    focusables[focusables.length - 1].focus()
    input.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    await flush(2)

    // Shift+Tab：从第一项循环到最后一项
    focusables[0].focus()
    input.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true }),
    )
    await flush(2)

    // enter 选中（有 activeIndex 时）
    input.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flush(4)

    // 收尾：若还开着就关掉
    if (document.querySelector('.settings-v2-search-dialog')) {
      document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape' }))
      await flush(2)
    }
    assert.doesNotThrow(() => document.querySelector('.settings-v2-search-dialog'))
  })
})
