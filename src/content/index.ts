/**
 * 内容脚本入口。
 *
 * 证据：DESIGN §12 —— DOM 落点三层结构、inline/block 判定、状态属性。
 * 参见 docs/DESIGN.md §2（取消）、§12。
 */

import { POSITION_ATTR, STATE_ATTR } from '../shared/constants.ts'
// 类型导入会被擦除 —— content 侧不打包 zod（运行时校验只在 background 做）。
import type { UserSettings } from '../shared/schema/user-settings.ts'
import {
  buildInnerClassList,
  buildTargetWrapper,
  buildTranslationHtml,
  buildWrapperClassList,
} from './renderer.ts'
import { isRtl } from '../shared/lang.ts'
import { scanParagraphs, type Paragraph } from './scanner.ts'
import { resolveSourceLanguage } from './source-language.ts'

/** 当前页面状态。 */
interface PageState {
  settings: UserSettings | null
  /** 正在翻译的段落 id 集合。 */
  pending: Set<number>
  /** 已翻译的段落 id 集合。 */
  translated: Set<number>
  /** 本次翻译会话的取消控制器。 */
  controller: AbortController | null
  /** 段落索引表。 */
  paragraphs: Paragraph[]
  errorCount: number
}

const state: PageState = {
  settings: null,
  pending: new Set(),
  translated: new Set(),
  controller: null,
  paragraphs: [],
  errorCount: 0,
}

/**
 * 从 background 取设置。
 *
 * 运行时校验（zod）在 background 侧完成（SPEC §5.3），
 * content 侧只消费校验后的结果 —— 避免把 zod 打进 content bundle。
 */
async function loadSettings(): Promise<UserSettings | null> {
  try {
    const response = (await chrome.runtime.sendMessage({
      type: 'config:get',
      payload: {},
    })) as { ok?: boolean; data?: { value?: UserSettings } }
    if (response?.ok === true && response.data?.value) {
      state.settings = response.data.value
      return state.settings
    }
  } catch {
    // background 未就绪
  }
  return null
}

/** 设置 `<html>` 上的状态属性。证据：DESIGN §12.6、§12.7。 */
function applyState(mode: 'dual' | 'translation', position: 'before' | 'after'): void {
  document.documentElement.setAttribute(STATE_ATTR, mode)
  document.documentElement.setAttribute(POSITION_ATTR, position)
}

/** 渲染一个段落的译文。 */
function renderParagraph(paragraph: Paragraph, translation: string): void {
  const settings = state.settings
  if (!settings) return

  const rule = settings.generalRule
  const wrapper = buildWrapperClassList({
    inline: paragraph.inline,
    translationClasses: rule.translationClasses,
  })
  const inner = buildInnerClassList()

  // 内层三层（kN 的产出）
  const innerHtml = buildTranslationHtml({
    targetWrapperTag: rule.targetWrapperTag,
    classList: wrapper,
    innerClassList: inner,
    html: translation,
    inline: paragraph.inline,
    wrapperPrefix: rule.wrapperPrefix,
    wrapperSuffix: rule.wrapperSuffix,
    translationPosition: settings.translationPosition,
    translationMode: settings.translationMode,
  })

  // 最外层 wrapper（Rt 层，证据：chunk_e2.js 的 e2）
  const html = buildTargetWrapper({
    targetWrapperTag: rule.targetWrapperTag,
    html: innerHtml,
    targetLanguage: settings.targetLanguage,
    rtl: isRtl(settings.targetLanguage),
  })

  // 插入到公共祖先容器内。
  //
  // 注意：译文 HTML 可能是**多个顶层节点**——
  // 块级 + smart 前缀时是 `<br/><font outer><font inner>…</font></font>`
  // （`<br/>` 在 wrapper 之前，与原版 `kN` 的 `p.join("")` 行为一致）。
  // 因此必须插入 template 的**全部子节点**，只取 firstElementChild 会丢掉 wrapper。
  const container = paragraph.container
  const template = document.createElement('template')
  template.innerHTML = html
  const nodes = Array.from(template.content.childNodes)
  if (nodes.length === 0) return

  if (settings.translationPosition === 'before') {
    // before 模式：原版 `p.reverse().join("")` + `f(html)`，
    // 即 wrapper 在最外层、`<br/>` 在其内 —— 由 buildTranslationHtml 已保证顺序，
    // 这里只需整体插到容器开头。
    const fragment = document.createDocumentFragment()
    fragment.append(...nodes)
    container.insertBefore(fragment, container.firstChild)
  } else {
    const fragment = document.createDocumentFragment()
    fragment.append(...nodes)
    container.appendChild(fragment)
  }
  state.translated.add(paragraph.id)
}

