# 交接（2026-10-29 · 第三轮）

> 新会话先读本文件，再读 `docs/SPEC.md`（要求与验收）与 `docs/DESIGN.md`（具体规格）。
> 本文件只讲：**现在到哪了、怎么验证、还差什么、下一步做什么**。

---

## 0. 状态

```
仓库    /home/yanbaoliang/work/translator-agent
分支    main（未 push）
版本    0.0.1（SPEC §5.1：只递增 patch）
基线    Immersive Translate v1.34.4（原插件自动升级，已重基线）
```

**验证现状**（全部绿）：

| 检查 | 结果 |
|---|---|
| `npm test` | **179 / 179** |
| `npm run typecheck` + `typecheck:worker` | ✅ |
| `npm run verify:config` | ✅（801 条规则） |
| `npm run build` | ✅ |
| e2e（真浏览器） | **7 / 7** |
| 夹具断言 `npm run test:comparison:fixtures` | **9 / 9** |
| `npm run security:scan`（semgrep） | **0 findings** |
| 对比矩阵（Edge，16 组） | 2026-10-27 那批已过期，见 §3（本轮重采了 P2/C1） |

### 本轮 12 个提交

| 提交 | 内容 |
|---|---|
| `chore(reverse)` | **重基线到 v1.34.4**：重跑解包、迁移 20 处证据指针、规则 797→801 条、产出 `docs/DELTA-1.34.3-to-1.34.4.md` |
| `533c02f` | **仅译文 in-place mapping** + **富文本占位符** + **首屏优先** + **首字下沉**（DESIGN §15 的四个剩余缺口） |
| `446a16f` `83455b8` | 模式切换时撤掉「仅译文」标记与主题类；文本形态不做 HTML 实体转义 |
| `4a7a0f4` | 对比器：仅译文模式的源文本回退到「按序号」查找（DOM 路径错位时整页被误判为 100% 漏译） |
| `95138d2` | **夹具页 + 从原插件实采的黄金样本** + 9 条断言；顺带修掉三处行为差异（见 §2.2） |
| `a713336` `60ef79d` | 对比报告（`2026-10-28 · edge`）+ 交接文档 |
| `412c79a` | Chrome 侧的 **「接管已有浏览器」** 模式（`--attach`） |

---

## 1. 重基线到 v1.34.4（重要）

原插件在 Edge 侧**自动升级**到 `1.34.4_0`，`1.34.3_0` 安装目录被覆盖删除且**无法取回**
（Chrome Web Store 只发最新版；Web Archive 无该 CRX 快照；第三方归档站网络不可达）。
按决策以 **1.34.4** 为新的复刻基线与对比测试的「原版」侧。

- `recovery/` 已重建（解包 + 精选证据）；`recovery-v1.34.3/` 留作 diff 基准
  （大产物层 `wakaru-unpack/` 已 gitignore，重跑命令见 `recovery/README.md`）
- `docs/DELTA-1.34.3-to-1.34.4.md`：配置 4 处差异、规则 ±1（**均为排除项规则**）、
  **13 个行为锚点逐条比对无变化**（仅变量改名与打包重排）
- `src/` 内 20 处证据指针已迁移（`EP.js→DP.js`、`k6.js→I6.js`、`gK_2.js→mK_2.js`、
  `chunk_*.js→entry.js` 等）

**结论**：1.34.4 对本项目是「结构变化、行为不变」的补丁版本，实现逻辑无需跟进。

> ⚠️ **证据指针不能跨版本照抄**：产物里的模块名（`EP.js` 之类）是构建期生成的，
> 每次构建都会漂移。重新定位的方法是「拿被引用的那一行代码内容去搜」，
> 而不是按文件名找。

---

## 2. 本轮做完的事

### 2.0 「批次组成」对齐（2026-10-29 · 本轮重点）

**背景**：对比指标「措辞差异」长期在 17%～96%，远超阈值（≤10%）。
本轮用**抓包**（新增工具 `tools/capture-original-network.mjs`）把原版的真实
请求录下来（`tests/comparison/results/network/original-google.json`），
定位到三个叠加的偏差：

| # | 我方（改前） | 原版（抓包实测） |
|---|---|---|
| 1 | 固定 **8 段**一批 | 按**逐段源语言分组**，组内 **1800 字符 / ≤50 段**贪心切 |
| 2 | 整页一次发完 | 只译**可见**段落（视口下方 2 屏），随滚动增量补齐 |
| 3 | 整页一个源语言 | **每段**检测，检测不出 = `auto`（同页可同时出现 `sl=auto` 与 `sl=en` 的请求） |

