# CSS 注入与全局属性链路复刻方案（F-043 第 1 组）

> 创建：2026-11-16 · 状态：**取证完成，方案待用户核对，未开工**
> 方法论：先读规格 + 走读原版源码取证 → 出「依据 + 复刻清单 + 取舍」→
> **待确认后**照抄原版链路；测试只用于验证，绝不反推设计。
> 触发来源：`ALIGNMENT-ORIGINAL.md` F-043（`verify:parity` B 类 35 个字段里
> **28 个原版确实消费**），本方案只覆盖其中**出厂默认值非空、
> 会影响默认可观察行为**的 4 项。

## 0. 为什么先做这一组

F-043 把 35 个 B 类字段分成三类：28 个真缺口、10 个出厂死配置、其余出厂默认无影响。
28 项跨 6+ 个子系统，一次性铺开不可控。按「出厂值非空 + 影响默认行为」筛，
第一组是**样式与属性链路**——它直接决定译文长什么样：

| 字段 | 出厂值 | 影响 | 本项目现状 |
|---|---|---|---|
| `injectedCss` | **非空数组** | 译文 wrapper 的 CSS（RTL、字号、间距…） | ❌ 零消费，且**无 CSS 注入机制** |
| `additionalInjectedCss` | `[]` | 追加在 `injectedCss` 之后 | ❌ 零消费 |
| `globalAttributes` | **`{x-p:{translate:"unset;"}}`** | 给命中选择器的元素写属性 | ❌ 零消费 |
| `initialGlobalAttributes` | `{}` | 页面加载时批量写属性 | ❌ 零消费 |
| `globalStyles` | `{}` | 给命中选择器的元素前置 cssText | ❌ 零消费 |

⚠️ `injectedCss` 与 `globalAttributes` **出厂值非空** ⇒ 出厂状态下就生效，
本项目完全没接 ⇒ 这是**默认可观察差异**，不是「用户改了配置才有」。

## 1. 依据（规格边界 + 源码位置）

### 1.1 规格

- `docs/delivery/SPEC.md` §3.1：整页翻译、译文样式属「要实现」。
- `docs/delivery/DESIGN.md` §4.4：富文本占位符与译文外壳规格。
- `docs/delivery/SPEC.md` §3.2：Side Panel 明确不实现（与本组无关）。

### 1.2 原版逐项取证（v1.34.4）

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | `Xn(e, t, n)`：往 `e.head` 追加 `<style>`；带 `n` 时先移除同 `data-id` 的旧节点再追加；`ShadowRoot` 走 `appendChild` 分支 | `mK_2.js:11726-11753` |
| 2 | `$h(e, t)` 是 CSS 注入总入口：先注入 `getEnv()["inject.css"]`（id = `${brandId}-default-injected-css`），再 `T9()` 注入译文主题 CSS，最后按 `injectedCss` / `additionalInjectedCss` 拼串注入（id = `${brandId}-dynamic-injected-css`） | `entry.js:16027-16052` |
| 3 | `injectedCss` 为**数组**时 `join("\n")`，为**字符串**时直接用；`additionalInjectedCss` 同理并以 `\n` 前置 | `entry.js:16036-16050` |
| 4 | `E9(e, globalStyles)`：取 `Object.keys(globalStyles)`，用 `Sr(e, n)`（即 `matches`，**只匹配自身**）判定；命中后找**第一条** `e.matches(i)` 的键，把其 cssText **前置**到 `e.style.cssText` | `entry.js:16817-16837` |
| 5 | `Q3(e, globalAttributes)`：`Sr(e, n)` 判定后找**第一条** `e.matches(o)` 的键，逐属性写 `setAttribute`；值为 `null` 时 `removeAttribute`；值相同则跳过 | `entry.js:16868-16890` |
| 6 | `Sce(body, initialGlobalAttributes)`：**一次性批处理** —— 对每个键用 `querySelectorAll` 取出全部元素，逐属性写 | `entry.js:16838-16866` |
| 7 | `E9()` / `Q3()` 的调用点在**扫描遍历中**，对每个元素节点调用（`Np()` 的 TreeWalker 回调里） | `entry.js:17274-17280` |
| 8 | `Q3()` 另有第二处调用点（`$n.isMarked` 判定的短路分支里） | `entry.js:17343` |
| 9 | `Sce()` 的调用点：初始化阶段，`if (e.rule.initialGlobalAttributes) Sce(document.body, e.rule.initialGlobalAttributes)` | `entry.js:110613-110616` |

### 1.3 本项目现状（逐项对照表 = 分母）

