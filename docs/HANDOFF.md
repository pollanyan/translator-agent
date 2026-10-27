# 交接（2026-10-27）

> 新会话先读本文件，再读 `docs/SPEC.md`（要求与验收）与 `docs/DESIGN.md`（具体规格）。
> 本文件只讲：**现在到哪了、怎么验证、还差什么、下一步做什么**。

---

## 0. 状态

```
仓库    /home/yanbaoliang/work/translator-agent
分支    main（未 push）
HEAD    4c50b69 fix(content): 站点规则的正文白名单（rule.selectors）没实现
版本    0.0.1（SPEC §5.1：只递增 patch）
dist/   已构建（npm run build）
```

本轮提交（相对 `9a2043a`）：

| 提交 | 内容 |
|---|---|
| `e151dff` | 工程脚手架 + 译文渲染对齐原插件（工程脚手架此前一直是「已暂存未提交」） |
| `383b04c` | 译文落点与原版一致（段落范围 + 公共祖先） |
| `a36b96e` | Google 请求形态与原版一致 + 协议契约测试 |
| `41ac416` | 按 DESIGN §3.3 判定源语言，修好 Google 的批量解析 |
| `4c50b69` | 站点规则的正文白名单（`rule.selectors`）实现 |

---

## 1. 本轮做完的事

### 1.1 对比测试工具链（COMPARISON §3–§5 的缺口）

| 文件 | 作用 |
|---|---|
| `tests/comparison/collect.ts` | 采集脚本：双方同一份注入代码，产出译文段落 + 内容块可见文本 |
| `tests/comparison/compare.ts` | 比对算法：两级对齐 → 归一化 → 五维指标 → 阈值判定 |
| `tests/comparison/run.ts` | 执行入口：`npm run test:comparison -- --browser=edge --page=P2 --combo=C2` |
| `tests/comparison/compare.test.ts` | 算法单测（19 条） |

产物：`tests/comparison/results/<browser>/<page>-<combo>.<side>.json`（已 gitignore）、
`docs/COMPARISON-REPORT.md`（追加）。

### 1.2 译文落点对齐（U-001，已修）

原版两处规则此前都写错了：

- **段落范围**：原版按**块级边界**切段；我们按「文本节点的父元素」聚合 ——
  中间夹一个 `<sup>` 引用，同一段正文就被拆成多段、各发一次请求。
- **公共祖先（落点）**：原版 = 包含该段**全部文本节点的最深元素**
  （`commonAncestorContainer`）；我们取「最近的块级祖先」。
- **纯空白文本节点**不贡献文字，但**属于该段** —— 它们决定公共祖先。

修后 P2 实采：落点差异 **1/116（0.9%）**，此前约 40%。

### 1.3 Google 免费引擎（16 组里 8 组原本全灭）

三处与原版不一致（证据 `EP.js` 的 `fetchWithoutToken`）：

| | 原版 | 修正前 |
|---|---|---|
| 浏览器 API 请求体 | `[[[texts], sl, tl], "te_lib"]`（**两层**） | 扁平四元素数组 → `enable_hindi_colloquial_model` 类型错误 |
| content-type | `application/json+protobuf` | `application/json` |
| gtx 端点 | **POST + 表单体**（`q=第一段&q=第二段`） | JSON body（GET 形式会被 Google 拦成 sorry 页） |

响应形状也不同：浏览器 API 是 `[[t1,t2,…,tn]]`（**一个**内层数组装全部译文），
gtx 是 `["t1","t2",…]`（扁平）。剥层条件是「**首元素是数组**」。

**契约测试**：`tests/background/services/protocol.test.ts`（7 条）用 mock fetch 断言
URL / content-type / api-key / 请求体形状与两种响应形状。

### 1.4 源语言判定（DESIGN §3.3，此前完全没实现）

我们一直发 `from: "auto"`，原版发**检测出来的具体语言**。`auto` 时 Google 的响应
形状会变（多出检测到的语言那一项），批次里的译文与段落错位。

