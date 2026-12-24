# More 抽屉 4 开关复刻方案（B3/B4/B5/B6）

> 创建：2026-11-16 · 状态：✅ **已实现并通过门禁**（2026-11-16 · ALIGNMENT F-055）
> 落地条目：B3/B4/B5/B6 全部落地，`verify:parity` B 类 27 → 25。
> 用户定夺（2026-11-16）：
> - 划词/悬停翻译 ⇒ **暂不实现，保留按钮标注「开发中」**（本方案不覆盖）；
> - More 抽屉 4 开关 ⇒ **B3/B4/B5/B6 全做**。
>
> 方法论：先读规格 + 走读原版源码取证 → 出「依据 + 复刻清单 + 取舍」→
> 照抄原版链路；测试只用于验证，绝不反推设计。
> 上位取证：`docs/process/SECOND-PRIORITY-REPLICA-PLAN.md` §2-B。

## 0. 一句话

本项目 popup 的 More 抽屉有 4 个开关，但键名是**本项目自造**
（`forceAll` / `navTranslate` / `cacheTranslate` / `editTranslation`），
且在 `src/` 里**只存不用** —— 按复刻铁律属于**复刻缺陷**。
本方案把它们逐项接到原版对应的真实配置键与运行时逻辑：
`translationArea` / `preTranslateLimiter` / `cache` / `enableEditTranslation`。

## 1. 依据（原版逐项取证）

### B3 `forceTranslateAll` → `translationArea`

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | 开关读 `config.translationArea === "body"`；写入 `translationArea: he ? "body" : "main"` | `popup.js:93736-93751` |
| 2 | 开启时发 `translateTheWholePage`，关闭时发 `translateTheMainPage` | 同上 |
| 3 | `translationArea === "body"` ⇒ 清空 `selectors` / `excludeSelectors` / `excludeSelectorsRegexes`；`"main"` 保留并套 `preTranslateLimiter` | `entry.js:19090-19106`、`24756` |
| 4 | 本项目 `translationArea` **已有完整运行时**（`resolveScanRoot()` / `buildScanOptions()` / `translate:start` 带 area） | `src/content/index.ts` |

### B4 `enableNavTranslate` → `preTranslateLimiter["side.enableTranslate"]`

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | 开关读 `config.generalRule.preTranslateLimiter?.["side.enableTranslate"] ?? false` | `popup.js:93767` |
| 2 | 写入 `generalRule` 的 `{"preTranslateLimiter.add": {"side.enableTranslate": he}}`；100 ms 后发 `translatePage` 重翻 | `popup.js:93769-93780` |
| 3 | `preTranslateLimiter` 是**键表**：`keys` 列出 key（如 `side`/`header`），每个 key 有 `[key].enableTranslate`（bool）与 `[key].selectors`（选择器数组） | `entry.js:19095-19106` |
| 4 | 消费逻辑（仅 `"main"` 口径）：`enableTranslate=true` ⇒ 把该 key 的 `selectors` **并入**翻译范围；`false` ⇒ 把这些选择器**推入排除**、从翻译范围移除 | `entry.js:19095-19106` |
| 5 | 出厂 `generalRule.preTranslateLimiter` 不存在；站点规则用 `preTranslateLimiter.add` 追加（如 `graphpad` / `wistia` / `vercel` / `radix-ui` 等） | `original-default-config.json` |

### B5 `localCache` → `config.cache` + `cacheMaxAgeDay`

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | 开关读 `config.cache`，写 `{cache: bool}`（**布尔，直接是 config 顶层**） | `popup.js:93786-93796` |
| 2 | `state.cache === false && config.beta` ⇒ `M=true` ⇒ 给每个句子设 `refresh=true`（**强制不读缓存**），且是 debug/beta 分支 | `background/entry.js:45182`、`45213-45217` |
| 3 | `state.cache` 为真 ⇒ 译文**写缓存**（`k9()` 内存 Map + `AP()` 持久化）、**读缓存**（`DP()` 查询、`h7()` 门控） | `background/entry.js:45365`、`45663-45685`、`46201-46217` |
| 4 | 内存缓存 `Hf`：上限 **500 条**（`C$=500`），FIFO 淘汰；key = `E9(text, from, to, service)`（长文本首尾截断 + 长度） | `background/entry.js:42735-42748` |
| 5 | 持久化缓存带 `maxAgeDay = config.cacheMaxAgeDay`（出厂值见 schema）；查询有 200 ms 超时（`q0(...,200)`） | `background/entry.js:46165-46172`、`2036` |
| 6 | `h7(cache, articleTerminologySession)` = `cache && (!session || !session.isTerminologyEnabled)` ⇒ 术语会话开启时**禁用读缓存** | `background/entry.js:7195-7197` |

### B6 `tempEditTranslation` → `config.enableEditTranslation`

