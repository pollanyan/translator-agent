# CHANGELOG

本项目的版本号从 `0.0.1` 起**只递增修订号**（SPEC §5.1）——
每一轮复刻/修复对应一个 patch 版本。

## 未发布（2026-11-04 · 第十一轮 · 动态重扫收尾）

### 修复

- **动态重扫的两个回归**（ALIGNMENT D-024 的实现收尾）：
  - **重扫的新段落不能直接翻**：首轮只翻「视口 + 2 屏」内的内容
    （原版的**延迟渲染**）→ 动态重扫若直接翻译 ⇒ 整页都被翻一遍
    ⇒ 实测 P2 多译 **0.5% → 71.7%**。
    改法：重扫的新段落改交给**首轮那套 IntersectionObserver**，
    进视口才翻（`src/content/index.ts` 的 `enqueueForVisibility`）。
  - **去重不能只靠「容器标记」**：译文插入后 DOM 结构变了 ⇒ 同一段文字
    **算出来的公共祖先容器可能变了** ⇒ `translatedContainers` 拦不住
    ⇒ 同一段被翻两遍 ⇒ 实测 P2 多译 **0.5% → 27.3%**（多出 70 条重复 anchorPath）。
    改法：加**源文本级去重** `translatedTexts`（归一化去空白）——
    登记进观察器时、入队时各记一次；重扫时同文本直接跳过。

### 工具

- 新增 `tools/probe-dynamic-rescan.mjs`：**动态重扫探针**。
  本地页首段立刻存在、首轮翻完后由探针手动插入第二段 ⇒ 判定
  「后插入的段落有没有被补翻」「首段有没有被翻两遍」，
  并抓内容脚本的 `[content] 动态重扫：N 段新内容` 日志。
- 新增 `tools/probe-original-context.mjs`：**原版运行时上下文探针**。
  开目标页 → 从原版 SW 发 `translateTheWholePage` → 再向原版要
  **合并后的 rule / state**（`getContextString`）与 `chrome.storage.local`。
  用途：拿服务端下发的站点规则（ALIGNMENT E-002）与原版的生效口径。
- 新增 `tools/probe-hidden-blocks.mjs`：**隐藏块探针**。
  查「我们多译、原版不译」的块是不是 `display:none` / `opacity:0`
  （原版 `xce()`）或命中「保留原文」（原版 `stayOriginalSelectors`）。
- 新增证据快照 `recovery/original-server-config-2026-11-04.json`：
  原版**运行时**的服务端配置（从它的 `chrome.storage.local` 抓的），
  用来复核 E-002（结论：与我们内置的**几乎一样**，不是「多译」的主因）。

### 修复（续）

- **页面语言码归一成标准码**：`pageLanguage()` 原样返回 `<html lang>`
  （MDN 的 `en-US`）⇒ 引擎只认主语言码 ⇒ 请求被拒。
  改：非中文取主语言标签（`en-US` → `en`），
  **中文保留地区**（`zh-CN`/`zh-TW` 的译文不同）。
  顺带修掉：原来返回全小写，`zh-CN` → `zh-cn` ⇒ 匹配不上语言映射表的键。
- **请求的 `from` 用错了语言**（真缺陷，F-014）：
  我们把**逐段检测出来的语言**当成**请求的分组键** ⇒ 整页被拆成 N 个语言组
  （python 文档的语言/版本下拉框 22 个选项 → 22 个语言组）⇒ 请求数暴增
  ⇒ **撞上引擎限流** ⇒ 整批不译（实测 P1-C2 有 12 批 Bing 请求
  `httpError` ⇒ 那些段落一个都没译 ⇒ 报成「多译 + 措辞差异」）。
  原版口径（`Rs()`，见 DESIGN §3.3）：请求的 `from` = **用户指定的源语言**
  → **页面声明语言** → 逐段本地检测；
  ⇒ 页面声明了语言时**整页只有一个 `from`** ⇒ 只有一个分组 ⇒ 请求数与原版一致。
  **逐段检测出来的语言只用来判「同语言不译」**，不参与分组。
  改法：分组键改用请求的 `from`；逐段检测值只用于同语言判定。
  **效果**（Chrome P1-C2，Bing）：限流失败消失 ⇒ **漏译 1.7% → 0%**、
  **措辞 15.5% → 8.5%**（达标线 10%）。