**改法**（登记见 `docs/ALIGNMENT-ORIGINAL.md` §2.3 F-001）：

- 新增 `src/shared/batching.ts`：切分（`Y$` 口径）+ 分组，纯函数；
- 内容脚本：逐段判定源语言 → 按源语言分组 → 组内按服务限额切批 → 逐批发送；
- 改为 IntersectionObserver 增量翻译（rootMargin `0px 0px 200% 0px`），
  删除 `src/content/viewport.ts`（按视口重排 —— 原版不重排）；
- background：按同一限额再切一次（幂等兜底），限额经 `config:get` 下发。

**效果**（P2 = 维基，双语×Google，双方重采）：

| 指标 | 本轮起点 | 现在 | 阈值 |
|---|---|---|---|
| 措辞差异 | 67.7% | **18.8%** | ≤ 10% |
| 漏译 | 38.9% | **8.1%** | ≤ 2% |
| 多译 | 32.2% | **1.1%** ✅ | ≤ 2% |
| 落点差异 | 4.0% | **0.6%** ✅ | ≤ 2% |
| 回声 | 0% | 0% | 记录 |

> **指标噪声下限**：原版自己连跑两次 P2/C1，措辞差异 **1.5%**、
> 漏译/多译/落点全 0%（`tools/compare-runs.mjs`）——
> 说明 ≤10% 的措辞阈值是有意义的，剩下的 18.8% 是真实差距，不是噪声。

### 2.0.0 中英空格后处理（原版 `Mb`）

引擎返回「Claude开发者平台」，原版渲染成「Claude 开发者平台」。
抓包实测（`tools/probe-original-dom.mjs`）：引擎响应 `"IPA转录"` →
原版页面呈现 `"IPA 转录"`。**差一个空格，每个中英混排段落都会被判成措辞差异。**

- 证据：`mK_2.js:10204`（`Mb`）、`mK_2.js:10242`（`UNe`）、`mK_2.js:17591`（服务层调用点）；
- 实现：`src/shared/spacing.ts` 的 `insertCjkSpacing()`，
  在 `src/background/services/base.ts` 的 `translateWithRetry()` 里对每句译文应用
  （与原版同在服务层）。

> 措辞那一半来自**批次组成**（本节），漏译 / 多译 / 落点那一半来自
> **段落扫描的四条口径**（见下 §2.0.1）。

**措辞残差的根因（已定位，未修）**：抓包补记**响应体**后发现 ——
同一个引擎端点对同一段文本，**输出会随批次上下文变化**：
原版一轮 26 段里 `IPA transcription` 的引擎响应是 `IPA转录`，
但原版页面呈现的是 `IPA 转录`（多一个空格；DOM 样本见
`tools/probe-original-dom.mjs`）。
⇒ 剩下的 ~20% 来自**轮次组成**：原版按**增量 DOM 扫描**分轮
（轮次小、随加载时序变化），本项目按**一次扫描 + 120 ms 合并**分轮。
这是时序相关，精确复刻要复刻原版的增量扫描节奏 —— 下一步可做。
另一块差距 **D-012（HTML 富文本形态）** 已于 2026-10-30 按原版算法重做
（见 §2.0.2）。

### 2.0.2 D-012：HTML 富文本形态（2026-10-30 按原版算法重做，含 Bing）

原版把段落的 **HTML** 发给引擎（`<b id=0>Wikipedi</b> be a free-content …`），
2026-10-29 的第一版实现与原版的**拼法**不同（标签编号、属性剥离规则、
token 的前后空格都对不上）—— 2026-10-30 按原版算法重做：

- 实现：`src/content/rich-text.ts` 的 `buildRichHtml()`（原版 `Ore`/`Bre`/`Fre`/`Ure`）
  与 `restoreRichTags()`（原版 `Hre`/`zre`）；
  `src/content/html-sanitize.ts` 是 DOMPurify 等价的**属性白名单**；
  走不走 HTML 形态由 `getServiceRichConfig()` 按原版 `wc()`（mK_2.js:18904）
  的口径算（Google / Bing 走；AI / DeepL 仅在「仅译文」模式走）；
