# 动态重扫队列 `vge()` 复刻方案（动手前核对件）

> 创建：2026-11-14 · 状态：**阶段 0～4 全部完成**（⚠️ 2026-12-11 更正：原写「阶段 2 起待开工」已过时）
> 回滚基线：`3298632`（0.0.8 全量 UI/菜单收口，接线前干净基线）
> 规格依据：`docs/delivery/SPEC.md` §3.1（要实现）/ §3.2（明确不实现）/ §3.3（复刻期）
> 源码唯一依据：`recovery-v1.34.4-unpack/wakaru-unpack/content_main/entry.js`（下文简写 `W:行号`）

本文件是用户要求的「**依据 + 复刻清单 + 取舍**」核对件。凡改动翻译行为，
先按此清单逐项对照原版源码，测试只用于验证复刻是否正确，**不用于反推设计**。

---

## 1. 为什么不能「接个开关」就算完

`paragraphStableWindow` 在本项目里是最后一个仍影响翻译行为的缺口。
`src/content/paragraph-stability.ts` 已逐字复刻判定内核（`vO/rge/hQe/yQe`），
但**没有接线**，原因不是「忘了接」，而是原版的判定发生在一条完全不同的
动态重扫流水线里：

| | 原版 v1.34.4 | 本项目 0.0.8 |
| --- | --- | --- |
| mutation 入口 | `vge().g()` 把每条 record 折算成 **dirty root**（`W:25426-25478`） | `setupDynamicRescan()` 只看「这批里有没有外部变化」（`src/content/index.ts:908-940`） |
| 调度 | 8 个队列状态 + **50ms tick** `A()/w()`（`W:25403-25425`、`W:25708-25817`） | 单个 `setTimeout` 去抖（`mutationChangeDelay ?? 10`） |
| 执行体 | `x()` → `Y9(e, E, {shouldParseParagraph}, "dynamic")`，**以 dirty root 为范围逐段落解析**（`W:25562-25606`） | `rescanDynamicContent()` → `scanParagraphs(resolveScanRoot(...))`，**全页重扫 + 源文本去重**（`src/content/index.ts:789-821`） |
| 稳定判定位置 | 出队后、段落解析前，作用于 `N.commonAncestorContainer`（`W:25576-25577`，全文唯一读取点） | 无对应位置 |

⚠️ **更正一条旧结论**：`paragraphStableWindow === false` 时**队列照常运行**，
只是 `hQe()` 被短路、`shouldSkip` 恒 false（`W:24216-24223`）。它关掉的是
「跳过判定」，不是队列。`enableObserver === false` 时 `C9()` 只做清理，
**没有任何退化动态重扫路径**（`W:24980-24985`）。

---

## 2. 逐项复刻清单（每项有源码出处）

### 2.1 队列状态（`W:25403-25425`）

| # | 原版变量 | 语义 | 清理动作 |
| --- | --- | --- | --- |
| 1 | `r` | dirty-root Set（普通新节点） | `cancel()` 清空 |
| 2 | `i` | 段落 dirty-root Set（`[data-imt-p="1"]`） | 同上 |
| 3 | `o` | in-flight Set（正在 `x()` 处理的 root） | 同上 |
| 4 | `a` | 冲突暂存 Map（父 root → 被吞掉的子 root Set） | 同上 |
| 5 | `s` | 50ms timer 句柄 | `clearTimeout` 并置 null |
| 6 | `l` | 批处理进行中标志（`w()` 里 `if(l) A()`） | 不单独清 |
| 7 | `u` | 取消标志 | `shouldContinue()` = `!u && !dynamicObserverWorkCancelled` |
| 8 | `shouldContinue` / `cancelDynamicObserverWork` | 生命周期 | 清 4 集合 + timer |

### 2.2 子函数（`W:25426-25817`）

