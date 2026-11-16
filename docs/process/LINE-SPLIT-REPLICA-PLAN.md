# 按行分片复刻详案（F-041 · 批次层 `_Ne()`）

> 创建：2026-11-16 · 状态：**取证完成，方案待用户核对，未开工**
> 方法论：先读规格 + 走读原版源码取证 → 出「依据 + 复刻清单 + 取舍」→
> **待确认后**照抄原版链路；测试只用于验证，绝不反推设计。
> 上位取证：`ALIGNMENT-ORIGINAL.md` F-041（含本地抓包直接实证）。

## 0. 一句话

原版在**请求批次层**先把每个句子按换行拆成多个 item
（`text.split(/\r?\n/)`，换行存 `prefix`/`suffix`，译文按 `partIndex` 合并）；
本项目 `src/shared/batching.ts` 只复刻了「分组 + 贪心分批」，
**整个 `_Ne()` 缺失** ⇒ 含换行段落的请求体与原版不同（原版 3 item / 我方 1 item）。

## 1. 依据（规格边界 + 源码位置）

### 1.1 规格

- `docs/delivery/SPEC.md` §3.1：整页翻译、批次请求属「要实现」。
- `docs/delivery/DESIGN.md` §2.7：批次切分规格（当前只写了 1800 字符 / ≤50 段）。
- **不改**归一化 / 比较器 / 阈值 / 采集器（F-029 红线）。

### 1.2 原版逐项取证

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | `Y$(e, t, …)` 第一行 `let a = _Ne(e, t)` ⇒ **先按行分片，再按 `from->to` 分组，最后贪心分批** | `mK_2.js:9665-9667` |
| 2 | `_Ne()` 对每个句子 `text.split(/\r?\n/)`；**每个非空行**产出一个分片 item | `mK_2.js:9739-9750` |
| 3 | 空行不产 item：若已有分片，把 `\n` 追加到**最后一个分片的 `suffix`**；否则累加到 `prefix` | `mK_2.js:9751-9762` |
| 4 | 非空行且 `y.length > t`（`t = maxTextLength`）时走 `RNe(y, t, x)` 再细分；每个子片独立成 item，`prefix`/`suffix` 来自 `RNe` | `mK_2.js:9763-9786` |
| 5 | 每个 item 带 `index`（原句序号）、`partIndex`、`sentenceTotalParts`、`prefix`、`suffix`、`from`/`to`/`url`/`xpath`/`force` | `mK_2.js:9768-9784`、`9790-9804` |
| 6 | 循环末尾：若 `b < p.length - 1`，给最后一个分片 `suffix += "\n"`（**行间换行保留**） | `mK_2.js:9799-9803` |
| 7 | 收尾遍历把所有 item 的 `sentenceTotalParts` 统一改成 `r[index]`（最终总数） | `mK_2.js:9805-9809` |
| 8 | `RNe()` 调 `Of()`（`strictMode: false`），把长行切成句子；每片 `{text, prefix, suffix}` 由 `trim` 前后算出 | `mK_2.js:9826-9845` |
| 9 | `Of()` 是完整句法切分器（语言检测 / 缩写表 / 标点），实现分布在 `jV.js:694` 起的 `aG`/`bMe`/`CMe`/`AMe`/`MMe` | `jV.js:694-…` |
| 10 | `t` = `MP()` 第三参 = `getTextLengthLimits().maxTextLength`（`maxTextLengthPerRequest ?? 服务默认`），**与 `lineBreakMaxTextCount` 无关** | `qn.js:131-133`、`156-160`；`mK_2.js:16994` |
| 11 | 译文侧按 `partIndex` / `sentenceTotalParts` 合并：`prefix + 译文 + suffix`，依 `index` 写回原句 | `pse.js:211-225`、`mK_2.js:17266-17277` |

**关键细节（必须逐字复刻，不能「优化」）**：
- 超长行分支里 `sentenceTotalParts++` **每个子片都自增**；
- 短行分支也自增；最后统一用 `r[index]` 覆盖 ⇒
  同一原句的 `sentenceTotalParts` 在构造过程中不一致、但最终一致。