- **回归**：抓包黄金样本（`original-google.json` 里 47 条 HTML 形态请求体）
  **47 条逐字符相同**（例：
  `<span><span>15 January 2001</span></span><span>&nbsp;</span><span id=3><a id=4>{0}</a></span>`）；
  余下 2 条是**段落门槛**（原版按含 token 的文本判）与**隐藏元素**的问题；
- 效果（P2 维基，双方重采）：
  | 指标 | 实现前 | 实现后 | 阈值 |
  |---|---|---|---|
  | 措辞（双语×Google） | 18.8% | **9.9%** | ≤10% ✅ |
  | 措辞（仅译文×Google） | 7.8% | **5.8%** | ≤5% |
  | 漏译 / 多译 / 落点 / 回声 | 7.1% / 0.5% / 0.5% / 0% | 7.6% / 0.5% / 0.5% / 0% | |
- **顺带发现并修掉的两个偏差**：
  1. **段落门槛按整段判**（原版 `$d()` 过滤整段文本）—— 此前逐个文本节点判，
     维基信息框里 "Jimmy Wales**、**Larry Sanger" 的分隔符节点（1 个字符）被丢弃，
     发给引擎的 HTML 少分隔符 → 译文也少分隔符；
  2. **「保留原文」的元素不再切断段落**（原版同一段落内的节点是一个整体）。
- **仍未做**：Bing 的 `<b0>` rich tag 形态；HTML 结构细节（分隔符落点）；
  信息框里**只有链接的单元格**（9 个 URL 段）我们没译 ——
  原版把 URL 文本变量化（不发引擎）因而照常产生译文元素。

### 2.0.1 段落扫描的四条口径（F-003）

读原版代码 + 抓包后修正（详见 `docs/DESIGN.md` §12.4.1）：

1. **段落门槛是 `F0`**（`mK_2.js:11568`）：ASCII 文本只看长度，
   非 ASCII 才用 `minWordCount`；此前多加了「词数」条件 → 误杀
   "Search" / "Donate" 这类一个词的 UI 标签（维基页 60+ 段）。
2. **整页翻译时清空白名单与 `excludeSelectors`**（`entry.js:19090`）：
   原版整页翻译时页头页脚导航都照译；新增 `translationArea` 设置（默认 `body`）。
3. **隐藏元素与「又扁又窄」（宽或高 < 4px）不译**（`entry.js:16712` / `16687`）：
   维基的 `.mw-jump-link` 是 1×1 元素，原版不译；此前它成了容器为 `<body>`
   的怪段落 → 多译 + 整页文本被算成它的源文本。
4. **空白文本节点只有「全是 `&nbsp;`」与 pre 语境进段落**（`entry.js:17386`）：
   否则段落公共祖先被撑大（`<li><a>Donate</a></li>` 的落点从 `<a>` 掉到 `<li>`）。

**剩余差距已定位**：按「原版该段是否发 HTML」拆开看 ——
原版发**纯文本**的 31 段，我方措辞一致率 **90%**（差异 9%）；
原版发 **HTML** 的 4 段，一致率 25%（差异 **75%**）。
→ **D-012 已按原版算法重做**（2026-10-30，见 §2.0.2）：HTML 形态的请求体
  与原版逐字符一致（黄金样本 47 条里 45 条相同）。

**逐段语言判定的现实约束**：原版自带 `google-model` 候选（`Tt()`），
本机浏览器内置 `LanguageDetector` **没有模型**（Edge 155：
`NotSupportedError: Model not available`，且 `new LanguageDetector()` 抛
`Illegal constructor`，隔离世界与页面主世界都不行）。
因此退化为**脚本判定**（`guessLanguage()`）：非拉丁文字按字符集判，
拉丁文字用页面声明的语言。
⚠️ 页面声明的语言**必须**在引擎支持表里 —— `gpe.wikipedia.org` 声明
`lang="gpe"`，直接发给引擎会 400、整页 0 译文（已加白名单兜底）。

**顺带修掉的工具 BUG**（F-002）：原版侧的引擎设置此前**没生效** ——
2026-10-27 那批采集里「双语×Google」与「双语×Bing」输出完全相同
（两次都是原版默认的 bing）。原因是原版 service worker 启动时把配置读进内存，
只写 `chrome.storage.local` 不生效；现在写完配置会 `chrome.runtime.reload()`
再重新取 worker。另外 Edge 155 下 puppeteer 的 `installExtension` 会另起一个
很快销毁的实例（`No target with given id found`），改为按 manifest 的 `name` 识别。

