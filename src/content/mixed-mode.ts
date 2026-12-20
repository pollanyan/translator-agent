/**
 * 混合模式（原版 v1.36.5 `generalRule.mixedMode`）。
 *
 * 原版证据：`content_main.js` @2676644-2680900（`q6t` / `V6t` / `G6t` / `W6t` /
 * `K6t` / `n5t` / `r5t` / `$Ie` / `N$`）与 @2756574（`LX`）：
 * 1. **按段仅译文**（`YP()` @2676644）：双语模式下，若段落公共祖先命中
 *    `translationOnlySelectors`，或沿祖先链（<=12 层）检测到截断类型
 *    （lineClamp / webkitBox / fixedPosition / maxHeight / nowrap /
 *    heightOverflow）且 `translationOnlyDetect.enabled` 且类型在
 *    `triggerTypes` 中、且不属于可解锁（`dualUnlock && (lineClamp|nowrap)
 *    && 解锁样式非空`）⇒ 该段按「仅译文」渲染；
 * 2. **自动解锁**（`LX()` / `n5t()`）：`autoDualUnlock` 开启时，双语段落
 *    渲染后对容器及其祖先（最多 `dualUnlockMaxDepth` 层）应用
 *    `dualUnlockStyle`（默认解除 `-webkit-line-clamp` / `max-height` 等），
 *    用 `data-imt-clamp-unlocked-backup` 记录原始内联样式、`data-imt-clamp-unlocked`
 *    标记已解锁，还原段落时按引用计数恢复原样式；
 * 3. 检测/解锁沿用原版的边界规则（`t5t` / `r5t`）：遇到 absolute/fixed、
 *    非 auto 行高的 grid、overflow hidden/auto/scroll、语义容器
 *    （ARTICLE/MAIN/SECTION/ASIDE/NAV）、flow-root / flex / grid 等停止上探。
 *
 * 对照差异：原版 `VEt()` 还包含视口采样（160ms 节流、IntersectionObserver、
 * 多译文共用容器折叠/冲突检测、grid 行高重算等）的完整站点布局自适应引擎；
 * 这里实现其核心可观察行为（按段仅译文 + 双语段落自动解锁与还原），
 * 其余启发式在 PARITY-A/ALIGNMENT 中登记。
 */

export type MixedModeClipType =
  'lineClamp' | 'webkitBox' | 'fixedPosition' | 'maxHeight' | 'nowrap' | 'heightOverflow'

export const DEFAULT_MIXED_MODE_TRIGGER_TYPES: readonly MixedModeClipType[] = [
  'lineClamp',
  'maxHeight',
  'nowrap',
  'webkitBox',
  'fixedPosition',
  'heightOverflow',
]

export const DEFAULT_DUAL_UNLOCK_STYLE =
  '-webkit-line-clamp: unset; line-clamp: unset; text-overflow: unset; max-height: none; height: auto; overflow: auto;'

export const CLAMP_UNLOCKED_ATTR = 'data-imt-clamp-unlocked'
export const CLAMP_UNLOCKED_BACKUP_ATTR = 'data-imt-clamp-unlocked-backup'

const SEMANTIC_CONTAINER_TAGS = new Set(['ARTICLE', 'MAIN', 'SECTION', 'ASIDE', 'NAV'])
const FLEX_DISPLAYS = new Set(['flex', 'inline-flex'])
const GRID_DISPLAYS = new Set(['grid', 'inline-grid'])

export interface MixedModeConfig {
  enabled: boolean | undefined
  translationOnlySelectors: string[]
  translationOnlyDetect: {
    enabled: boolean
    triggerTypes: Set<string>
  }
  dualUnlock: boolean
  dualUnlockStyle: string
  dualUnlockMaxDepth: number
  /** `autoDualUnlock` 的有效值（原始 `??` 出厂默认）。 */
  autoDualUnlock: boolean
}