- **状态上报的 `running` 恒为 false**（真缺陷，F-013）：
  `state.pending`（待发段落集合）**从来没被写入过** ⇒
  `reportStatus()` 的 `running` 永远是 false ⇒
  **采集器以为「翻译完了」→ 提前收工 → 采到半张页面 → 报出假的漏译**。
  实测 Chrome P3-C1（MDN）：一次重采「第 6～8 节整段没译」，
  换个时段再采又变成「第 10～12 节整段没译」—— 典型竞态
  （原版侧重采两次都是稳定的 73 段）。
  改法：段落入队时 `state.pending.add(id)`、出队时 `delete(id)`；
  新增 `state.inFlight`（在途批次数）⇒
  `running = pending.size > 0 || inFlight > 0`。
  **效果：P3-C1 漏译 16/73（21.9%）→ 0/73（0.0%）。**

### 采集器

- **等翻译结束改成「我们这一侧额外等我们自己的 SW 报 `running === false`」**：
  原版翻译期间有 **loading 指示器**顶着，判据可靠；我们没有 ⇒
  「译文数量连续两次不变」在两批之间的间隙里也成立 ⇒ 提前收工。
- **顺带抓 service worker 的 console**：「翻译批次失败」只打在 SW 里，
  页面侧看不到。

### 诊断增强（不改变行为）

- **后台**：批次翻译失败时**记日志**（原来只填空串占位）。
  整批失败 ⇒ 那一批的段落**一个都不会被翻译**，页面上表现为「整段漏译」，
  而页面侧看不到任何错误 ⇒ 极难定位。
- **内容脚本**：译文条数与请求条数不一致时**告警**。
  内容脚本按**下标**把译文映射回段落 ⇒ 引擎少返回几条，
  批次**尾部**的段落就拿不到译文 ⇒ 同样是「整段漏译」且无报错。

### 验证

- Chrome **P2-C1** 重采：**译文段落 196 = 原版 196**，
  漏译 1.0% / 多译 1.0% / 落点 0.5% / 回声 6.1% / 措辞 6.2% ⇒ **✅ 达标**
  （修复前多译 27.3% ❌）。
- 探针复测：后插入的段落**被补翻 ✓**，首段译文份数 = 1（**没翻两遍 ✓**）。
- `npm test` **246/246**。

### 本轮的分析结论（已登记 ALIGNMENT，无实现变更）

- **「多译」的主体是 E-002（规则数据来源不同）**，不是翻译管线的逻辑差异：
  原版在「整页」口径下能排除页脚 / 参考文献 / 脚注，
  靠的是**服务端下发**的站点规则；我们用的是离线内置的 801 条。
- **D-025**：译文外壳形态（行内 / 块级）两侧不同（P2 31 处、P4 33 处）。
- **D-026**：维基引用标记 `[N]` 前原版有空格、我们没有
  （已排除「中英空格后处理」这条线 ⇒ 差异在请求形态）。

## 未发布（2026-11-03 · 第十轮 · 采集隔离 + 语言检测兜底）

### 修复

- **排除标签让位「保留原文」**（真缺陷，F-011）：
  原版把 `excludeTags` 折进 `excludeSelectors`（`entry.js:595565`），
  而 `M9()`（`entry.js:522454`）在命中排除项时**还要看是否命中「保留原文」** ——
  `<kbd>` 既在 `excludeTags`、又在 `generalRule.additionalStayOriginalSelectors` 里
  → 按原版口径它**不被排除**，而是当「保留原文」（占位符 → 译后还原）。
  我们没实现 `additionalStayOriginalSelectors`（原版 31 条）且排除判定不让位
  → `<kbd>` 整棵被跳过 → 译文里「按住 键的同时按下 键」（键名丢了）。
