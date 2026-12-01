/**
 * 设置页全局搜索的索引与匹配（逐行复刻原版 v1.35.4）。
 *
 * 原版证据（`recovery-v1.35.4-unpack/original-1354/options_v2.js`）：
 *
 * | 原版符号 | 位置 | 职责 |
 * | :- | :- | :- |
 * | `fL(e)` | @4547012 | 归一化：`normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]+/gu,"")` |
 * | `$xt(e,t)` | @4547834 | 单条打分，返回 rank 或 null |
 * | `NPe(e,t,n=20)` | @4548062 | 过滤 + 排序 + 截断 20 |
 * | `_Pe(e)` | @4547012 之后 | 由 `Fc`（导航）+ `l3`（设置项注册表）构建条目表 |
 *
 * 原版把索引拆成两类条目：
 * - `kind:"page"`：导航页本身（`label` = 页名，无 `pageLabel`）。
 * - `kind:"setting"`：一个设置项（`label` = 项名，`pageLabel` = 所属页名）。
 *
 * ⚠️ 本项目没有原版的 `l3` 静态注册表（那是 React 声明树），但运行时 DOM
 * 里每个设置项都以 `.settings-v2-general-row`（`strong` 标题 + `small` 说明）
 * 存在，且挂在 `section[data-section]` 下 ⇒ 由 DOM 反推同一结构，
 * **标签与页名口径一致**（页名取侧栏导航项的文案）。
 */

/** 一条可搜索条目（对应原版 `_Pe` 产出的对象）。 */
export interface SearchEntry {
  /** 稳定 id（原版：`page:<id>` 或 `l3` 条目的 `id`）。 */
  id: string
  /** `page` = 导航页；`setting` = 单个设置项。 */
  kind: 'page' | 'setting'
  /** 显示的主标题（原版 `c5(i,e)` 的译文）。 */
  label: string
  /** 所属页名；`page` 类条目为 undefined（原版同样不设）。 */
  pageLabel?: string
  /** 跳转目标 hash（原版 `routeHash`）。 */
  routeHash: string
  /** 点击后要滚动到的元素（本项目扩展：原版靠 React 重挂载，我们需显式定位）。 */
  target?: HTMLElement
}

/**
 * 归一化匹配串。
 * 原版 `fL` @4547012：`e.normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]+/gu,"")`
 *
 * ⚠️ 去空白/标点/符号 ⇒ 「翻译 服务」「翻译-服务」都命中「翻译服务」。
 * 这是原版实际行为，不是我们加的宽松匹配。
 */
export function normalizeQuery(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '')
}

/**
 * 单条打分。原版 `$xt(e,t)` @4547834，**顺序与权重逐字照抄**：
 *
 * ```js
 * function $xt(e,t){
 *   let n=fL(e.label), r=fL(e.pageLabel), i=fL(e.id);
 *   return e.kind==="page"&&n===t ? 0
 *        : e.kind==="setting"&&r===t ? 5
 *        : n===t ? 10
 *        : n.startsWith(t) ? 20
 *        : n.includes(t) ? 30
 *        : r.startsWith(t) ? 40
 *        : r.includes(t) ? 50
 *        : i.includes(t) ? 60
 *        : null
 * }
 * ```
 *
 * @returns rank（越小越靠前），或 `null`（不匹配）。
 */
export function rankEntry(entry: SearchEntry, needle: string): number | null {
  const label = normalizeQuery(entry.label)
  const pageLabel = normalizeQuery(entry.pageLabel ?? '')
  const id = normalizeQuery(entry.id)
  if (entry.kind === 'page' && label === needle) return 0
  if (entry.kind === 'setting' && pageLabel === needle) return 5
  if (label === needle) return 10
  if (label.startsWith(needle)) return 20
  if (label.includes(needle)) return 30
  if (pageLabel.startsWith(needle)) return 40
  if (pageLabel.includes(needle)) return 50
  if (id.includes(needle)) return 60
  return null
}

/**
 * 搜索并排序。原版 `NPe(e,t,n=20)` @4548062：
 *
 * ```js
 * function NPe(e,t,n=20){
 *   let r=fL(t);
 *   return r ? e.map((i,o)=>({entry:i,index:o,rank:$xt(i,r)}))
 *              .filter(i=>i.rank!==null)
 *              .sort((i,o)=>i.rank-o.rank||i.index-o.index)
 *              .slice(0,n).map(i=>i.entry)
 *            : []
 * }
 * ```
 *
 * ⚠️ 空查询返回**空数组**（不是全部）——原版 `r ? ... : []`。
 * ⚠️ 上限 20 条（原版默认参数 `n=20`）。
 * ⚠️ 同 rank 时按索引顺序稳定排序（`i.index-o.index`）。
 */
export function searchEntries(
  entries: readonly SearchEntry[],
  query: string,
  limit = 20,
): SearchEntry[] {
  const needle = normalizeQuery(query)
  if (!needle) return []
  return entries
    .map((entry, index) => ({ entry, index, rank: rankEntry(entry, needle) }))
    .filter(
      (item): item is { entry: SearchEntry; index: number; rank: number } => item.rank !== null,
    )
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .slice(0, limit)
    .map((item) => item.entry)
}