/** 原版 `q6t()`：归一化规则上的 `mixedMode`；`enabled === false` 或缺失返回 null。 */
export function normalizeMixedModeConfig(raw: unknown): MixedModeConfig | null {
  if (!raw || typeof raw !== 'object') return null
  const source = raw as Record<string, unknown>
  if (source.enabled === false) return null
  const detectRaw =
    source.translationOnlyDetect && typeof source.translationOnlyDetect === 'object'
      ? (source.translationOnlyDetect as Record<string, unknown>)
      : {}
  const triggerList = Array.isArray(detectRaw.triggerTypes) ? detectRaw.triggerTypes : []
  const triggerTypes = new Set<string>(
    triggerList.length > 0
      ? triggerList.filter((item): item is string => typeof item === 'string')
      : DEFAULT_MIXED_MODE_TRIGGER_TYPES,
  )
  const autoRaw = source.autoDualUnlock
  return {
    enabled: typeof source.enabled === 'boolean' ? source.enabled : undefined,
    translationOnlySelectors: Array.isArray(source.translationOnlySelectors)
      ? source.translationOnlySelectors.filter((item): item is string => typeof item === 'string')
      : [],
    translationOnlyDetect: {
      enabled: detectRaw.enabled === true,
      triggerTypes,
    },
    dualUnlock: source.dualUnlock !== false,
    dualUnlockStyle:
      typeof source.dualUnlockStyle === 'string' && source.dualUnlockStyle
        ? source.dualUnlockStyle
        : DEFAULT_DUAL_UNLOCK_STYLE,
    dualUnlockMaxDepth:
      typeof source.dualUnlockMaxDepth === 'number' && Number.isFinite(source.dualUnlockMaxDepth)
        ? source.dualUnlockMaxDepth
        : 5,
    autoDualUnlock: autoRaw === undefined ? true : autoRaw !== false,
  }
}

/** 计算样式的最小读取面（可注入，便于单测不依赖浏览器布局）。 */
export interface ClipStyleLike {
  overflow?: string
  display?: string
  position?: string
  maxWidth?: string
  maxHeight?: string
  height?: string
  whiteSpace?: string
  textOverflow?: string
  lineHeight?: string
  fontSize?: string
  gridTemplateRows?: string
  getPropertyValue?: (name: string) => string
}

export interface ClipMetrics {
  scrollWidth: number
  clientWidth: number
  scrollHeight: number
  clientHeight: number
}

function parseCssNumber(value: string | undefined): number | null {
  if (!value || value === 'none') return null
  const parsed = Number.parseFloat(value)
  return Number.isNaN(parsed) ? null : parsed
}

/** 原版 `Z6t`：读取正的 line-clamp 行数。 */
export function parseLineClamp(style: ClipStyleLike): number | null {
  const raw =
    style.getPropertyValue?.('-webkit-line-clamp') || style.getPropertyValue?.('line-clamp') || ''
  const value = (raw || (style as Record<string, unknown>)['-webkit-line-clamp'] || '')
    .toString()
    .trim()
  if (!value || value === 'none' || value === 'unset') return null
  const parsed = Number.parseInt(value, 10)
  return Number.isNaN(parsed) ? null : parsed
}

/** 原版 `e5t`：行高（`normal` 时用 fontSize*1.2 估算）。 */
export function effectiveLineHeight(style: ClipStyleLike): number | null {
  const lineHeight = style.lineHeight
  if (!lineHeight || lineHeight === 'normal') {
    const fontSize = parseCssNumber(style.fontSize)
    return fontSize ? fontSize * 1.2 : null
  }
  return parseCssNumber(lineHeight)
}

function exceedsMaxHeight(style: ClipStyleLike, overflowClips: boolean): boolean {
  if (!overflowClips) return false
  const maxHeight = parseCssNumber(style.maxHeight)
  if (maxHeight === null) return false
  const lineHeight = effectiveLineHeight(style)
  if (!lineHeight) return false
  return maxHeight / lineHeight <= 6
}

function isNowrapClipped(style: ClipStyleLike, metrics: ClipMetrics): boolean {
  const whiteSpace = style.whiteSpace || ''
  if (!(whiteSpace === 'nowrap' || whiteSpace.startsWith('pre'))) return false
  const textOverflow = style.textOverflow
  if (textOverflow === 'ellipsis' || textOverflow === 'clip') return true
  return metrics.scrollWidth > metrics.clientWidth
}

function isHeightOverflow(style: ClipStyleLike, metrics: ClipMetrics): boolean {
  if (style.height === 'auto') return false
  return metrics.scrollHeight > metrics.clientHeight
}