实现：`src/content/source-language.ts` —— 用户指定 → 页面 `<html lang>` →
客户端本地检测（Chrome 内置 `LanguageDetector`，原版的 `google-model` 候选）→ 兜底 `en`。
原版第 4 步的服务端检测不实现：原版基类的 `detectLanguageRemotely` 本身就返回 `"auto"`
（`qn.js:397-399`）。

### 1.5 站点规则接上运行链路 + 正文白名单

此前**规则整体不生效**：schema 与合并语义有，但数据没生成、合并也没调用。

- `scripts/build.mjs` 生成 `dist/site-rules.json`（800 条）
- `src/background/site-rules.ts` 按当前页 URL 合并命中的规则，`config:get` 时交给内容脚本
- **`rule.selectors` = 正文白名单**（原版 `entry.js:17250`）：只有命中它们或其后代
  的元素才翻译；白名单**优先于排除项**（`A9()`）。GitHub 规则有 75 条 ⇒ 原版只译
  README 与正文。此前我们译整页 240 段，原版 57 段。修后 31 段。
- `additionalSelectors` 在原版代码里**没被使用**（历史字段），不能当白名单。
- 站点规则注入的 CSS：`src/content/sitecss.js` 把原版 class 名映射成我们的后注入
  （维基规则让译文框 `display:block`，否则译文框放不进浮动信息框旁边的窄栏，
  会被挤到信息框下面 6000px 处）。

---

## 2. 对比矩阵实测（Edge，16 组）

最新一次整轮（`docs/COMPARISON-REPORT.md`）与之后的单点复测：

| 页面 | 组合 | 我们/原版 译文段落 | 落点差异 | 备注 |
|---|---|---|---|---|
| P2 维基 | 双语×Bing | 131 / 180 | **1/116（0.9%）** | 漏译 35.6% 全在页头页脚（见 §3.2） |
| P2 维基 | 双语×Google | 131 / 197 | 1/117（0.9%） | Google 修好后恢复 |
| P3 GitHub | 双语×Bing | 31 / 57 | **0/27（0%）** | 白名单修后（240 → 31） |
| P4 Chrome 文档 | 双语×Bing | 279 / 17 | 27.8% | 白名单修后未复测 |

**整轮矩阵需重跑**：白名单（§1.5）与源语言（§1.4）的修复都晚于最后一次整轮。
重跑命令：

```bash
rm -rf tests/comparison/results
npm run test:comparison -- --browser=edge      # 16 组，约 40 分钟
```

---

## 3. 剩下的缺口

### 3.1 对比阈值未达标的原因

DESIGN §8.5 的阈值（仅译文：漏译 0、多译 0、落点 0、回声 0、措辞 ≤5%；
双语：漏译/多译/落点 ≤2%、措辞 ≤10%）目前**只有落点达标**。

剩余差异集中在三处，性质不同：

| 编号 | 现象 | 性质 | 状态 |
|---|---|---|---|
| U-001 | 落点路径差异 | 逻辑缺陷 | ✅ 已修（§1.2） |
| E-002 | 页头页脚：原版译了 63 个页头元素，我们没译 | **规则数据错位**，不是逻辑缺陷：内置规则里维基规则含 `excludeSelectors: [".vector-header", …]`，实采页面的 `<header class="vector-header">` 确实存在 —— 按内置规则**我们**该跳过；原版却译了，因为它运行时用的是**服务端下发的规则**（其 local storage 里没有 rules，规则不落盘） | 已登记，不可消除（需取原版服务端规则版本，离线不可得） |
| U-003 | 措辞差异 30%～90% | 段落集合不同 → 送进引擎的批量组成不同 → 同一引擎输出不同；随 E-002 与白名单一起收敛 | 待收敛 |

### 3.2 功能缺口（DESIGN §15 实现顺序）

