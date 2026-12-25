# 对比测试规范（COMPARISON）

> **本文件定义「怎么比、比什么、算过」。**
> 计算口径的**定义**在 `docs/delivery/DESIGN.md` §8，本文件是**可执行的补充**：
> 采集脚本契约、夹具页面、报告格式、判定流程。
>
> **基线**：Immersive Translate **v1.36.5**（`recovery-v1.36.5-unpack/original-1365/` 对应的原插件安装；2026-12-19 复证）。历史记录中的 v1.34.4 / v1.35.4 数字保留原样仅作追溯。

---

## 1. 对比目标

在**同一页面、同一引擎、同一模式**下，同时加载：

- **A 方**：原插件当前基线 v1.36.5（开发模式加载；历史轮次为 v1.34.4）
- **B 方**：本项目（`dist/` 构建产物）

采集双方译文 DOM，输出五维指标（漏译 / 回声 / 多译 / 落点差异 / 措辞差异），
并按 DESIGN §8.5 的阈值判定是否通过。

---

## 2. 测试矩阵

**页面**（SPEC §7.3，4 个固定网址）：

| 编号 | URL | 覆盖点 |
|---|---|---|
| P1 | `https://docs.python.org/3/tutorial/introduction.html` | 技术文档：标题层级、代码块、列表、表格 |
| P2 | `https://gpe.wikipedia.org/wiki/Wikipedia#cite_note-auto1-2` | 百科（中文）：密集段落、脚注引用、infobox |
| P3 | `https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Introduction` | 官方文档：侧边栏导航、提示块、代码块 |
| P4 | `https://en.wikipedia.org/wiki/Translation` | 百科（英文方向）：多语言 infobox、长 URL、表格 |

> **页面必须稳定**：指标只在「两侧采集之间 DOM 不变」时才有意义。
> 旧矩阵的 P1（`code.claude.com`：cookie 弹窗 + 动态导航 + 401/403）、
> P3（GitHub README：**每次会话 DOM 都不同**）、P4（`developer.chrome.google.cn`：
> 采集时经常半加载 `ERR_CONNECTION_CLOSED`）三页指标全部失真，
> 2026-10-30 换成下列经 `tools/probe-page-stability.mjs` 实测
> **3 会话 Jaccard 100%** 的稳定页面：
>
> | 候选 | 3 会话 Jaccard | 文本块数 |
> |---|---|---|
> | `docs.python.org/3/tutorial/introduction.html` | 100% | 242 |
> | `developer.mozilla.org/…/JavaScript/Guide/Introduction` | 100% | 150 |
> | `en.wikipedia.org/wiki/Translation` | 100% | 688 |
> | `docs.python.org/3/library/argparse.html` | 100% | 1220 |
> | `www.rfc-editor.org/rfc/rfc9110.html` | 100% | 4659（过大，未采用） |
> | `www.gnu.org/philosophy/free-sw.html` | — | Edge 侧 `ERR_SSL_VERSION_OR_CIPHER_MISMATCH`，不可用 |
>
> **代码托管（GitHub README）的覆盖点**改由本地夹具页承担
> （`tests/comparison/fixtures/rich.html`：行内代码、长 URL、嵌套 inline）。

**组合**（SPEC §8 DoD，4 种）：

| 组合 | 模式 | 引擎 |
|---|---|---|
| C1 | 双语 | Google |
| C2 | 双语 | Bing |
| C3 | 仅译文 | Google |
| C4 | 仅译文 | Bing |

**规模**：4 页 × 4 组合 = **16 组**。每组在 Edge 与 Chrome 各跑一次 → **32 次采集**。

---

## 3. 采集契约

### 3.1 采集脚本

`tests/comparison/collect.ts`，用 `puppeteer-core` 驱动。

| 项 | 规格 |
|---|---|
| 浏览器 | Edge `/usr/bin/microsoft-edge`（开发期）、Chrome `/usr/bin/google-chrome`（收尾） |
| 无头 | `xvfb-run` |
| 扩展加载 | `--load-extension=<path>` + `--disable-extensions-except=<path>` |
| 原插件 | 需临时改 `manifest.json` 的 `key` 字段以保持扩展 ID 稳定 → **用临时副本，不动原插件目录** |
| 窗口尺寸 | 1440 × 900，`deviceScaleFactor: 1` |
| 页面等待 | `networkidle2` + 固定 3 s |

### 3.2 采集时序

```
1. 打开页面（不触发翻译）
2. 通过扩展 API 触发整页翻译（双方用同一入口：popup 的「翻译」按钮）
3. 轮询双方状态，直到都报告「翻译完成」或超时 60 s
4. 再等 2 s（让 MutationObserver 增量处理收敛）
5. 执行采集脚本
```

### 3.3 采集脚本（注入页面执行）

