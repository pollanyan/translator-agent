/**
 * 文章术语「手动添加术语」卡片（原版 `content_main.js` 的 `sP` 手动选区卡片）。
 *
 * 触发：文章术语会话激活且「高亮显示术语」开启时，用户选中译文段落内文字。
 * DOM/类名对齐原版：`imt-article-terminology-manual-card` + `imt-article-terminology-hover-card`。
 */
import { contentText } from '../locale-messages.ts'
import { MANUAL_TERM_CARD_CSS } from './manual-card-styles.ts'

const HOST_ID = 'immersive-translate-article-terminology-manual-card-root'

export interface ManualTermCardSaveResult {
  ok: boolean
  canUndo?: boolean
  error?: string
}

export interface ManualTermCardOptions {
  anchorRect:
    | DOMRect
    | { left: number; top: number; right: number; bottom: number; width: number; height: number }
  source: string
  wrongTarget: string
  correctTarget: string
  sourceLanguageLabel: string
  targetLanguageLabel: string
  resolveSource?: (signal: AbortSignal) => Promise<string | undefined>
  onSave: (payload: { source: string; correctTarget: string }) => Promise<ManualTermCardSaveResult>
  onUndo?: () => Promise<ManualTermCardSaveResult>
  onDetails?: () => void
}

interface ActiveCard {
  host: HTMLElement
  cleanup: () => void
  card: HTMLElement
}

let activeCard: ActiveCard | null = null

const ICON_CLOSE = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`
const ICON_SAVE = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5 10 17l9-10"/></svg>`
const ICON_UNDO = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10h9a5 5 0 1 1 0 10H9"/><path d="m8 6-4 4 4 4"/></svg>`
const ICON_DETAILS = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h7l5 5v11H7z"/><path d="M14 4v5h5M10 13h6M10 16h4"/></svg>`

function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  if (className) el.className = className
  return el
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min
  return Math.min(Math.max(value, min), max)
}

function iconUrl(): string {
  try {
    const runtime = (globalThis as { chrome?: { runtime?: { getURL?: (path: string) => string } } })
      .chrome?.runtime
    return typeof runtime?.getURL === 'function' ? runtime.getURL('icons/32.png') : ''
  } catch {
    return ''
  }
}

/** 关闭当前手动选区卡片（原版 `manualTermCard.hide()`）。 */
export function hideManualTermCard(): void {
  if (!activeCard) return
  const { cleanup } = activeCard
  activeCard = null
  cleanup()
}

