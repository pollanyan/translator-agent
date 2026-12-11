# 侧栏阈值豁免复刻详案（F-043 · 批 1）

> 创建：2026-11-16 · 状态：**✅ 已实现（2026-11-16）**，门禁全绿，见 §6 实现记录
> 方法论：先读规格 + 走读原版源码取证 → 出「依据 + 复刻清单 + 取舍」→
> 照抄原版链路；测试只用于验证，绝不反推设计。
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
| B2 | **缺 `Ree()` 等价物** | 全 `src/` 检索 `Ree`/`asideMaxTextCount` 仅在注释里出现 | ✅ **已补**（§6：`textWithinAsideLimit()` ≡ `Ree()`，在 `src/content/exclude-regexps.ts`）—— ⚠️ 2026-12-11 更正：本行原写「❌ 缺口 1」，与 §6 实现记录矛盾 |
| B3 | **缺 `bce()` 等价物** | 同上 | ✅ **已补**（§6：`elementExceedsAsideLimit()` ≡ `bce()`，同上文件）—— ⚠️ 2026-12-11 更正：本行原写「❌ 缺口 2」，与 §6 实现记录矛盾 |
| B4 | `F0()` 等价物 = `meetsParagraphThreshold()` | `src/content/scanner.ts:265+`（注释里逐字抄了 `F0` 源码） | ✅ **已逐字复刻** |
| B5 | `Nee()`（纯 ASCII 判定）= `isAscii()` | `src/content/scanner.ts:407`（**模块私有，未导出**） | ✅ 已有，需**导出**复用 |
| B6 | `M9()` 需要的四个字段（`excludeSelectors` / `selectors` / `excludeSelectorsRegexes` / `stayOriginalSelectors`） | `src/content/scanner.ts:481-490` `ScanOptions` | ✅ 字段齐备，无需新造判定器 |
| B7 | 调用点：`index.ts` 在 `translationArea === 'main'` 时调用 | `src/content/index.ts` | ✅ **与原版一致，无需拆分**（见下方 B7 定案） |
| B8 | `M9()` 等价判定在本项目**内联在 walk 里**（`scanner.ts:826-843`：正则表 → `excludeSet` + 白名单/保留原文豁免 → `excludeTagSet`），**没有独立可复用函数** | `src/content/scanner.ts` | ✅ 已抽取 `isExcludedByM9()`（`exclude-regexps.ts`）—— walk 内联判定保留（其 excludeTagSet 口径服务于扫描热路径，顺序不变） |

**B7 定案（2026-11-16 源码 brace 分析）**：`Cce(...)` 调用（`entry.js:24768`）
位于 `if (e.state.translationArea === "main" && t)` **块内**
（`entry.js:24756` 开块、`24769` 闭块，调用与 main-check 同为 brace-depth 2）
⇒ 原版 `Cce()` **只在 `main` 口径执行**，`body` 口径不打任何属性。
本文初版「原版 Cce 无条件执行、需拆调用点」的论断是**错的**（未做 brace
分析误判）；现有 `index.ts` 的 `if (translationArea === 'main')` 门控
**正确且必须保留**，本批**不拆分调用点**。

## 2. 复刻清单（逐项照抄，不掺自造设计）

1. ~~拆分调用点（前置，B7）~~ → **定案不拆**（见 §1.3 B7 定案）：
   `Cce()` 本就只在 `main` 口径执行，保持 `applyInitialGlobalAttributes()`
   单调用点 + `main` 门控。
2. **`Ree()` 等价物** ✅：`textWithinAsideLimit(text, maxTextCount, maxWordCount)`
   （`exclude-regexps.ts`），逐字照抄 `Ree()`。
3. **`bce()` 等价物** ✅：`elementExceedsAsideLimit(el, maxTextCountPerParagraph,
   maxWordCountPerParagraph, filterRule)`（`exclude-regexps.ts`），逐字照抄 `bce()`；
   `M9()` 抽为 `isExcludedByM9(element, filterRule)`（同文件，判定顺序不变）；
   `F0()` 复用 `meetsParagraphThreshold()`（上移 `shared/text.ts` 供两处共用）；
   `Nee()` = `isAscii()`（同步上移导出）。
4. **接线** ✅：`translate === "no"` 分支按原版顺序
   `!y.trim()` → `bce(...)` → `!Ree(...)` ⇒ 任一为真则 `continue`；
   调用点传 `generalRule` 的 4 个 `asideMax*` + `buildAsideFilterRule(g)`
   （=`Si()` 口径：excludeTags/stayOriginalTags 小写折入、滤 code/img）。
5. **单测** ✅：`tests/content/exclude-regexps.test.ts` 新增
   `Ree` / `M9` / `bce` / `buildAsideFilterRule` / `translate="no"` 集成
   共 6 组 describe（含与 F0 方向相反的对照、M9 FILTER_REJECT 子树、
   Copyright 跳过、出厂 `default-translate` 不走豁免的防回归）。
6. **不改**归一化 / 比较器 / 阈值 / 采集器；不新增自造补丁 ✅。

## 3. 取舍说明

