/**
 * 划词翻译的**浮标与结果卡**（原版 v1.35.4）。
 *
 * 原版证据（`recovery-v1.35.4-unpack/wakaru-unpack/content_main/entry.js`）：
 * - 浮标 class 前缀 `wc = "imt-selection-translation"`（:45672），
 *   样式常量 `gct`（:45674-45738）：
 *   - `.imt-selection-translation-button`：`position:absolute; z-index:2147483647;
 *     transform: translate(-50%,-50%); cursor:pointer;`
 *   - `.mini-btn`：`9px × 9px` 圆点，`background:#F1548E`，白边 + 阴影；
 *   - `.icon-btn`：`24px × 24px`；
 *   - `.guide`：引导气泡（深色圆角 + 小三角）。
 * - 浮标挂载 `Fve()`（:45638-45653）：`ya({ id: wb, parent: document.documentElement, … })`
 *   ⇒ 挂在 **`document.documentElement`**（不是 body）。
 * - 图标组件 `dct()`（:45654-45668）：`triggerMode === "icon"` ⇒ `.icon-btn`（logo），
 *   否则 `.mini-btn`（小圆点）。
 * - 结果模态 `Bve()`（:45575-45612）：`ya({ id: Ws, parent: document.documentElement, … })`，
 *   `Ws = ${brandId}-modal-selection-root`（:44066）。
 * - 模态样式常量 `J3e`（:38619+）：`.${brandId}-modal` 宽 450px、白底、圆角 16px、
 *   `z-index` 极高；`.dark` 变体 `#222`。
 * - 原文卡 `kV()`（:44164-44215）：`.selection-translation-source-card`
 *   + `.selection-translation-source-text`；
 * - 译文卡（:43417-43440）：`.selection-translation-result-card`
 *   + `.selection-translation-result-text`；
 * - 单词模式（:43305-43400）：`.word-dictionary` / `.word-original-text` /
 *   `.word-phonetic` / `.word-dictionary-item` / `.word-dictionary-pos` /
 *   `.word-dictionary-meaning` / `.word-example` / `.word-translation-text` /
 *   `.word-contextual-meaning`；
 * - 加载态（:43223-43232）：`.selection-translation-loading-card`。
 *
 * ⚠️ 原版这些样式是 **JS 内联注入**（不在 `inject.css` 里）⇒ 本模块照做：
 * 样式随浮标/模态一起挂到 `document.documentElement`。
 */

/** 浮标 / 模态的 class 前缀（原版 `wc`）。 */
const PREFIX = 'imt-selection-translation'

/** 我们译文容器的 class（用于从上下文克隆里剔除）。 */
export const WRAPPER_CLASS = 'immersive-translate-target-wrapper'

