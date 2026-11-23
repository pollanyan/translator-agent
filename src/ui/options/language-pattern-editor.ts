/**
 * 设置页「总是翻译的语言 / 永不翻译的语言」两块编辑器。
 *
 * 原版证据（`recovery-v1.34.4-unpack/wakaru-unpack/options/entry.js`）：
 *
 * - `BNe()`（:37083）= `<details class="general-advanced-settings border-none">`
 *   + `<summary class="general-advanced-settings-summary">{t("moreAdvancedSettings")}</summary>`，
 *   面板内依次 5 个列表块：禁用的网站 / 总是翻译的网站 / 从不翻译的网站（网址类）
 *   + **总是翻译的语言 / 永不翻译的语言**（语言类）。
 * - `N4()`（:33060-33112）= 语言块组件：标题 + 描述 + 「编辑」下拉（`Soe`）
 *   + `div.langs-list`；每个已选语言是 `div.lang-card`（`Ht(code, interfaceLanguage)`
 *   显示名 + `a.close` 关闭按钮，`aria-label={t("close")}`，点击 `onChange(false, code)`）。
 * - 候选语言 = `languages.concat("<all>")` ⇒ **含 `<all>`**（`<all>` 不在标准码表里，
 *   但 6 套语言名表都有：`Xj["<all>"]="All Languages"`、`T1["<all>"]="所有语言"` …）。
 * - 写入语义 `Aae()`（:37332-37366）：
 *   - chip 的 ✕（`which` 为空）⇒ **两个列表都删**；
 *   - `which='matches'` ⇒ 加 `matches`(`br`) + 从 `excludeMatches`(`Wn`) 删；
 *   - `which='excludeMatches'` ⇒ 加 `excludeMatches` + 从 `matches` 删。
 *
 * ⚠️ 我们只做**语言类**两块；网址类三块由 popup 抽屉「当前网站翻译设置」承载
 * （hostname 级站点偏好，ALIGNMENT F-064 已登记载体差异）。
 */

import {
  ALL_LANGUAGES_CODE,
  LANGUAGES,
  languageLabel,
  orderLanguages,
} from '../../shared/languages.ts'

/** 原版 `translationLanguagePattern` 的两个列表（`matches` / `excludeMatches`）。 */
export interface LanguagePattern {
  matches: string[]
  excludeMatches: string[]
}

/** 候选语言 = 标准码表 128 项 + `<all>`（原版 `N4()`：`languages.concat("<all>")`）。 */
function candidateCodes(): string[] {
  return [...LANGUAGES.map((entry) => entry.code), ALL_LANGUAGES_CODE]
}

export interface LanguagePatternEditorOptions {
  /** 「总是翻译的语言」块的已选列表容器。 */
  matchesList: HTMLElement
  /** 「永不翻译的语言」块的已选列表容器。 */
  excludeList: HTMLElement
  /** 两块的「编辑」按钮。 */
  matchesButton: HTMLButtonElement
  excludeButton: HTMLButtonElement
  /** 界面语言（决定标签用哪套本地化名）。 */
  interfaceLanguage: () => string
  /** 关闭按钮的 aria-label 文案。 */
  closeLabel: string
  /** 搜索框占位文案。 */
  searchPlaceholder: string
  /** 值变化（增删后即落盘）。 */
  onChange: (pattern: LanguagePattern) => void
}

export interface LanguagePatternEditor {
  /** 回填当前值（从配置读到的）。 */
  setValue: (pattern: LanguagePattern) => void
  /** 当前值。 */
  getValue: () => LanguagePattern
}

