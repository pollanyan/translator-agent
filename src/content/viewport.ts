/**
 * 首屏优先的段落排序。
 */
import type { Paragraph } from './scanner.ts'

/**
 * 首屏优先：把视口内的段落排到前面。
 *
 * 原版：`immediateTranslationScrollLimitScreens` = 1（首屏 1 屏），
 * 配合 `visibleObserverScreens` 的 IntersectionObserver 滚动补齐。
 *
 * 证据：recovery/original-default-config.json → `immediateTranslationScrollLimitScreens`
 */
export function orderByViewport(paragraphs: Paragraph[], screens = 1): Paragraph[] {
  const viewportHeight = typeof window === 'undefined' ? 0 : window.innerHeight
  if (!viewportHeight) return paragraphs
  const limit = viewportHeight * (1 + Math.max(0, screens))
  const near: Paragraph[] = []
  const far: Paragraph[] = []
  for (const paragraph of paragraphs) {
    const rect = paragraph.container.getBoundingClientRect()
    if (rect.top < limit && rect.bottom > -limit) near.push(paragraph)
    else far.push(paragraph)
  }
  return [...near, ...far]
}

