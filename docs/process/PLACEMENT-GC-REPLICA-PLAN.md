# 落点口径复刻方案 · 把译文落点接到原版 `GC()`

> 创建：2026-11-15 · 状态：**取证与量化完成，方案待用户核对，未开工**
> 方法论：先读规格 + 走读原版源码取证 → 出「依据 + 复刻清单 + 取舍」→
> **待确认后**照抄原版链路；测试只用于验证，绝不反推设计。
> 取证结论与硬数据：`docs/process/ALIGNMENT-ORIGINAL.md` F-039。

## 0. 为什么有这份方案

edge 快照矩阵 16/16 ✅，但 P2-C1 / P2-C2 各残留 **1 条落点差异**（0.5%，
阈值内）。它不是采集噪声，而是**真实的复刻偏差**：

| | 译文 wrapper 落点（尾部） |
|---|---|
| 原版 | `…>TH>DIV:nth-child(2)>FONT:nth-child(2)>FONT:nth-child(1)` |
| 本项目 | `…>TH>DIV:nth-child(2)>A:nth-child(1)>FONT>FONT:nth-child(1)` |

段落 `Authority control databases`（维基 navbox 标题），DOM 为
`<div><a>Authority control databases</a> <span><a><img/></a></span>…</div>`，
其中 `<img>` 命中 `stayOriginalTags`。

## 1. 依据（规格边界 + 源码位置）

### 1.1 规格

- `docs/delivery/SPEC.md` §3.1：整页翻译、**段落切分**、内容脚本 +
  MutationObserver 属「要实现」。译文落点是段落切分的直接产物。
- `docs/delivery/DESIGN.md` §8.5：落点差异是五维达标指标之一，
  阈值 2%（双语）/ 5%（仅译文）；当前 0.5% **已达标**。
- `docs/delivery/DESIGN.md` §8.3：归一化口径**不得**改动（F-029）。

⇒ 本项**不是达标阻塞项**，是「按原版代码逻辑完整复刻」的保真度欠账。
按方法论铁律，动手前必须先出方案核对；**不得**为刷矩阵去改归一化 /
比较器 / 阈值，也不得用逐个补丁凑。

### 1.2 原版源码逐项取证（v1.34.4）

取证文件前缀 `R = recovery-v1.34.4-unpack/wakaru-unpack/content_main/`。

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | 译文 wrapper 的**插入父节点** = `zp()` 第三参 `n`（`n.insertBefore` / `n.appendChild`） | `R/entry.js:22901-22962` |
| 2 | 渲染链传给 `n` 的是段落的 `commonAncestorContainer`：`zp(ctx, _, k.commonAncestorContainer, [L], O, true)`；错误 wrapper 分支同样 | `R/entry.js:23441-23444`、`24030-24035` |
| 3 | `VGe()` 返回 `commonAncestorContainer: commonAncestorContainer_1`，而 `_1 = GC(flatNodes, commonAncestorContainer, filterRule)`，null 时回退传入值 | `R/entry.js:17540-17544`、`17569` |
| 4 | `GC(e, t, n)` 对 `e`（flatNodes）**不做 TEXT_NODE 过滤**：逐节点从 `parentNode` 收祖先链，取所有链公共的最深 ELEMENT / DOCUMENT_FRAGMENT；命中 `atomicBlockSelectors` 的祖先跳过 | `R/mK_2.js:11488-11508` |
| 5 | `flatNodes` **同时含文本节点与元素节点**：`x(D)`（TEXT_NODE 分支）push 文本节点；`x(G)`（`Sr(G, stayOriginalSelectors) && !Y`）push **元素节点** `G` | `R/entry.js:17321`、`17289-17294`、`17511-17520` |
| 6 | `x()` 末尾 `p.flatNodes.push(w)` **无条件**；`wN()` 只决定 push 前是否先 `v()` 切段，**不是入列过滤器** | `R/entry.js:17511-17519`、`16953-16968` |
| 7 | 原版**不存在**「先过滤 TEXT_NODE 再求公共祖先」的函数；`QWe()` 只统计行长度、`tle()` 只判 contenteditable | `R/entry.js:22740-22741`、`3042-3050` |
| 8 | `S(w, A, E)` 把 `A` 直接赋给 `w.commonAncestorContainer`；`kN()` 清空 `flatNodes` / `rootNodes` | `R/entry.js:17522-17529`、`17581-17587` |

