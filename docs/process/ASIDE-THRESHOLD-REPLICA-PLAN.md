# 侧栏阈值豁免复刻详案（F-043 · 批 1）

> 创建：2026-11-16 · 状态：**取证完成，方案待用户核对，未开工**
> 方法论：先读规格 + 走读原版源码取证 → 出「依据 + 复刻清单 + 取舍」→
> **待确认后**照抄原版链路；测试只用于验证，绝不反推设计。
> 上位方案：`docs/process/F-043-CONFIG-GAP-MASTER-PLAN.md`（批 1）。

## 0. 一句话

本项目**已经实现了原版 `Cce()` 的主体**（给 header/footer/nav 写
`translate="no"`），**只缺两道豁免判定** ⇒ 长文本侧栏元素我们一律不译、
原版照译 ⇒ **少译方向的可观察差异**。本批只补这两道判定。

## 1. 依据（规格边界 + 源码位置）

### 1.1 规格

- `docs/delivery/SPEC.md` §3.1：整页翻译 + 段落级规则属「要实现」。
- `docs/delivery/DESIGN.md` §3.3 / §3.5：段落判定与过滤口径。
- 本批**不改**归一化 / 比较器 / 阈值 / 采集器。

### 1.2 原版逐行取证

**主函数 `Cce()`**（`entry.js:16889-16916`）：

```js
function Cce(body, t, asideMaxTextCount, asideMaxWordCount,
             asideMaxTextCountPerParagraph, asideMaxWordCountPerParagraph, a) {
    if (!body) return;
    let s = Object.keys(t);
    if (s.length > 0) {
        for (let l of s) {
            let { selectAll, ...rest } = t[l];
            let g = Object.keys(rest);
            (selectAll ? body.querySelectorAll(l) : [body.querySelector(l)])
                .forEach((p) => {
                    if (p) {
                        for (let f of g) {
                            let h = rest[f];
                            if (f === "translate" && h === "no") {
                                let y = p.innerText || p.textContent || "";
                                if (!y.trim()
                                    || bce(p, asideMaxTextCountPerParagraph,
                                           asideMaxWordCountPerParagraph, a)
                                    || !Ree(y, asideMaxTextCount, asideMaxWordCount)) {
                                    continue;      // ← 豁免：不打 translate="no"
                                }
                            }
                            if (p.getAttribute(f) !== h) {
                                if (h === null) p.removeAttribute(f);
                                else p.setAttribute(f, h);
                            }
                        }
                    }
                });
        }
    }
}
```

**豁免判定 ①`Ree()`**（`mK_2.js:11575-11590`）—— 元素**整体**文本量：

```js
export function Ree(e, t, n) {
    let r = e.trim();
    if (r.length <= t) return true;              // t = asideMaxTextCount
    if (Nee(r)) {                                // 纯 ASCII
        if (r.split(" ").length <= n) return true;   // n = asideMaxWordCount
    } else if (r.length <= n) return true;
    return false;
}
```

**豁免判定 ②`bce()`**（`entry.js:16744-16770`）—— 元素内**任一文本节点**：

```js
function bce(e, asideMaxTextCountPerParagraph, asideMaxWordCountPerParagraph, r) {
    let i = document.createTreeWalker(e, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
        (o) => {
            if (o.nodeType === Node.ELEMENT_NODE && M9(o, {
                excludeSelectors: r.excludeSelectors,
                selectors: r.selectors,
                excludeSelectorsRegexes: r.excludeSelectorsRegexes,
                stayOriginalSelectors: r.stayOriginalSelectors
            })) return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_ACCEPT;
        });
    while (i.nextNode()) {
        let o = i.currentNode;
        if (o.nodeType === Node.TEXT_NODE && parent) {
            let a = o.textContent || "";
            if (a.includes("Copyright")) continue;
            if (F0(a, asideMaxTextCountPerParagraph, asideMaxWordCountPerParagraph)) {
                return true;
            }
        }
    }
    return false;
}
```

**阈值判定 `F0()`**（`mK_2.js:11568-11573`）：

```js
export function F0(e, t, n) {
    if (!e) return false;
    let r = e.trim();
    return !Nee(r) && r.length >= n || r.length >= t;
}
```