- **逐段语言检测的 `und` 兜底**（真缺陷）：
  Chrome 自带的 `LanguageDetector` 对判不出来的段落返回 `und`（undetermined）
  → 我们把它当源语言原样发给引擎 → Bing `?from=und` → **400**
  → 那一批段落**一个都没译**（实测 P4：104 个请求里 9 个 400）。
  改法：`und` / `unknown` / 空串视同 `auto` → 回退脚本判定 `guessLanguage()`
  （`src/content/source-language.ts`），引擎侧再加一道
  `normalizeLangCode(from)`（`src/background/index.ts`）。
- **采集器禁用对侧扩展**（工具缺陷，导致指标失真）：
  `setExtensionEnabled()` 定义了却从没被调用 → 采「我们」这一侧时**原版仍在同一个
  页面上自动翻译** → 污染我们的扫描（原文被换成中文 / 中文译文被并进段落
  → 段落中英混排 → 同语言规则跳过）。
  实测 P4（en.wikipedia.org/wiki/Translation）：原版开着我们只翻出 **266** 段，
  禁用后 **483** 段。⇒ 2026-11-02 那版矩阵的「我们」侧数据作废，需重采。
- **采集器触发「我们」这一侧不再开 popup 标签页**：
  作为标签页打开的 popup 没有 activeTab 权限 → 改成从**我们自己的 service worker**
  直接 `chrome.tabs.sendMessage(tabId, {type:'translate:start'})`。
- **采集器模板串 bug**：`${'${tabId ?? null}'}` 会把占位符**原样**注入浏览器
  → 运行时 `ReferenceError`（四个给原版发消息的 helper 全中）。

### 修复

- **动态重扫**（ALIGNMENT D-024）：原版实测会翻译「页面加载后才出现」的段落
  （本地页 + 3 秒后插入的 `<p>` → 原版把它翻成了中文），我们此前只在触发时扫一次
  ⇒ 后出现的内容不翻。新增 `MutationObserver` + 去抖重扫（`mutationChangeDelay`），
  只翻没翻过的段落、跳过自己的译文、忽略自己造成的 DOM 变化。
  实测与原版一致。

### 采集器

- **Edge（自启动的浏览器）里没有我们的扩展** → 采集器查 tabId 的路查不到 →
  整组采集失败。⇒ 新增 `resolveTabIdInTarget()`：查不到时改用**原版自己的扩展上下文**
  查 `chrome.tabs.query`（实测无头 Edge 可用）。
- **原版侧数据降级检测**（新增）：仅译文模式下原版侧「仍是英文」的块明显偏多
  → 端点限流 → 那一批没译 → 措辞指标被污染 → 该组在报告里标 **⚠️ 不可信**。
  （实测 P3-C3：原版侧 252/656 块没译 vs 我们 208/656 → 措辞 10.5%；
  重采原版侧后 **0.8% ✅ 达标**。）

### 测试

- 新增 **16 条**单测（`und` 兜底 4 + 排除标签让位「保留原文」2 + 原版侧降级检测 4
  + 源文本对位 3 + 动态重扫 3）→ **246/246**；`npm run check` 全绿；`npm run security:scan` 0 findings。

## 0.0.6 — 2026-11-02（第九轮 · 段落切分 + 分轮对齐原版）

**两个复刻缺陷按原版证据改掉**：D-022（段落切分粒度）与 U-005（轮次组成）。

### 修复

