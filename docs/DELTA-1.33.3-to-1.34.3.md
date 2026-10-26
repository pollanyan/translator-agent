# 版本差异：v1.33.3 → v1.34.3

> **本文档是「证据」，不是「要求」。**
> 具体规格写在 `docs/DESIGN.md`；本文档只回答「1.34.3 相对 1.33.3 变了什么、证据在哪」。
>
> **基线口径**
>
> | | 版本 | 来源 | 产物 |
> |---|---|---|---|
> | 旧基线 | v1.33.3 | `recovery-v1.33.3/` | wakaru 1.14.0 解包 + `default_config.json` |
> | 新基线 | v1.34.3 | `recovery/` | wakaru 1.14.0 重跑解包 + `default_config.json` |
>
> 1.33.3 的插件安装目录已被 Edge 覆盖删除，完整解包产物（`webpack-splits/` 28MB +
> `wakaru-unpack/` 53MB）仅存于 `recovery-v1.33.3/`，来源是上一版仓库的 `recovery/`。
> 1.34.3 的重跑脚本为 `tools/reverse/unpack.sh` 与 `tools/reverse/unpack-one.sh`，
> 证据采集脚本为 `tools/reverse/collect-evidence.mjs`。
>
> **解包覆盖率对比**（模块文件数）
>
> | bundle | 1.33.3 strict | 1.34.3 strict | 1.33.3 auto | 1.34.3 auto |
> |---|---|---|---|---|
> | content_main | 308 | 292 | 663 | 591 |
> | options | 144 | 322 | 800 | 590 |
> | side_panel | 144 | 322 | 753 | 563 |
> | popup | 1 | 2 | 1 | 1（单模块，无法再拆） |
> | background | 9 | 195 | 111 | 288 |
> | offscreen | 38 | 333 | 156 | 332 |
> | content_guard | 2 | 3 | 0 | 8 |
>
> > 1.34.3 的 `options` / `background` / `offscreen` 在 strict 层的模块数显著增加，
> > 说明这几个 bundle 的打包结构在 1.34.3 发生了变更（拆得更细），
> > `entry-auto` 层的总量相应下降。**这不是覆盖率退化**，而是解包粒度变化。
>
> **核心结论**：1.34.3 相对 1.33.3 的差异**全部集中在「模型清单更新」与「运营/AB 配置」**，
> **翻译引擎协议、段落切分规则、DOM 落点契约、消息通道前缀均无变化**。
> 详见 §1–§5。

---

## 1. 顶层配置差异

`default_config.json` 顶层键：1.33.3 = 159，1.34.3 = 161。

| 键 | 变化 | 影响 |
|---|---|---|
| `popupMode` | **新增** | 弹窗形态配置。SPEC §3.2 已排除 popup 深度定制，本项目不复刻 |
| `showArticleTerminologyHighlights` | **新增** | AI 文章术语高亮。属 AI 上下文子系统，本项目 §4.5 未实现该子项 |
| `loginAiQuotaGift` | `maxDailyAutoClaimAttempts` 新增 `3` | 会员每日自动领配额，**属排除项**（登录与会员，SPEC §3.2） |
| `supportedMangaSites` | 变更 | 漫画站点列表，**属排除项**（漫画/图片翻译，SPEC §3.2） |
| `supportedVideoSubtitleSites` | 变更 | 视频字幕站点列表，**属排除项**（视频字幕，SPEC §3.2） |
| `defaultTranslationServicesOrder` | 新增 `"mimo"` | 服务排序，见 §2 |
| `advanceMergeConfig` | 106 项差异 | **AB/灰度配置**，见 §3 |
| `translationServices` | 103 个服务（1.33.3 为 102） | 见 §2 |
| `generalRule` | 14 项差异 | 见 §4 |
| `rules` | 797 条（1.33.3 为 779 条） | 见 §5 |

**未变更的顶层键**（含复刻核心）：`translationService`、`translationMode`（`dual`）、
`translationPosition`（`after`）、`sameLangCheck`（`true`）、`aiTranslatedCheck`（`true`）、
`immediateTranslationTextCount`（`4999`）、`shortcuts`、`translationGeneralConfig`、
`popupConfig`、`rtlLanguages`、`translationLanguagePairs` 等。