/** 打开展示手动添加术语卡片。 */
export function showManualTermCard(options: ManualTermCardOptions): void {
  hideManualTermCard()
  const host = document.createElement('div')
  host.id = HOST_ID
  host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647;'
  const shadow = host.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = MANUAL_TERM_CARD_CSS
  shadow.appendChild(style)

  const card = createEl(
    'div',
    'imt-article-terminology-hover-card imt-article-terminology-manual-card imt-notranslate notranslate',
  )
  card.setAttribute('role', 'dialog')
  card.setAttribute('aria-label', contentText('ui_b3d3ab42', '手动添加术语'))
  card.tabIndex = -1
  card.style.pointerEvents = 'auto'

  const header = createEl('div', 'imt-article-terminology-hover-card__header')
  const badgeSrc = iconUrl()
  const badge = createEl('img', 'imt-article-terminology-hover-card__brand-badge')
  if (badgeSrc) badge.src = badgeSrc
  badge.alt = ''
  const closeBtn = createEl(
    'button',
    'imt-article-terminology-hover-card__icon-button imt-article-terminology-hover-card__close imt-article-terminology-manual-card__close',
  )
  closeBtn.type = 'button'
  closeBtn.setAttribute('aria-label', contentText('ui_abffe29b', '关闭'))
  closeBtn.innerHTML = ICON_CLOSE
  header.append(badge, closeBtn)

  const body = createEl('div', 'imt-article-terminology-hover-card__body')

  // 原文
  const sourceGroup = createEl(
    'div',
    'imt-article-terminology-hover-card__group imt-article-terminology-hover-card__group--source',
  )
  const sourceLabel = createEl('div', 'imt-article-terminology-hover-card__label')
  sourceLabel.textContent = `${contentText('ui_4d69dbdf', '原文')} · ${options.sourceLanguageLabel}`
  const sourceBox = createEl('div', 'imt-article-terminology-hover-card__value-box')
  const sourceInput = createEl('input', 'imt-article-terminology-hover-card__input')
  sourceInput.type = 'text'
  sourceInput.value = options.source
  sourceInput.setAttribute('aria-label', contentText('ui_4d69dbdf', '原文'))
  sourceBox.appendChild(sourceInput)
  sourceGroup.append(sourceLabel, sourceBox)

  // 当前译文
  const currentGroup = createEl(
    'div',
    'imt-article-terminology-hover-card__group imt-article-terminology-manual-card__group--current',
  )
  const currentLabel = createEl('div', 'imt-article-terminology-hover-card__label')
  currentLabel.textContent = `${contentText('ui_94faed90', '当前译文')} · ${options.targetLanguageLabel}`
  const currentValue = createEl('div', 'imt-article-terminology-hover-card__value')
  currentValue.textContent = options.wrongTarget
  currentGroup.append(currentLabel, currentValue)

  // 修改译文
  const correctGroup = createEl(
    'div',
    'imt-article-terminology-hover-card__group imt-article-terminology-manual-card__group--correct',
  )
  const correctLabel = createEl('div', 'imt-article-terminology-hover-card__label')
  correctLabel.textContent = contentText('ui_f8693cf2', '修改译文')
  const correctBox = createEl('div', 'imt-article-terminology-hover-card__value-box')
  const correctInput = createEl('input', 'imt-article-terminology-hover-card__input')
  correctInput.type = 'text'
  correctInput.value = options.correctTarget
  correctInput.setAttribute('aria-label', contentText('ui_f8693cf2', '修改译文'))
  correctBox.appendChild(correctInput)
  correctGroup.append(correctLabel, correctBox)

  const errorEl = createEl('div', 'imt-article-terminology-manual-card__error')
  body.append(sourceGroup, currentGroup, correctGroup, errorEl)

  // footer
  const footer = createEl('div', 'imt-article-terminology-hover-card__footer')
  const primaryActions = createEl('div', 'imt-article-terminology-manual-card__primary-actions')
  const saveBtn = createEl(
    'button',
    'imt-article-terminology-hover-card__action imt-article-terminology-manual-card__save',
  )
  saveBtn.type = 'button'
  const saveIconWrap = createEl('span')
  saveIconWrap.innerHTML = ICON_SAVE
  const saveLabel = createEl('span', 'imt-article-terminology-hover-card__action-label')
  saveLabel.textContent = contentText('ui_b4d1f260', '添加到术语库')
  saveBtn.append(saveIconWrap, saveLabel)
  const tooltip = createEl('span', 'imt-article-terminology-manual-card__tooltip')
  tooltip.textContent = contentText('ui_03dfca46', '添加到术语库后，当前译文会立即更新')
  primaryActions.append(saveBtn, tooltip)
  const detailsBtn = createEl(
    'button',
    'imt-article-terminology-hover-card__action imt-article-terminology-manual-card__details imt-article-terminology-hover-card__action--details imt-article-terminology-hover-card__action--icon-trailing',
  )
  detailsBtn.type = 'button'
  const detailsLabel = createEl('span', 'imt-article-terminology-hover-card__action-label')
  detailsLabel.textContent = contentText('ui_3a43a4e2', 'AI 术语详情')
  const detailsIcon = createEl('span')
  detailsIcon.innerHTML = ICON_DETAILS
  detailsBtn.append(detailsLabel, detailsIcon)
  footer.append(primaryActions, detailsBtn)

  card.append(header, body, footer)
  shadow.appendChild(card)
  document.documentElement.appendChild(host)

  const showError = (message: string): void => {
    errorEl.textContent = message
  }
  const setSaving = (saving: boolean): void => {
    saveBtn.disabled = saving
    sourceInput.disabled = saving
    correctInput.disabled = saving
    closeBtn.disabled = saving
    saveBtn.classList.toggle('imt-article-terminology-action--busy', saving)
  }

  const abort = new AbortController()
  if (options.resolveSource && !sourceInput.value.trim()) {
    sourceGroup.dataset.resolving = '1'
    void options
      .resolveSource(abort.signal)
      .then((term) => {
        if (abort.signal.aborted) return
        delete sourceGroup.dataset.resolving
        if (term && !sourceInput.value.trim()) sourceInput.value = term
        if (!sourceInput.value.trim()) {
          showError(contentText('ui_2f1a25b1', '原文识别失败，请手动填写。'))
        }
      })
      .catch(() => {
        if (abort.signal.aborted) return
        delete sourceGroup.dataset.resolving
        if (!sourceInput.value.trim()) {
          showError(contentText('ui_2f1a25b1', '原文识别失败，请手动填写。'))
        }
      })
  }

  const position = (): void => {
    const rect = options.anchorRect
    const width = card.offsetWidth || 350
    const height = card.offsetHeight || 240
    const maxLeft = Math.max(8, window.innerWidth - width - 8)
    const left = clamp(rect.left + rect.width / 2 - width / 2, 8, maxLeft)
    let top = rect.bottom + 8
    if (top + height > window.innerHeight - 8) {
      top = Math.max(8, rect.top - height - 8)
    }
    card.style.left = `${Math.round(left)}px`
    card.style.top = `${Math.round(top)}px`
  }
  position()

  let saved = false
  let canUndo = false
  let saving = false
  const syncSavedUi = (): void => {
    saveLabel.textContent = saved
      ? contentText('ui_5e115ca3', '取消添加')
      : contentText('ui_b4d1f260', '添加到术语库')
    saveIconWrap.innerHTML = saved ? ICON_UNDO : ICON_SAVE
    saveBtn.classList.toggle('imt-article-terminology-hover-card__action--undo', saved && canUndo)
  }

  saveBtn.addEventListener('click', () => {
    if (saving) return
    if (saved) {
      if (!canUndo || !options.onUndo) return
      showError('')
      saving = true
      setSaving(true)
      void options
        .onUndo()
        .then((result) => {
          saving = false
          setSaving(false)
          if (!result.ok) {
            showError(result.error || contentText('ui_a0edba22', '无法保存术语，请重试。'))
            return
          }
          saved = false
          canUndo = false
          syncSavedUi()
        })
        .catch(() => {
          saving = false
          setSaving(false)
          showError(contentText('ui_a0edba22', '无法保存术语，请重试。'))
        })
      return
    }
    const source = sourceInput.value.trim()
    const correctTarget = correctInput.value.trim()
    if (!source || !correctTarget) {
      showError(contentText('ui_a0edba22', '无法保存术语，请重试。'))
      return
    }
    showError('')
    saving = true
    setSaving(true)
    void options
      .onSave({ source, correctTarget })
      .then((result) => {
        saving = false
        setSaving(false)
        if (!result.ok) {
          showError(result.error || contentText('ui_a0edba22', '无法保存术语，请重试。'))
          return
        }
        saved = true
        canUndo = result.canUndo === true && Boolean(options.onUndo)
        syncSavedUi()
      })
      .catch(() => {
        saving = false
        setSaving(false)
        showError(contentText('ui_a0edba22', '无法保存术语，请重试。'))
      })
  })

  detailsBtn.addEventListener('click', () => {
    options.onDetails?.()
  })

  closeBtn.addEventListener('click', () => hideManualTermCard())

  const onPointerDown = (event: MouseEvent): void => {
    const path = event.composedPath()
    if (path.includes(host)) return
    hideManualTermCard()
  }
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      hideManualTermCard()
    }
  }
  const onViewportChange = (): void => position()

  document.addEventListener('mousedown', onPointerDown, true)
  document.addEventListener('keydown', onKeyDown, true)
  window.addEventListener('resize', onViewportChange)
  window.addEventListener('scroll', onViewportChange, true)

  activeCard = {
    host,
    card,
    cleanup: () => {
      abort.abort()
      document.removeEventListener('mousedown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('resize', onViewportChange)
      window.removeEventListener('scroll', onViewportChange, true)
      host.remove()
    },
  }
  card.focus?.({ preventScroll: true })
}