1. **收益**：消除**少译方向**的真实差异。原版语义是「短侧栏不译、长侧栏照译」，
   本项目此前是「所有打了 `translate="no"` 的侧栏都不译」。
2. **代价与风险**：
   - B7 定案**不拆**调用点后，`body` 口径行为**完全不变**（仍不打任何属性）
     ⇒ 采集口径（`translateTheWholePage` = body）的快照矩阵**不会因本批变化**。
   - `main` 口径下豁免会让部分 header/footer/nav **开始被翻译**
     ⇒ 行为向原版收敛（这正是目的）。
   - `bce()` 的 TreeWalker 在大页面上有性能成本（原版同样如此）。
3. **分母现状**：只有 edge 16/16 满设 F-038 同源前提；Chrome 16 组不可比。
4. **排序**：本批与 F-039 落点接线 / F-041 按行分片**不冲突**（改的是属性写入，
   不改落点与请求体）。

## 4. 验收口径

- 分母 = 本文 §1.2 的 4 段原版源码 + §1.3 的 B1–B8，每项标注
  「已复刻 / 有意差异（ALIGNMENT 登记）/ 不实现（SPEC 出处）」。
- 必跑：`npm run check`、`npm run verify:snapshot`、`npm run test:e2e`、
  `npm run test:ui`、lint / format / build。
- **重采判定**：本批改动全部位于 `translationArea === 'main'` 门控内，
  采集口径是 `body`（D-019）⇒ 快照矩阵**由构造即不受影响**
  （`applyInitialGlobalAttributes` 在采集路径根本不执行）。
  `FORCE=1` 全量重采 16 组挪到「批 2 + 落点接线 + 按行分片」全部落地后
  **合并一次做**（避免 4 轮重复重采；若合并重采发现差异再分批二分定位）。
  ⚠️ 若后续有人把 Cce 门控放宽到 body 口径，必须立刻单独重采。
- 不得改归一化 / 比较器 / 阈值刷矩阵（F-029）；采集期间**禁止 build**。
- 回滚点：本地提交 `main`（无远端）。

## 5. 原「待用户确认的问题」→ 已全部定案（2026-11-16）

1. ~~是否开工本批~~ → **已开工并落地**（用户 2026-11-16 指示：有原版出处的
   复刻项直接实现跑门禁，不再等确认）。
2. ~~B7 口径~~ → **不拆分**（§1.3 B7 定案：brace 分析证明 `Cce()` 本就
   只在 main 口径执行）。
3. ~~排序~~ → 同意：本批先做，落点接线后做。

## 6. 实现记录（2026-11-16）

**落点**：
- `src/shared/text.ts`：`isAscii()`（Nee）+ `meetsParagraphThreshold()`（F0）
  从 `scanner.ts` 上移到共享层（`bce` 与扫描两处复用，避免循环依赖）。
- `src/content/scanner.ts`：改为 re-export，签名与行为不变。
- `src/content/exclude-regexps.ts`：
  - `textWithinAsideLimit()` ≡ `Ree()`（mK_2.js:11575）；
  - `elementExceedsAsideLimit()` ≡ `bce()`（entry.js:16744）——
    TreeWalker + `M9` FILTER_REJECT + Copyright 跳过 + F0 判定；
  - `isExcludedByM9()` ≡ `M9()`（entry.js:16700）——判定顺序：正则表
    （`OGe`）→ excludeSelectors（白名单 → 保留原文豁免）；
  - `buildAsideFilterRule()` ≡ `Si()` 的 tags 折入口径（entry.js:19121/19126，
    excludeTags 小写滤 code/img 折入 excludeSelectors、stayOriginalTags 折入
    stayOriginalSelectors）；
  - `applyInitialGlobalAttributes()` 增加第三参 `AsideExemptOptions`
    （4 个 `asideMax*` + filterRule，缺省出厂 1000/200/67/12 + 空规则），
    `translate === "no"` 分支按原版顺序 `!y.trim() || bce || !Ree` ⇒ `continue`。
- `src/content/index.ts`：调用点传 `generalRule.asideMax*` +
  `buildAsideFilterRule(generalRule)`。
- `tests/content/exclude-regexps.test.ts`：新增 6 组 describe
  （Ree 5 例 / M9 5 例 / bce 6 例 / buildAsideFilterRule 2 例 /
  Cce 豁免集成 6 例）。

**门禁（全部 ✅）**：`npm run check`（typecheck + 1389/1389 + verify:config +
verify:i18n + verify:parity）、`npm run test:e2e` 29/29、`npm run test:ui`
16/16 + 12/12、`npm run verify:snapshot` 16 组 0 不可比、lint / prettier / build。
`verify:parity` B 类零消费字段 35 → **31**（asideMax 4 个已接线消费）。

**注意**：
- `bce` 的 TreeWalker **不滤根节点本身**（DOM 规范）——单测已按
  「根 = aside、内部 nav 子树被 FILTER_REJECT」的正确测法覆盖。
- 出厂 `initialSelectorGlobalAttributes` 用 `default-translate`（不是
  `translate`）⇒ 豁免对出厂默认**不触发**；只有站点规则里字面
  `translate: "no"`（服务端 801 条中的 theatlantic / dw / sentry）受影响。
