/**
 * 翻译进行中的 loading 指示器（ALIGNMENT D-027，改造期 M-004）。
 *
 * **原版 v1.34.4 的 DOM 契约**，逐条带 `content_main.js` 字符偏移
 * （`~/translator-agent-original-plugin/content_main.js`，4.0 MB 完整 bundle）：
 *
 * | 偏移 | 原文 | 含义 |
 * |---|---|---|
 * | @147283 | `Ue="immersiveTranslate", V="immersive-translate"` | dataset 前缀 / 类名前缀 |
 * | @149788 | `Rt=\`${V}-target-wrapper\`` | 译文 wrapper 类名 |
 * | @149316 | `KE=\`${Ue}LoadingId\`, Mv=\`data-${V}-loading-id\`` | loading 属性名 |
 * | @1365772 | `RL()` → `` `${r} <font class="${n} notranslate"></font>` `` | 内容模板（r = `&#160;`） |
 * | @1366032 | `KNe()` → `` `${V}-loading-${t}` `` | 主题类名；`loadingTheme="spinner"` |
 * | @1366080 | `Qm()` → `createElement(targetWrapperTag)` + `classList.add("notranslate", Rt)` + `translate=no` + `lang` + `dataset[KE]=id` | 元素构造 |
 * | @1366425 | `NL()` → `querySelectorAll(\`[${Mv}]\`).forEach(remove)` | 会话结束全清 |
 * | @2341477 | `Qm(t, "", r)` 在批次开始处创建模板 | 逐批插入 |
 * | @2369288 | `NL(document)` 在会话还原/取消时调用 | 兜底清理 |
 * | @2342002 | `a && W9(t,k,L)` | loading 与译文 wrapper 一样走**延迟显示**：视口外先 `display:none` |
 *
 * 采集器（`tests/comparison/collect.ts`）的「翻译完成」判据依赖页面上
 * `[data-immersive-translation-loading-id], [class*="immersive-translate-loading"]`
 * 归零。此前本项目完全没有 loading 元素 ⇒ 判据在「等下一批」的间隙里
 * 会误判收工（D-027 记录的假漏译竞态）。
 *
 * ⚠️ **插入位置**：原版把 loading 插在**段落容器内部**、紧邻 rootNodes
 * （`entry.js:23433-23448`：`zp(ctx, u1(ctx, k.rootNodes, O), k.commonAncestorContainer, [L], O, true)`）。
 * 旧实现（本文件 v0.0.55 及以前）插在**段落容器的下一个兄弟**（容器外）⇒
 * 该插入产生的 MutationObserver 变更，其 target 落在容器之外
 * ⇒ 原版 `vge()` 的 dirty-root 折算命中**更大的祖先**
 * ⇒ `c2()` 把那一大片容器的译文全部清掉（实测 307 个 wrapper）
 * ⇒ 视口外的段落永久丢译文（F-072，对比矩阵 P2-C1「漏译 7/197」）。
 * 现在按原版插进容器内部，并开启 `zp()` 的 `o=true`（重复 wrapper 检测）。
 */

import { deferredRender } from './deferred-render.ts'
import { insertAtAnchor, resolveInsertAnchor } from './dom-insert.ts'

/** 原版 `Mv`：`data-${V}-loading-id`。 */
export const LOADING_ATTR = 'data-immersive-translate-loading-id'
/** 原版 `Rt`：`${V}-target-wrapper`。 */
export const TARGET_WRAPPER_CLASS = 'immersive-translate-target-wrapper'
/** 原版 `KNe()`：`immersive-translate-loading-spinner`（默认 theme）。 */
export const LOADING_SPINNER_CLASS = 'immersive-translate-loading-spinner'

/** 原版 `loadingTheme="text"` 的类名：三个点由 CSS `:before` 生成。 */
export const LOADING_TEXT_CLASS = 'immersive-translate-loading-text'

/** loading 元素的 `id` 前缀（避免与页面已有 id 冲突）。 */
const ID_PREFIX = 'imt-loading-'

/**
 * 在整页范围内（**含 Shadow DOM**）按选择器查找元素。
 *
 * ⚠️ `document.querySelectorAll` **不穿透影子根**，而原版遍历器
 * `il()` 是自建 DFS、显式支持 `shadowRoot`（同 F-327 的扫描器缺口）。
 * 影子树里的段落插的 loading 若用 `document.querySelectorAll` 找，
 * 永远找不到 ⇒ 译文渲染后 loading 残留（实测 `shadow-dom.html` 的
 * 开放影子根里留下 `data-immersive-translate-loading-id="2"` 的空占位）。
 */
