/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * 译文里的「中文 ↔ 拉丁/数字」空格处理。
 *
 * 证据：recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js:10204（`Mb`）
 *       recovery-v1.34.4-unpack/wakaru-unpack/content_main/mK_2.js:10242（`UNe` 切分文本/标签）
 *
 * 原版在服务层对每句译文做这一步（`mK_2.js:17591`）：
 * ```js
 * let q = Mb(text[D], tempSentenceGroup.to, translationInstance.isRichTranslate || false);
 * ```
 *
 * **为什么必须做**：引擎返回的是「Claude开发者平台」，原版渲染出来是
 * 「Claude 开发者平台」—— 差一个空格。抓包实测（`tools/probe-original-dom.mjs`）：
 * 引擎响应 `"IPA转录"` → 原版页面呈现 `"IPA 转录"`。
 * 不做这一步，每一个中英混排的段落都会被对比测试判成「措辞差异」。
 */

/** 一段文本（`isTag` 为真表示这是一段 HTML 标签）。 */
interface Segment {
  text: string
  isTag: boolean
  /** 以中文开头。 */
  startChinese: boolean
  /** 以中文结尾。 */
  endChinese: boolean
}

/** 中文（汉字）判定。原版用 `[\u4e00-\u9fa5]`。 */
const CHINESE_START = /^[\u4e00-\u9fa5]/
const CHINESE_END = /[\u4e00-\u9fa5]$/

/**
 * 切分文本与标签（原版 `UNe`，mK_2.js:10242）。
 */
function splitSegments(text: string): Segment[] {
  const segments: Segment[] = []
  let isTag = false
  let buffer = ''
  const push = (value: string, tag: boolean): void => {
    segments.push({
      text: value,
      isTag: tag,
      startChinese: CHINESE_START.test(value),
      endChinese: CHINESE_END.test(value),
    })
  }
  for (const char of text) {
    if (char === '<' && !isTag) {
      if (buffer) {
        push(buffer, false)
        buffer = ''
      }
      isTag = true
      buffer += char
    } else if (char === '>' && isTag) {
      buffer += char
      push(buffer, true)
      buffer = ''
      isTag = false
    } else {
      buffer += char
    }
  }
  if (buffer) push(buffer, isTag)
  return segments
}

/**
 * 段内插空格（原版 `Mb` 的内部函数 `i`，mK_2.js:10238）。
 */
function insertInSegment(text: string): string {
  return text
    .replace(/([a-zA-Z0-9]+)([\u4e00-\u9fa5]+)/g, '$1 $2')
    .replace(/([\u4e00-\u9fa5]+)([a-zA-Z0-9]+)/g, '$1 $2')
}

/**
 * 给译文插入中英之间的空格。
 *
 * @param text 引擎返回的译文
 * @param targetLanguage 目标语言（原版传 `tempSentenceGroup.to`）
 * @param isRichTranslate 是否富文本翻译（原版传服务实例的 `isRichTranslate`）
 *
 * 口径（原版 `Mb`）：
 * - **非富文本**：整段做正则插空格；
 * - **富文本**：目标语言不是中文（`zh*`）或译文里没有拉丁字母 → **原样返回**；
 *   否则按「文本/标签」分段，只在**标签边界**处按中英判断插空格，
 *   段内再做正则插空格。
 */
export function insertCjkSpacing(
  text: string,
  targetLanguage: string,
  isRichTranslate: boolean,
): string {
  if (!isRichTranslate) return insertInSegment(text)
  if (!targetLanguage.startsWith('zh') || !/[a-zA-Z]/.test(text)) return text

  const segments = splitSegments(text)
  for (let index = 0; index < segments.length; index += 1) {
    const current = segments[index]
    if (current.isTag) continue

    // 上一个非标签段
    let previous = segments[index - 1]
    let previousIndex = index
    while (previous?.isTag) {
      previousIndex -= 1
      previous = segments[previousIndex - 1]
    }
    // 下一个非标签段
    let next = segments[index + 1]
    let nextIndex = index
    while (next?.isTag) {
      nextIndex += 1
      next = segments[nextIndex + 1]
    }

    if (previous?.endChinese && !current.startChinese) {
      previous.text = `${previous.text} `
    }
    if (!current.endChinese && next?.startChinese) {
      next.text = ` ${next.text}`
    }
    current.text = insertInSegment(current.text)
  }
  return segments.map((segment) => segment.text).join('')
}
