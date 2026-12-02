/**
 * 证据坐标说明：文件内 `recovery-v1.34.4-*` 指针是**历史基线坐标**；该取证目录
 * 已归档到 `~/translator-agent-recovery-archive/`。v1.35.4 的模块名与行号
 * 已全部漂移、无法直接对应，保留原坐标只为可追溯，勿据此在 v1.35.4 里找代码。
 * **自有节点**标记（等价原版的 `immersive` 属性）。
 *
 * 原版证据：`recovery-v1.34.4-unpack/wakaru-unpack/content_main-entry-auto/entry.js`
 *
 * - 打标记（长段落自动换行，`Ice()` @17097-17125）：
 *   ```js
 *   e.immersive = true;                              // 被切开的原文本节点
 *   let u = document.createElement("br");
 *   u.immersive = true;                              // 插入的 <br>
 *   u.setAttribute(DATA_LONG_BREAK_BR, "1");
 *   let c = document.createTextNode(i[l]);
 *   c.immersive = true;                              // 新插入的文本节点
 *   ```
 *   `Mce()` @17128-17149 插入的 `<hr>` 同样 `i.immersive = true`。
 *
 * - 判定（`X9()` @25871-25905）：
 *   ```js
 *   if (e.nodeType === Node.ELEMENT_NODE) { ... }
 *   else if (e.nodeType === Node.TEXT_NODE) { if (e.immersive) return true; }
 *   // 再沿父链最多 20 层
 *   ```
 *   ⇒ **文本节点自身**也可能是自有节点（长换行正是这种情形）。
 *
 * ⚠️ 本项目用 `WeakSet` 表达同一语义（不写进 DOM 属性 ⇒ 页面脚本看不到、
 * 也不会被 `stripDisallowedAttributes()` 剥掉时误伤）。
 */

/** 自有节点集合。 */
const ownNodes = new WeakSet<Node>()

/** 把节点标为「自有」（我们自己插进去的）。 */
export function markOwnNode(node: Node): void {
  ownNodes.add(node)
}

/** 判断节点自身是否被标为「自有」。 */
export function isOwnNode(node: Node | null | undefined): boolean {
  return !!node && ownNodes.has(node)
}