### 1.3 本项目现状（逐项对照表 = 分母）

| # | 本项目现状 | 文件 | 与原版关系 |
|---|---|---|---|
| B1 | `applyInitialGlobalAttributes(root, table)`：按选择器写属性、支持 `selectAll`、值相同跳过、`null` 移除 | `src/content/exclude-regexps.ts:63-92` | ✅ **已实现 `Cce()` 主体**（注释里已写「原版 `Cce`」） |
| B2 | **缺 `Ree()` 等价物** | 全 `src/` 检索 `Ree`/`asideMaxTextCount` 仅在注释里出现 | ❌ 缺口 1 |
| B3 | **缺 `bce()` 等价物** | 同上 | ❌ 缺口 2 |
| B4 | `F0()` 等价物 = `meetsParagraphThreshold()` | `src/content/scanner.ts:265+`（注释里逐字抄了 `F0` 源码） | ✅ **已逐字复刻** |
| B5 | `Nee()`（纯 ASCII 判定）= `isAscii()` | `src/content/scanner.ts:407`（**模块私有，未导出**） | ✅ 已有，需**导出**复用 |
| B6 | `M9()` 需要的四个字段（`excludeSelectors` / `selectors` / `excludeSelectorsRegexes` / `stayOriginalSelectors`） | `src/content/scanner.ts:481-490` `ScanOptions` | ✅ 字段齐备，无需新造判定器 |
| B7 | 调用点：`index.ts:1242-1249` 在 `translationArea === 'main'` 时调用 | `src/content/index.ts` | ⚠️ **与原版 `Cce()` 调用点不同**：原版 `Cce()` 在 `DQe()` 之后的 `24768` 处调用，**不受 `main`/`body` 口径限制** |
| B8 | `M9()` 等价判定在本项目**内联在 walk 里**（`scanner.ts:826-843`：正则表 → `excludeSet` + 白名单/保留原文豁免 → `excludeTagSet`），**没有独立可复用函数** | `src/content/scanner.ts` | ⚠️ 需**抽取**一个纯函数（不得另写近似逻辑） |

⚠️ **B7 是必须先定案的口径问题**：原版 `DQe()`（`entry.js:24754`）只在
`translationArea === "main"` 时写 `initialSelectorGlobalAttributes`；
而 `Cce()`（`24768`）是**另一个函数**，无条件执行。
⇒ 本项目把两者**合并成了一个** `applyInitialGlobalAttributes()`
（在 `main` 口径下调用）⇒ 若补豁免判定，必须**按原版把 `Cce()` 拆出来**，
否则 `body` 口径下行为与原版不同。

## 2. 复刻清单（若确认开工，逐项照抄，不掺自造设计）

1. **拆分调用点（前置，B7）**：把 `applyInitialGlobalAttributes()` 拆成两个函数 ——
   - `applyInitialSelectorGlobalAttributes()` ≡ 原版 `DQe()`：
     **只在 `translationArea === "main"`** 时执行，且**不含**豁免判定；
   - `applyAsideGlobalAttributes()` ≡ 原版 `Cce()`：**无条件执行**，
     **含**豁免判定。
   ⚠️ 拆分后 `body` 口径下会开始写 `translate="no"` ⇒ **会改变现有行为**
   （当前 `body` 口径不写任何属性）。这是本批**最大的行为变化**，必须重采核对。
   ⇒ **备选**：只补豁免判定、**不拆分调用点**（保持 `main` 口径限制），
   偏离原版但风险小。**请用户定夺**（见 §5 第 2 问）。
2. **`Ree()` 等价物**：新增
   `export function textWithinAsideLimit(text, maxTextCount, maxWordCount): boolean`，
   逐字照抄 `Ree()`：`trim` → `length <= maxTextCount` → 纯 ASCII 时
   `split(" ").length <= maxWordCount`、非 ASCII 时 `length <= maxWordCount`。
   ⚠️ 注意与 `F0()` **方向相反**：`F0` 是「够长才算段落」，`Ree` 是「够短就豁免」。