| # | 原版 | 行号 | 职责 | 本项目现状 |
| --- | --- | --- | --- | --- |
| 1 | `g()` | 25426-25478 | MutationObserver 回调；`XQe` 过滤 → `closest('[data-imt-p="1"]')` 分 `L` / `m()` 分 `N` → `vO` → `h` → `p/f` → `A()` | 待复刻；`XQe` 已有 `mutation-filter.ts`，`Tge` 已有 `checkUrlChange()` |
| 2 | `m()` | 25479-25494 | 从 target 向上找首个 `al()` 命中的元素，遇 ShadowRoot 走 host | 待复刻；`createBlockJudge()` 可作 `al()` 等价 |
| 3 | `p()` / `f()` | 25495-25500 | 分别入 `r` / `i` | 待复刻 |
| 4 | `h()` | 25499-25507 | `repeatTranslateNum >= 已记录次数` ⇒ **不入队** | ✅ 阶段 0 已复刻 `isRepeatTranslateLimited()` |
| 5 | `b()` / `y()` | 25508-25521 | 找 in-flight 祖先 / 冲突暂存 | 待复刻 |
| 6 | `v()` | 25522-25549 | 逐个 root：命中 in-flight 则暂存或回队；否则 `o.add` → `await x()` → finally 释放并回放 `a` | 待复刻 |
| 7 | `x()` | 25550-25606 | 清 mark → `Y9(...,"dynamic")` → `shouldParseParagraph` 里 `rge/ige/Z9/xO/Vp` → `R>0` 时 `dn(100)` | 待复刻（**核心接线点**） |
| 8 | `S()` | 25607-25662 | 把 `r` 里的 root 按子树分解为 `reusedRoots`（回 `i`）与 `pendingRoots`（回 `r`），深度上限 200 | 待复刻 |
| 9 | `C()` | 25663-25694 | 合并去重：祖先/后代互相吞并，`clearToParentMark`，从集合删除被吞者 | 待复刻 |
| 10 | `w()` | 25695-25809 | tick 主体：`Vp` 1100ms 重试 → `S()` 分解 → `i` 过滤（`isConnected`/`ece`/body 特例）→ 合并 `C()` → `await v(U)` → 有积压再 `A()` | 待复刻 |
| 11 | `A()` | 25810-25817 | 幂等 `setTimeout(w, 50)`（`if(!s)`） | 待复刻 |
| 12 | `cancel()` | 25413-25423 | 见 2.1 | 待复刻 |

### 2.3 外部依赖映射（阶段 0 已逐个走读取证，每项有出处）

| 原版 | 定义坐标 | 原文语义 | 本项目等价 / 状态 |
| --- | --- | --- | --- |
| `Y9(e,E,opts,"dynamic")` | `W:21690-21729` | `traverseContent({container:E, onParagraph})`；`shouldContinue` 在 21691/21700/21705/21716/21721/21712 消费；`shouldParseParagraph` **仅** W:21707 读 `.shouldParse`；`onParsed` W:21708 传 null / W:21711 传段落；第 4 参 `"dynamic"` → `performancePhase="dynamic_traverse"`（W:21703）+ 传给 `bO` 参与 `parseImmediateTypes`（W:23203） | 待复刻；对应 `scanParagraphs()` + `round()`，但需加逐段落回调 |
| `$n` | `W:16594-16678` | 对象含 `_marked_key/isMarked/clearMark/_clearSingle/clearToParentMark/mark/isSkipMarkEle/hasMark`；`hasMark`=`VL(e,key)`；`clearMark(e,t)` 在 `t=true` 时收集 `[data-imt-p="1"]` 后代并逐个 `_clearSingle`；`clearToParentMark(e,t)` 从 e 向上到 t 逐个 `clearMark` | 待复刻；⚠️ **`hasToParentMark` 不存在**（全库检索确认），勿凭名字自造 |
| `ige(N,"stable-window")` | `W:24273-24277` | `e.setAttribute("data-imt-dynamic-skip", t)` | 待复刻；属性名固定 |
| `Z9(N,e)` | `W:24252-24272` | 清 5 类：`.${Rt}` 译文节点 `Fc`+`remove`、`e.paragraphs` 的 id 集合交 `xWe`、`Mn.finishQueued(...,"cancelled")`、术语 `controller.clearParagraph`、`loadingElement/targetNodes` | 待复刻 |
| `xO(N)` | `W:24278-24282` | `e.removeAttribute("data-imt-dynamic-skip")` | 待复刻 |
| `c2(B)` | `W:25839-25870` | 对 `e` 内所有 `[data-imt-p]` 及自身：有 `paragraphs` 则删译文节点、`state==="translation"` 走 `c1(...,"original")`、清 `paragraphs`、删 `data-imt-p`；末尾 `$n.clearMark(e,true)` + 删 `data-imt_insert_failed_reason` | 待复刻；出队前必调（W:25783） |
| `CO` / `SO` | `W:24732-24733` | `SO=new Set`、`let CO=0`；`x()` W:25567-25569 `CO++`/`SO.add(E)`/`k=CO`，`k` 写成 `imtExpectedVersion`（W:25586）；`$Qe()` W:25829-25838 清 `SO` 与 `CO=0`，唯一调用 W:25090 | 待复刻 |
| `Rt` | `content_main/Se.js:98,297`（W:37 导入、W:718-720 getter） | 运行时值 **`immersive-translate-target-wrapper`**；`S()` W:25630 `F.querySelector('.'+Rt)` 判「该已译段落容器内是否已有译文包装」 | 本项目译文包装 class 需核对后映射 |
| `X9(node)` | `W:25871-25904` | 自身或向上最多 20 层祖先命中 `immersive` / `formatHtml` / `classList.contains(Rt)` ⇒ true；`documentElement` 止步；ShadowRoot 走 host | 待复刻 |
| `ece(B, selectors)` | `W:16056-16064` | `t.some(n => e.matches(n) \|\| e.querySelector(n) !== null)`，异常返回 false，默认 `[]` | ✅ `isMutationRootExcludedByContains()` |
| `Vp` Map | `W:21213`（定义） | key = DOM 元素、value = `Date.now()`；写 W:25588（`x()`），读/删 W:25727-25743（仅 `w()`）；`Vp.size` W:25747/25806 | 待复刻；⚠️ **`cancel()` 不清 `Vp`**（W:25414-25424 只清 `r/i/o/a`），照抄勿补 |
| `Si/Qr/Et/Tge/XQe/al/vO/rge/hQe/yQe/h/dn/l5` | 见各处 | — | `XQe`→`mutation-filter.ts`、`Tge`→`checkUrlChange()`、`vO/rge/hQe/yQe/h`→`paragraph-stability.ts`；`Et/l5` 为埋点可空实现 |