> ⚠️ **2026-10-27 那批原版侧结果全部作废**（引擎没切换）——
> **已于 2026-10-29 重采全部 16 组**（两侧都是新数据），报告见
> `docs/COMPARISON-REPORT.md` 最后一节「2026-10-29 · edge」。

### 2026-10-29 重采后的矩阵（16 组）

| 页面 | 组合 | 漏译 | 多译 | 落点 | 回声 | 措辞 |
|---|---|---|---|---|---|---|
| P1 | C1 双语×Google | 29.6% | 9.1% | **0%** | 0% | 26.0% |
| P1 | C2 双语×Bing | 41.6% | 6.9% | **0%** | 0% | 19.1% |
| P1 | C3 仅译文×Google | **0%** | **0%** | **0%** | 0% | 18.3% |
| P1 | C4 仅译文×Bing | **0%** | **0%** | **0%** | 0% | 18.3% |
| P2 | C1 双语×Google | 8.1% | 1.1% | 0.6% | 0% | 18.8% |
| P2 | C2 双语×Bing | 4.3% | 0.6% | 0.6% | 0% | 19.0% |
| P2 | C3 仅译文×Google | **0%** | **0%** | **0%** | 0% | 7.8% |
| P2 | C4 仅译文×Bing | 0.2% | 0.2% | 1.7% | 0% | 22.8% |
| P3 | C1 双语×Google | 4.8% | 1.7% | **0%** | 0% | 33.9% |
| P3 | C2 双语×Bing | 100%（原版只产出 1 段） | 100% | — | 0% | — |
| P3 | C3 仅译文×Google | **0%** | **0%** | **0%** | 0% | 8.8% |
| P3 | C4 仅译文×Bing | 32.5% | 0.8% | 4.6% | 0% | 94.7% |
| P4 | C1 双语×Google | 16.7% | 67.4% | **0%** | 0% | 20.0% |
| P4 | C2 双语×Bing | 14.3% | 84.6% | 100% | 2.6% | — |
| P4 | C3 仅译文×Google | **0%** | **0%** | **0%** | 0% | 12.4% |
| P4 | C4 仅译文×Bing | **0%** | **0%** | **0%** | 0% | 10.7% |

**读法**：
- **落点差异基本清零**（多数组合 0%，最多 1.7%）—— 段落范围那四条口径修对了；
- **回声全 0%**；
- 措辞差异 7.8%～33.9%，主体是 D-012（HTML 形态）与轮次组成；
- P3-C2 / P4-C2 是**原版侧采集异常**（原版在 GitHub / Chrome 文档站的 Bing 轮
  几乎没产出译文：P3-C2 原版只译出 1 段、P4-C2 只译出 7 段）——
  这几行不能当复刻缺陷看，要换引擎或换页面重采；
- P1（code.claude.com）DOM 不稳（cookie 弹窗 / 动态导航），指标失真。

### 2.1 四个功能缺口（DESIGN §15 剩余项）

| 项 | 实现 | 证据 |
|---|---|---|
| **仅译文 in-place mapping** | `src/content/in-place.ts` + `index.ts` 的 `renderParagraph()`/`switchMode()` | 原版 `ode()` 19768、`Cqe()` 19673、`zN()` 19641、`ide()` 19589、`Tqe()` 19551、`tde()` 19543、`Z3()` 19890、`wqe()` 19859 |
| **富文本占位符** | `src/content/rich-text.ts`（`buildRichText`/`restoreRichVariables`）+ 扫描器把「保留原文」的行内元素收进 `Paragraph.parts` | 原版 `Rce()` 18046、`t1()` 17890、`jre()` mK_2.js:18773；`stayOriginalSelectors` 的合成见 entry.js:19126 |
| **首屏优先** | ⚠️ 2026-10-29 更正：改为 IntersectionObserver **增量**翻译（原版不按视口重排，见 §2.0） | `visibleObserverScreens` = `[0,0,2,0]` |
| **首字下沉** | `src/content/scanner.ts` 的 `isDropCapLetter()` | entry.js:17305 |

**仅译文模式此前是错的**：此前是「插入译文元素 + 原文照旧显示」→
页面上同时出现原文和译文。现在按原版：译文**写回原文的文本节点**
（原文位置变成译文）、不插入译文元素；配对失败（源/目标文本节点数不等）
才退回「插入译文 + 清空原文」。模式切换回双语时按 `Z3()` 语义还原。