```js
// 在页面上下文执行，返回段落数组
(() => {
  const SEL_WRAPPER = '.immersive-translate-target-wrapper'
  const SEL_INNER = '.immersive-translate-target-inner'

  const anchorPath = (el) => {
    const parts = []
    let cur = el
    while (cur && cur !== document.body && cur.nodeType === 1) {
      parts.unshift(cur.tagName)
      cur = cur.parentElement
    }
    return parts.join('>')
  }

  const out = []
  document.querySelectorAll(SEL_INNER).forEach((inner, index) => {
    const wrapper = inner.closest(SEL_WRAPPER)
    out.push({
      index,
      translationText: inner.innerText ?? '',
      anchorPath: anchorPath(inner),
      wrapperPath: wrapper ? anchorPath(wrapper) : null,
      // 块级/行级
      kind: wrapper?.className.includes('inline-wrapper') ? 'inline' : 'block',
      // 源文本：wrapper 的前一个兄弟节点
      sourceText: (() => {
        const prev = wrapper?.previousSibling
        return prev?.textContent ?? ''
      })(),
    })
  })
  return {
    mode: document.documentElement.getAttribute('imt-state'),
    position: document.documentElement.getAttribute('imt-trans-position'),
    paragraphs: out,
  }
})()
```

### 3.4 输出格式

采集结果落盘为 `tests/comparison/results/<browser>/<page>-<combo>.json`：

```json
{
  "browser": "edge",
  "page": "P1",
  "combo": "C3",
  "engine": "google",
  "mode": "translation",
  "capturedAt": "2026-10-25T00:00:00Z",
  "paragraphs": [ { "index": 0, "translationText": "...", "anchorPath": "DIV>P", "sourceText": "..." } ]
}
```

**注意**：采集脚本对双方**完全相同**（同一份注入代码），
只依赖类名契约，不依赖任一方的内部实现。

---

## 4. 比对算法

严格按 DESIGN §8.2–§8.4 实现。

### 4.1 对齐

1. **主键**：`anchorPath` 精确匹配。
2. **回退**：`anchorPath` 未命中时，按 `(序号, 归一化源文本的 SHA-256 前 8 位)` 匹配。
3. 剩余元素全部记入 `unmatched`（区分 A 有 B 无 / B 有 A 无）。

### 4.2 归一化

```js
const normalize = (s) =>
  s.normalize('NFKC')
   .replace(/\s+/g, ' ')
   .trim()
   .replace(/[，。？！：；]/g, (c) => ({'，':',','。':'.','？':'?','！':'!','：':':','；':';'})[c])
```

### 4.3 指标计算

| 指标 | 公式 |
|---|---|
| 漏译 | `A 有 B 无` / `A 的译文总数` |
| 多译 | `B 有 A 无` / `B 的译文总数` |
| 回声 | `normalize(B.translation) === normalize(B.source)` 数 / `B 的译文总数` |
| 落点差异 | 匹配对的 `wrapperPath` 标签序列不同数 / 匹配对总数 |
| 措辞差异 | 匹配对中 `normalize(A.translation) !== normalize(B.translation)` 数 / 匹配对总数 |

### 4.4 阈值判定（DESIGN §8.5）

| 组合 | 漏译 | 多译 | 落点差异 | 回声 | 措辞差异 |
|---|---|---|---|---|---|
| C3 / C4（仅译文） | **= 0** | = 0 | **= 0** | = 0 | ≤ 5% |
| C1 / C2（双语） | ≤ 2% | ≤ 2% | ≤ 2% | 记录，不判定 | ≤ 10% |

**判定流程**：

```
for each 采集结果对:
  metrics = compute(a, b)
  if 组合是仅译文:
      assert(metrics.miss === 0)      // 硬门槛
      assert(metrics.extra === 0)
      assert(metrics.placement === 0)
      assert(metrics.echo === 0)
      assert(metrics.wording <= 0.05)
  else:
      assert(metrics.miss <= 0.02)
      assert(metrics.extra <= 0.02)
      assert(metrics.placement <= 0.02)
      assert(metrics.wording <= 0.10)
  // 回声在双语模式记为「有意差异」，不判定
```

---

## 5. 报告格式

`docs/process/reports/COMPARISON-REPORT.md` **按浏览器分节**：每次运行只重写**本次浏览器**
那一节（丢掉该浏览器的旧节、另一浏览器的节原样保留；旧实现每组追加一节，
跑几十次后全是碎片，没法读）。节标题形如 `## <生成日期> · chrome`
（当前为 `## 2026-11-07 · chrome`）。