| # | 原版事实 | 出处 |
|---|---|---|
| 1 | 开关发消息 `toggleEnableEditTranslation`，带布尔值 | `popup.js:93681` |
| 2 | content 的 `a9e(e)`：把 `config.enableEditTranslation` 存进内存（`He.memory.set`），更新 `ctx.config`；遍历 `[data-imt-p]` 元素，`true` ⇒ `setAttribute("contenteditable","true")`，否则 `removeAttribute` | `entry.js:110735-110753` |
| 3 | 渲染时：若 `i.config.enableEditTranslation` ⇒ 给译文容器 `commonAncestorContainer` 设 `contenteditable="true"` | `entry.js:23988-23991` |
| 4 | 另有消息 `getEnableEditTranslationState` 读回状态 | `entry.js:26406-26407` |

## 2. 复刻清单（逐项照抄，不掺自造设计）

- [ ] **B3**：popup 开关改为读写 `translationArea`；去掉 `forceAll` 自造键。
- [ ] **B4**：schema 声明 `preTranslateLimiter`（松散对象）+ `CONSUMED_RULE_FIELDS` 补入；
      `buildScanOptions()` 按第 4 条的键表语义处理 `"main"` 口径；
      popup 开关改读写 `preTranslateLimiter.add["side.enableTranslate"]`。
- [ ] **B5**：schema 已有 `cache` / `cacheMaxAgeDay`（先核对）；
      background 实现翻译缓存（内存 Map 500 条 + 持久化 TTL + 读门控）；
      popup 开关改读写 `cache`。
- [ ] **B6**：新增消息 `toggleEnableEditTranslation` / `getEnableEditTranslationState`；
      content 实现 `contenteditable` 的开关与渲染期设置；
      popup 开关改读写 `enableEditTranslation`。
- [ ] 4 个开关在 popup 里的**读回**（初始化 checked）统一改用原版键。
- [ ] **不改**归一化 / 比较器 / 阈值 / 采集器（F-029 红线）。

## 3. 取舍说明

1. **划词/悬停不实现**（用户定夺）：保留按钮 + 「开发中」标注，不动。
2. **B3 零风险**：runtime 已存在，只改 popup 键名与读回。
3. **B4 中等风险**：会改 `"main"` 口径的扫描范围 ⇒
   对比采集是 `body` 口径（`translateTheWholePage`）⇒
   **`preTranslateLimiter` 分支在采集里不生效** ⇒ 快照矩阵不受影响 ✔。
4. **B5 风险最高**：新增缓存会改变「重复翻译」的行为。
   ⚠️ **采集隔离**：采集器 `FORCE=1` 对应原版 `refresh=true`（强制不读缓存）
   ⇒ 本项目必须在 `FORCE=1` 时**绕过缓存**，否则会读到上一轮的旧译文
   ⇒ 采集数据污染。实现时须接 `refresh` / `forceRefresh` 信号。
5. **B6 低风险**：只改 DOM 属性（`contenteditable`），不改译文文本
   ⇒ 快照矩阵的五维不受影响。

## 4. 验收口径

- 分母 = 本文 §1 的全部事实 + §2 的复刻清单，每项标注落地状态。
- 必跑：`npm run check`、lint / format / typecheck、`npm run build`、
  `npm run test:ui`（popup 4 开关）、`npm run test:e2e`。
- UI 改动额外按 `DESIGN §16.4` 逐块对照（popup 结构不动，只改开关绑定）。
- ⚠️ `FORCE=1` 采集必须绕过缓存（B5 的硬约束）。

## 5. 实施记录（2026-11-16 · ALIGNMENT F-055）

| 项 | 状态 | 落地位置 |
|---|---|---|
| B3 `forceAll` → `translationArea` | ✅ | `src/ui/popup/index.ts`（开关读回 / patch） |
| B4 `preTranslateLimiter` | ✅ | `src/content/pre-translate-limiter.ts`（纯函数）+ `buildScanOptions()` + schema + 规则白名单 |
| B5 `cache` + `cacheMaxAgeDay` | ✅ | `src/background/translation-cache.ts`（内存 500 条 FIFO）+ `translate:with-service` 查/写缓存 |
| B6 `enableEditTranslation` | ✅ | 消息协议 `edit:toggle` + background 转发 + content `contenteditable` 同步/渲染/还原 |
| 划词/悬停 | ⛔ 不实现（用户定夺） | 保留按钮 + 「开发中」标注 |

### 验证

- `npm run check` **1501/1501**（新增 13 条单测）；
- `verify:parity` **B 类 27 → 25**（真缺口 16 → 13），零新增；
- `npm run build` / `test:ui`（16+12）/ `test:e2e`（30/30）全绿。

### 已知差异

- **B5 只做内存缓存层**（同会话真实生效、不跨浏览器重启）——
  保证 `FORCE=1` 重采每组合起新浏览器时**无缓存污染**（F-038/F-039、F-029）；
  持久化 IndexedDB 层登记为已知差异。
- **`FORCE=1` 采集不受缓存影响**：采集器每组合起全新浏览器实例，
  内存缓存随 Service Worker 生命周期结束 ⇒ 天然隔离。