- **块级判定改为「计算样式优先」，标签白名单只兜底**（D-022）：
  原版 `al()`（`recovery/wakaru-unpack/content_main/mK_2.js:10728-10762`）
  —— 判据是 `getComputedStyle(el).display`，**不在行内 display 名单里就是块级**
  （名单 13 项，`st.js:68-83`）；`allBlockTags` 只在拿不到样式时兜底。
  我们此前一律按标签名判 → 「白名单外的块级元素」两边分叉 →
  同一块里出现两份译文（我们 802 段 vs 原版 486 段）。
  新增 `src/content/scanner.ts` 的 `createBlockJudge()`（计算样式按元素缓存），
  判定顺序与原版逐条对齐：`extraInlineSelectors` → `extraBlockSelectors` /
  `br` / `input` → 父级 `inline-flex` → `display: none` → 行内名单 →
  `atomicBlockSelectors` → 白名单兜底。
- **补齐配置字段**：`generalRule.additionalInlineSelectors`、
  `generalRule.atomicBlockSelectors`（原版 `generalRule` 的值）。
- **批次窗口按原版改写**（U-005）：
  原版「视口外段落不入队 + 攒够 **250 ms 且 ≥6 段**才发、等不到 **1500 ms**
  强制发」（常量 `entry.js:21220-21225`，判据 `XWe` `entry.js:22978-23019`）；
  我们此前是「一次扫描 + **固定 120 ms** 合并」→ 首批常只含一两段 →
  同一句话在两侧落入不同批次 → 引擎选词不同（措辞差异的主因）。
  改写见 `src/content/index.ts` 的 `scheduleFlush`。

### 测试

- 新增 4 条单测（计算样式优先 / `extraBlockSelectors` / `atomicBlockSelectors` /
  `extraInlineSelectors`）→ **227/227**。
- `npm run security:scan` → 0 findings（460 规则 / 41 文件）；`npm run build` ✅。

### Edge 侧重采结果（2026-11-03 · 16 组）

- **5 组达标**（P2-C1/C3/C4、P3-C3/C4），与 Chrome（6 组）指向同一批差异
  ⇒ 旧结论「Edge 数据不可信 / 引擎切换没生效」**作废**（那是采集污染的症状）。
- ⚠️ Edge 的 P4-C2 仍不可信：**原版侧**在 Edge 上译了 655 段、Chrome 上只有 429 段
  ⇒ 漏译 22.7% 全来自原版侧的浏览器差异，重采两次一致（非随机噪声）。

### Chrome 侧复测结果（2026-11-03 · 采集隔离 + F-011 修复后 · 16 组）

| | 2026-11-02（污染） | 2026-11-03（现在） |
|---|---|---|
| 漏译（P4） | 26.0% / 38.3% | **0.0%** |
| 落点 | ≤2.6% | **~0%**（P4-C3/C4 0.1%～0.2%） |
| 回声 | ≤6.4% | **0.0%**（双语模式 6.1%～6.3% 不判定） |
| 仅译文模式漏/多/落/回声 | 部分非 0 | **P1/P2/P3 全 0** |
| 措辞 | 4.2%～33.1% | **1.1%～30.3%** |
| 达标组数 | 0～1 | **6 / 16** |

- **污染根因**：采集器**从不禁用对侧扩展** → 原版在同一个页面上自动翻译 →
  我们扫到的段落已被换成中文 / 被并进中文译文 → 同语言规则跳过。
- **剩余差异**：① **多译**（双语模式 10%～23%）→ 原版用 **Readability** 圈正文（D-019）；
  ② **措辞** → 批次组成（U-005）+ **D-021**（标题的 `¶`）+ **D-022**
  （含「保留原文」行内元素的段落：原版发 3 段、我们发 1 段 → 引擎上下文不同）。

### 已知

