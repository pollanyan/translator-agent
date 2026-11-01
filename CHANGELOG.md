# CHANGELOG

本项目的版本号从 `0.0.1` 起**只递增修订号**（SPEC §5.1）——
每一轮复刻/修复对应一个 patch 版本。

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