function queryAllDeep(selector: string, root: ParentNode = document): Element[] {
  const out = [...root.querySelectorAll(selector)]
  for (const host of root.querySelectorAll('*')) {
    const shadow = (host as Element & { shadowRoot?: ShadowRoot | null }).shadowRoot
    if (shadow) out.push(...queryAllDeep(selector, shadow))
  }
  return out
}

/** 同 `queryAllDeep`，但按 `id` 找（`document.getElementById` 同样不穿透影子根）。 */
function getByIdDeep(id: string): Element | null {
  const found = queryAllDeep(`[id="${id.replace(/["\\]/g, '\\$&')}"]`)
  return found[0] ?? null
}

/** 判断节点是不是我们自己插入的 loading 元素（动态重扫要忽略它）。 */
export function isLoadingElement(node: Node | null): boolean {
  return node instanceof Element && node.hasAttribute(LOADING_ATTR)
}

/**
 * loading 主题（原版顶层 `loadingTheme`）：spinner / text / none。
 * 缺省 `spinner`（与原版出厂一致）。
 */
export type LoadingTheme = 'spinner' | 'text' | 'none'

/** 原版 `Qm()`：构造一个 loading 元素。 */
export function createLoadingElement(
  id: string,
  targetLanguage: string,
  theme: LoadingTheme = 'spinner',
): HTMLElement {
  const element = document.createElement('font')
  element.classList.add('notranslate', TARGET_WRAPPER_CLASS)
  element.setAttribute('translate', 'no')
  element.setAttribute('lang', targetLanguage)
  element.setAttribute(LOADING_ATTR, id)
  element.id = `${ID_PREFIX}${id}`
  if (theme === 'none') {
    // 「不显示」：只留占位，不渲染 spinner（DOM 结构与原版一致，便于还原）。
    element.appendChild(document.createTextNode('\u00a0 '))
    return element
  }
  // 原版 `RL()`：`&#160; <font class="immersive-translate-loading-spinner notranslate"></font>`
  element.appendChild(document.createTextNode('\u00a0 '))
  if (theme === 'text') {
    // 原版 `loadingTheme="text"` 走的是 **CSS `:before`**，不是 DOM 文本节点：
    // ```css
    // .immersive-translate-loading-text:before { content: "..." }
    // ```
    // （`styles/inject.css`）⇒ 元素必须带 `immersive-translate-loading-text` 类，
    // 三个点由 CSS 生成。此前本项目直接往元素里塞 `'…'` 文本节点
    // ⇒（1）类名缺失、CSS 规则永不命中；（2）字符是单省略号而非三个点，
    // 与原版 DOM 结构及渲染结果都不一致。
    const text = document.createElement('font')
    text.classList.add(LOADING_TEXT_CLASS, 'notranslate')
    element.appendChild(text)
    return element
  }
  const spinner = document.createElement('font')
  spinner.classList.add(LOADING_SPINNER_CLASS, 'notranslate')
  element.appendChild(spinner)
  return element
}

/** 待插 loading 的段落（原版 `k`）。 */
export interface LoadingTarget {
  /** 段落 id（loading 元素的 `LOADING_ATTR` 值）。 */
  id: number
  /** 段落公共祖先容器（原版 `k.commonAncestorContainer`）—— loading 的落点。 */
  container: Element
  /**
   * 段落的 rootNodes（原版 `k.rootNodes`）—— 决定 loading 的插入锚点
   * （`u1(ctx, rootNodes, position)`）。
   */
  rootNodes?: readonly Node[]
}

