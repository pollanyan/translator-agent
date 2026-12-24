# 原版代码 ↔ 本项目实现 逐函数对照表

> 建立于 2026-11-07（第二十轮）。用户指出：此前一直靠「采集对比 → 看数字 → 打补丁」，
> 属于黑盒试错，怀疑实现没有仔细参考原插件代码。本文档改为**先走读两边代码**，
> 把差异列成清单、按原版代码修，采集对比只作为验证手段。

> **状态口径（2026-12-19 核对）**：本文件 §3/§6/§8/§9 是 2026-11-07 ～ 2026-11-09 的历次走读工作记录。
> 其中 `Ure()` / IMG / 标题 `¶` / M-010 两层 / `k9()` 等已落地，M-010 第三层与批次流水线等已按
> `SPEC.md`「2026-11-10 功能欠账销账」及后续 `ALIGNMENT-ORIGINAL.md` 定案关闭或登记为架构差异
> （见下方就地标注）。**现行实现状态一律以 SPEC / DESIGN / ALIGNMENT / HANDOFF 为准**；
> 表格中保留的旧「未实现 / P0 派工中 / P1」等原文仅作历史追溯。

## 1. 为什么需要这份表 / 资料现状

| 项 | 现状 |
|---|---|
| `recovery-v1.34.4-unpack/deobfuscated/content_main/` | **v1.33.3 的副本**（18 个模块，10k 行），1.34.4 从未重跑反混淆 |
| `wakaru-unpack/`（README 指向的 ESM 模块树） | **不在当前 worktree** |
| `recovery-v1.34.4-unpack/semantic-notes/content-pipeline.md` | **只有 9 行**，且写着 `mt-o`/`mt-x` 类名、`blockMinTextCount≈32`，与 1.34.4 实际（四层 wrapper、`24`/`4`）不符 |
| wakaru CLI | `npm exec`/`npx` 均 `command not found`（包有 bin 但本环境链接不上），两次尝试后放弃 |
| 之前的实现依据 | 主要是零散 grep 4 MB `content_main.js` 的片段 |

⇒ 结论：**确实缺一份系统走读的源码层**。本轮补上。

> **2026-11-11 复核注记**：上表是 2026-11-07 建档当时的环境快照。工作区合并到主目录后，
> `recovery-v1.34.4-unpack/wakaru-unpack/` **已在位**；1.34.4 的函数级副本由
> `recovery-v1.34.4-functions/` 提供（`tools/walk-original-source.mjs` 从本机原插件
> 直接切分，不依赖 wakaru CLI）。§1 其余结论仍成立，勿把「不在 worktree」当现状。

## 2. 本轮重建的 1.34.4 源码副本

`tools/walk-original-source.mjs` 直接从本机原插件副本的 `content_main.js` 按函数边界切分。
⚠️ **2026-12-11（F-353）**：源路径此前写死家目录 `~/translator-agent-original-plugin/`
（实为 **v1.34.4**），现改为经 `tools/lib/original-plugin.mjs` 解析，**只认 旧基线**。
下面这段记录的是**当时 v1.34.4** 的产物（6929 函数 / 4,277,113 字符）：

- `recovery-v1.34.4-functions/deobfuscated/content_main/all-functions.js` —— **6929 个函数**全量副本，
  每段带 `@偏移 / 长度 / 参数` 注释；
- `recovery-v1.34.4-functions/deobfuscated/content_main/by-tag/*.js` —— 按 9 类语义分组
  （段落扫描 139 / 排除规则 29 / 富文本 59 / 译后还原 45 / 渲染 212 / 请求调度 48 /

- `recovery-v1.34.4-functions/deobfuscated/content_main/all-functions.js` —— **6929 个函数**全量副本，
  每段带 `@偏移 / 长度 / 参数` 注释；
- `recovery-v1.34.4-functions/deobfuscated/content_main/by-tag/*.js` —— 按 9 类语义分组
  （段落扫描 139 / 排除规则 29 / 富文本 59 / 译后还原 45 / 渲染 212 / 请求调度 48 /
  视口 9 / 语言检测 19 / 状态主题 23）；
- `docs/process/reports/ORIGINAL-SOURCE-MAP.md` —— 可检索的函数地图（`--map` 生成）；
- 检索：`--fn=NAME` 打印函数体、`--grep=PATTERN` 按名字/体检索、`--stats` 统计。

⚠️ 这不是 wakaru 的 ESM 解包（无 import/export 边），但**是 1.34.4 自己的完整函数副本**，
足以做「原版函数 ←→ 本项目实现」逐条对照，且完全不依赖外部工具或旧版本副本。

## 3. 逐函数对照结果

图例：✅ 逐条件对齐 · ⚠️ 部分对齐/默认不生效 · ❌ 缺失或行为不同 · 🔧 本轮修复

