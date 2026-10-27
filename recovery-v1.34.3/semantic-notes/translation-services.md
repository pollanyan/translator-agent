# 翻译服务模块语义注记（逆向自 Immersive Translate v1.33.3）

> 这些映射来自 REA 静态分析与分包交叉比对；文件相对路径基于 `recovery/deobfuscated/content_main/` 与 `recovery/wakaru-unpack/content_main/`。

## 基础设施

| 反编译符号 | 含义 | 所在模块 |
| --- | --- | --- |
| `_t` / `zn`（aZ.js） | 翻译服务基类（request/retry/rateLimit 骨架） | aZ.js |
| `fn`（YI.js） | URL param 穿透覆盖（apiUrl + query 参数合并） | YI.js |
| `ePe` / `tPe` / `KI` / `ZI` / `nPe` | DeepL web 端时间戳+ID 编码：`text.split("i").length-1` 计数参与 `Date.now()` 取整 | MX.js |
| `oPe(json)` | jsonrpc 防指纹：当 `(id+3)%13===0 || (id+5)%29===0` 时把 `"method":"` 写作 `"method" : "`（空格抖动） | MX.js |

## 服务实现模块

| 服务 | 模块 | 关键符号（含义） |
| --- | --- | --- |
| Google 免/正式 | `YI.js`（urlParam helper `fn`）、Google 服务类在 `T.js` 内（langMap `bX`，`enableBrowserApi → translate-pa.googleapis.com/v1/translateHtml`（json+protobuf + x-goog-api-key 公钥），否则 `translate.googleapis.com/translate_a/t?client=gtx&dt=t`；响应实体转义链 `％3C→&lt;` 等 | T.js / YI.js |
| Bing（Edge 端点） | `jS.js`：`lPe`=https://edge.microsoft.com/translate/translatetext；`oD="{{texts}}"`、`uPe="{{from}}"`、`cPe="{{to}}"` 为自定义 body 模板占位符；`dPe/aD`=语言映射（zh-CN→zh-Hans 等）；`qu`=服务类（`isValidResult` 校验数组长度与 `translations[0].text`） | jS.js |
| DeepL web（jsonrpc） | `jy.js`：`$I="https://www2.deepl.com/jsonrpc"`、`xX`=DeepL 语言表（ZH/ZH-HANT…）、`c9t=[…chinese…]`；ID/时间戳算法见 MX.js | jy.js / MX.js |
| DeepL 官方 API | `zS.js`：`RX`=语言映射（auto(")/en→EN/zh-CN→ZH/zh-TW→ZH-HANT/pt-br→PT-BR…）；`freeApiUrl`/`proApiUrl` 依据 key `:fx` 后缀；`provider==="pro"` 走内部代理 | zS.js |
| Azure | `FX_3.js`：`Ocp-Apim-Subscription-Key` + `-Region`（默认 eastasia；global 时无需） | FX_3.js |
| OpenAI 兼容 | `$te.js/Are.js/Jte.js`+`Bt.js`：`chat/completions`，批量分段 `%%`，系统提示（中文规则 5 条 + 格式示例）来自 default_config openai.langOverrides；`ignoreResRegexs` 过滤"抱歉…"拒答 | $te/Are/Jte/Bt |
| Claude | `Lte.js` (messages API) | Lte.js |
| Gemini | `kte.js` (`:generateContent?key=`) | Lte/kte |
| 百度 | `ute.js`（api 签名） | ute.js |
| 火山 | `ote.js`（crx 专用通道） | ote.js |
| 彩云 | `gte.js`/`pte.js` | — |
| Transmart | transmart.qq.com/api/imt（需 extension Origin 头） | Rg.js 内 |

## 限额（getDefaultRateLimit 重写的服务默认值）

google `10/1050ms`；bing `10/1000ms`；deepl official `3/1250ms`；LLM 类 `(2~4)/1000ms`；批量：google 50、bing 20、deepl 40+50、openai 4。

## 扩展新服务的落点

1. 优先使用「OpenAI 兼容协议」或 default_config 中已有 `extends` 定义；将新端点写入 `original-default-config.json` 的 `translationServices` 后，由数据驱动注册（本插件按 `META.fields` 生成设置 UI）。
2. 自研厂商协议时对照本注记的符号定义复刻 `translateList()` 与 `getDefaultRateLimit()`。

---

## v1.34.3 模块名对照（2026-10-25 重跑解包后更新）

> 上文为 **v1.33.3** 的模块名。v1.34.3 的打包结构变化导致**文件名已变**，
> 符号语义不变。下表给出对照，实现时以 **v1.34.3** 路径为准。

| 服务 | v1.33.3 模块 | **v1.34.3 模块** | 关键内容 |
| --- | --- | --- | --- |
| 服务基类（限流/并发/重试/批处理） | `aZ.js` | **`qn.js`** | `Bt` 基类；`getRateLimiter` / `getConcurrencyLimit` / `getTextLengthLimits` |
| 批处理调度器 | — | **`gK_2.js`** | `iBe`（批次 FIFO + 限流等待 + 并发执行 + AbortSignal） |
| Google | `T.js` / `YI.js` | **`EP.js`** | `apiUrl` 切换（487 行）、`langMap` 70 条、实体反转义链 |
| Bing（Edge 端点） | `jS.js` | **`k6.js`** | `PBe` 端点（21 行）、`translateList`（388 行）、`isValidResult` |
| DeepL | `jy.js` / `MX.js` | **`I6.js`**（REST）/ `Jb.js`（jsonrpc） | 协议未变 |
| Anthropic | — | **`loe.js`** | `anthropic-version` + `anthropic-dangerous-direct-browser-access` 头 |
| Gemini | — | **`T.js`** | `generativelanguage.googleapis.com` 端点 |
| DOM 类名常量表 | `Se.js` | **`Se.js`**（不变） | `V = "immersive-translate"`（201 行）；类名常量 297-309 行；主题枚举 310 行起 |
| 译文 DOM 构造 | — | **`content_main-entry-auto/chunk_MN.js`** | `MN`/`EN`/`_p`/`kN` —— 类名组装与 HTML 结构 |
| 段落 inline/block 判定 | — | **`content_main-entry-auto/chunk_kce.js`** | 第 120 行三条件判定 |
| 消息封装 | — | **`gK_2.js`** | `Me`（消息发送）/ `xPe`（target 寻址） |
| 语言检测 | — | **`gK_2.js`** | `Tt`（本地）/ `M0`+`jX`（服务端）/ `JRe`（候选选择） |
| 背景消息常量表 | — | **`background/fe.js`** | `le = "immersiveTranslate"`（177 行） |

> **注**：v1.33.3 的 `deobfuscated/content_main/` 副本**未重跑**，
> 仍是 1.33.3 的内容；v1.34.3 的等价内容在 `recovery/wakaru-unpack/content_main/`。