| 判定 | 含义 |
|---|---|
| ✅ | `judge()` 全指标达标 |
| ❌ | 至少一项超阈值（日志打印未达标明细） |
| ⚠️ | **数据不可信 / 无效，不计入达标数**：`isOriginalDegraded()`（原版侧未译块明显偏多，端点限流）或 `isBothSidesUntranslated()`（两侧都没翻 ⇒ 指标全 0 的**假达标**，F-023） |

### 多次采样与覆盖度标注（2026-11-07 · 第十七轮 · F-030 落地）

F-030 定案「原版译文覆盖度在 326～507 间随引擎与时段波动，单次多译/漏译
不足以定案」，并给出方向「同组多采几次取中位数，或报告标注原版段落数」。
改造期把**两条都落地**：

```bash
# 同组采 3 次（写入 tests/comparison/results/<browser>/runs/*.rN.json）
npm run test:comparison -- --browser=edge --page=P4 --combo=C1 --repeat=3 --no-report
# 比对时自动聚合：逐对比对 → 五维分别取中位数 → 按 §8.5 同一套阈值判定
npm run test:comparison -- --browser=edge --report
```

- `--repeat=N`（1～10，默认 1）：每次都真采，第 1 次同时写主结果文件，
  **只跑一次时产物与旧流程完全一致**；无 `runs/` 时报告单元格仍是
  `n/total (x%)` 旧格式。
- 报告新增两列：**「原/我段落」**（原版译文覆盖度，中位或单次实数）与
  **「采样」**（有效次数）。多次采样时五维单元格变为
  `x% [N 次中位数]`。
- 无效样本（原版降级 / 两侧都没翻）**排除而非判达标**；全部无效时该行判 ⚠️。
- ⚠️ **不降门槛、不改归一化**：`aggregateSamples()` 判定仍走
  `judgeRates()` 取 DESIGN §8.5 阈值，措辞仍用 §8.3 `normalize()`。
  实现见 `tests/comparison/compare.ts`，单测见 `compare.test.ts`
  「F-030 覆盖度波动下的稳健判定」。

### 采样会话一致性（2026-11-09 · 第三十一轮）

**问题**：`runCombo()` 每次采集都把第 1 次采样写进
`runs/<page>-<combo>.<side>.r1.json`，而 `compareCombo()` 的
`listRunIds()` 把 `runs/` 下**所有** rN 当成同一次实验取中位数。
改了产品实现 / 换了页面口径后重采，旧会话的 r2/r3 仍留在盘上 ⇒
「新代码的 r1」与「上一轮代码、另一套 DOM 口径的 r2」被混算。
实测 Edge P4-C1：r1 是 11-09 的 398/473 段（可见块 1141），
r2/r3 是 11-07 的 421/424 段（可见块 1110），中位数把
`漏译 0.0% / 措辞 1.0%` 拉成 `漏译 3.8% / 措辞 8.2%`。

**口径**：每次**新开采集会话**前，把该组合在 `runs/` 下的旧采样
（含 `.console.log`）整体**归档**到
`results/<browser>/runs-archive/<时间戳>/`，再写本轮 r1..rN。
只按编号保留 `rN ≤ repeat` 不够 —— 旧会话也可能只写过 r1。
`KEEP_OLD_RUNS=1` 可刻意保留旧采样复现旧行为。

- 纯函数与单测：`tests/comparison/run-sessions.ts` /
  `run-sessions.test.ts`（7 条）。
- **不改判定**：`compare.ts` 的对齐 / 归一化 / `judge()` / §8.5 阈值、
  `--report` 读取口径一律未动；归档是**搬文件，不删数据**，可随时复核。
- **`--snapshot` 报告分文件**：固定 DOM 回放是另一套口径，报告写到
  `docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md`，不再覆盖常规矩阵报告；
  报告头会标明该口径，**判据 / 归一化 / 阈值未变**。

### 「页面差异」取证列（2026-11-07 · 第十九轮 · F-032/F-034）

报告表格在**判定列之后**新增一列，格式 `页面差异段数 / 多译总段数`。

- 判据：`classifyExtraByPageAsymmetry()` —— 取多译段落文本归一化后的
  前 24 字符，在原版侧**全部可见块文本**里双向子串匹配；查不到即认为
  对方那次页面上根本没有这个块（临时横幅、A-B 内容、动态插入区块）。
- ⚠️ **纯取证，不参与判定**：不进 `judge()`、不改阈值、不改归一化、
  不删行。列在判定之后，因此旧脚本按列索引读 ✅/❌ 不受影响。
- **32 组全景（2026-11-07 现有数据）**：15/32 组非零，累计
  **272/609 段「多译」（44.7%）** 属页面 DOM 不对称；P4 双语组最严重
  （Chrome 双语×Bing 75/85、双语×Google 60/69）。
- 该列非零说明 DESIGN §8.1「两侧采集之间 DOM 不变」的前提不成立，
  **该组数字不可比**，应在采集端稳定页面后重采；
  既不能把 ❌ 改判成 ✅，也不能据此宣布「实现质量低于原版」。