| 原版函数（偏移） | 作用 | 本项目实现 | 状态 |
|---|---|---|---|
| `al()` @1364528 | 块级/行内判定 | `scanner.ts: createBlockJudge` | ✅ 逐条件对齐：extraInline → extraBlock/br/input → 父级 inline-flex → display → atomicBlock |
| `pce()` @2233003 | 又扁又窄 `(0,4)` | `isThinElement` | ✅ 对齐 |
| `fce()` @2233047 | 纯标点 `/^\p{P}+$/u` | `isPunctuationOnly` | ✅ 对齐 |
| `yce()` @2233178 | 文本节点级薄元素过滤 | `walk()` 文本分支 `isThinElement && !isPunctuationOnly` | ✅ 对齐 |
| `hce()` @2233109 | **元素级**薄元素过滤 `!r && pce && len<2 && !fce(n)` | `rejectsThinElement` | 🔧 **本轮修复**：此前只有 `pce + len<2`，漏了 **pre 语境 `r`** 与 **纯标点 `fce`** 两个例外 |
| `M9()` @2233223 | 排除优先级（正则表 → exclude → 白名单/保留原文） | `scanner.ts` 两处 + `exclude-regexps.ts` | ✅ 第十九轮补齐 |
| `OGe()` @2233433 / `HC()` @1373569 | 按选择器分组正则排除 / `/pattern/flags` 解析 | `matchesExcludeRegexps` / `parseExcludePattern` / `safeTestWithFlags` | ✅ 第十九轮补齐 |
| `DQe()` @2361727 / `Cce()` @2236072 | main 口径扫描前打 `default-translate` 等属性 | `applyInitialGlobalAttributes` | ✅ 第十九轮补齐（真浏览器 main/body 双口径 e2e） |
| `Si()` @2269173 | 整页口径清空白名单/排除项/正则表 | `buildScanOptions` | ✅ 对齐 |
| `F()` @2243049 | TreeWalker 过滤器 | `scanner.walk()` | ⚠️ 主干对齐，见下方 4 条差距 |
| `Np()` @2240348 | 段落扫描主入口 | `scanParagraphs` | ⚠️ 主干对齐（聚合/落点/门槛）；浮动块计数已补齐，剩余旁路见 §6 |
| `Tce()` @2234257 | REJECT 且内部有块级子元素时 `v()` 结束当前段 | `rejectElement()`（清 `lastByScope`/`pendingByScope`） | 🔧 **本轮修复**，见 §4.3 |
| `F()` 内 `j.nodeName==="IMG" && g!==false → setAttribute(width/height)` | 给可见图片写宽高 | `scanner.ts` 元素分支（`ScanOptions.modifyImage`） | ✅ **已实现**（2026-11-08 第二十二轮，6 条单测 `tests/content/modify-image.test.ts`）—— ⚠️ 2026-12-11 更正：本行原写「❌ 未实现」，但 §6 同一份文档已记录该修复 ⇒ 属**表内自相矛盾**，以实现为准 |一致 ⇒ 不进请求体，仅还原后 DOM 属性（视觉）；待 §6 P1 定案 |
| `EN`/`floatBlockEffectParagraphs` @2240348、@2243405、@2246012 | 浮动且 ≥140×140 的元素后 4 段打 `hasFloatElement` | `scanner.ts` 计数器 + `Paragraph.hasFloatElement` | 🔧 **第二十一轮补齐**（10 条单测，含尺寸/关闭/零回归） |
| `t1()` @2254868 内 `f=translationBlockStyle` + `hasFloatElement→display:inline` + `Pce(f,spacingScale)` | 块级译文样式串 | `renderParagraph` 组装 + `renderer.ts: buildBlockStyle` | 🔧 **第二十一轮接线**（此前 `buildBlockStyle` 定义了却无调用点；10 条单测覆盖 clamp 与 wrapper style 属性） |
| `t1()` 内 `c = (词数≤blockMinWordCount && 长度≤blockMinTextCount && 行<2) || display含flex` | 译文 inline 形态 | `isInlineText` | ✅ 条件对齐（`countWords`/`countLines` 即 `split(" ")`/`split("\n")`，语义一致） |
| `Pce()` @2251044 / `qGe()` / `k9()` @2250479 | spacingScale clamp[0.5,10]→CSS 变量、主题 key 选择 | `buildBlockStyle`/`clampSpacing`；主题 key 仅用 `rule.translationTheme` | ✅ 已实现（2026-12-05 起：`src/shared/lang-family.ts` + `resolveParagraphTheme()`，`tests/shared/lang-family.test.ts` 9 例；旧「未实现」结论作废，见 ALIGNMENT §k9 @7005 / @7034） |
| `Mb()` @1356386 / `UNe()` @1356922 | 译文中文↔拉丁插空格 | `insertCjkSpacing` | ✅ 对齐（第十九轮改为传 `htmlForm`） |
| `Bre()` @1658694 / `Hre()` @1660707 / `zre()` / `jre()` | 变量还原 / 标签还原 | `restoreRichVariables` / `restoreRichTags` | ✅ 已对齐（第二十一轮补上 `Hre` 尾部两条引擎译文修复 2 单测；第二十一轮后半段已实现 `Ure` 的 `tags[id].content` 嵌套递归还原，见 `tests/content/tag-content.test.ts`；旧「仍缺」结论作废） |
| `Fre()` @1658889 / `Ure()` @1659214 | 请求体 HTML 占位化 | `buildRichHtml` / `buildRichText` | ✅ 已对齐（第二十一轮后半段实现 `Ure` 成对标签折叠为占位并保存 `content` + 递归还原；`tests/content/tag-content.test.ts`；旧「未实现」结论作废） |
| `Ore()` @1657923 开头 `r`（ignoreRichSelectors） / `nFe()` @1661825 | 命中即整段退回纯文本形态 | `buildRichHtml` | 🔧 **第二十一轮补齐**（4 单测）；顺带发现 schema 里 `ignoreRichSelectors` 默认值被写成空数组，已改为原版 6 项 |
| `Y$()` @1349397 | 按限额分批 | `splitItemsByLimits` | ✅ 对齐；分批**轮次**差异另见 M-010（`enableDeferredRender`） |
| `Qm()`/`RL()`/`NL()`/`mc()` @1366xxx | 翻译中 loading 指示器 | `content/loading.ts` | ✅ 第十七轮补齐 |
| `E9()` @2235335 / `Q3()` @2235776 | globalStyles / globalAttributes 注入 | `style-inject.ts`（`injectRuleStyles` / `applyGlobalAttributes` / `applyBatchGlobalAttributes`）+ `scanner.ts` 判定链 | ✅ 已接线（`index.ts` 注入，scanner 消费 `globalAttributes`；默认 `globalStyles={}`、`globalAttributes={"x-p":...}` ⇒ 常规页面不生效） |
| `Ice()` @2239003 | 长文本按 `lineBreakMaxTextCount` 与缩写切分 | `content/long-break.ts` | ✅ **v0.0.71 补齐**（F-082）：`Of()` / `Ice()` 逐字复刻 + 设置页开关 + 条件数字框；出厂 `lineBreakMaxTextCount=0` ⇒ 默认仍不触发 |
| `C()` @2246005（`isPreWhitespace`） | pre 语境判定 | `isPreScope` | ✅ 对齐 |
| 动态重扫 mutation 过滤 @2374143 | `mutationExcludeSelectors` + `excludeSelectors`（去两条内容级）忽略命中节点 | `mutation-filter.ts` | 🔧 本轮修复，见 §4.5 |
| `mergeRule` 消费白名单 | 决定站点规则哪些字段能覆盖生效 | `CONSUMED_RULE_FIELDS` | 🔧 本轮补齐 9 个字段，见 §4.4 / §7 |

## 4. 本轮按代码证据修复

1. **`hce()` 两个例外**（`src/content/scanner.ts`）：新增导出 `rejectsThinElement()`，
   元素分支改为带 `!isPunctuationOnly(text) && !isPreScope(element)`。
   新增 `tests/content/thin-element.test.ts` 8 条单测（扁/不扁、纯标点、pre、空文本、长度≥2）。
   ⇒ 修掉「又扁又窄的纯标点元素被整棵跳过」导致的段落集合差异。

2. **补齐 1.34.4 源码副本与走读工具**（见 §2）。
3. **`Tce()` 排除块切段**（`src/content/scanner.ts`）：新增 `rejectElement()`，
   元素分支的排除类 `return` 统一走它；条件严格照抄原版
   `childNodes.length>=1 && childNodes[0].childNodes.length>=1 && al(element)`，
   命中则清空「当前打开的段落」与待并入部件（等价 `v()` + `kN(p)`）。
   新增 `tests/content/reject-flush.test.ts` 6 条单测（嵌套块切两段、
   无排除时零回归、无嵌套不切、行内不切、连续两块切三段、排除内容不泄漏）。
   - JSDOM 基线：修复前「Before…After…」是 **1 段合并**；修复后 **2 段**。
   - 离线抓包（我方）：总段数 **35 → 36**，两段文本分开。
   - 原版侧间接证据：`[capture] 第 1 次按 Alt+W：{"mode":"dual","wrappers":36}`，
     与我方修复后的 **36 段**吻合（修复前 35）。
   - ✅ **直接证据**：原版这次走 AI 网关
     `aigw1.immersivetranslate.com/v1/translation/tasks`（`payload.segments[].text`），
     从请求体读出的段落为
     `"Before the excluded nested block there is ordinary prose. "` 与
     `" After the excluded nested block the ordinary prose continues here."`
     —— **两段分开，与我方修复后逐字符一致**；修复前我方是一段合并。
     引擎形态不同（原版 AI 网关 `@0#` / 我方 Bing `<b0></b0>`）不影响**段落切分**结论。
   - 取证工具顺带修了三处稳定性问题：清 `chrome.storage.local` 的 cache 键、
     探针页 URL 加 nonce 绕开按 URL 的段落缓存、识别 AI 网关 `segments` 结构。
   - ⚠️ 新发现的口径差异（登记待查，不改本条结论）：AI 网关口径下原版**仍发了**
     `excluded nested content that must not be translated`，而 `.notranslate` 在原版
     `additionalExcludeSelectors` 里确实存在 ⇒ AI 服务会改写 `filterRule`
     （疑似 `Si()` 的 `e.isRichTranslate && (n=o_(n))` 分支）。与本项目对比矩阵
     使用的 Bing/Google 免费引擎口径不同，不可直接外推。

4. **站点规则消费白名单补齐**（`src/shared/schema/site-rules.ts`）：全量对账
   全部规则（v1.34.4 时代 801 条 / 旧基线快照 808 条 / v1.36.5 现行 814 条）的所有键后发现，
   7 个「schema 有、代码已消费、规则会覆盖」的字段
   因不在 `CONSUMED_RULE_FIELDS` 里被 `mergeRule` **静默丢弃**（合计 39 处覆盖）：
   `atomicBlockSelectors`(15) / `additionalStayOriginalSelectors`(8) /
   `initialSelectorGlobalAttributes`(8) / `additionalInlineSelectors`(4) /
   `targetWrapperTag`(2) / `translationClasses`(1) / `mutationChangeDelay`(1)。
   补入白名单并加 3 条覆盖单测（`tests/shared/site-rules.test.ts`）。
   ⚠️ 核查确认 `mergeRule` **本来就已支持 `.remove`**（44+40+11 处），不是缺陷。
5. **动态重扫按规则忽略**（`src/content/mutation-filter.ts` + `content/index.ts`）：
   原版 @2374143 在 MutationObserver 过滤里除了忽略自有译文元素，还用
   `mutationExcludeSelectors` 与 `excludeSelectors`（去掉 `.notranslate` /
   `[translate=no]`）排除命中节点；本项目此前只做前者 ⇒ 被站点规则排除的
   容器里动态插入的内容会被重扫并翻译（一类稳定「多译」）。
   新增 `buildMutationIgnoreSelectors` / `isMutationIgnoredByRule`（10 条单测），
   并把 `mutationExcludeSelectors`（**126 处**覆盖，最高频字段）与
   `mutationExcludeContainsSelectors` 加入白名单。