- **原版翻译的自动触发**本轮才彻底跑通（详见 `docs/HANDOFF.md` §5.1.1）：
  认准扩展 id（工具栏的**粉色图标不是原版**）→ 从原版扩展上下文发
  `{to:'content:main', payload:{method:'translateTheWholePage'}}`，
  配套「刷新页面 + 清『已翻译 URL』缓存（**要在重启扩展之前清**）+
  先建上下文 + 只发顶层 frame + 选最新开的标签页」。
- **Edge 侧仍不可用**：原版在无头 Edge 下译文为空且不发引擎请求，原因未定位。

### 采集器（对比工具链）本轮追加的修复

- **两侧 DOM 标记完全相同** → 同一页面里分不清谁的译文：
  我们是照原版复刻的（`immersive-translate-target-wrapper` +
  `data-immersive-translate-translation-element-mark`）。
  ⇒ 我们的译文元素额外带 **`data-imt-agent="1"`**（自有标记），
  采集器按它区分两侧；采集**每次新开页面**（复用旧页会混入上一侧的译文）。
- **快捷键冲突**：我们与原版都声明 `Alt+A`/`Alt+W` → 只有一个生效，
  原版的整页翻译快捷键被顶掉。⇒ 我们的改成 `Alt+Shift+A` / `Alt+Shift+W`，
  **两个插件可以同装同用**（改 `suggested_key` 后要重启 Chrome 才重算绑定表）。
- **原版的翻译服务配置**：原版默认 `userTranslationServices
  = {translationService: "free-model"}`（沉浸式自己的免费模型服务），
  会**覆盖** `translationService` → 实际请求打到 free-model 端点
  （本机不可用 → 原版只译出 2 段）。采集器现在清空它。
- **原版的触发方式（2026-11-02 重查后定案）**：品牌版 Chrome 153 上，
  原版的 `chrome.commands` 快捷键在自动化按下与手动按下时**都无响应**
  （键位归属已确认正确）。⇒ 改从**原版的 service worker** 给目标页的
  content script 发 `{to:'content:main', from:'popup:main',
  payload:{method:'translateTheWholePage'}}`（content 回 `{ok:true}`，
  翻译真的发生）。配套：**触发前刷新页面**（扩展重启后旧页面的
  content script 失效）、**清原版「已翻译 URL」缓存**
  （`immersiveTranslateCacheKey_activeTabTranslatedUrl` → 原版会直接跳过）、
  **触发页 = 采集页**。
  - 之前走的「像素点真 popup」路线**点错了扩展**：工具栏里那个**粉红色图标**
    属于另一个 v0.8.1 的翻译扩展（`nbmn…`），原版是 `amkb…`（沉浸式翻译 1.34.4）。
    popup 作为标签页打开又**没有 activeTab 权限** → 两条路都作废，
    `tools/chrome-popup-translate.mjs` 已删除。
  - **翻译前必须先建原版的全局上下文**：原版 `DO()`
    （`recovery/wakaru-unpack/content_main/entry.js:26348-26356`）在上下文没建好时
    `translateTheWholePage` **直接 return false**，消息却照样回 `{ok:true}`
    （看着像成功了，其实什么都没做）⇒ 先发 `updateContextState`。
  - **探活**：页面上另一个翻译扩展会抢答消息（回 `null`）→ 先发探活消息，
    **看到原版的 `{ok:...}`** 才算原版 content script 在场。
  - **MV3 的 service worker 懒启动**：扩展重启后没人叫就不醒 → 用 CDP 的
    `ServiceWorker.startWorker` 显式叫醒；旧 SW target 还在列表里 → 逐个试活。
- **判据修正**：原版侧不能拿 `imt-state` 判状态（那是**我们**的标记）；
  仅译文模式 in-place 时原版**不插译文元素**，用
  `[data-imt-translation-only="1"]` + 「中文字符数变多」判断「原版已开始翻译」。

## 0.0.5 — 2026-11-02（第八轮 · 尺子修正 + 卡死修复）