export function createLanguagePatternEditor(
  options: LanguagePatternEditorOptions,
): LanguagePatternEditor {
  let value: LanguagePattern = { matches: [], excludeMatches: [] }
  let pickerTarget: 'matches' | 'excludeMatches' | null = null

  const codes = candidateCodes()

  // —— 已选语言卡片（`div.lang-card`）——
  function renderList(list: HTMLElement, items: readonly string[]): void {
    list.textContent = ''
    const uiLanguage = options.interfaceLanguage()
    for (const code of items) {
      const card = document.createElement('div')
      card.className = 'lang-card'
      const label = document.createElement('span')
      label.className = 'lang-card-label'
      label.textContent = languageLabel(code, uiLanguage)
      card.appendChild(label)
      const close = document.createElement('button')
      close.type = 'button'
      close.className = 'lang-card-close'
      close.setAttribute('aria-label', options.closeLabel)
      close.textContent = '×'
      close.addEventListener('click', () => {
        // 原版 `Aae()`：chip 的 ✕ ⇒ 两个列表都删
        value = {
          matches: value.matches.filter((item) => item !== code),
          excludeMatches: value.excludeMatches.filter((item) => item !== code),
        }
        render()
        options.onChange(value)
      })
      card.appendChild(close)
      list.appendChild(card)
    }
  }

  function render(): void {
    renderList(options.matchesList, value.matches)
    renderList(options.excludeList, value.excludeMatches)
  }

  // —— 候选语言弹出层（原版 `Soe()` + `Ot`）——
  const picker = document.createElement('div')
  picker.className = 'lang-picker'
  picker.hidden = true

  const search = document.createElement('input')
  search.type = 'search'
  search.className = 'lang-picker-search'
  search.placeholder = options.searchPlaceholder
  const listEl = document.createElement('div')
  listEl.className = 'lang-picker-list'
  picker.appendChild(search)
  picker.appendChild(listEl)
  document.body.appendChild(picker)

  function renderPicker(): void {
    const target = pickerTarget
    if (!target) return
    listEl.textContent = ''
    const uiLanguage = options.interfaceLanguage()
    const keyword = search.value.trim().toLowerCase()
    const ordered = orderLanguages(codes, uiLanguage, { headCount: 12 })
    const selected = new Set(target === 'matches' ? value.matches : value.excludeMatches)
    for (const code of ordered) {
      if (keyword) {
        const haystack = `${code} ${languageLabel(code, uiLanguage)}`.toLowerCase()
        if (!haystack.includes(keyword)) continue
      }
      const row = document.createElement('label')
      row.className = 'lang-picker-row'
      const box = document.createElement('input')
      box.type = 'checkbox'
      box.checked = selected.has(code)
      box.addEventListener('change', () => {
        if (box.checked) {
          // 原版 `Aae()`：加入本列表 ⇒ 从另一列表移除同一个语言
          value = {
            matches:
              target === 'matches'
                ? [...new Set([...value.matches, code])]
                : value.matches.filter((item) => item !== code),
            excludeMatches:
              target === 'excludeMatches'
                ? [...new Set([...value.excludeMatches, code])]
                : value.excludeMatches.filter((item) => item !== code),
          }
        } else {
          value =
            target === 'matches'
              ? {
                  matches: value.matches.filter((item) => item !== code),
                  excludeMatches: value.excludeMatches,
                }
              : {
                  matches: value.matches,
                  excludeMatches: value.excludeMatches.filter((item) => item !== code),
                }
        }
        render()
        options.onChange(value)
      })
      const text = document.createElement('span')
      text.textContent = languageLabel(code, uiLanguage)
      row.appendChild(box)
      row.appendChild(text)
      listEl.appendChild(row)
    }
  }

  function closePicker(): void {
    picker.hidden = true
    pickerTarget = null
  }

  function openPicker(target: 'matches' | 'excludeMatches', anchor: HTMLElement): void {
    pickerTarget = target
    search.value = ''
    renderPicker()
    picker.hidden = false
    const rect = anchor.getBoundingClientRect()
    // 贴按钮下沿，并夹在视口内（编辑按钮在卡片右侧，直接贴左会溢出屏幕右边）
    const panelWidth = picker.offsetWidth || 260
    const panelHeight = picker.offsetHeight || 320
    const left = Math.min(
      rect.left + window.scrollX,
      window.scrollX + window.innerWidth - panelWidth - 12,
    )
    const top = Math.min(
      rect.bottom + window.scrollY + 4,
      window.scrollY + window.innerHeight - panelHeight - 12,
    )
    picker.style.left = `${Math.max(window.scrollX + 8, left)}px`
    picker.style.top = `${Math.max(window.scrollY + 8, top)}px`
    search.focus()
  }

  search.addEventListener('input', () => {
    renderPicker()
  })
  document.addEventListener('click', (event) => {
    if (picker.hidden) return
    const target = event.target as Node
    if (picker.contains(target)) return
    if (options.matchesButton.contains(target) || options.excludeButton.contains(target)) return
    closePicker()
  })
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !picker.hidden) closePicker()
  })

  options.matchesButton.addEventListener('click', () => {
    openPicker('matches', options.matchesButton)
  })
  options.excludeButton.addEventListener('click', () => {
    openPicker('excludeMatches', options.excludeButton)
  })

  render()

  return {
    setValue: (pattern: LanguagePattern) => {
      value = {
        matches: [...pattern.matches],
        excludeMatches: [...pattern.excludeMatches],
      }
      render()
    },
    getValue: () => ({
      matches: [...value.matches],
      excludeMatches: [...value.excludeMatches],
    }),
  }
}