/** 浮标 + 模态的样式（对齐原版 `gct` + `J3e` 的核心部分）。 */
const STYLE = `
.${PREFIX}-button {
  cursor: pointer;
  position: absolute;
  height: 100%;
  z-index: 2147483647;
  transform: translate(-50%, -50%);
}
.${PREFIX}-button.mini-btn {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  border: 1px solid #FFF;
  background: #F1548E;
  box-shadow: 0 1px 3px rgba(38, 16, 27, 0.18);
}
.${PREFIX}-button.mini-btn:hover { scale: 1.08; }
.${PREFIX}-button.icon-btn { width: 24px; height: 24px; }
.${PREFIX}-button .logo { width: 24px; height: 24px; color: #EC4C8C; }
.${PREFIX}-guide {
  position: absolute;
  left: 50%;
  top: 14px;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: max-content;
  padding: 6px 12px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.80);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.14);
  color: #FFF;
  font-size: 12px;
  font-style: normal;
  font-weight: 400;
  line-height: 18px;
  white-space: nowrap;
  pointer-events: none;
}
.${PREFIX}-guide::after {
  content: "";
  position: absolute;
  left: 50%;
  top: -2px;
  width: 5px;
  height: 5px;
  background: rgba(0, 0, 0, 0.80);
  transform: translateX(-50%) rotate(45deg);
}
.${PREFIX}-modal {
  position: absolute;
  z-index: 2147483646;
  display: block;
  width: 450px;
  max-width: calc(100vw - 24px);
  box-sizing: border-box;
  background-color: white;
  border-radius: 16px;
  padding: 16px 20px;
  box-shadow: 0px 10px 32px 0px rgba(0, 0, 0, 0.08);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif,
    "PingFang SC", "Microsoft YaHei", "Apple Color Emoji", "Segoe UI Emoji";
}
.${PREFIX}-modal.dark {
  background-color: #222;
  box-shadow: 0px 10px 32px 0px rgba(255, 255, 255, 0.10);
  color: #eee;
}
.${PREFIX}-modal-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 0;
  cursor: move;
}
.${PREFIX}-content { display: flex; flex-direction: column; gap: 8px; }
.${PREFIX}-source-card {
  min-height: 74px;
  overflow: hidden;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.03);
}
.${PREFIX}-source-text { font-size: 14px; line-height: 21px; word-break: break-word; }
.${PREFIX}-result-card {
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(236, 76, 140, 0.08);
}
.${PREFIX}-result-text { font-size: 14px; line-height: 21px; word-break: break-word; }
.${PREFIX}-loading-card {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 74px;
  font-size: 13px;
  opacity: 0.7;
}
.${PREFIX}-dictionary { display: flex; flex-direction: column; gap: 10px; }
.${PREFIX}-word-original { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.${PREFIX}-word-original-text { font-size: 16px; font-weight: 600; }
.${PREFIX}-word-phonetic { font-size: 13px; opacity: 0.7; }
.${PREFIX}-word-translation { font-size: 15px; font-weight: 500; }
.${PREFIX}-word-contextual { font-size: 12px; opacity: 0.75; line-height: 18px; }
.${PREFIX}-word-item { display: flex; gap: 8px; font-size: 13px; line-height: 20px; }
.${PREFIX}-word-pos { flex: 0 0 auto; opacity: 0.7; }
.${PREFIX}-word-meaning { flex: 1 1 auto; }
.${PREFIX}-word-example { font-size: 12px; opacity: 0.7; line-height: 18px; }
.${PREFIX}-word-example .highlight { color: #EC4C8C; font-weight: 600; }
.${PREFIX}-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 12px;
  font-size: 12px;
}
.${PREFIX}-footer button {
  padding: 4px 10px;
  font: inherit;
  font-size: 12px;
  color: inherit;
  background: transparent;
  border: 1px solid rgba(128, 128, 128, 0.4);
  border-radius: 6px;
  cursor: pointer;
}
.${PREFIX}-footer button:hover { background: rgba(128, 128, 128, 0.12); }
`

/** 浮标元素（`null` = 尚未创建）。 */
let buttonEl: HTMLElement | null = null
/** 模态根（`null` = 尚未创建）。 */
let modalEl: HTMLElement | null = null

/** 样式是否已注入。 */
let styleInjected = false

/**
 * 注入样式（原版随浮标一起挂到 `document.documentElement`）。
 */
function ensureStyle(): void {
  if (styleInjected) return
  styleInjected = true
  const style = document.createElement('style')
  style.setAttribute('data-imt-selection-style', '1')
  style.textContent = STYLE
  document.documentElement.appendChild(style)
}

/** 移除浮标。 */
export function removeSelectionButton(): void {
  buttonEl?.remove()
  buttonEl = null
}

/**
 * 显示浮标。
 *
 * @param x 视口横坐标。
 * @param y 视口纵坐标。
 * @param mode 原版 `triggerMode`（`icon` ⇒ logo 按钮，其余 ⇒ 小圆点）。
 * @param guide 引导气泡文案（`null` = 不显示）。
 * @param onClick 点击回调。
 */