---

## 2. 翻译服务差异（`translationServices`）

**服务总数**：1.33.3 = 102 → 1.34.3 = 103。

### 2.1 新增服务

| id | 关键字段 |
|---|---|
| `mimo` | `extends: "ai"`、`model: "mimo-v2.6-flash"`、`apiUrl: "https://api.xiaomimimo.com/v1/chat/completions"`、`limit: 4`、`maxTextGroupLengthPerRequest: 4`、`enableRichTranslate: true`、`provider: "custom"` |

`mimo` 是 OpenAI 兼容协议（`/v1/chat/completions`），与本项目 §4.2「自定义模型 API」形态一致，
**但本项目首批内置提供商目录不含 MiMo**（SPEC §4.3 列出的 7 家中含 MiMo，故需在 DESIGN §7 落地）。

### 2.2 协议参数变更（**复刻关键，需同步**）

| 服务 | 字段 | 1.33.3 | 1.34.3 | 说明 |
|---|---|---|---|---|
| `bing` | `retry` | 无（走默认 2） | **显式 `2`** | 与基类默认一致，行为等价 |
| `ai` | `aiBatch.mode` | `custom` | `custom` | 未变；但 `advanceMergeConfig` 在 §3 中为特定 AB 组设为 `recommended` |
| `openai` | `model` | `gpt-5.4` | **`gpt-6-luna`** | 默认模型变更 |
| `openai-pro` / `claude-pro` / `deepseek-pro` / `plamo-pro` / `openai-max` / `claude-max` | `name` / `model` / `proModel` | — | 全部变更 | 「Pro」系列的名称与默认模型 |
| `aliyun-bailian` | `aiBatch` / `aiBatch.add_v.[1.33.3]` | 无 | **新增（空对象）** | 新增批量翻译字段占位 |

> **对复刻的影响**：原版 `ai.aiBatch.mode` 的出厂值是 `custom`（自定义），
> 「增强模式 / recommended」由 `advanceMergeConfig` 的 AB 条件注入。
> **本项目不复刻 AB 注入**，因此默认取 `custom`；
> 同时两档都实现（`custom` / `recommended`），默认值口径见
> `docs/DESIGN.md` §4.5.3 与 `docs/ALIGNMENT-ORIGINAL.md` D-002。

### 2.3 模型清单变更（**不影响协议，只影响默认模型列表**）

| 服务 | 新增 | 移除 |
|---|---|---|
| `claude` | `claude-haiku-5-5`、`claude-sonnet-5-5`、`claude-opus-5-5` | `claude-opus-4-1`、`claude-opus-4`、`claude-sonnet-4`、`claude-sonnet-3-7` |
| `openai` | `gpt-6-luna`、`gpt-6.1-sol`、`gpt-6-sol`、`gpt-6-astra` | — |
| `kimi` | `kimi-k2.6`、`kimi-k3` | `kimi-k2-0905-preview`、`kimi-k2-0711-preview`、`kimi-k2-turbo-preview` |
| `grok` | `grok-4.3`、`grok-4.7`、`grok-4.6`、`grok-4.5` | `grok-3`、`grok-4-0709` |
| `zhipu` | `GLM-5.3-FlashX` | — |
| `siliconcloud` | `Qwen/Qwen3.8-27B`、`zai-org/GLM-5.3-Flash`、`deepseek-ai/DeepSeek-V4.1-Flash` 等 6 个 | — |
| `openrouter` | `anthropic/claude-haiku-5.5`、`openai/gpt-6-luna` 等 7 个 | 9 个 `:free` 后缀模型 |
| `qianfan2` / `qwen` / `qwen-mt` / `doubao` / `tokenhub` / `groq` / `plamo` / `aliyun-bailian` / `gemini` | 均有增删 | 均有增删 |

**证据指针**：`recovery/original-default-config.json` → `translationServices.<id>.models`

---

## 3. `advanceMergeConfig` 差异（AB / 灰度配置，**不复刻**）

共 106 项差异，性质全部是「按用户画像（接口语言 / 版本号 / AB 分组 / 平台 / 安装时间）动态合并配置」。
典型形态：