**六条易抄错语义（阶段 0 取证 + 阶段 1 单测确认，均已写进对照测试）**：

1. `Y9()` **不读 `shouldDelay`、不写 `Vp`**（函数体 W:21690-21729 内无这两个标识符）；
   `{shouldParse:false, shouldDelay:true}` 只被 `x()` 用来触发自己的
   `xO(N), Vp.set(N, Date.now())`（W:25588），重试由 `w()` 在 1100ms 后
   `f(P)` 重新入 `i` 队列（W:25740-25743）。
2. `commonAncestorContainer` 来自 `traverseContent` 的段落对象
   （`VGe()` W:17565-17576 返回字段），初值是 `Y9` 的 `container`（W:17190），
   在 BR 特例下由 `vce()` 重算（W:17491）；**不是** `scanParagraphs()` 的
   `paragraph.container`（后者是最近块祖先，见 F-033）。
3. `g()` 末尾 `if (N.size > 0 || L.size > 0) A()`（W:25473-25477）判的是
   **折算出的集合**大小，不是入队后的 `r/i` 大小 ⇒ `h()` 门禁把 root 全拦掉时，
   仍会**空转一次 50ms tick**。
4. `w()` 的 `for (let P of Array.from(r))`（W:25751）用的是**快照** ⇒
   `S()` 本轮新入队的 `pendingRoots` 不在同一轮再次被分解。
5. `Vp` 循环里 `i.has(P)` / `r.has(P)` 分支（W:25732-25738）**只删 `i` / `r`、
   不删 `Vp`**，且 `continue` 跳过 1100ms 重试分支 ⇒ 全局只有「断连」与
   「超时重试」两处 `Vp.delete`。`cancel()` 也不清 `Vp`。
6. `r.clear()` 在 `await v(U)` **之前**（W:25799-25801）⇒ 本轮 `merged` 里的
   root 全部算已消费，末尾通常不再排 `A()`；只有 `o` / `Vp` 非空或 `v()` 期间
   回队才会再调度。

### 2.4 常量（`W:21212-21221`）

`mWe=12`（历史上限）、`Dde=3`/`pWe=3`（`hQe`）、`Bde=1000`/`Lde=3`（`yQe`）、
`1100`（`Vp` 重试，`W:25725/25740`）、`50`（tick）、`100`（解析后 `dn`）、
`200`（`S()` 深度上限）。

---

## 3. 取舍（三条禁止项）