- `RNe()` 的 `Of()` 在 `maxLength` 为 0 / 空文本时返回 `[]` ⇒ 该长行**不产任何分片**
  ⇒ 该行内容**丢失** ⇒ 这是原版行为，照抄（不要「修」）。

### 1.3 本项目现状（逐项对照表 = 分母）

| # | 本项目现状 | 文件 | 与原版关系 |
|---|---|---|---|
| B1 | `splitByLimits()` / `splitItemsByLimits()`：按累计长度 / 段数贪心分批 | `src/shared/batching.ts:47-79` | ✅ 对应 `Y$()` 的**最后一步** |
| B2 | `groupByKey()` 按 `requestFrom` 分组 | `src/shared/batching.ts:84-100` | ✅ 对应 `Y$()` 的 `from->to` 分组 |
| B3 | `maxTextLength = 1800` / `maxTextGroupLength = 50` | `src/shared/batching.ts:20-24` | ✅ 已逐字复刻 |
| B4 | **无 `_Ne()` 等价物**；全 `src/` 检索 `partIndex` / `sentenceTotalParts` / `prefix` / `suffix` 为零 | 全 `src/` | ❌ **真缺口** |
| B5 | 接线点：`groupByKey()` 之后、`splitItemsByLimits()` 之前 | `src/content/index.ts:1468-1472` | ⚠️ 正是原版 `_Ne()` 的位置 |
| B6 | 请求 item 结构 `{text, sent, from, requestFrom, paragraph, ...}` | `src/content/index.ts` 的 `prepared` | ⚠️ 需扩展 `index` / `partIndex` 等字段 |
| B7 | 译文回填用 `paragraph.id` 一一对应 | `src/content/index.ts` 渲染链 | ⚠️ 分片后**一个 paragraph 对应多个 item** ⇒ 需按 `partIndex` 合并 |

### 1.4 本地抓包实证（F-041）

| | 请求体里该段落的形态 |
|---|---|
| 原版 `original-google-offline.json` | **3 个独立 item**（分界正是 `\n`） |
| 我方 `ours-google-offline.json` | **1 个 item**（三行用 `\n` 连成一串） |

`original-bing.json` 同形态 ⇒ 与引擎无关。

**F-046 补录**：最后 1 个未解释观测也已闭合 ——
`_Ne()` 拆的是 **`t1()` 经 `Xd(_N())` 折叠后残余的 `\n`**。
源 HTML 里元素间的排版换行（第三个 item 内部的 4 个）在 `t1()` 阶段
已被折叠成空格 ⇒ `_Ne()` 看不到 ⇒ 不拆（真实抓包逐字证实）。
⇒ **复刻时按行拆分必须放在 `t1()` 语义之后**，
不能在原始 `paragraph.text` 上直接拆（否则会把这些被折叠的换行也拆开）。

## 2. 复刻清单（若确认开工，逐项照抄）

1. **`splitSentenceParts(items, maxTextLength)`**：新增于 `src/shared/batching.ts`，
   逐字照抄 `_Ne()` 的 11 条事实（§1.2 第 2–7 条），
   含空行累加、超长行 `RNe()` 细分、尾随 `\n`、总片数覆盖。
2. **`RNe()` / `Of()` 等价物**：
   - **方案 a（完整）**：逐字复刻 `Of()` 整条链（`jV.js:694` 起），
     工作量大但语义完全一致；
   - **方案 b（推荐）**：**先只接按行拆分，超长行分支登记待补**。
     ✅ **前提已核实**（本轮扫全部本地抓包）：
     2322 个请求项里**没有一个超过 `maxTextLength = 1800`**
     （最长 **667** 字符）⇒ `y.length > t` 分支在现有样本中**从不触发**；
     而**含换行的有 9 项** ⇒ 按行拆分是真实生效的分支。
     ⇒ 方案 b 不是空壳：按行拆分本身完全生效，
     只是「超长行再细分」这条**出厂不触发**的分支延后。
     ⚠️ 需用户定夺采用 a 还是 b。