### 1.3 本项目现状（逐项对照表 = 分母）

| # | 项目现状 | 文件 | 与原版关系 |
|---|---|---|---|
| B1 | `paragraph.container = commonAncestor(paragraph.nodes)`，**仅 `Text[]`** | `src/content/scanner.ts:1127` | ❌ **偏差**：原版按 flatNodes（文本 + 元素）经 `GC()` 算 |
| B2 | `commonAncestor(nodes: Text[])` = 含全部文本节点的最深元素，无 atomic 跳过、无上界 | `src/content/scanner.ts` | ❌ 与原版 `GC()` 不等价（已登记在 `common-ancestor.ts` 文件头） |
| B3 | `paragraph.commonAncestorContainer = resolveCommonAncestorContainer(elementNodesOf(paragraph), root, paragraph.container, rule)` | `src/content/scanner.ts:1133-1138` | ✅ 已**逐字复刻 `GC()`**，但被设成**只读字段**，只喂动态重扫的稳定窗口判定 |
| B4 | `resolveCommonAncestorContainer()` / `findCommonAncestorContainer()` 按 `GC()` 原文实现（上界含在链内、atomic 跳过、null 回退） | `src/content/common-ancestor.ts` | ✅ 可直接复用，无需新写算法 |
| B5 | `elementNodesOf(paragraph)` = parts 里的 element + 文本节点的 `parentElement` | `src/content/scanner.ts` | ⚠️ 与原版 flatNodes 不是同一集合（把文本节点换成了父元素），接线前须核对 |
| B6 | 译文实际插入读的是 `paragraph.container` | `src/content/index.ts:530`、`loading.ts:96`、`deferred-render.ts:64` | ❌ 落点消费点全部挂在 B1 上 |

⇒ **根因**：把 `GC()` 结果降为只读、另用 `commonAncestor(Text[])` 当落点。
含 stayOriginal 元素节点时，两种口径的公共祖先不同（原版上抬到 `<div>`，
本项目退到 `<a>`）。

## 2. 复刻清单（若确认开工，逐项照抄，不掺自造设计）

1. **flatNodes 等价物**：按原版 `x()` 语义构造段落节点集合 ——
   **文本节点本身**（不是 `parentElement`）+ **stayOriginal 元素节点本身**。
   依据是上表 5/6；当前 `parts` 已含这两类，但 `elementNodesOf()` 把文本
   节点替换成了 `parentElement` ⇒ 需按原版口径改为返回节点本身。
   ⚠️ 这一步**只影响 `GC()` 的输入**，先单独单测验证，不动落点。
   **F-044 补强**：这一步同时是 **D-025 形态判据**的前提 ——
   原版 `e.text` 由 `t1()` 的部件拼接产生，而部件来自 flatNodes；
   本项目 `paragraph.text` 只累计文本节点 ⇒ 缺 stayOriginal 元素的文本
   ⇒ 形态判据输入天然偏短 ⇒ 倾向 inline。
2. **上界 `t`**：原版 `GC()` 的第二参是 `commonAncestorContainer`
   （由 `S()` 在切段时写入、且为**覆盖式**），不是全局 `root`。
   本项目目前传 `root`。`S()` 的 4 个调用点已走读完毕，
   逐点原文与结论见 **§2.2.1**；**不得**直接用 `document.body` 顶替。
3. **落点接线**：把 `paragraph.container` 改为
   `resolveCommonAncestorContainer(flatNodes等价物, 上界, 当前container, rule)`，
   即让 B6 消费 B4 的输出；删除 B1 的 `commonAncestor(Text[])` 落点用法
   （或保留为回退）。
   **F-044 补强**：本项**同时**修好 D-025 —— 因为形态判据的 `e.text`
   与 `rootFrame` 都吃同一个 `GC()` 结果 ⇒ 一处接线，四处对齐
   （落点 / rootFrame / display / text）。
4. **稳定窗口判定**同步改用同一字段，避免出现第二套口径。
5. **不改**的清单：`judge()` / `compare()` / 归一化 / 阈值 / 采集器；
   不新增任何「沿祖先链回溯」之类的自造补丁（F-039 已回退一处，
   实测完全无效）。

