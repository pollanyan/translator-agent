# Chrome Web Store Listing — XiangYi · Page Turner AI Bilingual Translator

> Last Updated: 2026-12-28（搜索关键词优化：标题/描述加高频检索词）

## Store Listing

**Extension Name** [REQUIRED]

XiangYi · Page Turner AI Bilingual Translator

**Short Description** [REQUIRED]

Free bilingual web page translation with side-by-side reading, selection and hover translation; Google, Microsoft and AI models.

**Detailed Description** [REQUIRED]

XiangYi · Page Turner translates web pages side by side so you can read the original text and its translation together, without losing the page layout.

Free translation engines are built in and ready to use with no account or API key. You can also configure your own AI models for more natural, context-aware translations.

Choose how to read: show original and translation together, show translation only, or translate as you scroll. Translate selected text on the fly, hover over a phrase for a quick translation, or translate the full page with a single click.

Your settings, custom models, and glossaries stay in your browser. Translated text is sent to the translation service you select in order to receive a translation; no usage telemetry is collected.

Install the extension, open any webpage, and click the toolbar button to start translating. Use the settings page to pick your engines, languages, and reading style.

**搜索关键词（Store Search Terms）** — 按微软官方规则：最多 7 个词/短语、合计最多 21 个单词、每项 ≤30 字符

中文（7 项 / 7 词，已避开标题与描述中的重复词）：

```
网页翻译 双语对照 划词翻译 悬停翻译 AI翻译 大模型翻译 多语言翻译
```

English（7 项 / 14 words，each ≤30 chars；avoid repeating Title/Description）：

```
web translator, bilingual translation, side-by-side translation, selection translate, hover translate, AI translator, language translator
```

**商店字段规则（微软官方文档 Publish a Microsoft Edge extension · Step 7）**

- `Extension name`、`Short description` 来自 manifest，在 Partner Center 的 Store listings 页**只读**；
  要改必须修改 `public/_locales/*/messages.json` 的 `extensionName` / `extensionDescription`，重新打包上传新版本（且版本号必须递增）。
- `Description` 在 Store listings 页可直接编辑，每种语言必填，**250–10,000 字符**。
- `Search terms` 可选，每种语言可填不同词，最多 **7 个词/短语**、合计最多 **21 个单词**、每项 **≤30 字符**。

**Category** [REQUIRED]

Productivity

**Single Purpose** [REQUIRED]

Translate web pages and selected text into a bilingual side-by-side view.

**Primary Language** [REQUIRED]

English (Simplified Chinese also available)

## Graphics & Assets

| Asset                          | Dimensions  | Status      | Filename                                           |
| ------------------------------ | ----------- | ----------- | -------------------------------------------------- |
| Store Icon [REQUIRED]          | 128×128 PNG | ✅ Ready    | `dist/icons/128.png` (also `public/icons/128.png`) |
| Screenshot 1 [REQUIRED]        | 1280×800    | ✅ Ready    | `store-assets/screenshot-1-bilingual.png`          |
| Screenshot 2 [RECOMMENDED]     | 420×760     | ✅ Ready    | `store-assets/screenshot-2-popup.png`              |
| Screenshot 3 [RECOMMENDED]     | 1280×800    | ✅ Ready    | `store-assets/screenshot-3-options.png`            |
| Small Promo Tile [RECOMMENDED] | 440×280     | ⬜ Optional | —                                                  |

### Screenshot Notes

All screenshots were captured from a real browser with `dist/` loaded and the extension's translation pipeline exercised (mock translation responses, no real network keys). Screenshot 2 is a popup screenshot (420×760); the Chrome Web Store requires at least one 1280×800 or 640×400 screenshot, satisfied by screenshots 1 and 3.

## Permissions Justification

Every permission in `public/manifest.json` and its user-facing purpose:

| Permission              | Type             | Justification                                                                                                                                                                                                                       |
| ----------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage`               | permissions      | Saves your language choices, translation engine settings, custom AI model configurations, and glossaries locally in your browser so they persist across sessions.                                                                   |
| `activeTab`             | permissions      | Lets the toolbar button translate the webpage you are currently viewing when you click it, without requesting access to tabs you have not activated.                                                                                |
| `scripting`             | permissions      | Injects the translation content script into the page you ask to translate so original text can be identified and translated text can be displayed in place.                                                                         |
| `contextMenus`          | permissions      | Adds "Translate selected text" and page translation items to the right-click menu for quick translation of selections.                                                                                                              |
| `declarativeNetRequest` | permissions      | Adjusts request headers when needed for translation services to respond correctly to pages that restrict cross-origin requests.                                                                                                     |
| `<all_urls>`            | host_permissions | Web page translation must run on any site the user chooses to translate, and selected text must be read from and displayed on that page. Access is only used after the user starts a translation; no browsing history is collected. |

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No analytics or telemetry is collected. The extension only processes page text for the translation feature the user explicitly triggers.

| Data Type                    | Collected?                          | Transmitted Off-Device?                  | Purpose                                      | Shared with Third Parties?                     |
| ---------------------------- | ----------------------------------- | ---------------------------------------- | -------------------------------------------- | ---------------------------------------------- |
| Personally identifiable info | No                                  | No                                       | —                                            | No                                             |
| Authentication info          | Only if user configures own API key | Only to the user-configured AI provider  | Authenticate user's own translation requests | Only to the provider the user chose            |
| Website content              | Only when user triggers translation | Yes, to the selected translation service | Produce the translation the user requested   | Only to the translation service the user chose |
| Web history                  | No                                  | No                                       | —                                            | No                                             |
| User activity                | No                                  | No                                       | —                                            | No                                             |

### Data Use Certification

- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL** [REQUIRED]

https://pollanyan.github.io/translator-agent/ (source: `PRIVACY.md`, published via `.github/workflows/pages.yml`)

## Distribution

**Visibility**: Public
**Regions**: All regions

## Developer Info

**Publisher Name** [REQUIRED]

pollanyan

**Contact Email** [REQUIRED]

⬜ Fill in a monitored email address before submission.

**Support URL / Email** [RECOMMENDED]

https://github.com/pollanyan/translator-agent/issues

**Homepage URL** [RECOMMENDED]

https://github.com/pollanyan/translator-agent

## Version History

| Version | Date       | Changes                                                                                                                                                                                                                                                                                                                                                                                                                                | Status |
| ------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 0.0.498 | 2026-12-23 | Initial store submission candidate: bilingual page translation, free engines, custom AI models, selection and hover translation.                                                                                                                                                                                                                                                                                                       | Draft  |
| 0.0.499 | 2026-12-24 | Hide the redundant "More translation services" item on the translation-services settings page; make AI provider speed tests work before the provider is saved (request-header rule for every request URL).                                                                                                                                                                                                                             | Draft  |
| 0.0.500 | 2026-12-24 | Fix built-in OpenAI/Claude default endpoints; keep the service-row speed-test result clear of the default/action buttons at all widths.                                                                                                                                                                                                                                                                                                | Draft  |
| 0.1.4   | 2026-12-31 | YouDao public dictionary pronunciation (US/UK phonetics and audio) for English words with local TTS fallback; language-scoped Chinese voice selection; speed-test/save buttons show spinner and progress feedback with a fixed footer that never covers form content.                                                                                                                                                                  | Draft  |
| 0.1.3   | 2026-12-30 | Fix AI bilingual / translation-only mode switch dropping hyperlinks (custom AI provider rich-text HTML form, re-translate on HTML-form upgrade, preserve inline `<a id=N>` placeholders).                                                                                                                                                                                                                                              | Draft  |
| 0.1.2   | 2026-12-29 | Bilingual display-line heading merge (TradingView H1) and custom AI expert save/list sync; create-drawer Save button now uses the primary style. Includes store listing title/description keyword optimization.                                                                                                                                                                                                                        | Draft  |
| 0.1.1   | 2026-12-26 | First public release (Edge Add-ons). Bilingual page translation, Google/Microsoft free engines, DeepL/OpenAI/Claude/Gemini and custom AI providers, AI refinement and glossary, selection/hover translation, 814 site rules, 22 UI languages. Also fixes: popup main button now reports the top-frame status when a hidden iframe precedes the article; WordPress `wp-block-table` single-cell script blocks are no longer translated. | Draft  |

## Review Notes

### Known Issues / Limitations

- The extension requests `<all_urls>` host access because it translates arbitrary web pages chosen by the user; it does not collect browsing history or run telemetry.
- A monitored contact email must be supplied in the Chrome Developer Dashboard before the first submission; you may use the GitHub Issues URL above for support.

### Rejection History

| Date | Reason | Fix Applied | Resubmitted |
| ---- | ------ | ----------- | ----------- |