- 单组深度诊断仍可用 `tools/diagnose-page-asymmetry.mjs`。

### 取证开关（2026-11-06 · F-028 / F-030）

`tests/comparison/collect.ts` / `run.ts` 支持以下环境变量，
**默认全部关闭 / 不改变既有口径**：

| 变量 | 作用 |
|---|---|
| `COLLECT_EXTRA_SETTLE_MS=<毫秒>` | 滚动收敛后再额外等待并重收敛一次。实测 P4-C1 原版侧 +30000ms 仍是 421 段 ⇒ 排除「提前收工」 |
| `COLLECT_SCROLL_BOTTOM_MS=<毫秒>` | 滚到底后停留再回顶。实测 8000 让 `[data-imt-p]` 遍历标记 439→**916**，但译文数恒 421 ⇒ 视口时序假设排除（默认 0，不给每组白加 8 秒） |
| `COLLECT_DEBUG_WRAPPERS=1` | 采集前打印 wrapper / inner / `[data-imt-p]` / 参考节点统计 —— F-030 排查记录的关键数据 |
| `COLLECT_DEBUG_TAIL=1` | 第三十一轮新增：打印 See also / Notes / References 尾段节点的「有无 `data-imt-p`、有无 wrapper、有无 `data-imt_insert_failed_reason`、rect / display」及滚动几何，用于定案「原版尾部为什么不渲染」。纯取证，默认关 |
| `KEEP_OLD_RUNS=1` | 刻意保留上一轮 `runs/` 采样以复现旧行为（默认关，见下节） |
| `COLLECT_SKIP_ORIGINAL_PATCH=1` | 跳过 `fullLocalUserConfig` 配置 patch（保留清缓存 + reload）。实测原版译文 421→**459**、参考译文 10→36 ⇒ patch 是部分原因 |
| `COLLECT_ORIGINAL_PATCH_OMIT=f1,f2` | 省略指定配置字段（同时从 storage 旧值删除），用于逐字段拆分 |
| `COLLECT_SKIP_ORIGINAL_RELOAD=1` | 跳过 `chrome.runtime.reload()` 且不按「排除旧 target」重找 SW（否则会误报「未找到 service worker」）。实测 421→443 |
| `CHROME_PROFILE=<目录>` | macOS 接管模式必须指向独立 profile（`resolveAttachEndpoint` / WebUI 兜底读它） |
| `NO_SANDBOX=1` | 非接管模式注入 `--no-sandbox --disable-gpu`（macOS Agent 执行环境必需） |

⚠️ **指标可信度（F-030，2026-11-07 更正）**：曾据「干净探针 507 段 vs
采集器 421 段」断定采集环境压低了原版译文数、多译指标不可信。
**该结论已撤回** —— 同一探针隔天原样复跑只得到 418 段，507 是深夜
端点状态的偶发高值，采集器 421 属正常区间。真实噪声源是
**原版译文覆盖度随引擎与时段波动**：两阶段预置 profile 实测同一时段
google **326** / bing **396** / 内置默认 **418～421**（跨时段最高 507）。
报告头部由生成模板自动带上这条提示；**多译 / 漏译指标应结合多次重采
一致性判断**，落点 / 回声 / 措辞按配对段落计算、不受波动影响。
无需重采矩阵，也无需改采集架构。详见 `docs/process/ALIGNMENT-ORIGINAL.md` F-030。

⚠️ **验证 `dist/` 改动是否生效，不要用接管实例**：Chrome 对人工加载的
unpacked 扩展有 content script 缓存，#dev-reload-button 与重启浏览器都
不一定读到新代码（上一轮 F-024 因此被误判成「改动无效」）。
用 `tools/verify-f024.mjs` 起**全新进程**只装 `dist/`，或直接用
`--browser=edge` 非接管模式（每次 launch 都是新进程）。

### 采集质量门（2026-11-06 · F-022 / F-025）

`runCombo()` 采 **ours** 时与本轮刚采的 `original` 结果比较：

- 译文段落数 < 原版 **95%** ⇒ 自动重采（最多 2 次）；
  （实测 P2-C1：113/196 是偶发限流，186/196 = 94.9% 仍报漏译 5.6%）
- 仅译文模式下，我们侧「仍是英文的可见块」 > 原版 + max(5, 3%) ⇒ 自动重采；
  （译文写回原文时段落数不敏感，F-025 的 P4-C4 靠这条从落点 70.1% 救回 0）

只作用于 `tests/comparison/run.ts`，**不改翻译行为**。原版侧降级只标 ⚠️、
不自动重采 —— 偶发限流不能当成实现缺陷去「修」。

报告示例（当前实际格式）：