### 2.2.1 `S()` 的 4 个调用点与上界 `t`（原版逐行取证，2026-11-15 补）

`S(w, A, E)` 定义（`R/entry.js:17522-17529`）：

```js
function S(w, A, E) {
    w.commonAncestorContainer = A;
    let k = C(E);
    w.isPreWhitespace = k;
}
```

| # | 调用点 | 原文 | 传给 `A` 的值 |
|---|---|---|---|
| a | `17297-17303`（元素 `G` 触发切段） | `v(G); let $ = Y ? G : G.parentElement; if ($ && $.childNodes.length > 0) S(p, $, …)` | 块级 `G` 本身（`Y` 真）或 `G.parentElement` |
| b | `17426`（已有 `h`，命中 `selectors`） | `h = currentNode; v(); S(p, h, k)` | 命中 `selectors` 的 `currentNode` |
| c | `17449`（无 `h`，命中 `selectors`） | 同 b | 同 b |
| d | `17517`（`x(w)` 内） | `let A = w.parentNode; if (A) S(p, A, A.computedStyle)` | 当前节点 `w` 的**直接父节点** |

- `S()` **每次调用覆盖** `commonAncestorContainer` ⇒ `VGe()` 读到的是该段落
  生命周期内**最后一次** `S()` 的值；`kN(p, true)`（`17581-17587`）清空它。
- `VGe()`（`17532-17569`）：`GC(flatNodes, commonAncestorContainer, filterRule)`，
  第二参 `t` 即上述 `A`；`GC()` 的
  `while((i = i.parentNode) && (o.add(i), i !== t))`（`mK_2.js:11488-11508`）
  ⇒ **`t` 自身在祖先链内，`t` 之上不上溯**；`GC()` 返回 null 时回退为 `A`。
- ⇒ **结论 1（已定案）**：上界不是全局扫描根；本项目当前传 `root` 与原版
  不符，`document.body` 同样不能顶替。
- ⇒ **结论 2（待验证，不预设）**：本项目最接近 `A` 的量是
  `findBlockScope()` 的 `scope`（`scanner.ts:1202`；段落创建时 `container`
  与 `commonAncestorContainer` 都以它占位，`899-902`），而 `parts` 里每个
  节点的 `parentNode` 对应调用点 d。但 4 个调用点取值不同且为覆盖式语义，
  **`scope` 是否逐点等价必须在接线后用单测验证**，本方案不替用户拍板。
- 接线时的验证项（补进 §4 分母）：① `scope` 与 4 个调用点在构造用例下的
  `GC()` 结果一致；② 空 / 单节点 / atomic 命中时 null 回退一致；
  ③ `kN()` 清空时机一致。

## 3. 取舍说明（待用户核对）

1. **收益**：消除 P2 的真实复刻偏差，落点口径与原版逐字一致；
   顺带修掉 `common-ancestor.ts` 文件头已登记的「两套口径」设计债。
   **另增（F-040）**：原版渲染对象 `rootFrame: e.commonAncestorContainer`
   （`entry.js:18108-18115`）、形态判据的 `e.display = wee(GC(flatNodes))`
   （`17574` + `mK_2.js:11307`）都吃同一个 `GC()` 结果 ⇒ 接线后
   **落点 / rootFrame / 形态判据输入三者同时回到原版口径**。
   D-025 已从「机制未定位」推进到「部分定位」，见 `ALIGNMENT` F-040。
2. **代价与风险**：落点是五维指标之一，**必须全量重采 16 组并逐组核对**。
   **另增（F-040）**：接线会同时改变 `displayOf(...)` 的输入 ⇒
   **译文 inline/block 形态也会变**（D-025 现测得 P2 31 组 / P4 33 组
   形态不同），因此重采时除五维外**必须逐组核对形态分布**，
   不能只看 P2 那 1 条落点差异是否消失；也不能据此宣称 D-025 已被修复。
   离线量化（`tools/probe-gc-placement-impact.mjs`，jsdom 近似）：
   2659 段里 **16 段（0.6%）** 落点会变（P2 10 / P4 6，均为
   `SPAN -> LI` 一类），改动面是十几条而非全矩阵崩塌。
   ⚠️ 但 jsdom 无真实布局，`isBlock()` 退化为标签兜底，数字只说明量级，
   不能当达标结论；真实浏览器 P2 那条是 `A -> DIV`。