**富文本的 HTML 形态**已按原版算法实现（2026-10-30，登记在
`docs/ALIGNMENT-ORIGINAL.md` D-012）：Google / Bing 走 HTML 形态，
Bing 的 `<c0>` rich tag 形态也实现了。

### 2.2 夹具页抓出的三处行为差异（都已修）

夹具断言是拿**原插件实采的黄金样本**比对的，因此能发现「读代码读不出来」的差异：

1. **`noTranslateRegexp` 从未接线** —— `matchesNoTranslate()` 定义了但没人调用，
   于是 `•••` / `A` 这类段落我们照译、原版不译。
   已按原版的段落级过滤接上（`entry.js:23181` / `$d`，`mK_2.js:10919`）。
2. **译文与原文相同 → 原版不产生译文元素** —— 实测 `GitHub` / `Python 3` / `北京` /
   `JavaScript` / `ABCD` / `123` / 一个超长单词：引擎原样返回，原版直接丢弃。
   这也是对比测试「回声」指标的来源（我们曾经有 108～153 条回声）。
3. **译文类名缺主题类** —— 原版恒带
   `immersive-translate-target-translation-theme-none-*`
   （配置里 `translationTheme` 是 `null`，运行时取 `none`）。已接入 `translationTheme`。

### 2.3 新增的夹具资产

| 文件 | 作用 |
|---|---|
| `tests/comparison/fixtures/edge-cases.html` | 边界用例：空段落、纯符号、单字符、超长行、嵌套 inline、深层嵌套 block、`<pre>`、数学公式 |
| `tests/comparison/fixtures/rich.html` | 富文本：`<b>`/`<i>`/`<a>`/`<code>`/`<img>` 混排与落点边界 |
| `tests/comparison/fixtures/expected.json` | **黄金样本**：从原插件 v1.34.4 实采（段落数、落点路径、类名、形态、译文） |
| `tests/comparison/fixtures/capture.ts` | 黄金样本采集器（把夹具页挂到 `127.0.0.1`，用原插件翻一遍） |
| `tests/comparison/fixtures.test.ts` | 9 条精确断言（jsdom，进 CI） |

---

## 3. 对比矩阵

> ⚠️ **2026-10-27 那批原版侧结果作废**：原版侧的引擎设置没生效
> （「双语×Google」与「双语×Bing」输出完全相同，都是原版默认的 bing），
> 措辞指标失真。修好后已重采 P2/C1 验证（措辞 68.1% → 30.7%），
> 其余 15 组需要重采。

完整结果见 `docs/COMPARISON-REPORT.md` 最后一节（`2026-10-28 · edge`，16 组）。

**采集**（两侧各 16 组，Edge）：

```bash
npm run build
npm run test:comparison -- --browser=edge --side=ours      # 我们侧
npm run test:comparison -- --browser=edge --side=original  # 原版侧（1.34.4）
npm run test:comparison -- --browser=edge --report           # 比对并追加报告
```

> ⚠️ **`--side` 是本轮新增的参数**：原版侧要装原插件、耗时约 40 分钟，
> 两侧可以分开跑、互不覆盖。
> ⚠️ **不要 `rm -rf tests/comparison/results/edge`**：那会连原版侧的结果一起删掉
> （本轮已犯过一次，白跑 40 分钟）。要重采某一侧就只删那一侧的文件。

### 3.1 本轮的变化（与上一轮对比）

| 指标 | 上一轮 | 本轮 |
|---|---|---|
| 仅译文模式 漏译 / 多译 | 0%～2% | **0%～1.7%**（P1-C4 除外） |
| 仅译文模式 落点差异 | 0%～1.7% | **0%～1.7%**（P1-C4 100%：页面不稳定） |
| **回声**（译文 == 原文） | 0～153 条 | **0**（P4 除外：2～7 条） |
| 多译（P4 双语×Google） | 268/279 (96%) | 149/162 (92%) |

回声清零靠的是「**译文与原文相同 → 不产生译文元素**」（DESIGN §12.11）。

### 3.2 仍未达标的原因

| 编号 | 现象 | 性质 | 状态 |
|---|---|---|---|
| E-002 | 页头页脚、GitHub README、Chrome 文档站：原版译的段落比我们多（或反之） | **规则数据错位**：原版运行时用**服务端下发的规则**（内置规则里 `developer.chrome.google.cn` 根本没有条目 → 我们译整页 162 段，原版只译 18 段） | 已登记，不可消除（需取原版服务端规则版本，离线不可得） |
| U-003 | 措辞差异 17%～96% | 段落集合不同 → 送进引擎的批量组成不同 → 同一引擎输出不同 | 待收敛 |
| U-004 | P1（code.claude.com）两侧 DOM 路径整体错位（`nth-child(5)` vs `nth-child(111)`） | **页面不稳定**（cookie 弹窗、动态导航、401/403） | 已加序号回退；页面本身建议换成稳定站点 |