**修采集器（尺子）+ 修一个真缺陷（卡死）。**
2026-11-01 那版「Chrome 7/16 达标」的矩阵**作废** —— 采集器把
in-place 的原文容器当成译文元素，两侧都被污染。

### 修复

- **翻译请求没接超时 → 整页翻译永久卡住**（真缺陷）：
  原版 `qn.js:91-93` 每个服务都有 `requestTimeout`（缺省 30 s），
  我们只读不接 → 引擎挂起时 `fetch` **永不返回** →
  整页翻译卡死。实测：Chrome P4（en.wikipedia，仅译文×Bing）我们侧采集
  **卡住 > 30 分钟**，Chrome 空闲（0% CPU）、页面无任何译文。
  新增 `base.ts` 的 `withRequestTimeout()`，六个服务
  （google / bing / deepl / gemini / openai / claude）的 fetch 全部接上；
  超时按**可重试**处理（与网络错误同路径）。新增 2 条单测 → **223/223**。
- **采集器：只统计 wrapper 内的 inner**：
  仅译文模式 in-place 成功后，原版与我们都给**段落的公共祖先**加
  `immersive-translate-target-inner` + `data-imt-translation-only="1"`
  （原版证据 `recovery/deobfuscated/content_main/T.js:4286`）——
  那个元素不是译文元素，只是被标记的原文容器。
  旧实现按 inner 类名全局取 → 两侧都被污染
  （实测 Chrome P4：我们「802 条译文段落」里 **287 条是假元素**）。
- **采集器：配置我们侧时重启扩展**（unpacked 扩展的 SW / content script
  缓存着构建产物 → `npm run build` 之后不重启，跑的还是旧代码）。
- **采集器：console 全量落盘**（`<结果>.console.log`）——
  Chrome 的 console 缓冲会丢旧日志（849 次渲染只留下 493 条）。

### 差异登记

- **D-018 降级**：Chrome 侧实测表明我们的 in-place 成功/退路行为
  **与原版一致**；「原文与译文并存」**未复现**（原证据来自不可信的 Edge 数据）。
- **D-022 新增**：段落切分粒度与原版不同 → 同一块里出现两份译文
  （我们渲染 802 段 vs 原版 486 段；落点集合「只有我们 170 / 只有原版 114」）。
  原版用**计算样式**判块级，我们用**标签白名单**（`allBlockTags`）。
- **U-005 升级为当前第一瓶颈**：Chrome 侧措辞差异 11.4%～76.2%
  （轮次组成 + 段落切分粒度）。

### 工具

- `tools/chrome-allow-remote-debugging.sh` —— 自动点掉 Chrome 153 的
  「要允许远程调试吗？」气泡（xdotool：初始焦点在「取消」→ Tab →「允许」→ Enter）。
  Chrome 153 每次冷启动都问，点过也记不住；该气泡**不影响 CDP 连接**。

### 已知

- **Chrome 侧 Google 组 8 组待重采**：原版侧 Google 端点被限流
  （原版只译出 6～12 段）→ 限流会伪装成「我们漏译 95%」。

## 0.0.4 — 2026-11-01（第七轮 · Chrome 矩阵跑通）

**Chrome 侧 16 组对比矩阵全部跑通**（用户手工加载扩展 + 采集器接管），
**7 组达标**（上一轮 Edge 同轮是 0 组）。本轮只动**对比工具链**，
不改 `src/` 的复刻逻辑。

### 修复（工具链）

- **原版翻译触发在品牌版 Chrome 上改用 X11 真实按键**
  （`tests/comparison/collect.ts` 的 `pressShortcutViaX11()`）：
  原版整页翻译的入口是 `chrome.commands` 的 `toggleTranslateTheWholePage`（Alt+W），
  而 **CDP 的 `Input.dispatchKeyEvent` 只到渲染器**，浏览器级 command 收不到
  → 品牌版 Chrome 153 侧按 6 次全部无效（`imt-state` 始终 `dual`、译文元素始终 0）。
  Edge 无头模式下同一条 CDP 路径却生效 —— 差别在浏览器是否处理真实输入事件。
  接管模式下 Chrome 是有头的 → `xdotool search --name "Google Chrome"` →
  `windowactivate` → `key alt+w`。无头（Edge）仍走 CDP。