```jsonc
{
  "condition": "versionNumber>13301 && abTagNumber<10",
  "advanceConfig": { "translationServices.add": { /* ... */ } }
}
```

**判定**：这些是**运营侧灰度开关**，与翻译逻辑无关。本项目不实现会员与灰度体系，
**`advanceMergeConfig` 整节在 DESIGN §10 中标注为「不支持，显式丢弃」**。

唯一与复刻相关的观察：`advanceMergeConfig` 中出现的
`generalRule.enableServerDetectLanguage: true` 确认了**服务端语言检测**在 1.34.3 仍是既有能力，
与 §4 的 `generalRule` 出厂值一致（见 §4）。

---

## 4. `generalRule` 差异（14 项）

| 字段 | 1.33.3 | 1.34.3 | 影响 |
|---|---|---|---|
| `secretRegexpsV2.0.include` | 排除字符集含 `，。！？；：、` | 改为 `，.!?.:,` | 密钥脱敏正则微调，**属排除项**（本项目不实现密钥检测） |
| `mutationExcludeContainsSelectors` | 15 项 | 15 项（重排 + 移除 `app-keyword-content`） | 动态 DOM 排除选择器，**索引位移**，集合几乎不变 |
| `subtitleRule.youtubeSubtitleReadingSpeed` | 无 | 新增 `{ "ja": 7 }` | **属排除项**（视频字幕） |

**其余 130+ 个 `generalRule` 字段完全一致**，包括复刻核心的全部阈值：

```
paragraphMinTextCount=2      blockMinTextCount=24       blockMinWordCount=4
asideMaxTextCount=1000       asideMaxWordCount=200      mainFrameMinTextCount=50
mainFrameMinWordCount=5      languageDetectMinTextCount=50
targetWrapperTag="font"      wrapperPrefix="smart"      wrapperSuffix="smart"
enableServerDetectLanguage=true   sameLangCheck=true
```

---

## 5. 站点规则差异（`rules`）

**条数**：1.33.3 = 779 条 → 1.34.3 = **797 条**（`rules` 数组实际长度 800，含 3 条重复 id）。

### 5.1 新增 21 条

`windhawk`、`picscheme`、`shopee-webchat`、`cbc-gem-text-track`、`kick`、
`extra-block-sites`、`kencomics.com`、`wmanhua`、`18mh`、`lezhinus-virtual-reader`、
`comic-earthstar.com`、`skebetter`、`abema-tv`、`comic-store-viewer.pixiv.net`、
`webtoon.kakao.com`、`kaltura-embed`、`kaltura`、`nvidia-on-demand`、`alphasquare`、
`atcoder`、`qt-docs`

### 5.2 移除 3 条

`coinmarketcap`、`qidian`、`docs-tutorials`

### 5.3 修改 44 条

修改集中在四类：

| 类别 | 条数 | 例子 | 是否影响本项目 |
|---|---|---|---|
| `subtitleRule.add` | 17 | `youtube`、`disneyplus`、`bloomberg` | ❌ 视频字幕，排除项 |
| `imageRule.add` | 8 | `pixiv`、`kuaikanmanhua`、`hentaizap` | ❌ 漫画/图片翻译，排除项 |
| `matches` / `excludeMatches` | 6 | `team`、`common-vtt`、`NoTranslate` | ✅ 站点规则匹配 |
| `injectedCss` / `selectors` / `excludeSelectors.add` | 13 | `github`、`googleSearch`、`cnbc` | ✅ 站点级 DOM 微调 |

**结论**：站点规则表是**数据驱动的增量更新**，与本项目 §5「站点规则迁移」直接相关，
**必须按 1.34.3 的 797 条重新统计**（1.33.3 基线的条数已过时）。

---

## 6. 1.34.3 的新证据（1.33.3 基线中不存在，本次逆向新增）

以下结论来自本次重跑解包，**均为 DESIGN 填实的直接依据**：

### 6.1 DOM 落点契约（DESIGN §12）

权威来源：`recovery/wakaru-unpack/content_main/Se.js`（常量表）、`chunk_MN.js`（构造逻辑）。