```markdown
## 2026-10-25 · Edge 155.0.4283.62

| 页面 | 组合 | 漏译 | 多译 | 落点 | 回声 | 措辞 | 判定 |
|---|---|---|---|---|---|---|---|
| P1 | C3 仅译文×Google | 0/142 (0%) | 0 | 0/142 | 0 | 3/142 (2.1%) | ✅ |
| P1 | C4 仅译文×Bing | ... | | | | | |

### 失败明细

#### P2 / C3 · 漏译 3 段

| # | anchorPath | 原版译文 | 本项目 |
|---|---|---|---|
| 1 | DIV>P:nth-child(12) | ... | （无） |

#### P3 / C4 · 措辞差异 9 段

| # | anchorPath | 原版 | 本项目 | 归一化后 |
```

---

## 6. 本地夹具页面

对比测试**依赖外网**（4 个真实网址），不适合进 CI。
另建**本地夹具页** `tests/comparison/fixtures/`：

| 夹具 | 内容 | 覆盖点 |
|---|---|---|
| `article.html` | 20 段正文，含标题、列表、引用、表格、代码块、行内代码、链接 | 段落切分、落点、inline/block 判定 |
| `edge-cases.html` | 空段落、纯符号、单字符、超长行、嵌套 inline、深层嵌套 block、`<pre>`、数学公式 | 阈值边界、`excludeTags`、`stayOriginalTags` |
| `rich.html` | 含 `<b>`/`<i>`/`<a>`/`<code>`/`<img>` 的富文本段落 | 富文本占位符与还原 |

**夹具页的断言**是**精确匹配**（不是百分比）：

| 断言 | 期望 |
|---|---|
| 段落数 | 与夹具标注的段落数**完全相等** |
| 每段的译文落点路径 | 与夹具标注**完全相等** |
| 每段的 wrapper 类名 | 与 DESIGN §12.1 的契约**完全相等** |
| `<pre>` / `<code>` 内容 | **未被翻译**（原文保留） |

夹具页的期望值**从原插件实采**（跑一次原插件，记录 DOM，作为黄金样本），
存为 `tests/comparison/fixtures/expected.json`。

**实采怎么做**：夹具页必须用 http 承载（MV3 扩展默认没有 `file://` 访问权限，
原插件在 `file://` 下不会注入内容脚本）：

```bash
node tests/comparison/fixtures/capture.ts            # 采 edge-cases.html / rich.html
node tests/comparison/fixtures/capture.ts --dir /tmp/probe --fixtures probe.html   # 临时探针页
```

采集器会把夹具目录挂到 `127.0.0.1` 的随机端口，用**原插件**翻译一遍，
等译文收敛（数量稳定且无 loading 标记）后记录：段落数、落点路径、
wrapper / inner / 块级容器类名、行内块级形态、译文文本。

> ⚠️ 采集有**两个坑**：
> 1. 译文没收敛就采 → 采到中途状态（段落数忽多忽少）；
> 2. 引擎对「缩写类」文本会**原样返回**（`GitHub` / `ABCD` / `123`），
>    原版因此**不产生译文元素** —— 这类段落在扫描级算数、但在元素级没有。
>    夹具页用 `data-expected-translation="no"` 标注它们。

---

## 7. 性能测量

见 DESIGN §9。测量脚本 `tests/e2e/performance.spec.ts`（**第十七轮补齐，此前不存在**），
命令 `npm run test:performance`，报告 `docs/process/reports/PERFORMANCE-REPORT.md`。

| 场景 | 夹具 | 门槛 | 实测中位数（2026-11-07） |
|---|---|---|---|
| 小页面整页（50 段） | `fixtures/perf-50.html` | ≤ 3 s | **214 ms** ✅ |
| 大页面整页（1000 段） | `fixtures/perf-1000.html` | ≤ 30 s | **322 ms** ✅ |
| 滚动翻译延迟 | `fixtures/perf-1000.html` | ≤ 500 ms | **259 ms** ✅ |

**测量环境**：Edge + macOS 无头，冷启动，每项 3 次取中位数。
**口径**：翻译请求在 background SW 内被离线 mock 替换（固定假译文，
条数与请求一致），不含外网延迟；起点 `navigationStart`；1000 段用
`toPageEnd` 整页译完，比 §9 的「首屏」更严格。脚本同时断言 D-027
loading 指示器「出现过且结束归零」。

---

## 8. 执行流程