- **扩展实例识别不再看 `name`**：同一个 Chrome profile 里还装着 TraeWork /
  Claude / Gemini in Chrome 等 → 旧判据「name 不含 translator-agent 即原版」
  会挑错。现在原版用**专属 command** 判据：
  `manifest.commands` 含 `toggleTranslateTheWholePage`。
- **对比报告按浏览器分节**：`docs/COMPARISON-REPORT.md` 里 Edge 与 Chrome 各一节，
  重写时只替换本次浏览器那一节（跑 Chrome 不会冲掉 Edge 的矩阵）。
- `ORIGINAL_PATH` 支持 `ORIGINAL_PLUGIN_PATH` 环境变量覆盖
  （Chrome 侧加载的是 `/tmp/original-plugin-1.34.4` 副本）。

### 结果（Chrome，2026-11-01 两侧同轮）

| | 达标 | 可读信号 |
|---|---|---|
| Chrome | **7/16** | 双语模式措辞**基本 0%**（轮次组成已对齐）、落点 0%、回声 0%；仅译文模式措辞 0.9%～14.4%（D-018 主导） |
| Edge | 0/16，**数据不可信** | 原版在仅译文模式下**引擎切换没生效** → 「仅译文×Google」与「仅译文×Bing」措辞完全相同 |

### 已知问题（登记，未实现）

- **Edge 侧原版「仅译文模式引擎切换不生效」**：`configureOriginal` 写
  `fullLocalUserConfig.translationService` + `chrome.runtime.reload()`，
  Chrome 侧生效、Edge 侧不生效 → Edge 矩阵不可信，待查
  （原版 SW 重启后读的 `translationService` 来自哪个键）。

## 0.0.3 — 2026-11-01（第六轮）

**撤回 D-020（Bing 双语走文本形态）** —— 上一版（0.0.2 之后）的 `9bb5f23`
把 Bing 改成「文本形态 + `@N#` 占位符」，那是**误判**：抓包时把
**我们自己的**请求当成了原版的。

### 撤回

- **D-020**（Bing 双语模式走文本形态）→ **已撤回**。
  - 实拉服务端配置 `https://config.immersivetranslate.com/default_config.json`：
    `translationServices.bing` 与**内置配置逐字段相同**
    （`placeholderDelimiters: ["<code>","</code>","b"]`、`enableRichTranslate: true`、
    `richTag: "c"`，**无** `dualEnableRichTranslate`）。
    六个服务（google/bing/deepl/openai/claude/gemini）全部一致。
  - 按原版 `wc()`（`mK_2.js:18904`）：双语模式命中
    `o.dualEnableRichTranslate == null` → 返回 `o.enableRichTranslate && a`
    → **HTML 形态**。
  - 2026-11-01 08:27 同轮重采（同一构建、同一页面、两侧同时抓）：
    原版请求体 = `<c0><c1>%3E%3E%3E</c1></c0>`（HTML 形态），
    我们改后 = `the operators @0# , @1#`（文本形态）→ **偏离了原版**。
  - 回滚：移除 `RUNTIME_SERVICE_OVERRIDES`；`getServiceConfig()` 回到纯内置配置。
- **E-002 范围收窄**：服务端与内置的差异**只在站点规则**
  （803 条 vs 内置 801 条，285 条有差异），**不在服务定义** → 不涉及请求形态。

### 修复

- **HEAD 的类型错误**：`src/background/index.ts` 从 `registry.ts` 导入
  `ServiceConfig`（那里没有再导出）→ `npm run typecheck:worker` 失败。
  改为从 `services/base.ts` 导入。