export function showSelectionButton(
  x: number,
  y: number,
  mode: string,
  guide: string | null,
  onClick: () => void,
): void {
  ensureStyle()
  removeSelectionButton()
  const el = document.createElement('div')
  el.id = `${PREFIX}-button`
  el.className = mode === 'icon' ? `${PREFIX}-button icon-btn` : `${PREFIX}-button mini-btn`
  el.setAttribute('role', 'button')
  el.setAttribute('tabindex', '0')
  el.setAttribute('aria-label', guide ?? 'translate selection')
  if (mode === 'icon') {
    // 原版 `icon-btn` 里放 logo 图标（禁区不搬运原插件图标 ⇒ 用同色圆形占位）。
    const logo = document.createElement('span')
    logo.className = 'logo'
    logo.setAttribute('aria-hidden', 'true')
    logo.style.cssText =
      'display:block;width:24px;height:24px;border-radius:50%;background:#EC4C8C;'
    el.appendChild(logo)
  }
  if (guide) {
    const guideEl = document.createElement('div')
    guideEl.className = `${PREFIX}-guide`
    guideEl.textContent = guide
    el.appendChild(guideEl)
  }
  const activate = (): void => {
    removeSelectionButton()
    onClick()
  }
  el.addEventListener('click', activate)
  el.addEventListener('keydown', (event) => {
    const key = (event as KeyboardEvent).key
    if (key === 'Enter' || key === ' ') {
      event.preventDefault()
      activate()
    }
  })
  el.style.top = `${y}px`
  el.style.left = `${x}px`
  document.documentElement.appendChild(el)
  buttonEl = el
}

/**
 * 浮标位置（原版 `edt()`，`entry.js:47645-47705`）。
 *
 * 原版：优先用选区的**可点击矩形**；宽度 < 150px ⇒ 放在选区右下，
 * 否则放下方；偏移 `icon` 20px / `mini` 10px。
 *
 * @param rects 可点击矩形列表。
 * @param mode 原版 `triggerMode`。
 * @param anchorX 鼠标位置（视口坐标）。
 * @param anchorY 鼠标位置（视口坐标）。
 */
export function computeButtonPosition(
  rects: DOMRect[],
  mode: string,
  anchorX: number,
  anchorY: number,
): { x: number; y: number } {
  const offset = mode === 'icon' ? 20 : 10
  if (rects.length === 0) {
    return { x: anchorX + scrollX, y: anchorY + scrollY + offset }
  }
  // 取最宽的那个矩形作为定位基准。
  const rect = rects.reduce((best, current) => (current.width > best.width ? current : best))
  const below = rect.top + rect.height
  // 原版：`if (g - f < 150) return { x: g + scrollX, y: d + scrollY + a }`
  // （选区宽度 < 150px ⇒ 放右下角；否则放下方居中）
  if (rect.width < 150) {
    return { x: rect.right + scrollX, y: rect.bottom + scrollY + offset }
  }
  return { x: rect.left + rect.width / 2 + scrollX, y: below + scrollY + offset }
}

/** 划词结果（单词模式为词典结构，句子模式只有译文）。 */
export interface SelectionResult {
  /** 译文。 */
  translation: string
  /** 音标（单词模式）。 */
  phonetic?: string
  /** 词性释义条目（单词模式）。 */
  definitions?: { pos?: string; meaning?: string; example?: string }[]
  /** 上下文释义（单词模式）。 */
  contextualAnalysis?: string
}

/**
 * 解析 AI 返回的词典 JSON（原版 `B8()` / `X2e()`，`entry.js:42910-42945`）。
 *
 * 原版允许从**不完整**的 JSON 里正则抠出 `translation` / `contextual_analysis`：
 * ```js
 * function X2e(e){ return !!(e?.translation || e?.phonetic || e?.contextual_analysis
 *   || Array.isArray(e?.definitions) && e.definitions.length>0); }
 * ```
 * 本项目照做：先整体 JSON.parse，失败则逐字段正则捞。
 *
 * @param raw AI 返回的原始文本。
 */