## 5. 验证方式（本轮的方法约束）

- **先代码**：每条差异必须有原版 `content_main.js` 的函数体 + 偏移作为证据；
- **再实验**：用 `tools/capture-original-network.mjs` 的可控探针页做双侧请求体比对，
  或 JSDOM 单测复现（不依赖外网、不受引擎波动影响）；
- **最后采集**：`docs/process/reports/COMPARISON-REPORT.md` 只用来验证修复没有造成回归，
  **不用它来发现新缺陷**，也不靠它把 ❌ 改判成 ✅。

## 6. 待办（按对质量的影响排序）

| 优先 | 项 | 说明 |
|---|---|---|
| ✅ | ~~`Tce()` REJECT 切段~~ | 已修（`rejectElement` + 6 单测）；D-023/D-022 残余差异待真页重采复核 |
| ✅ | ~~`hasFloatElement` + `translationBlockStyle` 接线~~ | 第二十一轮已修（scanner 计数器 + renderParagraph 组装 + 10 单测） |
| ✅ | ~~`Ore()` 的 `ignoreRichSelectors` / `nFe()` 回退~~ | 第二十一轮已修（4 单测）；并把 schema 里误写成空数组的默认值改为原版 6 项 |
| ✅ | ~~`Ure()` 的 `tags[id].content` 嵌套标签折叠与 `Hre`/`zre` 递归还原~~ | **已实现**（第二十一轮后半段）：`RichTag.content/id`、Ure 第三段的成对标签折叠、`restoreById`/`restoreByRichTag` 递归还原均已接线，单测见 `tests/content/tag-content.test.ts`。⚠️ **纠正**：标题 `¶` 差异**不是**本机制造成（`<a class=headerlink>¶</a>` 有文本，不折叠），已拆为独立 P1 并于第二十二轮定案修复 |
| ✅ | `Hre()` 尾部两条引擎译文修复 | 第二十一轮已补（`<一个 id`→`<a id`、`< a>`→`<a>`，2 单测） |
| ✅ | ~~**标题 `¶` 丢失**~~（P1 页 6 个标题段） | **2026-11-08 第二十二轮已定案并修复**：根因不是引擎 / `Ure` content / DOMPurify / 站点规则，而是 `Ore()` 的**入参边界**。原版 `t1()` @2251236 里 `Ore(i, e, o, ...)` 传的是 `o = t.original || t`（**未上提**的原始节点数组）；「文本节点内容 == 父元素 textContent ⇒ 上提为父元素」`(h=b)` 只在随后构造 `g` 的循环内发生。本项目把上提后的 `flat` 同时喂给 `buildBlockHtml()` ⇒ 隐藏 `<a class=headerlink>`（`innerText=""`）的 `p(s)` 与 `l` 同源皆空 ⇒ 误判相等 ⇒ 发 `<a>¶</a>` 编号成 `<c1>¶</c1>`。修复：`buildRichHtml` 另取 `originalNodes = parts.map(...)` 交给 `buildBlockHtml`，`flat` 只供文本形态与 `Bre`。**真浏览器实测** `visibility:hidden` 的 `<a>` `innerText=""` / `textContent="¶"`；5 条回归测试（`tests/content/d021-headerlink.test.ts`）含「可见锚点仍编号」反例 |
| P1 | 抓包工具 ours 侧 `--engine` 不生效 | 第二十一轮已修：写 storage 后必须 `chrome.runtime.reload()`，否则两侧引擎不同（Google `id=N` vs Bing `<cN>`）导致请求体不可比 |
| ✅ | ~~IMG 宽高写入~~ | **2026-11-08 第二十二轮已修**：原版 `Np()` 的 filter（@2244108）用 `BC(j)`（缓存版 `getBoundingClientRect()` @1363246）把计算宽高 `setAttribute` 到 IMG（`g=isModifyImage`，`Si()` 不传 ⇒ 默认生效）。本项目 `scanner.ts` 新增 `ScanOptions.modifyImage` + 元素分支注入，6 条单测（`tests/content/modify-image.test.ts`）。⚠️ 先前「字面量只出现 2 次 ⇒ 不生效」的判断是错的（它被解构成 `g` 后确实使用），已更正 |
| ✅ | ~~`countWords`/`countLines` 与原版 `split` 语义复核~~ | **2026-12-20 复核收口**：`src/shared/text.ts` 的 `countWords` / `countLines` 逐字为 `text.split(" ")` / `text.split("\n")`，与原版一致 |
| ✅ | ~~`Ice()` / `E9()` / `Q3()`~~ | **2026-12-20 收口**：`Ice()` 已于 v0.0.71（F-082）实现；`E9()`/`Q3()` 已由 `style-inject.ts` 接线并在 `scanner.ts` 消费（见上表），默认配置下不触发 |
| ✅ | ~~M-010 `enableDeferredRender`~~ | **第二十七轮已实现**：走读更正 —— M-010 不是「视口延迟渲染」一件事，而是**两层**：① `YQe()` @2372538 `paragraphVisibleObserver`（段落入队，rootMargin 由 `yge()` 用 `visibleObserverScreens × innerHeight` 算 **px**）；② `W9()` @2311229（译文 wrapper / loading 先 `display:none`，由 `deferredRenderRootMargin` 的 35% 观察器恢复）。本项目此前两层都缺/错：`visibleRootMargin()` 写成百分比（IO 按 root **宽度**解析）、`W9` 完全没接。现分别落在 `viewport-margin.ts` 与 `deferred-render.ts` |
| 已关闭（原 P1） | **M-010 第三层：`immediateTranslateCapacity` + `containerVisibleObserver`（2026-11-09 第三十二轮新登记，未实现）** | **现状（2026-11-10 SPEC 功能欠账销账）：已定案关闭、不再作为待办 —— 两层视口机制已实现，可观察行为由 32/32 一致性矩阵覆盖；容器级增量遍历重构不作独立实现，登记为架构差异。以下为 2026-11-09 历史走读记录：** 原版 `ze.immediateTranslateCapacity = 1` @2364992；`$We(e,t)` @2337267 每解析一段减 `t.text.length`；`bO()` @2336840 在 `e.immediateTranslateCapacity > 0` 时立即 `t2()` 入队，否则 `observeParagraphs.push(h)` + `paragraphVisibleObserver.observe(s)`；`Np()` 的 `s(c)` @2314283 在容量 > 0 时递归 `Y9(...,"build-containers")`，否则只 `containerVisibleObserver`（`QQe()` @2372260）观察容器，进视口才 `Y9(...,"container-visible")` 遍历。⇒ **原版是「首段立即、其余容器/段落按视口增量遍历」**，本项目 `scanParagraphs()` 一次性遍历整个 translation root、无容量计数器、无容器观察器。已确认 `Qr()`/`cX`（`qd(!0)` 只在 `Uc()` 会话还原时置真）不是静态页尾部停译原因。⚠️ **未改实现**：第二十七轮落地前两层后真浏览器多译未改善，本层需先有「容器级增量遍历」的重构与 A/B 证据，避免无收益回归 |
| 已关闭（原 P1） | **批次流水线 `a2()` / `Zi()` / `hO()` 未完整复刻（2026-11-09 第三十二轮走读新登记，未实现）** | **现状（2026-11-10 SPEC 功能欠账销账）：已定案关闭、不再作为待办 —— 批次流水线核心分批已复刻，矩阵 32/32 达标；310ms 首段延迟 / article 双组 / 容器增量入队登记为架构差异。以下为 2026-11-09 历史走读记录：** 原版 `fO()` @2333290 调 `Zde = JWe() = Zi(fn, aO=300)`（`JWe` @2332471，300ms throttle）；真正 flush 的 `a2()` @2338141 有两条本项目没有的语义：① `autoIncreaseParagraphId==2 && queue.length==1 && !n` 时 **首段再延迟 `aO+10`=310ms** 才发（等更多段落入队）；② 按 `ctx.bodyNode?.contains(commonAncestorContainer)` 把队列拆成 **article / nonArticle 两组，分别调一次 `o2()`**（`inArticleContext` true/false）。`o2()` @2339393 → `Cr()` @1880679 才发请求。本项目 `scheduleFlush()` 只复刻了 `XWe` 的普通分支（250ms×6 段 / 1500ms 上限），`flush()` 一轮 `translateRound()` 后由 background `splitItemsByLimits` 切批，**没有** 310ms 首段延迟、没有 article/nonArticle 双 `o2()`、没有 `hO()` 的 `firstVisibleParagraphBatchPending` 首批直通。**实测取证 + 纠错**：`results/network/{original,ours}-bing-offline.json` 中原版 probe→首批 **284ms**、发 **20/6/10**；我方 **257ms**、发 **26/1/8**；两侧都是 3 批且批 1 都贴 1800 字符上限（1775 / 1778）。⚠️ 逐条打印 36 段后**证伪**「分批差异由 `a2()` 的 article/nonArticle 拆分造成」：原版批 3 的 10 段全在 `<main>` 内，`<footer>` 的 Copyright/Privacy 却在批 2 ⇒ 该页 `bodyNode` 分组退化为单组。真实差异是**段落入队顺序** —— 原版由 `YQe()`/`QQe()` 视口观察器回调时机增量入队（顺序被打乱），本项目 `scanParagraphs()` 一次性全量扫描且 `flush()` 里 `round.sort((a,b)=>a.id-b.id)` 强制 DOM 顺序 ⇒ 与 **M-010 第三层**、P4 多译「原版侧入队竞态」同族。**接线顺序：先做容器级增量遍历/入队顺序，再评估 `a2()` 310ms / 双 `o2()` / `Zi` throttle**；都要 A/B，不许只凭分批对齐写达标 |
| — | **排除（原版默认配置下无此行为，勿再补实现）** | `XWe()` @2332627 的「术语模式 12 段 / 200ms 静默窗」分支由 `pO(e)=mp(e.ctx)=Ec(e).effective` 控制；`Ec()` @1778181 的 `effective` 要求 `available && e.isPro===true && userEnabled && urlMatched && !visitDisabled`，默认未登录 ⇒ **恒 false**，本矩阵走 `F9=250 / lO=6 / sO=1500` 普通分支。同理 `o2()` 的 `articleTerminologySession` / `VWe` / `FWe` 高亮链、`aQe()` 的 AI 批处理策略在默认配置下不生效。**本项目只实现普通分支是对的**，不得为了「看起来更全」去补会员分支。其余常量：`aO=300`、`F9=250`、`lO=6`、`uO=12`、`V9=200`、`sO=1500`、`_v=500000`（`longHtmlTextLength`）；`joe()` @1798683 的 `>=1e4` / `==0` 两分支不可达，`viewport-margin.ts` 已逐字保留 |