---

## 4. 验证命令

```bash
npm test                                                   # 172/172
npm run typecheck && npm run typecheck:worker              # 类型门禁
npm run verify:config                                      # 配置保真度（801 条规则）
npm run build                                              # 产物
MT_E2E=1 xvfb-run -a node --test --test-concurrency=2 "tests/e2e/*.test.ts"   # 7/7
npm run test:comparison:fixtures                          # 夹具断言 9/9
npm run test:comparison -- --browser=edge --page=P2 --combo=C2             # 单组对比
npm run security:scan                                     # semgrep（零告警）
```

> **e2e 必须限并发**：每个用例都开一个真浏览器，机器内存 15G 会被吃光。

---

## 5. 下一步

### 5.1 【进行中】Chrome 矩阵：需要人工操作一次

**Chrome 侧跑不了的原因**（2026-10-28 查实）：本机 **Google Chrome 153.0.8010.36
是品牌版**，二进制里明确写着 `load-extension is not allowed in Google Chrome, ignoring`，
即**无条件禁止**加载未打包扩展。四条路实测全部不通：

| 路线 | 结果 |
|---|---|
| 命令行 `--load-extension` | 被忽略（Edge 仍认这个参数，所以 Edge 一切正常） |
| `--disable-features=DisableLoadExtensionCommandLineSwitch` | 该 feature 名在 153 的二进制里**已不存在**，开关无效 |
| `--enable-unsafe-extension-debugging` | 同样**不存在**于 153 |
| CDP `Extensions.loadUnpacked`（puppeteer `installExtension`） | 返回了扩展 id，但扩展**没真装上**（访问自己的 popup 得到 `ERR_BLOCKED_BY_CLIENT`） |
| BiDi `webExtension.install`（Chrome 142+ 官方替代方案） | 同样只是返回 id；**实测最小扩展（一个 content script）也不运行** |

**已选定的路线：人工加载扩展 + 采集器接管已有 Chrome**（`--attach` 模式已实现并验证连通）。

```bash
# 1) 用独立 profile 启动 Chrome，开 CDP 端口
/usr/bin/google-chrome \
  --remote-debugging-port=9222 \
  --user-data-dir=/tmp/chrome-matrix-profile \
  --no-first-run --no-default-browser-check &

# 2) 在这个 Chrome 里打开 chrome://extensions
#    → 右上角开「开发者模式」→「加载已解压的扩展程序」，分别选：
#      我们的：/home/yanbaoliang/work/translator-agent/dist
#      原版  ：/tmp/original-plugin-1.34.4
#              （原插件安装目录的副本，已去掉 _metadata —— Chrome 不接受
#                带 _metadata 的目录作为「已解压的扩展程序」；
#                副本在 /tmp，重启机器后可能没了，缺失时按下面重建）
#    → 加载后**点一次两个插件的弹窗**（让 service worker 起来）

# 3) 采集（注意 Chrome 把 CDP 绑在 IPv6 上，要用 [::1]）
npm run test:comparison -- --browser=chrome --attach=http://[::1]:9222 --side=ours
npm run test:comparison -- --browser=chrome --attach=http://[::1]:9222 --side=original
npm run test:comparison -- --browser=chrome --report
```

需要时重建原版副本：

```bash
cp -r "/home/yanbaoliang/.config/microsoft-edge/Default/Extensions/amkbmndfnliijdhojkpoglbnaaahippg/1.34.4_0" \
      /tmp/original-plugin-1.34.4
rm -rf /tmp/original-plugin-1.34.4/_metadata
```

- 接管模式**不会关闭**用户的浏览器（只 `disconnect`）。
- 采集器靠 `chrome-extension://<id>/manifest.json` 里的 `name` 区分两侧：
  我们的名字带 `translator-agent`，原版是 `__MSG_brandName__`。
- 备选路线（未采用）：下载 Chrome for Testing（Chromium 构建，允许 `--load-extension`）——
  与品牌版 Chrome 的行为差异需登记。

### 5.2 其余待办（按优先级）