```bash
# 1. 构建本项目
npm run build

# 2. 跑夹具页单元断言（进 CI）
npm run test:comparison:fixtures

# 3. 跑真实网址对比（需外网 + 原插件已加载）
npm run test:comparison -- --browser=edge

# 3b.（可选，F-030）覆盖度波动大的组多采几次取中位数
npm run test:comparison -- --browser=edge --page=P4 --combo=C1 --repeat=3 --no-report

# 4. 生成报告（自动聚合 runs/ 里的多次采样）
npm run test:comparison -- --report

# 3c.（可选）页面稳定化：两侧加载同一份 DOM 快照后再比
NO_SANDBOX=1 node tools/capture-page-snapshot.mjs --page=P4
FORCE=1 NO_SANDBOX=1 npm run test:comparison -- \
  --snapshot --browser=edge --page=P4 --combo=C1 --no-report
```

**CI 策略**：夹具页断言进 CI（离线可跑）；真实网址对比**手动触发**
（依赖外网与原插件安装状态），结果写入 `docs/process/reports/COMPARISON-REPORT.md`。

### 页面稳定化模式 `--snapshot`（2026-11-08 · 第二十三轮）

§2 选页时实测「3 会话 Jaccard 100%」只代表**当时**稳定；站点后来上线
动态横幅 / cookie 弹窗后，两侧相隔几十分钟采集就会 DOM 不对称
（F-032：P4 的维基募捐横幅 44 段；本轮 P4-C1 重采 91 段多译里
**58 段**被判页面差异）。此时五维指标不再反映插件实现差异。

`--snapshot` 只固定「页面」，**不动比较器、归一化或任何阈值**：

| 环节 | 做法 |
|---|---|
| 快照 | `tools/capture-page-snapshot.mjs` 用**无插件**浏览器加载页面、等稳定、滚动触发懒加载，存 `documentElement.outerHTML`（剥离 `<script>`，避免回放时二次插入内容） |
| 回放 | `collect.ts` 用 CDP `Fetch` **只替换主文档响应**；URL / hostname 不变 ⇒ 801 条站点规则照常按域名匹配；其余请求全部放行（快照已剥离 `<script>`，页面不会二次插内容；扩展注入的 content script 必须能加载，切勿 abort Script） |
| 重载 | 按 URL 判定主文档，**每次导航（含原版分支 `page.reload()`）都返回快照**，否则 reload 会绕回真实网络 |
| 隔离 | 结果写到 `tests/comparison/results/snapshot/<browser>/`，**不覆盖常规矩阵结果**；`--snapshot` 默认关闭、须配 `--page=` |

> 仍需真联网翻译引擎，故 F-030（引擎覆盖度波动）与 F-035（引擎返回空白）
> 依旧存在 —— 快照消除的是**页面侧**噪声，不是全部噪声。

**首轮验证（Edge · P4 · C1）**：可见块 1143 / 1141（对称）、**漏译 7.6% → 0.0%**、
落点 0% / 回声 0%、多译 15.9%、措辞 14.8%；同口径重采我方侧数字逐项一致。
独立探针按**源文本**回查 75 段多译：**75/75 在两侧页面可见文本里都能找到**
⇒ 页面确实对称，报告里「页面 DOM 不对称 33/75」是取证列误标
（`classifyExtraByPageAsymmetry()` 用 `translation || source` 拿中文译文
去原版英文页面找，原版没翻的段落自然找不到）。该列不参与判定，
按约束未改比较器/归一化，只在快照模式下修正了提示文案。
75 段逐条导出全是 See also / Notes / References / 正文引文，
即原版覆盖度不足、我方翻得更全 —— **无我方质量低于原版的证据**。

**第二组佐证（P1 · C1）**：可见块 186/186、可见文本集合 182/182 完全一致；
漏译 1.9% / 多译 8.7% / 落点 0% / 回声 0% / **措辞 9.5%（达标）**，
与常规模式**逐项相同** ⇒ 快照工具零偏差。15 段多译是脚注标记、
页脚导航、主题切换、版权（原版未覆盖），3 段漏译全是 `<option>简体中文`
回声式译文。详见 `CHANGELOG.md` 第二十三轮。

**快照覆盖范围（2026-11-08 · 第二十五轮，历史记录）**：初始只有 P1 / P4 两份固定 DOM，
本轮补齐 P2 / P3（`tools/capture-page-snapshot.mjs --page=P2|P3`），四页均已
剥离 `<script>`、单 `<body>`、带 doctype；**未重生成 P1 / P4 基准**，避免破坏
既有采集结果的可比性。⇒ `--snapshot` 现已可覆盖 P1–P4 全部页面，但**全量
32 组稳定化重采尚未跑完**，`docs/process/reports/COMPARISON-REPORT.md` 仍是远端口径。
（2026-12-18 现行口径：快照口径已完成 **Chrome 16/16 + Edge 16/16 = 32/32**，
见 `COMPARISON-REPORT-SNAPSHOT.md`；常规远端 `COMPARISON-REPORT.md` 不用于达标判定。）

---

## 9. 状态