## 7. 站点规则字段覆盖对账（第二十轮 · 规则数随基线变化）

> ⚠️ **2026-12-18 更新**：现行构建基线是 **v1.36.5 的 814 条**
> （`recovery-v1.36.5-unpack/original-1365/default_config.json`）；旧基线快照 808 条、
> v1.34.4 801 条均为历史值。下文的**字段级结论**（77 个未消费键 / 24 个白名单缺键 /
> 7 个已消费键）来自 v1.34.4 的对账；规则数变化不改变**字段级**白名单
> （`CONSUMED_RULE_FIELDS`）与消费字段集合，v1.36.5 新增的 `mixedMode` / `siteParagraphCacheFallback` 已随 D-237 纳入消费，
> 低优先字段 `skipTrailTextRegex` / `forceFormatPre` / `richMoreWordPercent` / `repeatTranslateNum` 与 `.replace.[版本]`
> 指令已随 D-238 收口；
> `restoreFloatBallOnRemoval` 等其余新增字段仍落在未消费侧 ⇒ 其余结论仍成立。
> §4.4 / §4.5 引用的「801 条规则」同理，指的是**当时那批规则**。

用脚本把 `original-default-config.json` 的 `rules` 里出现的所有键（137 个，
剥掉 `.add` / `.remove` / `.add_v.[版本]` / `.replace.[版本]` 后缀）与 `CONSUMED_RULE_FIELDS`、
`generalRuleSchema.parse({})` 逐一比对：

- **77 个键既不在消费清单也不在 schema**：绝大多数是 SPEC §3.2 明确排除的
  子系统（`subtitleRule` 201、`imageRule` 163、`aiWriting`、
  `selectionTranslation`、`pdfUrlExtractRule` 等）——**不应实现**；
  原来登记的少数主链路字段已于 2026-12-19（D-238）逐项对照 v1.36.5 bundle 收口：
  - `skipTrailTextRegex`（3 条站点规则）→ 已实现：`scanner.ts` 段落闭合时从尾部剔除空文本 / 命中正则节点（原版 `A()` @2589700）；
  - `forceFormatPre`（10 条）→ 已实现：`pre-newline.ts` 对齐原版 `k9e()`，未命中空行压缩也保存 `imtRawHtml` / 打 `data-imt-pre`；
  - `richMoreWordPercent`（6 条）→ 已实现：`rich-text.ts` 部件数 / 纯文本词数超阈值时丢弃 html、退回纯文本；
  - `containerMinTextCount`（3 条）→ v1.36.5 `content_main.js` 零引用，判定死配置，无需实现；
  - `buildContainerSelectors`（10 条）/ `skipBuildContainerSelectors` → 原版容器建法与我方 `allBlockTags` 含 `TD` 等价（`verify:config` 豁免有理由），保留登记。
  - 此外 `repeatTranslateNum` 实际已被动态重扫消费，本轮补入 `CONSUMED_RULE_FIELDS`（56 → 60）。
- **「schema 有但白名单缺」共 24 个键**：其中 **7 个代码确已消费**（本轮补入
  白名单，见 §4.4），另加 `mutationExcludeSelectors`(126) /
  `mutationExcludeContainsSelectors`(3)（本轮实现消费，见 §4.5）；
  其余 16 个仅存在于 schema、代码未消费（`longBuildPageLength`、
  `toastErrorMinTimes`、`waitForSelectorsTimeout`、
  `enableDynamicIgnore`、`pageLangDetectWeight`、`skipEditableCheck`、
  `shadowRootSelectors`、`lineBreakMaxTextCount` 等；`repeatTranslateNum` 已于 D-238
  随 `replace` 指令补入白名单，不再计入）——
  **默认配置下不生效或属排除子系统**，按「无证据不硬改」保留登记。
- **`.replace.[1.24.5]` 指令**（v1.36.5 真实规则 7 处，例 `selectors.replace.[1.24.5]`）：
  原版 `Si()` 的 `u1()` 把 `.replace` 解析成未匹配 action，落入默认分支**无条件替换**（不按版本号跳）；
  2026-12-19（D-238）已在 `parseMergeDirective` 支持 `replace`、`mergeRule` 无条件替换目标键，
  medium / amazon / ft 规则均有单测。

> 复现：`node --input-type=module` 读 `recovery-v1.34.4-unpack/original-default-config.json` 的
> `rules`，与 `CONSUMED_RULE_FIELDS` / `generalRuleSchema.parse({})` 取差集
> （脚本逻辑见本轮 CHANGELOG 描述）。这张对账表是后续「配置保真度」工作的入口。

## 8. 「有没有真参考原版」的可执行门禁与整改清单（第二十一轮）

用户指出：最初的实现里有些模块**根本没参考原插件代码、或参考错了**。
这不是零散 bug，而是三类可枚举症状，靠人眼走读会反复漏：

| 症状 | 已查实实例 |
|---|---|
| 凭空实现 / 参考错 | `buildBlockStyle()` 定义了却全项目零调用；`Hre()` 标 ✅ 实际缺两条引擎译文修复；`Ure` 的 `content` 嵌套还原未实现；`purifyRichHtml` 一度被误判为「译后净化」，实际在 `t1()` @2253146 的**请求体构造阶段** |
| 配置抄错 | `ignoreRichSelectors` 出厂 6 项被写成空数组；旧语义笔记 `blockMinTextCount≈32` 实际 24；`domPurifyAddTags` 连 schema 都没有 |
| 只抄字段不抄行为 | `purifyRichHtml`、`aside*` 四个阈值、`bodyTranslateTags`、`globalStyles/globalAttributes` 在 schema 里躺着，代码零消费 |

### 门禁
`npm run verify:parity`（`scripts/verify-code-parity.mjs`）已接入 `npm run check`，
产出 `docs/process/reports/PARITY-WIRING-REPORT.md`，每轮自动检测：

- **A** 原版 bundle 里明确读取的字段名（1144 个），本项目源码完全没出现 → 105 个候选；
- **B** schema 声明 97 个字段，**46 个零消费**（死配置）；
- **C** 导出函数 124 个，生产零调用 **13 个**、仅测试引用 4 个（已修正「同文件调用」误判）；
- **D** `CONSUMED_RULE_FIELDS` 49 个。

