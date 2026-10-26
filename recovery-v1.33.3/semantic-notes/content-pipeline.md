# 内容翻译管线语义注记

- **段落判定**：blockMinTextCount≈32（CJK）/词数≥14（西文）双门限，与 `section generalRule` 对齐；旁路白名单: `notranslate`,translate=no、code/pre/数学公式等（SKIP_TAGS）。
- **双语渲染**：原文包裹 `mt-o`（仅译文模式时透明占位），译文 `.mt-x`（段内）或 `.mt-para`（独立块）；点击译文在双/单模式切换，与原插件行为一致。
- **主题**：`Gn.js`(translationThemePatterns) 与 `default_config.translationThemePatterns` 对应，原版有 10+ `theme`（opaque/backdrop/verbatim 等）。
- **动态更新**：MutationObserver + 900ms debounce 增量处理（`dom-observer` marker）。
- **批量与限速**：content 侧 24 段一批、3 并发池；background 侧服务 4 并发组 + 服务各自 RateLimiter。
- **缓存**：每帧 LRU 500 条 `from>to>text`。
- **原版差异**：原版权富翻译支持 HTML 标签占位（`placeholderDelimiters`「{v}」体系，rich id `data-dl-uid`），本版复刻为句段级（无标签占位），如需完整标签级富文本可参考 `rich-translate-engine` marker 定位的 `content_main/00008`。
