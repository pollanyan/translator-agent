/**
 * 设置页「禁用的网站 / 总是翻译的网站 / 从不翻译的网站」三块网址列表编辑器。
 *
 * 原版证据（`recovery-v1.34.4-unpack/wakaru-unpack/options/entry.js`）：
 *
 * - 面板结构 `BNe()`（:37083-37113）= `<details class="general-advanced-settings border-none">`
 *   + `<summary class="general-advanced-settings-summary">{t("moreAdvancedSettings")}</summary>`，
 *   面板内依次 5 个列表块：
 *   `FNe()` 禁用的网站（:37121）、`UNe()` 总是翻译的网站（:37171）、
 *   `jNe()` 从不翻译的网站（:37263）、`ONe()` 总是翻译的语言（:37067）、
 *   `NNe()` 永不翻译的语言（:37051）。
 * - 网址块组件 `pu()`（:33362-33470）：`div.nav`（`Ze` 标题 + 描述 +
 *   「添加」按钮）+ `div.url-list`；已选项是 `Coe()`（:33450 附近）的
 *   `div.url-list-item`（网址文本 + 编辑 / 删除）。
 * - 标题与描述文案键：`disabledSites` / `disabledSitesDescription`
 *   （:37162-37163）、`always sites` / `always translate the following sites`
 *   （:37254-37255）、`never sites` / `never translate the following sites`
 *   （:37323-37324）。
 * - 写入语义：
 *   - 禁用的网站 `FNe()`（:37121-37165）⇒ 写 `userBlockUrls`；
 *   - 总是翻译的网站 `UNe()`（:37171-37250）⇒ 写 `translationUrlPattern.matches`
 *     （同时把命中同一条的 `excludeMatches` 项剔除，`br()` / `Wn()`）；
 *   - 从不翻译的网站 `jNe()`（:37263-37331）⇒ 写 `translationUrlPattern.excludeMatches`。
 *
 * ⚠️ 组件形态比原版简化：原版用弹窗（`ao()`）输入网址，我们用**行内输入框**
 * （功能等价，样式是 D-028 系列的 UI 差异，已登记）。
 */

export interface UrlListEditorOptions {
  /** 已选网址的容器。 */
  list: HTMLElement
  /** 输入框。 */
  input: HTMLInputElement
  /** 「添加」按钮。 */
  addButton: HTMLButtonElement
  /** 删除按钮的 aria-label 文案。 */
  closeLabel: string
  /** 值变化（增删后即落盘）。 */
  onChange: (urls: string[]) => void
}

export interface UrlListEditor {
  /** 回填当前值（从配置读到的）。 */
  setValue: (urls: readonly string[]) => void
  /** 当前值。 */
  getValue: () => string[]
}

export function createUrlListEditor(options: UrlListEditorOptions): UrlListEditor {
  let value: string[] = []

  const render = (): void => {
    options.list.textContent = ''
    for (const url of value) {
      const item = document.createElement('div')
      item.className = 'lang-card'
      const label = document.createElement('span')
      label.className = 'lang-card-label'
      label.textContent = url
      const close = document.createElement('button')
      close.type = 'button'
      close.className = 'lang-card-close'
      close.setAttribute('aria-label', options.closeLabel)
      close.textContent = '×'
      close.addEventListener('click', () => {
        value = value.filter((item2) => item2 !== url)
        render()
        options.onChange([...value])
      })
      item.append(label, close)
      options.list.append(item)
    }
  }

  const add = (): void => {
    const raw = options.input.value.trim()
    if (!raw) return
    if (!value.includes(raw)) {
      value = [...value, raw]
      render()
      options.onChange([...value])
    }
    options.input.value = ''
  }

  options.addButton.addEventListener('click', (event) => {
    event.preventDefault()
    add()
  })
  options.input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      add()
    }
  })

  return {
    setValue: (urls: readonly string[]) => {
      value = [...urls]
      render()
    },
    getValue: () => [...value],
  }
}