```
immersive-translate                                  ← 前缀常量 V
├─ -target-wrapper                                   ← Rt  外层 wrapper
│  └─ -target-translation-block-wrapper              ← JE  块级译文容器
│  │  └─ -target-translation-inline-wrapper          ← e7  行内译文容器
│  └─ -target-inner                                  ← ZE  译文正文容器
│     └─ -target-translation-theme-{theme}-inner      ← 主题内层
├─ -source-wrapper                                   ← mAe 原文容器
├─ -target-translation-vertical-block-wrapper        ← XE
├─ -target-translation-pdf-block-wrapper             ← fAe
├─ -target-translation-pre-whitespace                ← $E
├─ -root-translation-theme                           ← pAe
├─ -page-theme                                       ← Mv
└─ -pdf-target-container                             ← gAe
```

状态属性（在 `<html>` 或容器上）：

| 属性 | 取值 | 含义 |
|---|---|---|
| `imt-state` | `dual` / `translation` | 双语模式 / 仅译文模式 |
| `imt-trans-position` | `before` / `after` | 译文插入位置 |

数据属性：

| 属性 | 含义 |
|---|---|
| `data-imt-translation-only` | 该元素仅在仅译文模式下显示 |
| `data-imt-clamp-unlocked` | 行数截断已解锁 |
| `data-immersive-translate-paragraph` | 段落标记 |
| `data-immersive-translate-walked` | 已遍历标记 |
| `data-immersive-translate-translation-element-mark` | 翻译元素标记 |
| `data-immersive-translate-loading-id` | 加载中标记 |
| `data-immersive-translate-error-id` | 错误标记 |
| `data-immersive-translate-atomic-block-mark` | 原子块标记 |
| `data-immersive-translate-exclude-mark` | 排除标记 |
| `data-immersive-translate-stay-original-mark` | 保留原文标记 |
| `data-immersive-translate-pre-whitespace-mark` | 前导空白标记 |
| `data-immersive-translate-inline-mark` / `-block-mark` | 行内/块级标记 |

### 6.2 翻译服务基类（DESIGN §2 / §4）

权威来源：`recovery/wakaru-unpack/content_main/qn.js`（`Bt` 基类）、`gK_2.js`（`iBe` 调度器）。

```js
class Bt {                                   // 服务基类
  maxTextLength = 1800                       // 默认单请求文本上限
  maxTextGroupLength = 50                    // 默认每批段数
  requestTimeout = 30 * 1000                 // 默认超时
  retry = 2                                  // 默认重试次数
  minTextCount = 2                           // 最小文本长度
  getDefaultRateLimit()   → { limit: 7, interval: 1250 }
  getDefaultConcurrencyLimit() → 200
}
```

- `getRateLimiter()`：服务配置 `limit` / `interval` 覆盖默认；`limit < 1` 时换算为
  `interval = round(1000 / limit)`、`limit = 1`（**支持小数限流**，如 `claude` 的 `limit: 0.3`）
- `getConcurrencyLimit()`：服务配置 `concurrencyLimit` 覆盖默认 200
- `formatAndTranslateList()`：按 `placeholderDelimiters` 过滤「无需翻译」的句子
  （判定函数 `Zd`，参数含 `minTextCount` / `minWordCount` / `noTranslateRegexp`）
- `iBe()`：批次调度器 —— 逐批 `await dn(x)`（限流等待）→ 构造任务 → `Promise.allSettled` 并发执行；
  支持 `AbortSignal` 取消（`c?.throwIfAborted()`）与术语库匹配

### 6.3 Google / Bing 免费引擎协议（DESIGN §4）

权威来源：`recovery/wakaru-unpack/content_main/EP.js`（Google）、`k6.js`（Bing）。

**Google**（`EP.js:487`）：

```js
this.apiUrl = enableBrowserApi
  ? "https://translate-pa.googleapis.com/v1/translateHtml"   // 富文本
  : "https://translate.googleapis.com/translate_a/t";         // 纯文本
publicKey = "AIzaSyATBXajvzQLTDHEQbcpq0Ihe0vWDHmO520";       // 内置公开密钥
// 请求体：[[texts, from, to], "te_lib"]
// 响应：data[].map(u => Array.isArray(u) ? u[0] : u)，再做 HTML 实体反转义
```