1. **禁止**把 `decideParagraphParsing()` 直接套在现有全页扫描容器上：
   原版统计对象是 dirty root、判定对象是段落 `commonAncestorContainer`；
   套在全页容器上，「稳定不变的整页」会在若干次重扫后被误判为应跳过，
   **覆盖度反降**（`src/content/paragraph-stability.ts:21-29` 已写明）。
2. **禁止**把去抖换成 50ms tick 却仍调用全页 `rescanDynamicContent()`：
   那是「自己设计 + 贴原版元素」的混合体，且改变重扫频率会推高多译率。
3. **禁止**改归一化 / 比较器 / 阈值去刷快照矩阵达标（F-029）。

**因此接线 = 用整条 `vge` 批处理队列替换现有简化重扫**，会动到首轮扫描
与增量翻译的时序，存在 32/32 快照回归风险。这是本方案必须单列、
必须逐阶段验证的原因。

---

## 4. 实施阶段

| 阶段 | 内容 | 状态 |
| --- | --- | --- |
| 0 | 干净基线 `3298632`；`vge()` 全文走读 + §2.3 的 10 个外部依赖逐个取证；内核逐字补齐 `mWe=12` / `imtParagraphStats` / `h()` + 9 个对照单测；本方案落盘 | ✅ 已完成 |
| 1 | 复刻 8 状态 + 12 子函数为**可注入模块**，外部依赖按原版名注入；新增队列行为单测（tick 幂等、冲突暂存、`Vp` 1100ms、`C` 去重、`S` 分解） | ✅ 已完成（18/18 单测）；DOM 折算 `foldRecord()` 与 `x()`→`Y9` 按方案留给阶段 2/3 |
| — | ⚠️ 阶段 1 模块**尚未接入运行时**，不得记为「缺口已修」；接线在阶段 3 | ✅ 阶段 3 已接入 |
| 2 | 给 `scanParagraphs()` 增加 `shouldParseParagraph` 回调（按 `commonAncestorContainer` 判定），形成 `Y9` 等价执行体 | ✅ 已完成：`common-ancestor.ts`（`GC()` 逐字复刻）+ `scanner.ts` 只读字段 + 门禁回调，单测 24/24 |
| 3 | `setupDynamicRescan()` 的 observer 回调换成队列 `g()` 的 record→root，接线 `paragraphStableWindow` | ✅ 已完成：`dynamic-rescan.ts` 装配 + `index.ts` 接线；真浏览器 E2E 3/3（动态补翻 / 不多译 / 自译文忽略） |
| 4 | 全量验证 + 32/32 快照比对 + 新增动态页差分场景 | ✅ **已完成**（原写「🔄 进行中」已过时，§11 标题早已写「已完成」）：动态页差分 E2E **6/6**（`dynamic-rescan` 3 + `dynamic-diff` 3）、**P2 真实回归已修复并重采回到基线**（见 §12）。⚠️ §10.3 里的门禁数字（1363/1363、E2E 29/29、UI 16/16）是**当时**的口径，当前口径见 `package.json` 与 `docs/process/HANDOFF.md` 顶部 |

✅ **阶段 3 完成后 `paragraphStableWindow` 已真正接线**：`dynamic-rescan.ts`
的 `x()` 等价体按 `decideParagraphParsing(statsOf(container), …)` 判定，
开关语义 = 原版（关掉的是「稳定窗口跳过判定」，队列照常运行）。

---

## 5. 验收口径（分母是原版逐项对照表，不是「门禁全绿」）

- 第 2 节 8 状态 / 12 子函数 / 外部依赖 / 常量**逐项有出处**，未复刻项如实登记，
  不得用「已结案」粉饰。
- `npm run check` 全绿（阶段 0 基线 1298 单测，新增单测后只增不减）、
  `npm run verify:snapshot` 16 组全可比且 `COMPARISON-REPORT-SNAPSHOT.md`
  **32/32 ✅ 不回归**、`npm run test:e2e` 23/23、`npm run test:ui`
  options 16/16 + popup 12/12、`npm run build` 全绿。
- 新增动态页差分：① 3 秒后插入 `<p>` 仍被翻译；② 流式追加文本不误译中间态；
  ③ 稳定段落不被重复翻译；④ `paragraphStableWindow=false` 只关闭跳过判定。
- 任一快照回归 ⇒ **回滚到 `3298632`**，在 `ALIGNMENT-ORIGINAL.md` 如实登记，
  不通过改阈值 / 比较器消除差异。

---

## 6. 阶段 0 已落地的具体改动