/** 原版 `K6t`：判定单个元素的截断类型。 */
export function detectClipType(
  style: ClipStyleLike,
  metrics: ClipMetrics,
): MixedModeClipType | null {
  const overflow = style.overflow ?? ''
  const clips = overflow === 'hidden' || overflow === 'clip'
  const lineClamp = parseLineClamp(style)
  if (lineClamp !== null && lineClamp > 0) return 'lineClamp'
  if (style.display === '-webkit-box' && clips) return 'webkitBox'
  if (
    (style.position === 'absolute' || style.position === 'fixed') &&
    (clips ||
      (style.maxWidth !== undefined && style.maxWidth !== 'none') ||
      (style.maxHeight !== undefined && style.maxHeight !== 'none'))
  ) {
    return 'fixedPosition'
  }
  if (exceedsMaxHeight(style, clips)) return 'maxHeight'
  if (isNowrapClipped(style, metrics)) return 'nowrap'
  if (isHeightOverflow(style, metrics)) return 'heightOverflow'
  return null
}

/** 原版 `t5t`：是否应在此停止向上检测。 */
export function isClipBoundary(tagName: string, style: ClipStyleLike): boolean {
  const tag = tagName.toUpperCase()
  const overflow = style.overflow ?? ''
  return (
    SEMANTIC_CONTAINER_TAGS.has(tag) ||
    style.display === 'flow-root' ||
    FLEX_DISPLAYS.has(style.display ?? '') ||
    GRID_DISPLAYS.has(style.display ?? '') ||
    overflow === 'hidden' ||
    overflow === 'auto' ||
    overflow === 'scroll' ||
    style.position === 'absolute' ||
    style.position === 'fixed'
  )
}

/** 原版 `r5t`：遍历祖先链时的停止与 overflow:auto 规则。 */
export function unlockWalkDecision(
  tagName: string,
  style: ClipStyleLike,
): { stop: boolean; applyOverflowAuto: boolean } {
  const tag = tagName.toUpperCase()
  if (style.position === 'absolute' || style.position === 'fixed') {
    return { stop: true, applyOverflowAuto: true }
  }
  if (
    GRID_DISPLAYS.has(style.display ?? '') &&
    !(style.gridTemplateRows || '').split(' ').every((row) => !row || row === 'auto')
  ) {
    return { stop: true, applyOverflowAuto: true }
  }
  if (style.overflow === 'hidden' || style.overflow === 'auto' || style.overflow === 'scroll') {
    return { stop: true, applyOverflowAuto: false }
  }
  if (SEMANTIC_CONTAINER_TAGS.has(tag)) return { stop: true, applyOverflowAuto: false }
  if (
    style.display === 'flow-root' ||
    FLEX_DISPLAYS.has(style.display ?? '') ||
    GRID_DISPLAYS.has(style.display ?? '')
  ) {
    return { stop: true, applyOverflowAuto: false }
  }
  return { stop: false, applyOverflowAuto: false }
}

export interface UnlockDeclaration {
  name: string
  value: string
  priority: string
}

/** 原版 `$Ie`：解析 `dualUnlockStyle`。 */
export function parseDualUnlockStyle(styleDeclarations: string): UnlockDeclaration[] {
  if (!styleDeclarations) return []
  const result: UnlockDeclaration[] = []
  for (const part of styleDeclarations.split(';')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const colonIndex = trimmed.indexOf(':')
    if (colonIndex <= 0) continue
    const name = trimmed.slice(0, colonIndex).trim()
    let value = trimmed.slice(colonIndex + 1).trim()
    if (!name || !value) continue
    let priority = ''
    if (value.endsWith('!important')) {
      value = value.replace(/!important\s*$/, '').trim()
      priority = 'important'
    }
    if (!value) continue
    result.push({ name, value, priority })
  }
  return result
}

/** 浏览器元素的最小面（测试可传任何满足该形状的对象）。 */
export interface MixedModeElementLike {
  tagName: string
  style: {
    getPropertyValue(name: string): string
    getPropertyPriority(name: string): string
    setProperty(name: string, value: string, priority?: string): void
    removeProperty(name: string): void
  }
  getAttribute(name: string): string | null
  setAttribute(name: string, value: string): void
  hasAttribute(name: string): boolean
  removeAttribute(name: string): void
  parentElement: MixedModeElementLike | null
  matches?(selector: string): boolean
  closest?(selector: string): unknown
  getComputedStyle?: () => ClipStyleLike
}

interface StyleBackupEntry {
  name: string
  value: string
  priority: string
  appliedValue?: string
  appliedPriority?: string
}

interface UnlockElementState {
  count: number
}

/** 每个元素被解锁的引用计数（多个段落共享容器时，全部还原后才恢复样式）。 */
const unlockCounts = new Map<Element | MixedModeElementLike, UnlockElementState>()