### B 类 46 个死配置的整改分类

| 优先级 | 字段 | 原版消费点 / 默认值 | 判定 |
|---|---|---|---|
| ✅ | ~~`purifyRichHtml` / `domPurifyAddTags`~~ | `t1()` @2253146 的净化发生在 **Bre 之后 / Fre 之前**，直接决定 Fre 记录哪些标签；DOMPurify **3.4.15**（`PW` @712206），默认 ALLOWED_TAGS/ATTR 与 FORBID_CONTENTS 26 项已提取；`ADD_TAGS` 贯穿 `Vre/Bre/Lce/I9/t1` 五处 | **已实现**（第二十一轮后半段，第二十二轮复核）：`html-sanitize.ts` 内置 3.4.15 属性表 / 5 张 ALLOWED_TAGS / FORBID_CONTENTS，`sanitizeRichHtml()` 用 `<template>` 做 DFS 等价净化；`buildRichHtml` 在 Bre 后、Fre 前接线。**方案 b**：`escapePlainTranslation` 富文本分支只做 `Wre`，不净化不转义（净化会吞 `<cN>` 占位标签 ⇒ 行内元素永久丢失）。**方案 c**：第三参数 `preserveTagPrefixes` 显式豁免 `<b0></b0>` / `<c0>` 占位标签（默认 `purifyRichHtml=true` 的真实回归）。`tests/content/purify-token.test.ts` 10 条 |
| **P2**（原 P0，已降级） | `asideMaxTextCount` / `asideMaxWordCount` / `aside*PerParagraph` | `DQe()` @2361727 → `Cce()` @2236072 → `bce()` @2233736 / `Ree()` @1377535 / `F0()` @1377446 / `Nee()` @1377678；判定式：打 `translate=no` ⇔ 文本非空 ∧ `bce(p,67,12,Si)==false` ∧ `Ree(y,1000,200)==true` | ⚠️ **默认不生效**：`Cce` 门禁是属性名严格等于 `translate` 且值 `no`，而默认 `initialSelectorGlobalAttributes` 用 `default-translate="no"`；仅 801 条站点规则里 **8 处** `{"translate":"no"}` 覆盖时生效 ⇒ 影响面最小，降级 |
| **P0** | `bodyTranslateTags` / `forceTranslateTags` | @1655295 / @1656326：整页口径从 `excludeTags` 放行这些标签，并移除 `.btn` 排除项 | ✅ **本轮已修**（`scan-rule.ts` 两个纯函数 + 5 单测）；默认零差异，站点规则覆盖时生效 |
| ✅ | ~~`skipEditableCheck`~~ | `Np()` @2240569 解构 + `Si()` @2269832 传入扫描器；默认 false（会检查） | **2026-11-08 第二十二轮定案：语义一致，无需改代码**。原版 `Np()` 里 `m=skipEditableCheck` 只作为第三个参数传给 `$n.mark(j,R,m)` —— 即**给 DOM 节点打追踪标记**（`mark` 定义 @2232668 → `zr(e,markedKey,t,!1,n)`），不是「是否跳过可编辑区」的开关。排除可编辑区靠 `additionalExcludeSelectors` 的 `[contenteditable="true"]`，本项目 schema 与原版默认配置逐字一致。原版另有 `vqe()` @2282088 用 `[contenteditable=""],[contenteditable="true"]`，但它只经 `xqe()` → `nde(e,t,n)` 被 `ode()` @2284696 以 `n=!0` 调用 ⇒ `!n&&xqe(...)` 恒 false ⇒ **该链路不执行 vqe**，属译文渲染对账，非主扫描。⇒ 原 P0 悬案是文档误判，已从待办移除 |
| 登记不修 | `excludeRegexps` / `secretRegexps` | `mee()` @1882627（AI 批量句子变量提取）、`Pze()` @1897779、AI batch recovery @1879511；出厂 3 条 | **2026-11-08 第二十三轮定案**：`content_main.js` 里 5 处引用全在 **AI 批量翻译链路**，免费引擎（Google/Bing）主链路零消费 ⇒ 默认对比矩阵不受影响，SPEC §3.2 排除 AI 批量策略 |
| **P1** | `immediateTranslationTextCount`(4999) / `mainFrameMinTextCount`(50) / `mainFrameMinWordCount`(5) / `longHtmlTextLength`(500000) / `longBuildPageLength`(50) | 请求调度与长文本门槛 | 影响分批与长段落处理，需逐个对照 `Y$`/`Ice` |
| ✅ | `deferredRenderRootMargin`("0% 0px 35% 0px") / `enableDeferredRender` | `r5()` @1799137 / `zoe()` @1799017 / `W9()` @2311229 / `IWe()` @2309815 / `DWe()` @2310044 / `x9()` @2223979 / `gO()` @2310200 / `LWe()` @2310456 | **第二十七轮已接线**：`deferred-render.ts` 单例（Bc / n2 / l1 / Bs / $N 全量复刻），wrapper 插入后 + loading 插入后注册，`restoreParagraph` / `clearLoading*` 注销，取消与 abort 时 `dispose()`；`LWe()` 末尾 `wWe()`（提升 render commit 优先级）无对应队列，登记不修 |
| ✅ | ~~`globalStyles` / `globalAttributes` / `injectedCss` / `additionalInjectedCss`~~ | `E9()` @2235335 / `Q3()` @2235776 CSS 与属性注入 | **已接线**：`style-inject.ts` 的 `injectRuleStyles` / `applyGlobalAttributes` / `applyBatchGlobalAttributes` + `scanner.ts`；默认 `{}` 或固定几条 CSS，常规页面不生效 |
| ✅ | ~~`likePreSelectors`(出厂 `["pre"]`)~~ | `Np()` @2242601 里 `Sr(G,n.likePreSelectors)`（`Sr`=`_s`）命中后交 `Sg()`/`kce()` 做 pre 换行格式化；`Ice()` @2239003 另用于长文本缩写切分 | **2026-11-08 第二十三轮修正**：出厂值被误写成 `[]`（整体对账 1.34.4 `default_config.content.json` 时查出）。默认 `isTransformPreTagNewLine=false` ⇒ 零行为影响，但站点规则覆盖开关时语义已对齐。`lineBreakMaxTextCount=0` ⇒ `Ice()` 仍不生效 |
| **P2** | `enableServerDetectLanguage` / `languageDetectMinTextCount` / `pageLangDetectWeight` / `preWhitespaceDetectedTags` | 语言检测与 pre 空白 | 默认路径差异待复核 |
| **P2** | `urlChangeDelay`(50) / `toastErrorMinTimes`(20) / `repeatTranslateNum`(0) / `domCheckTimeout`(500) / `waitForSelectorsTimeout`(3000) | SPA 与容错 | 对翻译质量影响低 |
| ✅ | `mutationExcludeSelectors`(11) / `mutationExcludeContainsSelectors`(14) | `XQe()` @2374139 的 `_s\|\|_b`（自身/**祖先**）；`vge()` @2378730 的 `ece()` @2223499（自身/**后代**） | **2026-11-08 第二十三轮修复**：两个出厂非数组被写成 `[]` ⇒ 动态重扫排除链出厂关闭。已按原版拆成两条独立判定链（合并会让含 `body` 的 `closest` 恒真、废掉全部动态翻译）。21 条单测含反例。⚠️ 与 `ignoreRichSelectors` 同属「抄错默认值」模式，现已由 `verify:config` 出厂默认值全量对账（117 项）兜底 |
| 登记不修 | `cacheCleanIntervalDay` / `cacheMaxAgeDay` / `cleanIntervalDay` / `maxAgeDay` / `enabled` / `detectTextBufferLength` / `initTranslationServiceAsSoonAsPossible` / `enableDynamicIgnore` / `additionalSelectors` / `visibleDelay` / `floatEffectParagraphNum`(-1) / `atomicBlockTags`([]) / `shadowRootSelectors`([]) / `initialGlobalAttributes`({}) | 零读取或默认不生效 | 缓存策略与 SPEC §3.2 排除子系统，不构成翻译质量缺口 |
| 登记不修 | `immediateTranslationTextCount`(4999) / `mainFrameMinTextCount`(50) / `mainFrameMinWordCount`(5) / `longHtmlTextLength`(500000) / `longBuildPageLength`(50) / `repeatTranslateNum`(0) | `joe()` @1798768 用 `immediateTranslationTextCount` 覆盖 `visibleObserverScreens`（≥5000/≥10000/=0 三档；出厂 4999 都不命中）；`H9e()` @4253654 用 mainFrame 门槛等 DOM 就绪（超时也返回 true）；`fO()` @2333378 / `W9()` 用于 immediate 大页策略；`h()` @2375615 的 `repeatTranslateNum` 默认 0 恒 false | 默认值逐项与 1.34.4 一致；**默认配置下只影响启动时机/队列调度，不改变最终译文集合**。用户改动这些值才会出现行为差异，属配置完整度而非翻译质量缺口 |

> 这张表是**整改清单**，不是完成声明。每修一条都要按「原版函数体 → 改实现 → 补单测 → 跑 verify:parity 看数字下降」闭环。

### B 类 43 项 × 1.34.4 出厂值交叉复核（第二十三轮）

把 `verify-code-parity.mjs` 的 B 类死配置与 1.34.4 真实出厂配置交叉：
**43 项里 26 项出厂「非零/非空」**，其余 17 项本来就是 `0/false/[]/{}`（默认不生效）。
对这 26 项逐个回查原版 `content_main.js` 的真实消费点，结论：

| 分类 | 字段 | 定案 |
|---|---|---|
| 主扫描零读取 | `additionalSelectors` | v1.34.4 `content_main.js` 中**出现 0 次**（字段只存在于配置文件），不是漏接线 |
| 仅 AI 批量 | `excludeRegexps` | 5 处引用全在 AI 批量链路，免费引擎零消费（见上表） |
| 仅启动时机/调度 | `immediateTranslationTextCount` 等 6 项、`domCheckTimeout`、`waitForSelectorsTimeout`、`urlChangeDelay`、`toastErrorMinTimes`、`languageDetectMinTextCount`、`pageLangDetectWeight` | 默认下不改变最终译文集合（见上表） |
| 默认不触发的阈值 | `aside*` 四项、`lineBreakRegexStr`、`preWhitespaceDetectedTags`、`globalAttributes`、`injectedCss` | 门禁条件或站点规则覆盖才生效，§8 已逐条登记 |
| 视口策略 | `deferredRenderRootMargin` / `visibleObserverScreens` | ✅ 两层均已实现（第二十七轮）；`yge()` 的 px 口径此前被误写成百分比，已修；`joe()` 的 `>=1e4` / `==0` 不可达分支按原版逐字保留 |
| 默认开关关闭 | `enableDynamicIgnore`、`initTranslationServiceAsSoonAsPossible`、`enableServerDetectLanguage` | 需真浏览器/服务端配合，SPEC §3.2 范围 |

⇒ **在 B 类这 43 项范围内**，剩下的 26 项均属「配置完整度」而非
「翻译质量缺口」。

> ⚠️ **2026-11-08 第二十四轮更正**：上一行结论当时被读成「全项目没有新的
> 出厂生效缺口」，这是**过度外推**。B 类只覆盖「schema 已声明但零消费」的
> 字段；`mutationConfig` 当时**连 schema 都没声明**，压根不在 B 类里。
> 本轮以「出厂生效但未声明」重新全量枚举（generalRule 194 项 / 顶层 1116 项），
> 抓出 `mutationConfig` 五项 —— 正是「出厂默认生效、影响动态重扫、
> 但本项目完全缺失」的实例。教训：**按「已声明集合」做对账，永远证明不了
> 「该声明的都声明了」**。已把 `verify-config-parity.mjs` §8 改成
> 未声明字段强制登记（详见下节）。

### 第二十四轮：出厂默认生效但**未声明**字段的强制登记门禁

代码审查发现 `verify-config-parity.mjs` §8 的 `if (!(key in actual)) continue`
会让所有未声明字段静默跳过，注释却断言它们「都属于 SPEC 排除子系统」。
实测该断言不成立。现改为：

| 类别 | 数量 | 处理 |
|---|---|---|
| schema 已声明 | 124 项（第二十五轮 +2） | 展开叶子逐项比对默认值 |
| `FIELD_WAIVERS` 逐项豁免 | 42 项（第二十五轮 −2） | **每项必须写理由与证据指针**（如 `advanceMergeConfig` → 两条 condition 均不触发，证据见 CHANGELOG 第二十三轮） |
| `EXCLUDED_PREFIXES` 前缀豁免 | 116 项 | SPEC §3.2 排除子系统 / 服务端运营配置，每类带依据 |
| 未登记 | **0 项** | 任何新增的「出厂生效 + 未声明 + 未登记」字段 → **exit 1** |

反证：向基线注入 `__NEW_MAIN_LINK_FIELD__` 后门禁 exit 1 并列出字段，
恢复后 exit 0。这保证以后不会再出现「门禁自证清白」。

**本轮新增的 `mutationConfig` 接线情况**（不伪造已实现）：

| 字段 | 出厂值 | 状态 |
|---|---|---|
| `enableObserver` | `true` | ✅ 已接线：`false` 时不挂动态重扫观察器（`tw()` @2361102 / `AO()` @2366559） |
| `checkSelfUpdate` | `true` | ◐ 语义由现有 `isOwnNode` / `every(isUnchanged)` 近似覆盖（原版 `eYe()` @2380510 = added+removed 全为自有节点则忽略） |
| `paragraphStableWindow` | `true` | ✅ **阶段 3 已接线生效**（2026-11-15 状态更正；下方保留第二十五轮当时的取证）：`src/content/paragraph-stability.ts` + 17 条单测逐字对齐 `vO()` @2354058 / `rge()` @2354788 / `hQe()` @2354965 / `yQe()` @2355072。常量取自**原始** `content_main.js` 顶层：`Dde=3, pWe=3, Bde=1000, Lde=3`，`w()` 重试 `1100ms`。接线前提是先把动态重扫改成原版 `vge()` 的 dirty-root 批处理队列（`r/i/o/Vp` + 50ms tick `A()/w()` + `Z9()` 清理）；在简化重扫上直接套用会误伤稳定段落 |
| `buildTimeout` / `consumeTimeout` | `100` | ✅ **不是缺口**（第二十五轮更正）：原版 v1.34.4 的 8 个打包 JS（含 4.27MB `content_main.js`）里这两个字面量**零出现**，只存在于 `default_config*.json` ⇒ 死配置，代码根本不读。schema 保留默认值仅为配置保真 |

⇒ **状态更正（2026-11-15）**：上文「唯一仍缺的是 `paragraphStableWindow`
的**队列接线**」是第二十五轮当时的结论；**阶段 3 已把它接到真实 DOM**
（`src/content/dynamic-rescan.ts:323-331` 的稳定窗口判定 +
`tests/e2e/dynamic-diff.test.ts` ④ 真浏览器场景），该缺口**已关闭**，
完整清单见 `archive/DYNAMIC-QUEUE-REPLICA-PLAN.md` §10 / §12（定案已并入 `docs/delivery/DESIGN.md` §17.6）。
它不改变静态页面最终译文集合，现有快照矩阵（P1/P4）无法覆盖，
所以当时「不以已修结案」的谨慎口径已被真浏览器 E2E 取代。
另：`enableUrlChange` 在 `Tge()` @2373352 被读取，
但出厂 `mutationConfig` 不含该字段 ⇒ falsy ⇒ `ZQe()` 的 `urlChangeDelay`
重翻路径在出厂配置下不触发，无需实现。

**同期修复的真 bug**：仅译文模式 `restoreParagraph()` 只清
`TRANSLATION_ONLY_ATTR`、残留 `AGENT_MARK_ATTR` ⇒ `isOwnTranslation()`
把容器判成自有译文 ⇒ 切换模式/重译时整段漏译。已收敛为
`applyInPlaceOwnMarks()` / `restoreInPlaceOwnMarks()` 纯函数对，
`tests/content/in-place-marks.test.ts` 4 条锁住。

### 第二十五轮：从「豁免登记」收回两个出厂生效字段（功能缺口，不是质量差异）

第二十四轮把 `urlChangeUpdateRule` / `enableSiteAutoTranslate` 写进
`FIELD_WAIVERS` 并标注「登记未实现（非翻译质量缺口）」。继续走读
`content_main.js` 后**该判断被更正**：它们是翻译主链路功能，缺失会直接
导致 SPA 换页后仍套用旧页规则。现已声明并接线，不再占豁免位。

| 原版函数 | 语义 | 本项目落点 |
|---|---|---|
| `Uc()` @2368435 | `ro("Original")` + 清译文/标题/loading/观察器 | `src/content/cancel.ts` `resetSessionState()`；`background` 无条件向 tab 转发 `translate:cancel`（此前只 abort 后台会话，**页面译文永不还原**） |
| `KQe()` @2373028 | `location.href.split("#")[0]` 变化才算换页，且无条件回写 `currentUrl` | `url-rule-watch.ts` `isUrlChanged()`；`state.currentUrl` |
| `Tge()` @2373352 | `!enableSiteAutoTranslate && 有译文` ⇒ `Uc()`，优先于规则重匹配 | `decideUrlChangeAction()` 返回 `reset` |
| `rYe()` @2383492 | `Ex(currentUrl)` 重取规则，id 变化 ⇒ 合并新规则 + 重建会话 | `config:get` 带 `url` + 回传 `ruleIds`；`matchSiteRuleIds()`；`restart` ⇒ `translatePage()` |
| `bm()` @613144 / `fge()` / `mge()` | 合并 generalRule + 命中规则 / 新建会话 / 重扫容器 | `loadSettings()` / `translatePage()` |
| `zC()` @1373240 | 命名防抖 `mutationChangeDelay \|\| 50`（出厂 10 ⇒ 10ms） | `scheduleUrlChangeRestart()`；取消/手动翻译时撤销 pending |

单测：`tests/content/cancel.test.ts` 5 条（含旧实现反例）、
`tests/content/url-rule-watch.test.ts` 14 条（分支优先级、hash 语义、
防抖值）、`tests/content/paragraph-stability.test.ts` 17 条（稳定窗口内核）。
门禁 `npm run check` **528/528**、`verify:config` 已声明 124 项 /
逐项豁免 42 项 / 未登记 0、`build` ✅、semgrep 0 findings。

⚠️ 第二十五轮**当时**仍未实现且如实登记：`paragraphStableWindow`（`rge()`
@2354788 稳定窗口）、`buildTimeout` / `consumeTimeout`（动态批处理节流）、
`sameLangCheck` toast、D-019 第二步 `uqe()` 正文识别。
**2026-11-15 状态更正（勿沿用本段当现状）**：`paragraphStableWindow`
已由阶段 3 接线，`sameLangCheck` toast 已落地，`buildTimeout` /
`consumeTimeout` 已定案为出厂死配置（见本文件第二十五轮表格），
D-019 第二步属 SPEC §3.2 **铁律不实现**。当前欠账一律以
`HANDOFF.md` 顶部状态指针与 `ALIGNMENT-ORIGINAL.md` 的 F/D 定案为准。

### 第三十轮：变量还原的两侧空格（`Lce()` / `WGe()`）已补齐

Edge 全量 16 组重采后，措辞差异按「纯空白 / 真措辞」拆开，发现
P4-C1 59 条里 55 条、P4-C2 212 条里 125 条只是空格位置不同，主导型是
上标引用 `[1]` 前面少一个空格。源码走读定案：

| 原版 | 语义 | 本项目落点 |
|---|---|---|
| `I9()` @2253641 | 把 `variables` 交给渲染器，并先跑 `jre()` 还原富文本标签 | `src/content/index.ts` `restoreRichVariables()` / `restoreRichTags()` |
| `Lce()` @2247950 | 分隔符形态（`{0}` / `@0#`）还原时 `w \|\| (L=" "+L)`、`A \|\| (L=L+" ")` | `src/content/rich-text.ts::restoreRichVariables()` |
| `WGe()` @2255771 | 标签形态（`<b0></b0>`）同构，按**整个匹配串** `indexOf` 取邻位 | 同上（`findPlaceholderMatches()` 按 `<bN>…</bN>` 整对扫描） |

邻位字符取自还原前的原始译文、只认字面空格；`<b0>噪声</b0>` 与
`<b0></b0>` 是不同匹配串，各有各的邻位判定。
`tests/content/restore-variables-spacing.test.ts` 移植原版 JS 作参考实现，
含 800 组确定性随机差分；首版「按编号首个匹配统一判邻位」被随机对拍抓出并修正。
门禁 `npm run check` **576/576**、build ✅；真浏览器复采结果另记 `CHANGELOG.md`。

**本轮另两条源码结论（勿重复挖）**：

- `Y$()` @1349397 → `MP()` @1597269 → `_Ne(e,maxTextLength)` / `RNe()` 的
  长句切分与 prefix/suffix 保真是真实功能欠账（`oQe()` @2345755 只发
  `text: e.text`），但四组快照 `sourceText` 最长 **1391 < 1800**，
  **本矩阵不触发**，不是当前措辞/多译的成因。
- C3/C4 仅译文模式的「原版没译文」大半是**空文本块 / 页面不对称**：
  P4-C4 原版 `visible` 空块 485 / 我 316，抽样是「我方中文 / 原版空串」，
  不是英文残留 ⇒ 靠全量稳定化快照重采收敛，**不许改比较器 / 归一化 / 阈值**。

## 9. M-010 第三层接线规格（2026-11-09 第三十三轮，最高优先，**未实现**）

主线收敛结论：**多译（原版侧入队竞态）、尾部停译、分批措辞**三者同族，
根因都是「原版容器/段落按视口增量遍历入队，本项目一次性全量扫描」。
本节把源码走读固化为施工规格，避免新会话重复挖或再次错误归因。

### 9.1 原版函数链（偏移量均为 `content_main.js` 字符位置）

| 函数 | 语义 |
|---|---|
| `fge()` @2364992 | `ze.immediateTranslateCapacity = 1`（**初值 1，不是字符预算**） |
| `$We(e,t)` @2337267 | `translationStartMode !== "immediate"` 时 `capacity -= t.text.length` ⇒ **第一段之后立刻变负** |
| `bO()` @2336840 | `parseImmediateTypes.includes(phase) \|\| capacity>0 \|\| isHover \|\| mode==="immediate"` ⇒ `$We(e,t.text)` + 立即 `t2()`；否则 `Sr(...)` / `bN(s)`（display:contents）也立即，其余 `observeParagraphs.push(h)` + `paragraphVisibleObserver.observe(s)` |
| `Np().s(c)` @2314283 | `capacity>0` ⇒ `await Y9(t,c,void 0,"build-containers")` **递归遍历容器**；否则 `containerVisibleObserver.observe(c)`，进视口才遍历 |
| `QQe()` @2372260 | 容器相交 ⇒ `EO(o)` + `await Y9(e,o,void 0,"container-visible")` + `unobserve(o)`；rootMargin 由 `yge()` 用 `innerHeight×屏数` 得 **px** |
| `YQe()` @2372495 | 段落容器相交 ⇒ `EO(s)` + 收集 `s.paragraphs[]` + 逐段 `t2(e,a,!1,void 0,!0)`（第 5 参 `i=!0` 抑制逐段 `fO()`）+ `hO(e)` 统一调度批次 |
| `t2()` @2337309 | `Qr()` / `G3(t)` / 空 text 拦截后 `paragraphQueue.push(id)`；`!i` 时 `fO(e)` |
| `a2()` @2338141 | 每次 flush **直接按 `paragraphQueue` 顺序**（无 sort）；首段 `autoIncreaseParagraphId==2 && queue.length==1` 时再延迟 `aO+10=310ms`；按 `ctx.bodyNode?.contains()` 拆 article/nonArticle 各调一次 `o2()` |
| `fO()` @2333290 | `Zde = Zi(fn, aO=300)`（throttle）→ `a2()`；`XWe()` @2332627 普通分支 `F9=250 / lO=6 / sO=1500` |
| `Np()` @2240355 | 遍历器用 `uce({maxTaskTime:16})` 每 16ms `await yield()` 时间分片 |

### 9.2 本项目现状逐点对照

| 项 | 原版 | 本项目 |
|---|---|---|
| 段落扫描 | 容器进视口才 `Y9()` 遍历生成段落 | `scanParagraphs()` 一次性遍历整个 translation root |
| 入队顺序 | 观察器回调时机，顺序被打乱 | 全量扫描后按容器注册观察器；`flush()` 曾有 `round.sort(a.id-b.id)` 强制 DOM 顺序（**第三十三轮已删**） |
| 容量计数器 / 容器观察器 | 有 | **无** |
| 批次窗口 | `Zi(300)` + `XWe(250/6/1500)` + `hO()` 首批直通 | `scheduleFlush()` 只复刻 `XWe` 普通分支 |
| 分批限额 | `maxTextLengthPerRequest=1800` | `DEFAULT_BATCH_LIMITS={1800,50}` ✅ 一致 |

### 9.3 已证伪 / 已排除（**不要重复挖**）

- `Qr()` / `cX`：只在 `Uc()` 会话还原/取消时 `qd(!0)`，静态页不触发。
- `imtExpectedVersion`：`i2()` 只读不递增，静态页无版本号可写。
- 采样竞态 / 底部停留：wrapper 恒 421，已排除。
- `DQe()` 的 `initialSelectorGlobalAttributes` 只在 `translationArea==="main"`；
  `Si()` 在 `body` 口径清空 selectors ⇒ footer `default-translate=no` 不解释尾部停译。
- `XWe` 术语分支（12 段/200ms 静默窗）：`Ec().effective` 需 `isPro===true`，
  默认恒 false ⇒ **原版在此配置下无此行为，不要补实现**。
- **`a2()` 的 article/nonArticle 拆分不是本次分批差异主因**：逐条打印
  `original-bing-offline.json` 36 段，批 3 的 10 段全在 `<main>` 内、
  `<footer>` 的 Copyright/Privacy 反在批 2 ⇒ 该页分组退化为单组。
- `limit=20` 是每秒请求数限流，**不是**每批段数上限。
- 长句切分 `_Ne()/RNe()`：矩阵最长 `sourceText` 1391 < 1800，不触发。

### 9.4 分阶段接线与 A/B 判据

1. **阶段 A（已做，未验证）**：删除 `flush()` 的 `sort(a.id-b.id)`。
   `npm run check` 583/583 全绿；**未 build、未真浏览器验证**。
2. **阶段 B**：容器级增量遍历 —— `scanParagraphs()` 改为按容器调用，
   首个容器立即遍历（`capacity=1`），其余交给 `containerVisibleObserver`；
   段落按 `paragraphVisibleObserver` 回调时机入队，不排序。
3. **阶段 C**：`a2()` 时序 —— `Zi(300)` throttle、首段 310ms、
   `hO()` 首批直通、双 `o2()`（最后做，优先级最低）。

**每阶段都必须**：`npm run build` →
`node tools/verify-batch-parity.mjs`（baseline：段落全集 Jaccard **97.2%**、
加权分批相似度 **34.2%**，原版 20/6/10 vs 我方 26/1/8）→
真浏览器 P4-C2/C4 同口径复采看措辞 → **无收益即回退该阶段**。
⚠️ 分批对齐**不等于**达标；不许改比较器 / 归一化 / 阈值 / `judge()`。
⚠️ 采集长任务期间**主** `dist/` 必须保持同一版；`npm run check` 不含 build
可随时跑。第三十三轮已加 `BUILD_OUT_DIR`：实验阶段用
`BUILD_OUT_DIR=/tmp/dist-ab npm run build` + `OUR_EXTENSION_PATH` /
`NETWORK_OUT_SUFFIX` 抓包做真浏览器 A/B，主 `dist/` 不受影响；
只有**最终交付版**才在所有组收尾后 `npm run build` 覆盖主产物。

### 第三十三轮源码级更正（2026-11-09 07:50，覆盖 §6 P1 的分批推断）

| 函数 | 偏移 | 逐字语义 |
|---|---|---|
| `bO()` | 2335374 | else 分支：`Sr(h.commonAncestorContainer, c.skipIgnoreSelectors)` 与 `bN(s)` 命中 → 立即 `t2()`；否则 `observeParagraphs.push(h)` + `paragraphVisibleObserver.observe(s)` |
| `_s()` / `Sr` | 1364300 / 1376632 | `Sr = _s`，**选择器匹配函数**（不是标签数组） |
| `tce()` / `bN()` | 2223852 | `tce(e)` 取 `immersiveTranslateComputedStyle.display`；`bN(e)` ⇔ `display === "contents"` |
| `YQe()` | 2372491 | 段落容器相交 → `EO(s)` + 收集 `s.paragraphs[]` + 逐段 `t2()` + `unobserve` + **`hO(e)`** |
| `hO()` | 2334630 | `firstVisibleParagraphBatchPending` 为真时清空标记并直接 `fO(e)`（观察器批次直通） |
| `a2()` | 2338141 | 按 `ctx.bodyNode?.contains(c.commonAncestorContainer)` 拆 `article` / `nonArticle`，**先 article 后 nonArticle** 各调一次 `o2()` |
| `Vce()` | 2266032 | 站点规则没给容器时走 `new Fx(document.cloneNode(true)).parse()`（Readability）+ `uqe()`；**`translationArea="body"` 只是让 `bodyIsRoot=false`，`bodyNode` 照样算** |

⇒ **扫描根（`document.body`）与分组判据（`ctx.bodyNode`）是两回事**：
我方 `findRuleBodyNode()` 只走站点规则分支，探针页无规则 ⇒
`bodyNode=document.body` ⇒ `a2()` 分组退化为单组；D-019 第二步
`uqe()` 正文识别仍是真实欠账，但它**只影响请求分组，不该拿来做扫描根**
（作扫描根实测 MDN 少译 40 段）。

**分批差异的确定部分**：原版 `20/6`（1775+665）、我方 `26/1`（1778+67）
都出自同一个 1800 字符上限；差别是**段落被划成哪两批**
（原版 26+10，我方 27+8）。「一次 `a2()` 双组」与「两次 `a2()` 视口批次」
两种解释都要求这个划分 ⇒ 接线点是**段落可见观察器 + 增量入队**
（阶段 B），`a2()` 分组（阶段 C）次要待验证。
⚠️ 不采纳「拿分组判据凑 20/6/10」——那是刷指标，不是按源码复刻。

**独立 A/B 负结果**：`BUILD_OUT_DIR=/tmp/dist-ab` 构建含「去排序」的新版，
`ours-bing-offline-ab1.json` 仍是 **26/1/8 / 34.2%**，与基线逐批一致
⇒ 阶段 A（去排序）**不改变分批**，只清理了非原版语义，不许写成效果改善。

---

### 🔴 第三十四轮更正（2026-11-09 09:10，以上「阶段 B/C」推断作废）

用插桩版原版（`ORIGINAL_PLUGIN_PATH=/tmp/original-instrumented`）三次取证，
**把上面的「26+10 vs 27+8 ⇒ 段落可见观察器 + 增量入队」结论证伪**：

| 取证 | 结果 |
|---|---|
| `a2()` 累积 trace | `bodyNode=BODY`、`queued=36 / article=36 / nonArticle=0`；`o2()` 仅 1 次、36 段、`inArticle=true` ⇒ **`a2()` 分组在本页无效** |
| 三批时间戳 | **284/284/286ms 同刻**，且 `a2Trace`/`o2Trace` 各 1 条 ⇒ **不是两轮入队** |
| `oQe()` 逐段 trace | `client=auto`×36；`local` = **en 26 / auto 10**；`from` 同分布；`auto` 的 10 段与批 3 的 10 段 **id 逐条一致** |

**真因链路**：`oQe()` @2345751（`client!=="auto" ? client : languageByLocal`）
→ `s2()` @2352569 默认参数 `o=Tt` 逐段检测（带 `minLength:15`）
→ `Y$()` @1349397 按 `` `${from}->${to}` `` 分组，组内按 1800 切
⇒ `en` 26 段/2440 字符 = 20+6，`auto` 10 段/288 字符 = 10。

本项目对应缺口（**真欠账，非「原版无此行为」**）：

- `src/content/index.ts:2587` `const froms = prepared.map(() => requestFrom)`
  整页统一 `from`；上方注释「无论开不开逐段检测，请求的 from 都是同一个值」
  引自旧 wakaru 副本，**与 v1.34.4 bundle 的 `oQe()` 矛盾**，须更正。
- `src/content/source-language.ts::detectParagraphLanguages()`
  把 `auto/und/unknown` 一律 `guessLanguage()` 兜底（拉丁文字恒 `en`），
  拿不到原版的 `auto` 组。原版 `Tt()` 的本地分支是 `xG()` @603607
  （`fG()` @430083 trigram + `j7`/`ix` 175KB 模型表）。

**M-010 第三层（容器级增量遍历）仍是独立功能欠账**，但**不再是分批根因**；
不要再为凑 `20/6/10` 去改观察器。接线顺序改为：
① `oQe()` 逐段 `from` 语义 → ② trigram 检测器差分复刻（36 段 golden）→
③ 独立产物 A/B → ④ 真浏览器 P4-C2/C4 与 P1/P2 回归验证。
证据：`results/network/original-bing-offline-{a2trace,a2trace2,langtrace}.json`。