- **采集器四处 null 崩溃**：`document.documentElement` 在导航途中可能为 null →
  `.getAttribute` 抛 `Cannot read properties of null`，整组采集作废。
  四处都加 `?.` 兜底（残留页探测改用 `(?? null) !== null`）。

### 差异登记（未实现）

- **D-021** 标题的「¶」（headerlink 锚点）在译文里丢了：原版译文带 `¶`
  （`3.1.1. 数字¶`），我们不带。原版把 headerlink 的 `<a>` 当**纯文本**
  发给引擎（`...Calculator¶`），我们当**行内标签**编号
  （`...Calculator<c1>¶</c1>`）→ 还原时 `¶` 丢。原版为何不编号未定位。
- **D-018 影响面更正**：仅译文模式退路是「插入译文元素 + 清空原文」，
  页面块上仍**同时含原文与译文**（原版 in-place 时只有译文）→
  仅译文模式的「措辞」指标被它主导（P2-C4 的 178 个差异块里 159 个属此类）。

### 工具

- `tools/capture-original-network.mjs`：原版重启后仍等 45s 让服务端配置到达
  （等的是**站点规则**，不是服务定义 —— 注释已更正）。
- **对比报告改为重写整个文件**（此前每组追加一节 → 几十节碎片，没法读）。

## 0.0.2 — 2026-10-31（第五轮）

**对比矩阵换页 + 四个复刻缺陷修复**（详见 `docs/HANDOFF.md` §2.0.5~§2.0.7、
`docs/ALIGNMENT-ORIGINAL.md`）。

### 修复

- **F-005** 命中排除项的「保留原文」元素不该被排除（原版 `M9()`，`entry.js:16700`）
  → `<code class="notranslate">` 之前被整块丢掉（连文字一起），
  修后请求体与原版**逐字符相同**。
- **F-006** 仅译文模式的 in-place 配对：源文本节点按原版 `nde()`（`entry.js:19590`）
  重建（含「保留原文」元素内部的文本节点、跳过空白、剔除尾部噪声）。
- **F-007** 对比采集器：不再用「`imt-state` 属性变了」当翻译启动信号
  （该属性 = 配置里的模式，与是否正在翻译无关）→ 不会再把原版的翻译取消掉。
- **F-008** 零面积的段落容器（`<option>` 的 rect 是 0×0）永远等不到「相交」
  → 观察目标改为「向上最多 3 层找第一个有面积的祖先」。

### 差异登记（未实现）

- **D-018** 仅译文模式的 in-place 成功率仍低于原版（我们退路成「插入译文元素」，
  原版写回原文节点）—— 可见文本一致，DOM 形态不同。
- **D-019** 翻译范围 `translationArea`：命令与范围已联动
  （整页 → `body` / 正文 → `main`），`bodyRule` 进站点规则消费清单；
  「`main`」口径的**正文范围收敛**（原版的 `bodyNode` 识别）未实现。

### 工具

- 新增 `tools/probe-page-stability.mjs`：对比矩阵选页用
  （多会话 Jaccard 相似度，100% 才入选）。
- `tools/capture-original-network.mjs`：原版侧切引擎要**重启扩展**
  （之前一直用默认 bing）、快捷键判据同步修、请求体上限 4000 → 40000 字符。

### 对比矩阵（Edge，16 组）

页面换成稳定页：P1 python 教程 / P2 gpe 维基 / P3 MDN / P4 en.wikipedia。
达标 2 组：P2-C1 双语×Google（措辞 4.1%）、P3-C3 仅译文×Google（措辞 1.1%）。

## 0.0.1 — 2026-10-30（第四轮）

富文本 HTML 形态按原版算法重做（D-012）、段落门槛按「含 token 的文本」判、
同语言段落跳过、短代码保持内联、翻译页面标题、e2e 的翻译拦截改在 service worker 里 patch fetch。
