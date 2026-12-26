# 象译 · 翻页通事 v{{VERSION}}

免费的（原文 / 译文）双语对照网页翻译扩展，支持谷歌翻译、微软翻译与大模型翻译，默认免 API Key 即可使用。

## 主要特性

- **双语对照 / 仅译文一键切换**：按段落把译文就地插在原文旁边，保留原文、链接与页面样式
- **常用引擎开箱即用**：内置谷歌翻译、微软翻译（默认免密钥），无需注册即可翻译；另支持 DeepL、OpenAI、Claude、Gemini 与自定义 OpenAI 兼容服务
- **大模型翻译**：可结合上下文、AI 精翻、AI 专家提示词、AI 术语库与站点精翻预设，译文可达人工翻译水平
- **多种翻译范围**：整页 / 仅正文 / 翻译到页尾，支持内嵌页面与滚动加载内容
- **划词 / 悬停翻译**：选中文字或按住触发键悬停即可翻译，单词提供词典式释义；触发方式与快捷键可配置
- **站点适配**：内置 814 条站点规则，在设置页「翻译规则」中管理
- **完整界面**：22 种界面语言、右键菜单与 7 条网页翻译快捷键（2 条默认键位）
- **配置可迁移**：设置页支持导入 / 导出配置
- **隐私优先**：无遥测、无后台上报，密钥只保存在浏览器本地

## 安装

### Microsoft Edge（应用商店）

1. 打开 Microsoft Edge Add-ons 商店页面：
   <https://microsoftedge.microsoft.com/addons/detail/%E8%B1%A1%E8%AF%91-%C2%B7-%E7%BF%BB%E9%A1%B5%E9%80%9A%E4%BA%8B-ai-%E5%8F%8C%E8%AF%AD%E7%BD%91%E9%A1%B5%E7%BF%BB%E8%AF%91/gpepjhnpicojfaflcjjklepcklbdecll>
2. 点击「获取」→「添加扩展」
3. 点击浏览器工具栏的拼图图标，把「象译」固定到工具栏即可使用

### Chrome（暂未上架 Chrome Web Store，手工安装）

1. 从本 Release 的 Assets 下载 `extension.zip`，**解压到一个独立文件夹**（例如 `~/Downloads/xiangyi/`，确保该文件夹直接包含 `manifest.json`）
2. 打开 `chrome://extensions`
3. 打开右上角「开发者模式」开关
4. 点击「加载已解压的扩展程序」，选择上一步解压出的文件夹
5. 点击工具栏的拼图图标，把「象译」固定到工具栏

> 说明：Chrome 启动时可能提示「请停用开发者模式扩展」，这是未上架扩展的正常提示，选择保留即可；请不要删除解压后的文件夹，否则扩展会失效。

## 已知限制

- 大模型服务需自备 API Key（浏览器扩展无法读取系统环境变量）
- Chrome Web Store 尚未上架；Edge 商店可用一键安装，Chrome 需按上方步骤手工加载
- 翻译文本仅发送到你所选择的翻译服务；扩展不采集遥测

---

# XiangYi · Page Turner v{{VERSION}}

Free bilingual (original / translation) web page translation extension with Google Translate, Microsoft Translator and AI model translation. Works out of the box without an API key.

## Features

- **Bilingual / translation-only toggle**: translations are inserted next to each paragraph, keeping the original text, links and page styles
- **Ready-to-use engines**: built-in Google Translate and Microsoft Translator (no API key by default); also supports DeepL, OpenAI, Claude, Gemini and custom OpenAI-compatible services
- **AI model translation**: context-aware prompts, AI refinement, AI expert prompts, AI glossary and per-site refinement presets for human-quality results
- **Translation scopes**: whole page / main content only / translate up to page end, including embedded and lazily loaded content
- **Selection / hover translation**: select text or hold a hotkey and hover to translate; dictionary-style definitions for single words
- **Site adaptations**: 814 built-in site rules, manageable in Settings → Translation Rules
- **Complete UI**: 22 interface languages, context menu and 7 page-translation shortcuts (2 with default key bindings)
- **Portable configuration**: import / export settings from the options page
- **Privacy first**: no telemetry, no background reporting; API keys stay in local browser storage

## Installation

### Microsoft Edge (Add-ons store)

1. Open the Microsoft Edge Add-ons listing:
   <https://microsoftedge.microsoft.com/addons/detail/%E8%B1%A1%E8%AF%91-%C2%B7-%E7%BF%BB%E9%A1%B5%E9%80%9A%E4%BA%8B-ai-%E5%8F%8C%E8%AF%AD%E7%BD%91%E9%A1%B5%E7%BF%BB%E8%AF%91/gpepjhnpicojfaflcjjklepcklbdecll>
2. Click **Get** → **Add extension**
3. Pin the XiangYi icon to the toolbar and you are ready to go

### Chrome (not yet on the Chrome Web Store — manual install)

1. Download `extension.zip` from the Assets of this Release and **unzip it into a dedicated folder** (e.g. `~/Downloads/xiangyi/`), making sure `manifest.json` is directly inside that folder
2. Open `chrome://extensions`
3. Turn on **Developer mode** (top-right switch)
4. Click **Load unpacked** and select the folder you unzipped
5. Pin the XiangYi icon to the toolbar

> Note: Chrome may show a "Disable developer mode extensions" prompt on startup — this is expected for unpacked extensions; choose to keep it enabled. Do not delete the unzipped folder, or the extension will stop working.

## Known limitations

- AI model services require your own API key (extensions cannot read system environment variables)
- Not yet listed on the Chrome Web Store; Edge offers one-click installation, while Chrome needs the manual steps above
- Translated text is sent only to the translation service you choose; the extension collects no telemetry