/** 通知 background 状态变化。 */
async function reportStatus(): Promise<void> {
  try {
    await chrome.runtime.sendMessage({
      type: 'status:changed',
      payload: {
        translated: state.translated.size > 0,
        mode: state.settings?.translationMode ?? 'dual',
        translatedCount: state.translated.size,
        running: state.pending.size > 0,
        errorCount: state.errorCount,
      },
    })
  } catch {
    // background 未就绪：忽略
  }
}

/** 请求 background 翻译。 */
async function requestTranslation(
  texts: string[],
  from: string,
  to: string,
): Promise<string[] | null> {
  try {
    const response = await chrome.runtime.sendMessage({
      type: 'translate:with-service',
      payload: { texts, to, from, service: state.settings?.translationService ?? 'bing' },
    })
    if (!response || typeof response !== 'object') return null
    if ('ok' in response && response.ok === true) {
      const data = response.data as { text?: string[] }
      return data.text ?? null
    }
    return null
  } catch {
    return null
  }
}

/** 执行整页翻译。 */
async function translatePage(payload: { to?: string; from?: string }): Promise<void> {
  const settings = state.settings ?? (await loadSettings())
  if (!settings) {
    console.warn('[content] 无法获取设置，翻译中止')
    return
  }

  // 取消在途翻译（DESIGN §2.4）
  state.controller?.abort('restarted')
  const controller = new AbortController()
  state.controller = controller
  state.pending.clear()
  state.translated.clear()
  state.errorCount = 0

  const to = payload.to ?? settings.targetLanguage
  applyState(settings.translationMode, settings.translationPosition)

  // 扫描段落
  const rule = settings.generalRule
  // 原版扫的是**整个文档**（排除项除外）：generalRule.bodyRule 圈出的
  // 「文章」用于 AI 上下文，不缩小翻译范围（对照实采：原版也译页脚与导航）。
  const { paragraphs } = scanParagraphs({
    root: document.body,
    blockMinWordCount: rule.blockMinWordCount,
    blockMinTextCount: rule.blockMinTextCount,
    paragraphMinTextCount: rule.paragraphMinTextCount,
    paragraphMinWordCount: rule.paragraphMinWordCount,
    selectors: rule.selectors,
    excludeSelectors: rule.excludeSelectors,
    stayOriginalSelectors: rule.stayOriginalSelectors,
    extraInlineSelectors: rule.extraInlineSelectors,
    extraBlockSelectors: rule.extraBlockSelectors,
    excludeTags: rule.excludeTags,
    stayOriginalTags: rule.stayOriginalTags,
    inlineTags: rule.inlineTags,
    allBlockTags: rule.allBlockTags,
  })
  state.paragraphs = paragraphs

  if (paragraphs.length === 0) {
    await reportStatus()
    return
  }

  // 按服务限流切批
  const batchSize = 8
  for (let i = 0; i < paragraphs.length; i += batchSize) {
    if (controller.signal.aborted) return
    const batch = paragraphs.slice(i, i + batchSize)
    const texts = batch.map((p) => p.text)

    // 源语言（DESIGN §3.3）：用户指定 → 页面声明 → 客户端本地检测 → 兜底
    const from = payload.from ?? (await resolveSourceLanguage(texts, settings))

    const translations = await requestTranslation(texts, from, to)
    if (!translations) {
      state.errorCount += batch.length
      continue
    }
    batch.forEach((paragraph, index) => {
      const translation = translations[index]
      if (typeof translation === 'string' && translation) {
        renderParagraph(paragraph, translation)
      } else {
        state.errorCount += 1
      }
    })
    await reportStatus()
  }

  await reportStatus()
}

/** 消息监听（来自 background 的指令）。 */
chrome.runtime.onMessage.addListener((raw) => {
  const message = raw as { type?: string; payload?: Record<string, unknown> }
  switch (message.type) {
    case 'translate:start':
      void translatePage(message.payload as { to?: string; from?: string })
      return false
    case 'mode:changed': {
      const mode = message.payload?.mode
      if (mode === 'dual' || mode === 'translation') {
        if (state.settings) {
          state.settings.translationMode = mode
          applyState(mode, state.settings.translationPosition)
        }
      }
      return false
    }
    default:
      return false
  }
})

/** 初始化。 */
void (async () => {
  const settings = await loadSettings()
  if (settings) {
    applyState(settings.translationMode, settings.translationPosition)
  }
})()