function readBackup(element: MixedModeElementLike): StyleBackupEntry[] {
  const raw = element.getAttribute(CLAMP_UNLOCKED_BACKUP_ATTR)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as StyleBackupEntry[]) : []
  } catch {
    return []
  }
}

/** 原版 `N$`：备份原内联样式并应用声明。 */
export function applyStyleWithBackup(
  element: MixedModeElementLike,
  declarations: UnlockDeclaration[],
): boolean {
  if (declarations.length === 0) return false
  const backup = readBackup(element)
  const applied = new Set<StyleBackupEntry>()
  for (const declaration of declarations) {
    let entry = backup.find((item) => item.name === declaration.name)
    if (!entry) {
      entry = {
        name: declaration.name,
        value: element.style.getPropertyValue(declaration.name),
        priority: element.style.getPropertyPriority(declaration.name),
      }
      backup.push(entry)
    }
    applied.add(entry)
  }
  if (!element.hasAttribute(CLAMP_UNLOCKED_ATTR)) {
    element.setAttribute(CLAMP_UNLOCKED_ATTR, '1')
  }
  for (const declaration of declarations) {
    element.style.setProperty(declaration.name, declaration.value, declaration.priority)
  }
  for (const entry of applied) {
    entry.appliedValue = element.style.getPropertyValue(entry.name)
    entry.appliedPriority = element.style.getPropertyPriority(entry.name)
  }
  element.setAttribute(CLAMP_UNLOCKED_BACKUP_ATTR, JSON.stringify(backup))
  return true
}

function restoreElementStyles(element: MixedModeElementLike): void {
  const backup = readBackup(element)
  for (const entry of backup) {
    if (entry.priority) {
      element.style.setProperty(entry.name, entry.value, entry.priority)
    } else {
      element.style.removeProperty(entry.name)
    }
  }
  element.removeAttribute(CLAMP_UNLOCKED_BACKUP_ATTR)
  element.removeAttribute(CLAMP_UNLOCKED_ATTR)
}

function getStyleOf(element: Element | MixedModeElementLike): {
  style: ClipStyleLike
  tagName: string
} {
  if (typeof getComputedStyle === 'function') {
    return {
      style: getComputedStyle(element as Element) as unknown as ClipStyleLike,
      tagName: element.tagName,
    }
  }
  const like = element as MixedModeElementLike
  return { style: like.getComputedStyle?.() ?? {}, tagName: like.tagName }
}

/** 原版 `W6t`：从公共祖先向上（<=12 层）找到第一个截断类型。 */
export function walkClipType(
  element: Element | MixedModeElementLike | null,
  maxDepth = 12,
): { element: Element | MixedModeElementLike; type: MixedModeClipType } | null {
  let current: Element | MixedModeElementLike | null = element
  let depth = 0
  while (current && depth <= maxDepth) {
    const { style, tagName } = getStyleOf(current)
    const metrics = {
      scrollWidth:
        typeof (current as Element).scrollWidth === 'number' ? (current as Element).scrollWidth : 0,
      clientWidth:
        typeof (current as Element).clientWidth === 'number' ? (current as Element).clientWidth : 0,
      scrollHeight:
        typeof (current as Element).scrollHeight === 'number'
          ? (current as Element).scrollHeight
          : 0,
      clientHeight:
        typeof (current as Element).clientHeight === 'number'
          ? (current as Element).clientHeight
          : 0,
    }
    const type = detectClipType(style, metrics)
    if (type) return { element: current, type }
    const tag = tagName.toUpperCase()
    if (isClipBoundary(tag, style) || tag === 'BODY' || tag === 'HTML') break
    current = current.parentElement
    depth += 1
  }
  return null
}

/** 原版 `Q6t`：该截断类型在 dualUnlock 模式下是否「可解锁」（不解锁就不降级仅译文）。 */
export function isUnlockableClip(type: MixedModeClipType, config: MixedModeConfig): boolean {
  if (!config.dualUnlock) return false
  if (type !== 'lineClamp' && type !== 'nowrap') return false
  return parseDualUnlockStyle(config.dualUnlockStyle).length > 0
}