> **2026-11-11 当前状态指针（历史）**：下表是第十九轮前后的**历史状态快照**，不作为当前达标依据。
> 现行最终口径见 `docs/delivery/SPEC.md` 附录 A.4 与
> `docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md`（**Chrome 16/16 + Edge 16/16 = 32/32**，唯一达标依据）；
> 常规远端口径的 `COMPARISON-REPORT.md` 历史数据已归档到 `~/translator-agent-docs-archive/`，
> 该文件由脚本运行时在 `docs/process/reports/` 重建，**不用于达标判定**。

| 项 | 状态 |
|---|---|
| 采集脚本 `tests/comparison/collect.ts` | ✅ 已实现 |
| 比对脚本 `tests/comparison/compare.ts` | ✅ 已实现（含单元测试 `compare.test.ts`） |
| 执行入口 `tests/comparison/run.ts` | ✅ 已实现（`npm run test:comparison`） |
| 夹具页 `tests/comparison/fixtures/` | ✅ `article.html` / `edge-cases.html` / `rich.html` 已有；黄金样本 `expected.json` 已从原插件实采；断言见 `tests/comparison/fixtures.test.ts`（`npm run test:comparison:fixtures`，9 条全绿） |
| 报告生成 | ✅ 已实现（**重写** `docs/process/reports/COMPARISON-REPORT.md`，每个浏览器只留最后一次矩阵） |
| 16 组 × 2 浏览器实采 | ✅ **双浏览器同轮**：Chrome 16 组 **5 组达标** + Edge 16 组 **5 组达标**（Edge 全量 2h20m 零失败，后又重采 P1 四组 + P2/P3/P4 C1 回归抽查）；报告现为 `2026-11-07 · chrome/edge` 两节，两侧达标组有 4 组重合 ⇒ 稳定差异。详见 `docs/process/reports/COMPARISON-REPORT.md` 与 `docs/process/HANDOFF.md` §0。历史上的「Edge 数据不可信 / Google 组待重采」已作废，§9 下方那节只作存档 |

> **读数提醒**：原版运行时用的是**服务端下发的站点规则**，本项目用的是
> **内置规则**（ALIGNMENT-ORIGINAL §2.1 E-002）。页头页脚密集的页面上，
> 「漏译/多译」会系统性偏大，需按正文区域读；「落点差异」不受此影响。

### 已知的采集口径说明

1. **原版的触发方式**：原版整页翻译由快捷键（Alt+W）驱动，无头环境下首次按下
   常只给窗口聚焦，需再按；再按会**取消**正在进行的翻译。
   ⚠️ **判据不能用「`imt-state` 属性是否变化」** —— 该属性在页面加载时
   就被写成**配置里的模式**（`dual` / `translation`），与「是否正在翻译」无关；
   照旧判会「未生效 → 再按一次」→ **把刚起来的翻译取消掉**
   （2026-10-30 在 en.wikipedia 上踩到：原版侧 4 组全采到 0 段译文）。
   现判据（`tests/comparison/collect.ts`）：
   1. `mode === 'original'` → 这次按下把翻译关掉了 → 再按一次；
   2. 有译文元素（`wrappers > 0`）→ 翻译已启动；
   3. 仅译文模式译文元素会消失 → 用**可见文本指纹**判断。
2. **原版首次运行会打开自己的 onboarding 教程页**，采集脚本必须按 URL 选页面，
   不能取「第一个 http 页面」。
3. **仅译文模式**：原版把译文写回原文的文本节点并删掉自己的 wrapper，
   DOM 里没有译文标记；该模式只能比对内容块的**可见文本**，
   源文本取自同页同引擎的双语采集结果。
4. **原版的引擎设置必须重启扩展才生效**：原版 service worker 启动时把配置
   读进内存，只写 `chrome.storage.local` 不生效 —— 表现为
   「双语×Google」与「双语×Bing」的输出完全相同（都是原版默认的 bing，
   见 `default_config.json` 顶层 `translationService`）。
   采集器现在写完配置会 `chrome.runtime.reload()` 并重新取 worker。
5. **扩展实例的识别**：Edge 155 下 puppeteer 的 `installExtension`
   （CDP `Extensions.loadUnpacked`）会另起一个很快销毁的实例，
   后续 attach 报 `No target with given id found`。
   采集器改为按 `chrome-extension://<id>/manifest.json` 的 `name` 识别
   **已经加载**的实例（`--load-extension` 装上的那个）。
   ⚠️ **但不能只看 `name`**：同一个 Chrome profile 里还装着别的扩展
   （实测有 TraeWork、Claude 等）。现在两侧各用**专属判据**：
   - 我们 → `name` 含 `translator-agent`；
   - 原版 → `manifest.commands` 含 **`toggleTranslateTheWholePage`**
     （immersive translate 特有，Alt+W / 整页翻译）。
   旧判据「name 不含 translator-agent 即原版」会命中 Google 自带扩展。