0. **中英空格已补**（`feat(engine)`，原版 `Mb`）—— 见 §2.0。
1. ~~**富文本 HTML 形态（D-012）**~~ —— **2026-10-30 已按原版算法重做**
   （Google / Bing 都走 HTML 形态；Bing 的 `<c0>` 形态也实现了）。
   回归：抓包黄金样本（`original-google.json` 里 47 条 HTML 形态请求体）
   **47 条逐字符相同**（真浏览器实测）；段落门槛也改成按
   **含 token 的文本**判（同日修，§5.2 第 2 项）。
   证据：原版 `t1()` 17891 / `Ore()` mK_2.js:18583 / `Fre()` 18663 /
   `Ure()` 18683 / `wc()` 18904。
2. ~~**段落门槛按「含 token 的文本」判**~~ —— **2026-10-30 已修**：
   门槛判定从扫描器挪到内容脚本（构造完富文本之后），
   判的是原版 `t1()` 拼出来的、含 `{0}` token 的文本
   （`$d()` mK_2.js:10919 → `F0(text.trim())`）。
   抓包黄金样本因此从 46/47 变成 **47/47 逐字符相同**。
   剩下的纯文本段落差 1 条：`Wikipedia - Wikipedia` —— 原版**翻译页面标题**
   （`generalRule.isTranslateTitle`，entry.js:16359 把 `document.title` 单独发一次），
   我们没实现（**待办**）。
3. **轮次组成**（措辞残差的最后一块）：原版按**增量 DOM 扫描**分轮，
   我们按一次扫描 + 120 ms 合并分轮；实测同一句在不同批次里引擎输出不同
   （`IPA转录` vs `IPA 转录`）。要复刻需复刻原版的增量扫描节奏。
   —— 2026-10-30 定位：剩下的措辞差异基本都是**引擎的上下文敏感性**
   （同句在不同批次里引擎选词不同：`对应` vs `需要`、`软件源` vs `仓库`、
   `Ag` → `在` vs `农业`；以及引擎输出里中英标点的空格
   `qemu-system-x86 、 ovmf` vs `qemu-system-x86、ovmf`）。
   请求体已逐字符对齐（P2 抓包黄金样本 47/47），差的就是**同批的其它段落**。
4. **重采对比矩阵**：2026-10-27 那批原版侧结果**全部作废**（引擎没切换，见 §2.0）。
   2026-10-30 已重采一轮（我方侧全部 + 原版侧的 Bing 组合与 P1/P3/P4 的 Google 组合）。
   **当前有效结论**（edge，2026-10-30）：

   | 页面 | 组合 | 措辞差异 | 判定 | 备注 |
   |---|---|---|---|---|
   | P2（维基，稳定页） | C1 双语×Google | **5.1%** | ✅ | 阈值 ≤10% |
   | P2 | C3 仅译文×Google | **3.5%** | ✅ | 阈值 ≤5% |
   | P2 | C4 仅译文×Bing | **2.4%** | ✅ | |
   | P2 | C2 双语×Bing | 6.4% | ❌ | 多译 3.6%（原版没译那几个「只有链接」的单元格） |
   | P3（github） | C1 双语×Google | 4.3% | ❌ | 措辞达标；漏译 25.8% 是**页面两侧不一致**（GitHub 的 DOM 每次会话都不同） |
   | P1 / P4 | 全部 | — | ❌ | 页面不稳定（原版侧 39% 漏译 = 页面不同） |

   → **P1/P3/P4 的指标不可用**（页面在两侧采集之间变了 / 每次会话都变），
   必须换稳定页面（下一项）。
   重跑（两侧各 16 组，原版侧约 40 分钟）：
   ```bash
   npm run build
   npm run test:comparison -- --browser=edge --side=ours
   npm run test:comparison -- --browser=edge --side=original
   npm run test:comparison -- --browser=edge --report
   ```
5. **把 P1 换成稳定页面**：`code.claude.com/docs` 有 cookie 弹窗与动态导航，
   两侧 DOM 结构不稳定，路径类指标失真
6. **原版服务端规则**：E-002 的根因。若能取到原版服务端下发的规则集，
   漏译/多译指标会大幅收敛（当前离线可得的是
   `https://config.immersivetranslate.com/default_config.json`，802 条规则，
   与内置的 801 条只差 1 条 —— 但运行时规则并不落盘，仍不可得）
7. **Chrome 矩阵**：见 §5.1，需人工操作一次

### 5.3 本轮踩过的坑（别再踩）