/**
 * 原版 `Q6t()` 的完整解锁入口（`YP()` → `G6t()` → `Q6t()` → `n5t()`）：
 * 1. 只有 `dualUnlock === true` 才会调用 `n5t()`（出厂默认 `dualUnlock:false` ⇒ 不解锁）；
 * 2. 仅 `lineClamp` / `nowrap` 两类截断可解锁；
 * 3. `n5t()` 起点是段落公共祖先容器 `container`（不是检测到截断的祖先）。
 *
 * ⚠️ 不要用 `autoDualUnlock` 当开关：它属于原版 `VEt()` 布局引擎（D-240 未复刻），
 * 出厂默认 `true`；误用会在默认配置下给祖先写 `overflow:auto`，把右浮动元素变成
 * BFC（实测 gpe.wikipedia：`section` 高度变成信息框高度，References 被推到信息框下方）。
 */
export function maybeApplyDualUnlock(
  container: Element | MixedModeElementLike | null,
  config: MixedModeConfig | null,
): (() => void) | null {
  if (!container || !config || !config.dualUnlock) return null
  const found = walkClipType(container, 12)
  if (!found || !isUnlockableClip(found.type, config)) return null
  return applyDualUnlock(container, config)
}

/** 原版 `V6t` / `G6t` / `YP()`：决定一段是双语还是仅译文。 */
export function resolveParagraphTranslationMode<T extends 'dual' | 'translation'>(
  baseMode: T,
  container: Element | MixedModeElementLike | null,
  config: MixedModeConfig | null,
): T | 'translation' {
  if (baseMode !== 'dual' || !config || !container) return baseMode
  if (config.translationOnlySelectors.length > 0) {
    const selector = config.translationOnlySelectors.join(',')
    let matched = false
    try {
      matched = Boolean(
        container.closest
          ? container.closest(selector)
          : container.matches
            ? container.matches(selector)
            : false,
      )
    } catch {
      matched = false
    }
    if (matched) return 'translation'
  }
  if (!config.translationOnlyDetect.enabled) return baseMode
  const found = walkClipType(container, 12)
  if (!found) return baseMode
  if (isUnlockableClip(found.type, config)) return baseMode
  if (!config.translationOnlyDetect.triggerTypes.has(found.type)) return baseMode
  return 'translation'
}

/**
 * 原版 `n5t`（带引用计数与可还原备份）：对容器及祖先应用解锁样式。
 * 返回清理函数（还原段落时调用）；无样式可应用返回 null。
 */
export function applyDualUnlock(
  container: Element | MixedModeElementLike | null,
  config: MixedModeConfig,
): (() => void) | null {
  if (!container) return null
  const declarations = parseDualUnlockStyle(config.dualUnlockStyle)
  if (declarations.length === 0) return null
  const overflowAuto: UnlockDeclaration[] = [
    { name: 'overflow', value: 'auto', priority: 'important' },
  ]
  const touched: (Element | MixedModeElementLike)[] = []
  let current: Element | MixedModeElementLike | null = container
  let depth = 0
  let appliedAny = false
  while (current && depth <= config.dualUnlockMaxDepth) {
    const currentLike = current as MixedModeElementLike
    const { tagName } = getStyleOf(current)
    let appliedHere = false
    if (applyStyleWithBackup(currentLike, declarations)) appliedHere = true
    // 原版 `n5t` 在应用声明**之后**重新取计算样式做边界判断（应用
    // `overflow: auto` 后会让当前元素命中 `overflow === "auto"` 而停止上探）。
    const { style: afterStyle } = getStyleOf(current)
    const decision = unlockWalkDecision(tagName, afterStyle)
    if (decision.applyOverflowAuto && applyStyleWithBackup(currentLike, overflowAuto)) {
      appliedHere = true
    }
    if (appliedHere) {
      appliedAny = true
      touched.push(current)
      const state = unlockCounts.get(current)
      if (state) state.count += 1
      else unlockCounts.set(current, { count: 1 })
    }
    const tag = tagName.toUpperCase()
    if (decision.stop || tag === 'BODY' || tag === 'HTML') break
    current = current.parentElement
    depth += 1
  }
  if (!appliedAny) return null
  let restored = false
  return () => {
    if (restored) return
    restored = true
    for (const element of touched) {
      const state = unlockCounts.get(element)
      if (!state) continue
      state.count -= 1
      if (state.count > 0) continue
      unlockCounts.delete(element)
      restoreElementStyles(element as MixedModeElementLike)
    }
  }
}

/** 测试 / 调试用：当前仍处于解锁状态的元素数量。 */
export function unlockedElementCount(): number {
  return unlockCounts.size
}