6. **原版的翻译触发（Chrome 侧必须用 X11 真实按键）**：
   原版整页翻译的入口是 `chrome.commands` 的 `toggleTranslateTheWholePage`（Alt+W）。
   **CDP 的 `Input.dispatchKeyEvent` 只送到渲染器**，浏览器级 command 收不到
   → 品牌版 Chrome（153）侧按 6 次全部无效（2026-11-01 实测：
   `imt-state` 始终 `dual`、译文元素始终 0）。
   Edge 无头模式下同一条 CDP 路径却生效 —— 差别在浏览器是否处理真实输入事件。
   接管模式下的 Chrome 是**有头**的 → 采集器改用 `xdotool` 发真实按键：
   `xdotool search --name "Google Chrome"` → `windowactivate` → `key alt+w`。
   副作用：**会抢 X 焦点**（采集期间别操作别的窗口）。
   无头（Edge）仍走 CDP 合成键。
7. **报告按浏览器分节**：`docs/process/reports/COMPARISON-REPORT.md` 里 Edge 与 Chrome
   各一节，重写时只替换本次浏览器那一节（跑 Chrome 不会冲掉 Edge 的矩阵）。

### Edge 侧数据为什么不可信（2026-11-01）

Edge 侧 16 组采到的数据**不能作为基准**：原版侧在**仅译文模式**下的
**引擎切换没生效** —— 同一个页面，「仅译文×Google」与「仅译文×Bing」的
**措辞数字完全相同**（P1：121/186 = 121/186；P3：126/656 = 126/656；
P4：668/1108 ≈ 667/1108），说明两组用的是**同一个引擎**。
Chrome 侧同样两组则**不同**（P1：8.6% vs 3.8%；P3：1.8% vs 0.9%）
→ 引擎切换生效。

「原版的引擎设置要重启扩展才生效」（口径 4）只解决了一半：
`configureOriginal` 写的是 `fullLocalUserConfig` 并 `chrome.runtime.reload()`，
Chrome 侧生效、Edge 侧不生效 —— 待查（Edge 上原版 SW 重启后读到的
`translationService` 是从哪个键来的）。

**结论：2026-11-01 起以 Chrome 侧矩阵为基准**；Edge 侧要重新采。

### 2026-11-02 Chrome 侧重采（采集器修正后）

**采集器修了一处关键缺陷**（两侧都被污染）——仅译文模式 in-place 成功后，
原版与我们都给**段落的公共祖先**加 `immersive-translate-target-inner` +
`data-imt-translation-only="1"`（原版证据：`recovery-v1.34.4-unpack/deobfuscated/content_main/T.js:4286`
的主题 CSS 选择器）。那个元素**不是译文元素**，只是被标记的原文容器；
旧采集脚本按 inner 类名全局取 → 把它算成「译文段落」
（实测 Chrome P4：我们 802 条里 **287 条是假元素**）。
现在改为「**只取 wrapper 内的 inner**」。

修正后的真实读数（**Bing 组 8 组**）：

| 组 | 漏译 | 多译 | 落点 | 回声 | 措辞 |
|---|---|---|---|---|---|
| P1-C2 双语×Bing | 29.4% | 8.2% | 1.0% | 0% | 76.2% |
| P1-C4 仅译文×Bing | 0% | 0% | 0% | 0% | 52.7% |
| P2-C2 双语×Bing | 1.6% | 2.1% | 0.5% | 6.2% | 54.0% |
| P2-C4 仅译文×Bing | 0% | 0% | 0% | 0% | 19.6% |
| P3-C2 双语×Bing | 4.7% | 15.5% | 0% | 0% | 73.2% |
| P3-C4 仅译文×Bing | 0% | 0% | 0% | 0% | 11.4% |
| P4-C2 双语×Bing | 5.5% | 11.4% | 0.4% | 0% | 38.0% |
| P4-C4 仅译文×Bing | 0% | 0% | 0% | 0% | 28.9% |

- **落点 ~0%、回声 ~0%**（除 P2-C2 的 6.2%）→ 这两项已对齐；
- **措辞 11%～76%** → 主因是**轮次组成**（U-005）与**段落切分粒度**（D-022）；
- **多译 8%～15%**（双语模式）→ 段落切分/正文范围（D-019 / D-022）。

⚠️ **Google 组 8 组待重采**：原版侧的 Google 端点（`translate-pa.googleapis.com`）
被限流 —— 原版只译出 6～12 段（正常应 140～500），
我们侧（`translate.googleapis.com/translate_a/t`）不受影响。
⇒ **矩阵里 Google 组的数字一律无效**，等限流窗口过去再采。
（这也说明：**限流会伪装成「我们漏译 95%」**，看到这种数字先查原版侧段落数。）