- `git commit 3298632`：0.0.8 的 40+ 个 UI / 菜单 / i18n / 文档改动全部入库，
  工作区干净，接线前有可回滚基线。
- `src/content/paragraph-stability.ts`：补 `STABLE_WINDOW_HISTORY_LIMIT=12`（`mWe`）、
  `vO()` 三数组 `shift()` 截断、`ParagraphRuntimeStats` + `toParagraphRuntimeStats()`、
  `isRepeatTranslateLimited()`（`vge().h()`）。
- `tests/content/paragraph-stability.test.ts`：新增 9 个对照单测，
  该文件 **26/26 通过**；全量 `npm run check` **1307/1307**、
  `npm run typecheck` 通过；`verify:parity` 的 schema 零消费字段 36 → **35**。
- §2.3 十个外部依赖完成纯取证（`Y9` `W:21690-21729`、`$n` `W:16594-16678`、
  `ige/Z9/xO` `W:24252-24282`、`c2` `W:25839-25870`、`CO/SO` `W:24732-24733`、
  `Rt` `Se.js:297`、`X9` `W:25871-25904`、`ece` `W:16056-16064`、`Vp` `W:21213`），
  其中三条易抄错语义已标注（Y9 不读 shouldDelay / `$n` 无 hasToParentMark /
  cancel 不清 Vp）。
## 7. 阶段 1 已落地的具体改动

- `src/content/dynamic-queue.ts`：逐行复刻 `vge()` 的 8 个状态
  （`r/i/o/a/s/l/u/shouldContinue`）、`g/p/f/b/y/v/C/w/A/cancel` 的控制流，
  以及模块级 `Vp` Map、`50/1100/100/200` 常量与全部 `Et/l5` 埋点名。
  DOM 判定按原版名注入（`Si/Qr/Tge/foldRecord/vO/h/S/ece/c2/x/contains/
  isConnected/isPendingElement/isBodyWithManyParagraphs/clearToParentMark`），
  时钟与 observer 创建也注入，便于单测控时钟。
- `tests/content/dynamic-queue.test.ts`：**18/18** 通过，覆盖 record→root、
  `h()` 门禁空转、tick 幂等、`l` 防并发、`w()` 出队顺序、`i` 三类过滤、
  `C()` 祖先后代去重、`Vp` 1100ms 重试、`cancel()` 清理范围、`v()` finally。
  首轮有 4 条断言写错，复核源码后**改测试、不改实现**，由此固化了 §2.3 的
  第 3–6 条易抄错语义。
- ⚠️ **模块尚未接入运行时**（避免 F-036「只存不用」被粉饰为已修）：
  `src/content/index.ts` 的 `setupDynamicRescan()` 仍是原简化重扫，
  `paragraphStableWindow` 仍未接线。接线在阶段 3，验收前不得写「已完成」。

## 8. 阶段 2 开工前的插入点取证（已走读，未改代码）

`src/content/scanner.ts`：

| 位置 | 事实 |
| --- | --- |
| `409` | `ScanOptions` 定义；新增**可选**回调可保持现有调用不变（默认全通过），是 32/32 快照不回归的前提 |
| `657-1068` | `scanParagraphs()` 全文；`paragraphs: Paragraph[]` 在 673 声明 |
| `722` | `lastByScope` = 按容器聚合段落用的 Map |
| `852 / 864-865` | 段落对象产生处：`{ ..., container: scope }` → `paragraphs.push(paragraph)` |
| `1014 / 1041` | 两轮过滤后重填 `paragraphs` |
| `1044-1048` | **关键**：`paragraph.container = commonAncestor(paragraph.nodes)`，注释明写「原版 `commonAncestorContainer`」；随后重算 `paragraph.inline` |
| `195` | `Paragraph.container` 接口注释 = 「公共祖先容器（译文落点）」 |
| `1166-1174` | `commonAncestor(nodes)` = 包含**全部**文本节点的最深元素；无节点返回 `document.body` |

**⚠️ 更正旧笔记 F-033**：旧结论「`paragraph.container` 是最近块祖先
（`DIV` 不是 `<h2>`）」描述的是 852 行聚合阶段的 `scope` **初值**；
最终返回值在 1047 行被 `commonAncestor()` 覆盖。两者不矛盾，但旧口径不完整，
阶段 2 不得据旧结论另造一份 `commonAncestorContainer` 字段。