| # | 项目现状 | 文件 | 与原版关系 |
|---|---|---|---|
| B1 | `injectedCss` / `additionalInjectedCss` 只在 schema 声明 | `src/shared/schema/user-settings.ts:575` | ❌ 零消费 |
| B2 | `globalStyles` / `initialGlobalAttributes` / `globalAttributes` 只在 schema 声明 | `src/shared/schema/user-settings.ts` | ❌ 零消费 |
| B3 | **无任何 CSS 注入机制**：`injectCss` / `insertCSS` / `appendCss` / `styleSheet` 在 `src/` 全部 0 命中 | 全 `src/` | ❌ 缺整条链路 |
| B4 | 译文样式由 `src/styles/inject.css`（静态文件，随包发布）提供 | `src/styles/` | ⚠️ **机制不同**：原版是运行时按配置注入，本项目是构建期静态 CSS |
| B5 | 扫描遍历的元素分支在 `scanner.ts` 的 walk 里（`nodeType !== ELEMENT_NODE` 早退之后） | `src/content/scanner.ts:920` | ⚠️ 接线点已定位，但**语义不同**：原版在**扫描中**改 DOM，本项目扫描是**只读**的（除 `modifyImage` 的 width/height） |
| B6 | `rule` 传参链：`buildScanOptions()` 把 `rule` 交给 `scanParagraphs()` | `src/content/index.ts:1103+` | ✅ 链路存在，可直接扩展 |

## 2. 复刻清单（若确认开工，逐项照抄，不掺自造设计）

1. **CSS 注入函数**：新增 `injectCss(root, css, dataId)`，逐字照抄 `Xn()`
   —— 追加 `<style>`；带 `dataId` 时先移除同 id 的旧节点；`ShadowRoot` 分支同样照抄。
2. **注入时机与 id**：照抄 `$h()` —— 默认 CSS（id `${brandId}-default-injected-css`）
   → 主题 CSS（`T9()`，本项目已有译文主题实现，需核对其 id 与顺序）
   → 动态 CSS（id `${brandId}-dynamic-injected-css`，内容 = `injectedCss` 数组
   `join("\n")` + `\n` + `additionalInjectedCss`）。
3. **`E9()` 等价物**：扫描遍历中，对元素节点按 `globalStyles` 的键顺序，
   **只取第一条 `matches` 命中的键**，把其 cssText **前置**到 `element.style.cssText`。
   ⚠️ 「前置」顺序不能反（原版是 `a + o`，新样式在前）。
4. **`Q3()` 等价物**：同上，命中后逐属性 `setAttribute`（值 `null` → `removeAttribute`，
   值相同跳过）；**两处调用点**（主遍历 + `isMarked` 短路分支）。
5. **`Sce()` 等价物**：初始化阶段对 `document.body` 做一次批处理
   （`querySelectorAll` + 逐属性写入）。
6. **不改**的清单：归一化 / 比较器 / 阈值 / 采集器；扫描器的**只读性**不改
   —— 这三处是原版本就在扫描中改 DOM（`E9`/`Q3`/`modifyImage` 同性质），
   照抄即可，**不额外扩展**。
7. **单测**：`injectCss` 幂等（同 data-id 替换而非重复追加）；`E9` 前置顺序；
   `Q3` 值相同跳过 / `null` 移除；`Sce` 批处理覆盖多个元素。

## 3. 取舍说明（待用户核对）

1. **收益**：补上**默认可观察差异** —— 出厂状态下原版注入的译文 CSS 与
   `x-p` 的 `translate="unset;"` 属性，我们一个都没有。
   ⚠️ 这也可能解释 D-025 的部分「形态不同」样本（译文外壳样式不同
   ⇒ 可见文本分块不同），**需接线后实测验证，不预设结论**。