3. **分母现状**：只有 **edge 16/16** 满足 F-038 同源前提；
   chrome 16 组不可比（见 F-039 末节）⇒ 全量重采也只能覆盖 edge。
   Chrome 侧需人工装载 `dist/` + CDP，属物理上必须人做的一项。
4. **替代口径（不推荐）**：保持现状、把该差异登记为「有意差异」
   （ALIGNMENT D 系列）。理由：0.5% 已在阈值内、判定 ✅，改动要付
   16 组重采成本且有回归风险。**但这会留下真实复刻偏差**，与目标
   「按原插件代码逻辑完整复刻」不符 —— 需用户定夺。
5. **排序建议（非已决定）**：先做 §2.1–2.2 的 flatNodes / 上界取证与
   单测（零落点风险）→ 再决定是否接线 → 接线后全量重采 + 逐组核对。

## 4. 验收口径（若确认开工）

- 分母 = 本文 §1.2 的 8 项**原版逐项对照表** + §1.3 的 B1–B6，
  每项标注「已复刻 / 有意差异（ALIGNMENT 登记）/ 不实现（SPEC 出处）」；
  不看「我觉得像」。
- 每项改动后必跑：`npm run check`、`npm run verify:snapshot`、
  `npm run test:e2e`（含 7 个用户验收场景）、`npm run test:ui`、
  lint / format / build；**改动落点后必须 `FORCE=1` 全量重采 16 组**
  并逐行核对五维**与 inline/block 形态分布（F-040）**，措辞率不参与判定。
- 不得改归一化 / 比较器 / 阈值去「刷」矩阵达标（F-029）。
- 采集期间**禁止 build**（前后半段产物会混杂，见 2026-11-15 工作日志）。
- 回滚点：当前本地提交（`main`，无远端）。

## 5. 待用户确认的问题

1. 是否开工接线（§3.5 排序），还是按 §3.4 登记为「有意差异」收口？
2. 若开工：§2.2 的上界 `t` 走读**已完成**（§2.2.1），定案为「覆盖式
   切段容器，不能用 `root` / `document.body`」；但 `scope` 的逐点等价性
   须接线后单测验证。请定夺：直接按 §2 全量接线（含这组单测），
   还是先只做 §2.1 的 flatNodes 口径 + 单测、保持落点不变？
3. 第二优先级方案（`SECOND-PRIORITY-REPLICA-PLAN.md`）仍待核对：
   划词/悬停 A 的口径 (a)/(b)/(c)、B4/B5/B6 是否本阶段实现、
   4 个开关是否统一改回原版键名。两项方案的先后次序请一并定夺。
4. **形态输入是否同步接线（F-040 / F-044）**：原版 `I9()` 形态判据的两个
   输入 `e.display` 与 `e.text` 都来自 `GC(flatNodes)` / `Ore()` 的块级拼接，
   本项目分别用 `commonAncestor(Text[])` 的 display 与纯文本 `paragraph.text`。
   ⇒ **只改 `container` 不会让 D-025 形态差异自动收敛**。
   **F-045 已把形态公式完全定案**（逐条实证 **342/343 = 99.7%**）：
   原版 `e.text` = `t1()` 的 `text` 字段 `f` —— **保留 `<cN>` 变量占位符、
   去掉其它标签**；三条件按这个串算（`blockMinWordCount=4` /
   `blockMinTextCount=24`）。
   ⇒ 本项目 `paragraph.text` 用 `last.text += text` 平铺，**既不含变量占位符
   也不含富文本标签折叠信息** ⇒ 形态判据输入不同 ⇒ D-025。
   复刻时需要 `t1()` 的**两套占位符表与部件拼接语义**
   （变量部件 `f += v.text.trim()`、文本部件 `f += v.text`）。
   ⇒ **建议**：把形态输入的接线**并入 §2 的 flatNodes 等价物**
   （同一份 flatNodes + 同一套部件拼接 ⇒ 落点 / rootFrame / display /
   text 四处同时对齐），不单独改形态。请定夺是否按此合并处理。