**仍需阶段 2 先取证才能动手的一点**：原版 `commonAncestorContainer` 由
`VGe()`（W:17565-17576）/ `GC()`（W:17540）从遍历容器得出，初值是 `Y9` 的
`container`（W:17190），BR 特例由 `vce()` 重算（W:17491）；本项目是「文本节点
的最深公共祖先」。二者**是否严格等价尚未取证**，不得直接假定。
若不等价，须按原版 `GC()` 口径补一个只读字段，而不是改 `container`（会动
译文落点与 32/32 快照）。

**回调插入点候选**：1041-1048 之后、`return` 之前，对每个 `paragraph` 调
`shouldParseParagraph({ commonAncestorContainer: paragraph.container, ... })`，
`shouldParse === false` 则移出 `paragraphs` 并计 `onParsed(null)`
（对应 `Y9()` W:21707-21709）。默认不传回调 ⇒ 行为完全不变。

## 9. 阶段 2 已落地的具体改动

- **取证更正两处**（均改的是我的注释/断言，实现按源码）：
  ① `GC()` 的上界 `t` **在**祖先链里 —— 原版 `while((i = i.parentNode) && (o.add(i), i !== t))`
     用逗号运算符，先 `o.add(i)` 再判 `i !== t` ⇒ `t` 入链后循环才停，
     链 = 「从 parent 到 t（含 t）」，**不含 t 之上**。
  ② 原版 `flatNodes` 存的是**元素节点**，不是文本节点 —— `entry.js:17520`
     `p.flatNodes.push(w)`，`w` 经 `wN()`（W:16953）只允许
     `ELEMENT_NODE` / `DOCUMENT_FRAGMENT_NODE` 入列。
     ⇒ 公共祖先必须按**元素节点**求；若按文本节点求，链首会落在段落内层
     `<p>`，`atomicBlockSelectors` 分支根本没机会命中（实测已复现）。
- `src/content/common-ancestor.ts`（120 行）：`GC(e,t,n)` 逐字复刻 +
  `resolveCommonAncestorContainer()`（`VGe()` W:17542-17544 的 null 回退）。
- `src/content/scanner.ts`：
  - `Paragraph.commonAncestorContainer`：**只读**字段（不参与译文落点，
    不影响首轮渲染 ⇒ 32/32 快照零风险）；
  - `elementNodesOf(paragraph)`：按原版 flatNodes 口径取元素节点序列；
  - `ScanOptions.shouldParseParagraph` / `onParsed` / `shouldContinue`：
    **可选**回调，对应 `Y9()` W:21704-21713；
    `shouldParse === false` ⇒ 段落被剔除并走 `onParsed(null)`；
    **不传回调 ⇒ 行为与之前完全一致**。
- `tests/content/common-ancestor.test.ts`（14/14）：
  公共祖先最深性、bound 在链内、atomic 跳过、空输入与回退、无效选择器容忍。
- `tests/content/scanner-parse-gate.test.ts`（10/10）：
  字段存在性、只读性、atomic 命中时上移而 `container` 不变、
  门禁剔除/部分放行/`onParsed(null)`/`shouldContinue` 中断、
  不传回调时段落数不变。
- **验证**：`npm run check` **1349/1349**、`npm run verify:snapshot`
  **16 组全可比 / 0 组不可比**（新增只读字段**未造成回归**）、
  `npm run test:ui` options 16/16 + popup 12/12、`npm run test:e2e` **23/23**、
  `npm run build` 全绿、`dist/manifest.json` = `0.0.8`。

- 本方案与 `docs/process/HANDOFF.md` 顶部指针同步。

## 10. 阶段 3 已落地 + 真机调试挖出的 5 个坑

### 10.1 落地内容

- `src/content/dynamic-rescan.ts`（新增）：把 `dynamic-queue.ts` 的注入式外部依赖
  接到真实 DOM —— `foldRecord()`（record→dirty root 折算）、`findDirtyRoot()`
  （原版 `m()`）、`splitRoot()`（原版 `S()`）、`cleanRoot()`（原版 `c2()`）、
  `cleanTranslatedParagraph()`（原版 `Z9()`）、`setSkipMark/clearSkipMark`
  （原版 `ige()/xO()`）、`x()` 等价体（`Y9` + 稳定窗口门禁）。