| 坑 | 说明 |
|---|---|
| 删结果目录 | `rm -rf tests/comparison/results/edge` 会连原版侧结果一起删（白跑 40 分钟） |
| 采集中途取值 | 原文翻译没收敛就采 DOM，会得到忽多忽少的段落数 —— 采集器现在会等「数量稳定且无 loading」 |
| 证据指针照抄 | 产物模块名每次构建都漂移（`EP.js`→`DP.js`），必须按**代码内容**重新定位 |
| 混淆函数名当证据 | `mae()` 在 1.34.3 是 in-place 映射、在 1.34.4 成了性能会话函数 —— 混淆名每版都变 |
| Chrome 加载扩展 | 品牌版 Chrome 153 全堵，见 §5.1 |
| 子代理遗留 | 临时脚本（`probe*.ts`/`tmp-*.ts`）会被 `git add -A` 带进提交，提交前先看 `git status` |
| e2e 依赖真网络 | e2e 原先用**页面**的 CDP `Fetch` 拦翻译端点 —— 但翻译请求是 **background 的 service worker** 发的，页面会话拦不到 → 拦截从未生效，测试实际在打真网络，端点限流时随机失败（2026-10-30 修：改成在 SW 里 patch `fetch`，与 `tools/capture-original-network.mjs` 同法；假译文的**条数必须与请求一致**，否则 `parseBingResponse` 判失败 → 译文全空） |
| 原版配置不生效 | 原版 SW 启动时把配置读进内存 —— 只写 `chrome.storage.local` 不够，要 `chrome.runtime.reload()` 再重新取 worker（否则 C1/C2 输出相同） |
| Edge 155 的 `installExtension` | puppeteer 的 `installExtension` 会另起一个很快销毁的实例 → `No target with given id found`；改为按 manifest 的 `name` 识别已加载的实例 |

---

## 6. 文件索引

| 用途 | 文件 |
|---|---|
| 要求与验收 | `docs/SPEC.md` |
| 具体规格（协议、落点、规则、指标） | `docs/DESIGN.md`（本轮新增 §12.8 in-place、§12.9 首屏/首字、§12.10 占位符、§12.11 两种「无译文元素」情形） |
| 差异账本（有意差异 / BUG 修复 / 未对齐项） | `docs/ALIGNMENT-ORIGINAL.md`（D-012 富文本 HTML 形态已对齐、D-013 in-place 对齐） |
| 对比测试规范与状态 | `docs/COMPARISON.md`（§6 夹具页已补完） |
| 对比报告（每次运行追加） | `docs/COMPARISON-REPORT.md` |
| 1.33.3 → 1.34.3 差异 | `docs/DELTA-1.33.3-to-1.34.3.md` |
| **1.34.3 → 1.34.4 差异（本轮）** | `docs/DELTA-1.34.3-to-1.34.4.md` |
| 段落扫描（白名单 / inline-block 判定 / 公共祖先 / 首字下沉 / noTranslate 过滤） | `src/content/scanner.ts` |
| **批次切分与分组**（§2.7） | `src/shared/batching.ts` |
| **抓包工具**（还原原版真实请求） | `tools/capture-original-network.mjs` |
| 译文 DOM 三层构造 | `src/content/renderer.ts`、`src/content/index.ts` |
| **仅译文 in-place mapping** | `src/content/in-place.ts` |
| **富文本占位符**（文本形态 + HTML 形态） | `src/content/rich-text.ts`、`src/content/html-sanitize.ts` |
| **首屏优先（增量翻译）** | `src/content/index.ts` 的 IntersectionObserver |
| 源语言判定 | `src/content/source-language.ts` |
| 站点规则加载与合并 | `src/background/site-rules.ts`、`src/shared/schema/site-rules.ts` |
| 站点规则注入的 CSS | `src/content/sitecss.ts` |
| 服务协议（Google / Bing / AI） | `src/background/services/` |
| 协议契约测试 | `tests/background/services/protocol.test.ts` |
| 对比工具链（采集 / 比对 / 夹具） | `tests/comparison/`（`collect.ts`、`compare.ts`、`run.ts`、`capture.ts`、`fixtures.test.ts`） |
| 夹具页与黄金样本 | `tests/comparison/fixtures/` |

原插件安装目录（逆向来源，不作再分发）：
`/home/yanbaoliang/.config/microsoft-edge/Default/Extensions/amkbmndfnliijdhojkpoglbnaaahippg/1.34.4_0`