export function parseSelectionResult(raw: string): SelectionResult | null {
  const text = raw.trim()
  if (!text) return null
  // 剥掉 Markdown 围栏（原版 `entry.js:43150-43155`）。
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim()
  try {
    const parsed = JSON.parse(cleaned) as Record<string, unknown>
    const result = fromJson(parsed)
    if (result) return result
  } catch {
    // 落到下面的正则容错
  }
  // 容错：逐字段正则捞（原版 `J2e()` / `Uut()`）。
  const translation = extractString(cleaned, 'translation')
  const contextual = extractString(cleaned, 'contextual_analysis')
  const phonetic = extractString(cleaned, 'phonetic')
  if (!translation && !contextual && !phonetic) return null
  return {
    translation: translation ?? '',
    phonetic: phonetic || undefined,
    contextualAnalysis: contextual || undefined,
  }
}

/** 从已解析的 JSON 对象构造结果。 */
function fromJson(parsed: Record<string, unknown>): SelectionResult | null {
  const translation = typeof parsed.translation === 'string' ? parsed.translation : ''
  const phonetic = typeof parsed.phonetic === 'string' ? parsed.phonetic : undefined
  const contextual =
    typeof parsed.contextual_analysis === 'string' ? parsed.contextual_analysis : undefined
  const rawDefs = Array.isArray(parsed.definitions) ? parsed.definitions : []
  const definitions = rawDefs
    .map((item) => {
      if (!item || typeof item !== 'object') return null
      const entry = item as Record<string, unknown>
      const example =
        entry.example && typeof entry.example === 'object'
          ? String((entry.example as Record<string, unknown>).target ?? '')
          : typeof entry.example === 'string'
            ? entry.example
            : undefined
      return {
        pos: typeof entry.pos === 'string' ? entry.pos : undefined,
        meaning: typeof entry.meaning === 'string' ? entry.meaning : undefined,
        example: example || undefined,
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
  if (!translation && !phonetic && !contextual && definitions.length === 0) return null
  return {
    translation,
    phonetic,
    contextualAnalysis: contextual,
    definitions: definitions.length > 0 ? definitions : undefined,
  }
}

/** 从文本里正则抠出某个 JSON 字符串字段。 */
function extractString(text: string, field: string): string | null {
  const match = new RegExp(`"${field}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(text)
  if (!match) return null
  try {
    return JSON.parse(`"${match[1]}"`) as string
  } catch {
    return match[1]
  }
}

/** 关闭结果卡。 */
export function removeSelectionModal(): void {
  modalEl?.remove()
  modalEl = null
}

/**
 * 显示结果卡（原版 `Bve()` / `oct()`，`entry.js:45575-45612` / `:44501-44530`）。
 *
 * @param anchor 定位锚点（视口坐标）。
 * @param originalText 选中的原文。
 * @param result 译文结果（`null` = 加载中）。
 * @param options 交互选项。
 */
export function showSelectionModal(
  anchor: { x: number; y: number },
  originalText: string,
  result: SelectionResult | null,
  options: {
    isWord: boolean
    onClose: () => void
    onCopy?: (text: string) => void
  },
): void {
  ensureStyle()
  removeSelectionModal()
  const el = document.createElement('div')
  el.id = `${PREFIX}-modal`
  el.className = `${PREFIX}-modal`
  el.setAttribute('role', 'dialog')
  el.setAttribute('aria-label', 'selection translation')

  // 标题栏
  const title = document.createElement('div')
  title.className = `${PREFIX}-modal-title`
  const titleText = document.createElement('span')
  titleText.textContent = originalText.slice(0, 60)
  const closeBtn = document.createElement('button')
  closeBtn.type = 'button'
  closeBtn.textContent = '×'
  closeBtn.setAttribute('aria-label', 'close')
  closeBtn.style.cssText =
    'padding:0 6px;font:inherit;font-size:20px;line-height:1;color:inherit;background:transparent;border:0;cursor:pointer;'
  closeBtn.addEventListener('click', () => {
    removeSelectionModal()
    options.onClose()
  })
  title.append(titleText, closeBtn)
  el.appendChild(title)

  // 内容
  const content = document.createElement('div')
  content.className = `${PREFIX}-content`
  if (!result) {
    const loading = document.createElement('div')
    loading.className = `${PREFIX}-loading-card`
    loading.textContent = '…'
    content.appendChild(loading)
  } else {
    // 原文卡（原版 `.selection-translation-source-card`）
    const sourceCard = document.createElement('div')
    sourceCard.className = `${PREFIX}-source-card`
    const sourceText = document.createElement('div')
    sourceText.className = `${PREFIX}-source-text`
    sourceText.textContent = originalText
    sourceCard.appendChild(sourceText)
    content.appendChild(sourceCard)

    if (options.isWord && (result.phonetic || result.definitions?.length)) {
      content.appendChild(buildDictionary(result))
    }

    // 译文卡（原版 `.selection-translation-result-card`）
    const resultCard = document.createElement('div')
    resultCard.className = `${PREFIX}-result-card`
    const resultText = document.createElement('div')
    resultText.className = `${PREFIX}-result-text`
    resultText.textContent = result.translation
    resultCard.appendChild(resultText)
    content.appendChild(resultCard)
  }
  el.appendChild(content)

  // 底部操作条（原版 `.selection-translation-footer`）
  if (result) {
    const footer = document.createElement('div')
    footer.className = `${PREFIX}-footer`
    const copyBtn = document.createElement('button')
    copyBtn.type = 'button'
    copyBtn.textContent = 'copy'
    copyBtn.addEventListener('click', () => options.onCopy?.(result.translation))
    footer.appendChild(copyBtn)
    el.appendChild(footer)
  }

  // 定位：优先放在选区下方，越界则上移。
  el.style.top = `${anchor.y + scrollY}px`
  el.style.left = `${anchor.x + scrollX}px`
  document.documentElement.appendChild(el)
  modalEl = el

  // 视口越界修正
  const rect = el.getBoundingClientRect()
  if (rect.right > innerWidth - 8) {
    el.style.left = `${Math.max(8, innerWidth - rect.width - 8) + scrollX}px`
  }
  if (rect.bottom > innerHeight - 8) {
    el.style.top = `${Math.max(8, anchor.y - rect.height - 12) + scrollY}px`
  }
}

/** 构造单词模式的词典块（原版 `entry.js:43305-43400`）。 */
function buildDictionary(result: SelectionResult): HTMLElement {
  const wrap = document.createElement('div')
  wrap.className = `${PREFIX}-dictionary`

  const original = document.createElement('div')
  original.className = `${PREFIX}-word-original`
  if (result.phonetic) {
    const phonetic = document.createElement('span')
    phonetic.className = `${PREFIX}-word-phonetic`
    phonetic.textContent = result.phonetic
    original.appendChild(phonetic)
  }
  wrap.appendChild(original)

  for (const def of result.definitions ?? []) {
    const item = document.createElement('div')
    item.className = `${PREFIX}-word-item`
    if (def.pos) {
      const pos = document.createElement('span')
      pos.className = `${PREFIX}-word-pos`
      pos.textContent = def.pos
      item.appendChild(pos)
    }
    const meaning = document.createElement('span')
    meaning.className = `${PREFIX}-word-meaning`
    meaning.textContent = def.meaning ?? ''
    item.appendChild(meaning)
    wrap.appendChild(item)
    if (def.example) {
      const example = document.createElement('div')
      example.className = `${PREFIX}-word-example`
      example.textContent = def.example
      wrap.appendChild(example)
    }
  }

  if (result.translation) {
    const translation = document.createElement('div')
    translation.className = `${PREFIX}-word-translation`
    translation.textContent = result.translation
    wrap.appendChild(translation)
  }
  if (result.contextualAnalysis) {
    const contextual = document.createElement('div')
    contextual.className = `${PREFIX}-word-contextual`
    contextual.textContent = result.contextualAnalysis
    wrap.appendChild(contextual)
  }
  return wrap
}