3. **接线**：`src/content/index.ts` 的 `groupByKey()` **之前**插入
   `splitSentenceParts()`（与原版 `Y$` 顺序一致：
   `Y$` 是 `_Ne()` → 分组 → 分批）。
   ⚠️ 注意本项目当前顺序是「过滤 → 分组 → 分批」⇒ 插入位置在
   `usable` 之后、`groupByKey()` 之前。
4. **item 结构扩展**：加 `index` / `partIndex` / `sentenceTotalParts` /
   `prefix` / `suffix`；保留 `paragraph` 引用（**所有分片共享同一段落**）。
5. **译文回填合并**：渲染前按 `paragraph.id` 聚合同一原句的所有分片译文，
   按 `partIndex` 排序，`prefix + 译文 + suffix` 拼回 ⇒
   写回**一个**文本节点（原版行为：DOM 不拆、不插 `<br>`）。
6. **不改**归一化 / 比较器 / 阈值 / 采集器；不新增自造补丁。
7. **单测**：
   - 无换行段落 → 1 item、行为与现在完全一致（零回归基线）；
   - 2 换行 → 3 item、`prefix`/`suffix` 正确；
   - 空行 / 首尾换行 / CRLF（`\r\n`）；
   - 超长行（若采用方案 a）；
   - `sentenceTotalParts` 最终一致；
   - 译文按 `partIndex` 合并，DOM 不拆。

## 3. 取舍说明（待用户核对）

1. **收益**：消除 F-041 的真实复刻偏差，引擎看到的上下文与原版一致；
   D-023（含 stayOriginal 段落的分段差异）大概率随之解决。
2. **代价与风险**：
   - **所有含换行段落的请求体都会变**（不是只修 P1 那一段）
     ⇒ 措辞率必然变化（虽不参与达标判定，但须逐组核对是否恶化），
     回声 / 落点可能间接受影响；
   - 译文合并逻辑改动面大（一个 paragraph 对应多个 item）
     ⇒ 需重点验证不会重复插 wrapper / 不会丢译文；
   - 按 DESIGN §8.5 必须 `FORCE=1` 全量重采 16 组（只用 edge，F-038 同源）。
3. **分母现状**：只有 edge 16/16 满足同源前提；Chrome 16 组不可比。
4. **替代口径（不推荐）**：登记为「有意差异」。但 F-041 是
   **可定位、可复刻的真实逻辑缺失**，不符合「按原插件代码逻辑完整复刻」。
5. **与另两条主线的次序**：落点接线（F-039 + F-045）改输入，
   本项改请求体 ⇒ **都动渲染链，同一时间只开一项**。
   建议：**先落点接线（含形态输入）→ 再按行分片**（前者可能已影响措辞率，
   先做完再重采，避免重复采集）。

## 4. 验收口径（若确认开工）

- 分母 = 本文 §1.2 的 11 项原版事实 + §1.3 的 B1–B7，每项标注
  「已复刻 / 有意差异（ALIGNMENT 登记）/ 不实现（SPEC 出处）」。
- 必跑：`npm run check`、`verify:snapshot`、`test:e2e`、`test:ui`、
  lint / format / build；**改动后 `FORCE=1` 全量重采 16 组**，
  逐行核对五维（措辞率不参与判定），另**逐段核对请求体 item 数**
  与原版是否一致（用 `tools/compare-request-bodies.mjs`）。
- 不得改归一化 / 比较器 / 阈值刷矩阵（F-029）；
  采集期间**禁止 build**（F-038）。
- 回滚点：当前本地提交 `main`（无远端）。

## 5. 待用户确认的问题

1. 是否开工本项？
2. §2 第 2 项：**`Of()` 整链逐字复刻（方案 a）**，还是
   **先只接按行拆分、超长行分支登记待补（方案 b）**？
   本轮实测 2322 个请求项无一超过 1800（最长 667）、含换行 9 项
   ⇒ **推荐方案 b**（按行拆分完全生效，超长分支出厂不触发）。
   请定夺。
3. 与落点接线（F-039+F-045）、F-043 六个批次的先后次序
   —— 是否按 §3.5 建议「先落点、再本项」？