| 项 | 说明 |
|---|---|
| 仅译文模式的 in-place mapping | 原版把译文**写回原文的文本节点**（`mae()`），删掉自己的 wrapper；我们隐藏原文、译文留在原处。渲染结果一致，DOM 结构不同 |
| 富文本占位符体系 | 原版 `placeholderDelimiters` + `richTag`；我们的富文本还原与原版不等价（`ALIGNMENT-ORIGINAL` 已登记） |
| 首屏可视优先 | 原版首屏 1 屏 + 滚动补齐；我们首屏 3 屏 |
| 首字下沉 | `paragraphFirstLetterFontSize=35` 未实现 |
| Readability | 原版用 Readability 找「文章」（`generalRule.bodyRule`）；我们用结构判据代替（已登记为有意差异） |

---

## 4. 验证命令

```bash
npm test                                                   # 132/132
npm run typecheck && npm run typecheck:worker              # 类型门禁
npm run verify:config                                      # 配置保真度
npm run build                                              # 产物
MT_E2E=1 xvfb-run -a node --test --test-concurrency=2 "tests/e2e/*.test.ts"   # 7/7
npm run test:comparison -- --browser=edge --page=P2 --combo=C2             # 单组对比
npm run security:scan                                     # semgrep
```

> **e2e 必须限并发**：每个用例都开一个真浏览器，机器内存 15G 会被吃光，
> 不限并发会集体超时（不是代码问题）。CI 里已写 `--test-concurrency=2`。

---

## 5. 方法论：为什么这些差异只在测试阶段才发现

这一轮暴露的三个缺陷（Google 协议、源语言、`rule.selectors`）**都不是凭记忆能写对的**，
根因是 DESIGN 的规格没写到可直接抄的粒度。已做的补救：

1. **DESIGN §4.2 改写**：Google 的两条路径分列写死（URL / content-type / api-key /
   请求体形状 / 响应形状）。
2. **契约测试**（`tests/background/services/protocol.test.ts`）：用 mock fetch 断言请求与响应
   —— 这类细节以后由 `npm test` 守住，不必等联网对比。
3. **对比脚本是唯一能发现「规则字段没实现」的工具**：`rule.selectors` 这种字段，
   读代码、读 DESIGN 都不会注意到，只有逐元素对比会炸出来。建议每轮改动后都跑
   四路对比（`MT_ENGINE` × `MT_MODE`）。

**下一步建议的顺序**：

1. 重跑整轮矩阵（16 组），拿到白名单 + 源语言修完后的基线
2. 把 E-002 写进 `docs/ALIGNMENT-ORIGINAL.md`（已知外部差异）
3. 补 `tests/comparison/fixtures/` 的 `edge-cases.html` / `rich.html` 与黄金样本
   （COMPARISON §6，夹具页断言要进 CI）
4. Chrome 浏览器跑一遍同样的矩阵（SPEC §8 DoD 要 Edge + Chrome 双浏览器）
5. 仅译文模式的 in-place mapping

---

## 6. 文件索引

| 用途 | 文件 |
|---|---|
| 要求与验收 | `docs/SPEC.md` |
| 具体规格（协议、落点、规则、指标） | `docs/DESIGN.md` |
| 差异账本（有意差异 / BUG 修复 / 未对齐项） | `docs/ALIGNMENT-ORIGINAL.md` |
| 对比测试规范与状态 | `docs/COMPARISON.md` |
| 对比报告（每次运行追加） | `docs/COMPARISON-REPORT.md` |
| 1.33.3 → 1.34.3 差异 | `docs/DELTA-1.33.3-to-1.34.3.md` |
| 段落扫描（白名单 / inline-block 判定 / 公共祖先） | `src/content/scanner.ts` |
| 译文 DOM 三层构造 | `src/content/renderer.ts`、`src/content/index.ts` |
| 源语言判定 | `src/content/source-language.ts` |
| 站点规则加载与合并 | `src/background/site-rules.ts`、`src/shared/schema/site-rules.ts` |
| 站点规则注入的 CSS | `src/content/sitecss.ts` |
| 服务协议（Google / Bing / AI） | `src/background/services/` |
| 协议契约测试 | `tests/background/services/protocol.test.ts` |
| 对比工具链 | `tests/comparison/` |

原插件安装目录（逆向来源，不作再分发）：
`/home/yanbaoliang/.config/microsoft-edge/Default/Extensions/amkbmndfnliijdhojkpoglbnaaahippg/1.34.3_0`