**Bing**（`k6.js:21`）：

```js
apiUrl = "https://edge.microsoft.com/translate/translatetext";
// URL 参数：?from=<lang>&to=<lang>&isEnterpriseClient=false
// 请求体：纯文本数组 ["text1", "text2"]（或 bodyConfigs 模板插值）
// 响应：[{ translations: [{ text }] }]，逐项取 translations[0].text
// 校验：isValidResult(result, text.length) —— 条数不匹配则抛 bingInvalidResponse
```

### 6.4 段落切分判定（DESIGN §12）

权威来源：`recovery/wakaru-unpack/content_main-entry-auto/chunk_kce.js:120`：

```js
let length   = text.split(" ").length;      // 词数
let length_1 = text.split("\n").length;      // 行数
if (length <= rule.blockMinWordCount
    && text.length <= rule.blockMinTextCount
    && length_1 < 2) {
  inline = true;                            // 判定为行内（inline）
}
if (display?.includes("flex")) inline = true;   // flex 布局强制行内
```

即：**块级/行内的判定是三条件同时成立**（词数 ≤ `blockMinWordCount` **且**
字符数 ≤ `blockMinTextCount` **且** 行数 < 2），另加 flex 布局的强制行内规则。

### 6.5 消息通道前缀（DESIGN §11）

`content_main/Se.js` 与 `background/fe.js` 使用**同一套常量**（同源）：

```
immersiveTranslate              ← 消息/存储键前缀（常量 Ue / le）
immersive-translate             ← CSS 类名前缀（常量 V / be）
imt                             ← 短前缀（常量 ps / Yd）
```

存储键（`chrome.storage`）沿用 `immersiveTranslate*` 前缀，例如
`immersiveTranslateContainer`、`immersiveTranslateSpecifiedContainer`、
`immersiveTranslatePageTranslatedStatus`、`immersiveTranslateRoot`、
`immersiveTranslateWalked`、`immersiveTranslateParagraph`。

---

## 7. 对本项目的影响汇总

| 项 | 结论 |
|---|---|
| 翻译引擎协议 | **无变化**，1.33.3 的结论全部有效 |
| 段落切分规则 | **无变化** |
| DOM 落点契约 | **无变化**，但 1.34.3 提供了完整常量表（§6.1），可直接落地 |
| 消息通道前缀 | **无变化** |
| 站点规则 | **+18 条净增**，必须按 797 条重算迁移口径 |
| 服务清单 | **+1 个（mimo）**，模型清单大量更新 |
| 配置默认值 | `advanceMergeConfig` 整节**不复刻**（AB 灰度） |
| AI 批量模式默认值 | 出厂为 `custom`（非「增强模式」）——已定：**默认 `custom`，两档都实现**（D-002） |

---

## 8. 证据索引

| 证据 | 路径 |
|---|---|
| 1.34.3 完整配置 | `recovery/original-default-config.json` |
| 1.34.3 内容脚本配置 | `recovery/original-default-config.content.json` |
| 1.34.3 服务注册表索引 | `recovery/original-services-index.json`（103 条） |
| 1.34.3 解包产物 | `recovery/wakaru-unpack/`（strict + entry-auto 两层） |
| 1.33.3 基线 | `recovery-v1.33.3/`（完整，含解包层） |
| DOM 常量表 | `recovery/wakaru-unpack/content_main/Se.js:195-320` |
| DOM 构造逻辑 | `recovery/wakaru-unpack/content_main-entry-auto/chunk_MN.js` |
| 服务基类 | `recovery/wakaru-unpack/content_main/qn.js:64-250` |
| 批处理调度 | `recovery/wakaru-unpack/content_main/gK_2.js`（`iBe`） |
| Google 协议 | `recovery/wakaru-unpack/content_main/EP.js:487` |
| Bing 协议 | `recovery/wakaru-unpack/content_main/k6.js:21,388` |
| 段落切分判定 | `recovery/wakaru-unpack/content_main-entry-auto/chunk_kce.js:120` |
| 解包脚本 | `tools/reverse/unpack.sh`、`tools/reverse/unpack-one.sh` |
| 证据采集脚本 | `tools/reverse/collect-evidence.mjs` |