- `src/content/index.ts`：
  - `setupDynamicRescan()` 换成原版 `vge()` 队列（原「去抖 + 全页重扫 +
    源文本去重」的简化实现删除）；
  - `parseRoot()` = `Y9(e, E, {...}, "dynamic")` 等价执行体；
  - `insertTranslation()` 打**临时**自有标记（下一轮宏任务清除）。
- `src/shared/constants.ts`：新增 `TRANSLATED_PARA_ATTR`（原版字面量
  `data-imt-p`）与 `OWN_MUTATION_ATTR`（原版临时 `immersive` 的等价物）。
- `tests/e2e/dynamic-rescan.test.ts`（新增）：真浏览器 3 个场景
  （动态补翻 / 不多译 / 自译文忽略）。

### 10.2 五个坑（都是真机调试实测出来的，**不是推演**）

| # | 现象 | 根因 | 修法 |
|---|---|---|---|
| 1 | 首轮 10 段译文被清成 **0 段** | `c2()` 只删 DOM 译文，不清 `state.renders` ⇒ DOM 与渲染记录失步 | `cleanRoot(root, restore)` 成对清理：`restoreParagraph()` + 兜底删残留 wrapper |
| 2 | 每段留下 **3–10 份**译文 | `splitRoot()` 的父级判定多加了「译文 wrapper」一条 ⇒ 已译段落进不了 `reusedRoots` ⇒ `c2()` 永不清理 | 严格照抄 W:25628 / W:25651：父级判定**只看**「已译段落标记」 |
| 3 | 整页被反复重翻（10 → 98 份） | 本项目**没有**原版的 mark 管理器（`$n.hasMark`）⇒ 重扫时无法识别「已处理过」 | `parseRoot()` 过滤已译段落。⚠️ **判据经 §12 的真实 P2 回归两次修正**：容器级 → 源文本节点对象级 → **`state.renders` 按「容器 + 源文本」精确匹配** + `insertTranslation()` 幂等插入兜底 |
| 4 | 动态插入的段落**不被补翻** | 译文插入触发的 mutation 落进队列 ⇒ `c2()` 清掉刚插的译文 | 原版靠**临时** `immersive` 标记（`AN()` 的 `setTimeout(…,0)` 清除）让 `XQe()` 忽略 ⇒ 本项目加 `OWN_MUTATION_ATTR` 等价物 |
| 5 | 动态段落译文**停在 body 级 root** | `findDirtyRoot()` 照抄了原版 `m()` 的 `k !== document.body` 条件，但原版返回 body 是**兜底**；本项目早前误改成「跳过 body 后继续上溯到 html」 | 回到原版口径（body 作兜底返回），并靠坑 3 的过滤收口 |

### 10.3 验证

- `npm run check` **1363/1363**、`npm run verify:snapshot` **16 组全可比 / 0 不可比**、
  `npm run test:e2e` **29/29**（阶段 4 后：23 个既有 + 3 个动态重扫 + 3 个动态差分）、
  `npm run test:ui` options 16/16 + popup 12/12、`npm run build` 全绿。
- 真机行为（装载 `dist/` + fixture 页）：首轮 10 段译文 ⇒ 动态插入 1 段后
  **11 段**（每段恰好 1 份，无重复），新段落译文存在。

## 11. 阶段 4：动态页差分场景（已完成）

新增 `tests/e2e/dynamic-diff.test.ts`，覆盖方案 §5 的 4 条验收口径
（第 1 条在 `tests/e2e/dynamic-rescan.test.ts`）：

| 口径 | 用例 | 结果 |
|---|---|---|
| ① 动态插入被补翻 | `dynamic-rescan.test.ts` ① | ✅ |
| ② 稳定段落不重翻（无多译） | `dynamic-diff.test.ts` ② | ✅ 每段恰好 1 份译文 |
| ③ 流式追加不误译中间态 | `dynamic-diff.test.ts` ③ | ✅ 内容稳定后才翻，且只有 1 份 |
| ④ `paragraphStableWindow=false` 只停跳过判定 | `dynamic-diff.test.ts` ④ | ✅ 队列照常运行，动态段落仍补翻 |

**打法要点**（供后续复用）：
- 等首轮译文必须等**稳定**（连续 3 次采样不变），不能只等「数量 > 0」
  —— 首轮是分批发送的（250ms/6 段、1500ms 上限），提前插入会与首轮并发；
- 改配置走 SW 里的 `chrome.storage.local`（键 `immersiveTranslateConfig`），
  在**触发翻译之前**改，否则 content 读的是旧配置。