/**
 * 已经插过 loading 的**段落 id**（本次会话内）。
 *
 * ⚠️ **为什么需要它**（2026-12-12 · F-365）：
 *
 * 原版 `Kv()`（`content_main.js` @2562700 附近）**一次拿到全部段落**，
 * 在**任何译文回来之前**就为每个段落插一次 loading
 * ⇒ 同一段落**一辈子只插一次** loading。
 *
 * 我方按**批次**推进（`src/content/index.ts` 的 `mapWithConcurrency`），
 * 同一个段落的**分片可能落在不同批次**（批次边界切在句子中间 —— 这正是
 * `partAccumulator` 存在的原因）⇒ 同一段落会**第二次**进入 `showLoadingFor()`。
 *
 * 而此时该段落**已经渲染出译文**：批次 1 结束时 `clearLoadingByIds()` 把
 * loading 元素摘掉了，页面上留下的是**译文 wrapper**
 * —— 它同样带 `TARGET_WRAPPER_CLASS`（原版 `Af()` 的 `classList.add("notranslate", jt)`
 * 对 loading 元素也一样）⇒ `zp()` 的 `o=true` 重复检测**必然命中**
 * ⇒ 每次都打一条 `[imt-insert-skip] duplicate wrapper detected` 警告。
 *
 * ⚠️ 那条警告**不是 bug**（原版在同一场景也会打，判定逻辑逐字一致），
 * 但它是我方**批次切分**带来的**噪声**：原版每个段落只插一次，
 * 不该反复探到自己的译文。
 *
 * ⇒ 修法：**按段落 id 记住「已经插过 loading」**，与原版的一次性语义对齐。
 */
const servedParagraphs = new Set<string>()

/**
 * 会话结束 / 取消时清空「已插过 loading」的记录。
 * （原版 `NL(document)` 清页面上的 loading 元素；这里额外清内存态，
 *  否则**重译整页**时旧记录会让 loading 完全不出现。）
 */
export function resetLoadingServed(): void {
  servedParagraphs.clear()
}

/**
 * 为一批待译段落插入 loading（原版在批次开始处 `Qm()` + 逐段 clone）。
 * 幂等：同 id 已有 loading 时不重复插。
 *
 * 落点对齐原版 `zp(ctx, u1(ctx, k.rootNodes, O), k.commonAncestorContainer, [L], O, true)`：
 * **插进段落容器内部**、紧邻 rootNodes，并开启重复译文 wrapper 检测。
 *
 * 返回**本次新建**的元素，供调用方按原版 `W9(t,k,L)` 登记延迟显示。
 */
export function showLoadingFor(
  paragraphs: readonly LoadingTarget[],
  targetLanguage: string,
  theme: LoadingTheme = 'spinner',
  position: 'before' | 'after' = 'after',
): HTMLElement[] {
  const inserted: HTMLElement[] = []
  for (const paragraph of paragraphs) {
    const id = String(paragraph.id)
    // ⚠️ 原版每个段落**只插一次** loading（`Kv()` 一次性遍历全部段落）⇒
    //   这里按段落 id 记住「已服务过」，跨批次也不重复插。
    if (servedParagraphs.has(id)) continue
    if (getByIdDeep(`${ID_PREFIX}${id}`)) {
      servedParagraphs.add(id)
      continue
    }
    const container = paragraph.container
    if (!container.parentNode) continue
    const element = createLoadingElement(id, targetLanguage, theme)
    const anchor = resolveInsertAnchor(container, paragraph.rootNodes ?? [], position)
    // 原版 `zp()` 的 `o=true`：命中已有译文 wrapper ⇒ 跳过插入。
    // 即便跳过也要标记「已服务」——否则同一段落进入下一轮时再次探测、
    // 再次命中，重复输出诊断（F-365 的一次性语义应对所有分支成立）。
    if (!insertAtAnchor(container, anchor, element, { checkDuplicate: true })) {
      servedParagraphs.add(id)
      continue
    }
    servedParagraphs.add(id)
    inserted.push(element)
  }
  return inserted
}

/**
 * 按段落 id 精确移除（原版 `mc(p, id)?.remove()`）。
 * 删之前先 `Fc()` 注销延迟显示登记，避免观察器里留下游离节点。
 */
export function clearLoadingByIds(ids: string[]): void {
  const wanted = new Set(ids)
  for (const element of queryAllDeep(`[${LOADING_ATTR}]`)) {
    if (wanted.has(element.getAttribute(LOADING_ATTR) ?? '')) {
      deferredRender.unregister(element as HTMLElement)
      element.remove()
    }
  }
}

/** 会话结束 / 取消时兜底全清（原版 `NL(document)`）。 */
export function clearAllLoading(root: ParentNode = document): void {
  for (const element of queryAllDeep(`[${LOADING_ATTR}]`, root)) {
    deferredRender.unregister(element as HTMLElement)
    element.remove()
  }
}