3. **`bce()` 等价物**：新增
   `export function elementExceedsAsideLimit(el, maxTextCountPerParagraph,
   maxWordCountPerParagraph, filterRule): boolean`，逐字照抄 `bce()`：
   TreeWalker（`SHOW_TEXT | SHOW_ELEMENT`）+ `M9()` 过滤 + `Copyright` 跳过 +
   `F0()` 判定（复用 `meetsParagraphThreshold`）。
   ⚠️ `M9()` 的判定器在本项目**尚未有独立函数**（扫描流程内联实现，
   `scanner.ts:826-843`）⇒ 需**抽取**一个可复用纯函数
   （建议签名 `isExcludedByM9(element, filterRule): boolean`），
   **不得**另写一套近似逻辑。抽取时必须**保持 walk 内的判定顺序不变**
   （正则表 → `excludeSet` + 白名单/保留原文豁免 → `excludeTagSet`）。
4. **接线**：在 `applyAsideGlobalAttributes()` 里，
   `f === "translate" && h === "no"` 分支加两道豁免判定，
   **顺序与原版一致**：`!y.trim()` → `bce(...)` → `!Ree(...)` ⇒ 任一为真则 `continue`。
5. **单测**（照抄原版语义，不自创）：
   - `Ree`：空串、`length <= maxTextCount`、纯 ASCII 超长但词数少、非 ASCII 超长；
   - `bce`：无文本节点、单个超阈值文本节点、`Copyright` 文本节点被跳过、
     命中 `excludeSelectors` 的子树被跳过（TreeWalker FILTER_REJECT）；
   - 集成：短 header 被标 `translate="no"`、长 header **不**被标。
6. **不改**归一化 / 比较器 / 阈值 / 采集器；不新增自造补丁。

## 3. 取舍说明（待用户核对）

1. **收益**：消除**少译方向**的真实差异。原版语义是「短侧栏不译、长侧栏照译」，
   本项目现在是「所有侧栏都不译」。
2. **代价与风险**：
   - ⚠️ **B7 拆分会让 `body` 口径下开始写 `translate="no"`** ⇒ 当前对比采集
     用的就是 `body` 口径（`translateTheWholePage`）⇒ **会改变快照矩阵**。
     这既是「更贴近原版」也是「重采必然要做的原因」。
   - 豁免判定会让部分 header/footer/nav **开始被翻译** ⇒ 引入「多译」方向差异
     ⇒ 须逐组核对五维。
   - `bce()` 的 TreeWalker 在大页面上有性能成本（原版同样如此）。
3. **分母现状**：只有 edge 16/16 满足 F-038 同源前提；Chrome 16 组不可比
   ⇒ 重采只能覆盖 edge。
4. **替代口径（不推荐）**：登记为「有意差异」。但这会让「长侧栏」永远不译，
   与原版可观察行为不同。
5. **排序**：本批与 F-039 落点接线 / F-041 按行分片**不冲突**（改的是属性写入，
   不改落点与请求体），但**都需重采** ⇒ 建议先做本批（改动最小），
   再做落点接线。

## 4. 验收口径（若确认开工）

- 分母 = 本文 §1.2 的 4 段原版源码 + §1.3 的 B1–B7，每项标注
  「已复刻 / 有意差异（ALIGNMENT 登记）/ 不实现（SPEC 出处）」。
- 必跑：`npm run check`、`npm run verify:snapshot`、`npm run test:e2e`、
  `npm run test:ui`、lint / format / build；
  **改动后必须 `FORCE=1` 全量重采 16 组**并逐行核对五维
  （措辞率不参与判定），另**额外核对 header/footer/nav 的翻译数量变化**。
- 不得改归一化 / 比较器 / 阈值刷矩阵（F-029）；采集期间**禁止 build**。
- 回滚点：当前本地提交 `main`（无远端）。

## 5. 待用户确认的问题

1. 是否开工本批（批 1）？
2. **B7 口径**：按原版把 `DQe()` / `Cce()` **拆成两个调用点**
   （`body` 口径也会写 `translate="no"`，行为变化大、但更贴原版），
   还是**只补豁免判定、保持现有 `main` 口径限制**（风险小、但偏离原版）？
3. §3.5 建议「本批先做、落点接线后做」，是否同意？