## 12. 阶段 4 快照重采：真实 P2 回归的取证与修复（2026-11-15）

### 12.1 回归是怎么被发现的

只跑本地 fixture + `verify:snapshot` 是**发现不了**这个回归的：前者是简单
`article.html`（无表格），后者只校验历史结果的可比性、不重采。必须
`FORCE=1` 重采我方侧才会暴露：

| 时点 | P2-C1 我方段落 | 落点差异 | 判定 |
|---|---|---|---|
| 阶段 3 前基线 | 197 | 0.5% | ✅ |
| 阶段 3 后（初次重采） | 221 | 3.1% | ❌ |
| 第一次修复（源文本节点判据） | 224 | 2.6% | ❌ |
| 第二次修复（`state.renders`） | 214 | 2.6% | ❌ |
| **最终修复（+ 幂等插入）** | **196** | **0.5%** | ✅ 回到基线 |

差异全部来自**同一段落被插了两份完全相同的译文**：28 个重复落点的
`sourceText` / `translationText` / `wrapperPath` 逐字相同，且唯一落点数
196 ≈ 原版 197 ⇒ **翻译覆盖度没变，纯粹是译文叠加**。

### 12.2 三种「已译段落」判据的取舍（两次失败都有实测证据）

原版靠 mark 管理器（`$n.hasMark`，W:25623）逐段落记住「处理过」。本项目
没有该结构，必须选等价判据；前两种都被真实页面证伪：

1. **容器级**（`translatedContainers.has(container)`）：`restoreParagraph()`
   会清掉 `data-imt-p` 标记 ⇒ 判据被绕过 ⇒ 整页重翻（10 → 98 份译文）。
   且同一个 `<td>` 里多段共享容器时无法区分。
2. **源文本节点对象**（`WeakSet<Text>`）：真机诊断日志
   （真实 P2 页，`[DBG] parseRoot root=TR# scanned=2 fresh=2` 紧接
   2 条 `duplicate-render`）证明 **重扫时 `scanParagraphs()` 产出的
   `paragraph.nodes` 与首轮不是同一批对象**（in-place 装饰会包裹/重建
   文本节点）⇒ 首轮已译段落被当成新段落再翻一遍。
3. ✅ **`state.renders` 按「容器 + 源文本」精确匹配**：`renderParagraph()`
   写入、`restoreParagraph()` + `state.renders.delete()` 清除 ⇒ 生命周期成对；
   不依赖 DOM 节点对象引用，同容器的不同段落靠文本区分。
   **再加 `insertTranslation()` 幂等插入兜底**：插入前若容器内已有译文文本
   完全一致的 wrapper 就直接复用，覆盖「`c2()` 清了 render 记录但没删干净
   旧 wrapper」这类绕过过滤的路径。真实 P2 页 DOM 实测 `dupParents 2 → 0`。

### 12.3 重采作业的两个陷阱（已踩过）

- **`--report` 只比对不采集**：`run.ts` 主流程在 `args.report` 时直接读旧结果
  重写报告并 return。正确做法是**先不带 `--report` 逐页采集**，采完再单独跑
  `--report` 生成报告；误用会悄悄覆盖报告却不产生任何采集日志。
- **采集期间不能 build**：`--snapshot` 要求逐页跑（4 页 × 4 组合 ≈ 65 分钟）。
  中途改代码并重新 `npm run build` ⇒ 前半段用旧 `dist/`、后半段用新 `dist/`
  ⇒ 结果混杂不可用。本轮发现后已停掉混杂任务，固定 12:09 的产物重新全量重采。

### 12.4 当前验证状态

- 修复后 P2-C1 重采：`漏译 0.5% · 多译 0.0% · 落点 0.5% · 回声 6.1%
  · 措辞 1.0%`、段落 196/197、**重复落点 0** —— 与基线逐项一致。
- `npm run check` **1363/1363**、`format:check`、`test:e2e` **29/29**、
  `test:ui` options 16/16 + popup 12/12、`build` 全绿；
  动态页差分 + 动态重扫 E2E **6/6**。
- **16 组全量重采进行中**（最终固定产物）。完成后须跑 `--report` 生成报告，
  确认 `verify:snapshot` 16 组全可比 / 0 不可比，并逐行核对 32/32；
  任何一组回归都要回滚到 `3298632` 并登记，**不刷阈值、不改归一化/比较器**。