2. **代价与风险**：
   - **本项目已有静态 `src/styles/inject.css`（248 行）** ⇒ 原版的运行时注入
     与本项目的构建期静态 CSS **可能重复或冲突**。已逐条比对原版出厂
     `injectedCss`（9 条）与本项目静态 CSS：

     | # | 原版出厂规则 | 本项目静态 CSS |
     |---|---|---|
     | 1 | `.immersive-translate-target-wrapper[dir='rtl'] {text-align:right;display:block!important}` | ⚠️ 部分（有 RTL 规则，`display:block` 缺失） |
     | 2 | `[dir='rtl'] .immersive-translate-target-wrapper:not([dir]) {text-align:left;direction:ltr}` | ❌ 无 |
     | 3 | `[imt-translation-dir=rtl] [data-imt-translation-only] {text-align:right}` | ❌ 无（只译模式的 RTL） |
     | 4 | `.immersive-translate-target-wrapper {word-break:break-word; user-select:text; font-feature-settings:normal}` | ⚠️ 部分（`font-feature-settings` 有，`word-break` / `user-select` 缺失） |
     | 5 | `[imt-state=dual] …-theme-dividingLine::before {display:block}` | ❌ 无 |
     | 6 | `[imt-trans-position=before] …-block-wrapper {display:block!important}` | ❌ 无（译文在前时未强制块级） |
     | 7 | `[data-imt-clamp-unlocked] {scrollbar-width:none;-ms-overflow-style:none}` | ❌ **无** |
     | 8 | `[data-imt-clamp-unlocked]::-webkit-scrollbar {display:none}` | ❌ **无** |
     | 9 | `table [data-imt-split-divider] {display:none !important}` | ❌ **无** |

     ⇒ **9 条里 3 条完全缺失、3 条部分缺失**。第 7/8 条与
     `data-imt-clamp-unlocked` 相关（译文折叠/钳位功能），
     第 9 条与表格拆分相关 —— **本项目核实结果**：
     `data-imt-clamp-unlocked` / `data-imt-split-divider` 在 `src/` 里
     **只有 schema 声明、没有运行时实现** ⇒ 对应 CSS **无需照抄**
     （**不能照抄不存在的功能的样式**，否则是凭空加规则）。
     ⇒ 真正需要补的出厂规则收敛为 **6 条**（第 1、2、3、4、5、6），
     且第 1/4 条与本项目已有静态规则**部分重叠**（需合并而非并列）。
     ⚠️ 另注：**运行时核实**（`src/content/` + `src/shared/constants.ts`）：
     - `imt-trans-position` = `POSITION_ATTR`（`constants.ts:55`）**真实写入** ⇒
       出厂规则第 6 条**有效、需要补**；
     - `imt-translation-dir` **本项目运行时从不写**
       （只在 schema / options 页文案里出现）；但**原版确实写**
       （`entry.js:24928`：`document.documentElement.setAttribute("imt-translation-dir",
       rtlLanguages ? "rtl" : "ltr")`）
       ⇒ 出厂规则第 3 条（`[imt-translation-dir=rtl] [data-imt-translation-only]`）
       **要生效必须先补写该属性**，否则是无效 CSS；
     - `dividingLine` 本项目运行时从不写 ⇒ 出厂规则第 5 条当前无效
       （属「随功能一起补」而非「补 CSS 就能生效」）。
     ⇒ 真正需要补的出厂规则收敛为 **4 条**（第 1、2、4、6），
       且第 1/4 条与本项目已有静态规则**部分重叠**（需合并而非并列）；
       第 3 条**附带** `imt-translation-dir` 属性写入。
     ⚠️ 这是本组最大的风险点：**重复注入会让层叠顺序变化**，
     可能把现在正确的样式改坏。
   - `E9()` / `Q3()` 让扫描变成**带副作用**，与本项目「扫描只读」的现状不同
     ⇒ 需确认不会触发 MutationObserver 造成自触发重扫（原版有 `own mutation`
     过滤，本项目有 `OWN_MUTATION_ATTR`）。
   - `globalAttributes` 会改**页面元素属性**（非译文元素）⇒ 可能影响页面行为。
     出厂值 `{x-p:{translate:"unset;"}}` 的作用是让 `x-p` 标签不被浏览器自动翻译；
     本项目**是否需要**取决于是否支持 `x-p`（原版 `ignoreRichSelectors` 里
     有 `x-p`，说明支持）⇒ 倾向需要接。
3. **分母现状**：只有 edge 16/16 满足 F-038 同源前提；Chrome 16 组不可比
   ⇒ 接线后的重采只能覆盖 edge。
4. **替代口径（不推荐）**：登记为「有意差异」。但这两项出厂值非空、
   默认可观察，登记为有意差异等于承认默认行为与原版不同。
5. **排序建议（非已决定）**：本组（样式与属性）与 F-039 落点接线、
   F-041 按行分片**都动渲染链**，建议**同一时间只开一项**。
   本组改动面最小（不触请求体），可作为第一项。

## 4. 验收口径（若确认开工）

- 分母 = 本文 §1.2 的 9 项原版事实 + §1.3 的 B1–B6，每项标注
  「已复刻 / 有意差异（ALIGNMENT 登记）/ 不实现（SPEC 出处）」。
- 必跑：`npm run check`、`npm run verify:snapshot`、`npm run test:e2e`、
  `npm run test:ui`、lint / format / build；
  **改动后必须 `FORCE=1` 全量重采 16 组**并逐行核对五维
  （措辞率不参与判定），另**额外核对译文外壳样式与 `x-p` 属性**。
- 不得改归一化 / 比较器 / 阈值去「刷」矩阵达标（F-029）。
- 采集期间**禁止 build**（前后半段产物会混杂）。
- 回滚点：当前本地提交（`main`，无远端）。

## 5. 待用户确认的问题

1. 是否开工本组（§3.5 排序）？
2. 若开工：**静态 `src/styles/inject.css` 与原版运行时注入如何取舍** ——
   (a) 全量改运行时注入（删静态文件，最贴原版，但影响面大）；
   (b) 保留静态文件、只补原版独有的规则（改动小，但要逐条比对避免重复）；
   (c) 暂不动 CSS，只先接 `globalAttributes` / `globalStyles`（属性类，
   不与静态 CSS 冲突）。
3. 与 F-039（落点）/ F-041（按行分片）的先后次序请一并定夺
   —— 建议**同一时间只开一项**。
