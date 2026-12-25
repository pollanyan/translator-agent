# 文档索引 · docs/

> **本文件是文档分类索引**（2026-11-11 整理，2026-12-24 首次规整，2026-12-25 二次规整），不是项目入口。
> 根目录 [`README.md`](../README.md) 才是项目主页（安装 / 使用 / 开发 / 许可）；
> 这里只负责交付件与过程性文档的分类、达标口径、生成命令与旧路径映射。
>
> 项目文档按「交付件 / 机器契约数据 / 过程性」严格分层：
>
> - `delivery/` = **交付件**（唯一判定依据），只放 `SPEC.md` 与 `DESIGN.md` 两份；
> - `data/` = **机器契约数据**（不是"过程文档"）：`data/site-rules.json`（运行时规则）、
>   `data/i18n-key-mapping.json`（对齐脚本读取的映射表）、`data/parity/PARITY-A-TRIAGE.md` /
>   `PARITY-B-TRIAGE.md`（`verify:parity` 门禁测试断言的分诊契约）；
> - `process/` = 过程性文档：活跃账本（`ALIGNMENT-ORIGINAL.md`、`HANDOFF.md`、`BASELINE-HISTORY.md`）
>   - `process/archive/`（历史方案/规范原文存档）+ `process/reports/`（脚本生成，含测试输入）；
> - 原 `docs/process/` 下 16 份已完成一次性方案与 `COMPARISON.md` / `CODE-PARITY.md` 的
>   定案与规范已整合进 `docs/delivery/DESIGN.md`（§8.6 对比测试规范、§17 整改定案附录），
>   原文整体归档到 `docs/process/archive/`；`RELEASE.md` 已并入 `CONTRIBUTING.md`。
>
> 新会话阅读顺序：`docs/delivery/SPEC.md` → `docs/delivery/DESIGN.md` →
> `docs/process/HANDOFF.md` → 需要时再查下面的账本与报告。

> **命名变更（2026-11-11）**：本文件原名 `docs/README.md`，因与根目录 `README.md`
> 同名易混淆，改为 `docs/INDEX.md`。历史记录中出现的 `docs/README.md` 均指本文件。

---

## 1. 交付件（`delivery/`）

| 文件                      | 定位                                               | 备注                                                                                             |
| ------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `docs/delivery/SPEC.md`   | **要求与验收**：做什么 / 不做什么 / 怎么算完成     | 顶部「三条不可协商的前提」必读；§8 有 DoD 状态表                                                 |
| `docs/delivery/DESIGN.md` | **具体规格**：模块、数据流、协议、参数、算法、阈值 | §8.6 对比测试规范（采集/夹具/报告/流程）；§12 DOM 落点；§17 整改定案附录（含 §17.17 保真度门禁） |

这两份是**唯一判定依据**，改行为前先查这里，不要用过程文档里的中间结论覆盖。
`delivery/` 下只应有这两份文件；历史方案与旧规范（含原 `UI-REPLICA-PLAN.md`）一律放 `process/archive/`。

## 2. 机器契约数据（`data/`，不是过程文档）

| 文件                             | 定位                                        | 谁读写                                                                                                                                                   |
| -------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data/site-rules.json`           | 814 条站点规则（运行时数据，构建直接读取）  | `scripts/build.mjs`、`scripts/verify-config-parity.mjs`                                                                                                  |
| `data/i18n-key-mapping.json`     | 我方 `ui_xxx` ↔ 原版 key 的映射（脚本生成） | `tools/map-i18n-keys.mjs`（写）、`scripts/sync-original-baseline.mjs`、`tools/audit-text-parity.mjs`、`tests/align/i18n-key-mapping-align.test.ts`（读） |
| `data/parity/PARITY-A-TRIAGE.md` | A 段候选逐条定性（门禁测试断言其完整覆盖）  | `tests/tools/verify-code-parity.test.ts`、`scripts/verify-code-parity.mjs`                                                                               |
| `data/parity/PARITY-B-TRIAGE.md` | B 段字段逐条判定（门禁测试断言其完整覆盖）  | 同上                                                                                                                                                     |

这四份是**门禁/脚本的输入契约**，改动前先看 `tools/audit-doc-claims.mjs` 与 `npm run check`；不要把它们当可丢弃的过程文档。

## 3. 过程性 · 活跃账本（`process/`）

| 文件                                                | 定位                                                 | 状态                                                   |
| --------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------ |
| `docs/process/ALIGNMENT-ORIGINAL.md`                | 差异账本：有意差异 D-_、原版 BUG 修复 F-_、未对齐项  | 活跃，仍是「差异必须登记」的判据（SPEC §3.3 强制引用） |
| `docs/process/HANDOFF.md`                           | 交接：现在到哪、怎么验证、还差什么；含环境踩坑表     | 活跃；头部轮次快照见文件内「最新状态指针」             |
| `docs/process/BASELINE-HISTORY.md`                  | 版本基线沿革（1.33.3 → 1.34.3 → 1.34.4）+ 旧路径映射 | 由两份 DELTA 报告整合而成                              |
| `CONTRIBUTING.md`「远程仓库、CI、Hooks 与商店发布」 | 远端、CI、Husky hooks、商店自动发布凭据与发布流程    | 原 `docs/process/RELEASE.md` 已并入                    |

## 4. 过程性 · 历史方案存档（`process/archive/`）

**只读存档，不再作为现行对齐依据**；其定案 / 取舍 / 量证已按主题并入
`docs/delivery/DESIGN.md` §17。新增方案落定后按同一规则归档，不留在 `process/` 根下。

| 归档原文（`docs/process/archive/`） | 主题                                         | DESIGN 对应 |
| ----------------------------------- | -------------------------------------------- | ----------- |
| `F-043-CONFIG-GAP-MASTER-PLAN.md`   | 配置缺口总方案（F-043 批 1～6）              | §17.1       |
| `ASIDE-THRESHOLD-REPLICA-PLAN.md`   | 侧栏阈值豁免（F-047）                        | §17.2       |
| `CSS-GLOBAL-ATTR-REPLICA-PLAN.md`   | 注入 CSS 与全局属性（F-048）                 | §17.3       |
| `PLACEMENT-GC-REPLICA-PLAN.md`      | 落点接线与形态输入（F-049 / F-050）          | §17.4       |
| `LINE-SPLIT-REPLICA-PLAN.md`        | 按行分片（F-052）                            | §17.5       |
| `DYNAMIC-QUEUE-REPLICA-PLAN.md`     | 动态重扫队列（F-041）                        | §17.6       |
| `MORE-DRAWER-REPLICA-PLAN.md`       | More 抽屉 4 开关（F-055）                    | §17.7       |
| `SECOND-PRIORITY-REPLICA-PLAN.md`   | 第二优先级：划词 / 鼠标悬停（F-090 / F-097） | §17.8       |
| `TOAST-PLAN.md`                     | toast / 错误提示子系统（F-196 / F-197）      | §17.9       |
| `RENDER-COMMIT-PLAN.md`             | 渲染提交延迟（定案：不实现）                 | §17.10      |
| `TWELVE-PAGE-DIFF.md`               | 12 页逐段对比（F-198 复核）                  | §17.11      |
| `UI-COVERAGE-GAP.md`                | UI 覆盖差距清单（已收口）                    | §17.12      |
| `OPTIONS-UI-REFINE-PLAN.md`         | Options 设置页精修（2026-11-17）             | §17.13      |
| `POPUP-UI-REFINE-PLAN.md`           | Popup UI 精修（2026-11-17）                  | §17.14      |
| `UI-REPLICA-PLAN.md`                | UI 复刻 v3 定案（原在 `delivery/`）          | §17.15      |
| `LEGACY-ALIGNMENT-PLAN.md`          | 旧基线对齐计划（已失效）                     | §17.16      |
| `COMPARISON.md`                     | 对比测试规范（并入提交件）                   | §8.6        |
| `CODE-PARITY.md`                    | 逐函数对照与保真度门禁（§7/§8 并入提交件）   | §17.17      |

> ⚠️ `COMPARISON.md` 与 `CODE-PARITY.md` 的规范部分已并入 `DESIGN.md`（§8.6 / §17.17），
> 此处仅存原文追溯；`PARITY-A/B-TRIAGE.md` 与 `i18n-key-mapping.json` 已移到 `data/`（见 §2），
> `RELEASE.md` 已并入 `CONTRIBUTING.md`。

## 5. 过程性 · 自动生成报告（`process/reports/`）

⚠️ **全是脚本产物，不要手工编辑**；重跑会整份覆盖（对比矩阵按「每个浏览器只留最后一次」重写）。
当前磁盘上是 **5 份**（`COMPARISON-REPORT-SNAPSHOT.md` / `COMPARISON-REPORT.md` / `PARITY-WIRING-REPORT.md` / `ORIGINAL-SOURCE-MAP.md` / `PERFORMANCE-REPORT.md`）；其中 `PARITY-WIRING-REPORT.md` 被 `tests/tools/verify-code-parity.test.ts` 读取、`COMPARISON-REPORT-SNAPSHOT.md` 是达标依据，均不是可丢的普通诊断。

| 文件                                                 | 生成命令                                                                  | 口径 / 用途                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md` | `npm run test:comparison -- --snapshot --browser=<edge\|chrome> --report` | ✅ **达标依据**：固定 DOM 快照口径，**Chrome 16/16 + Edge 16/16 = 32/32**（2026-12-19 用 v1.36.5 原版全量复证，报告节为 `## 2026-12-18 · chrome` / `## 2026-12-18 · edge`）。F-033 修好后 P4-C3 ✅；Edge P4-C4 旧 ❌ 复核为原版侧 F-034 降级态（摘掉 32 个标题元素，违反 §8.1）造成的不可比样本，按既有口径重采后四维度全 0。旧「标题覆盖差异 / FONT wrapper 结构差异 / 重采不可消除」定案均作废；阈值/归一化/比较器未改（F-029） |
| `docs/process/reports/COMPARISON-REPORT.md`          | `npm run test:comparison -- --browser=<edge\|chrome> --report`            | 常规**远端页面**口径，两侧 DOM 不对称（F-032/F-034），**不用于达标判定**；2026-11-09 及以前的旧数据已归档，运行后在此重建                                                                                                                                                                                                                                                                                                         |
| `docs/process/reports/PARITY-WIRING-REPORT.md`       | `npm run verify:parity`（`npm run check:align` 自动跑）                   | 保真度诊断：字段零出现 / 死配置 / 未接线 / 白名单分母审计                                                                                                                                                                                                                                                                                                                                                                         |
| `docs/process/reports/ORIGINAL-SOURCE-MAP.md`        | `node tools/walk-original-source.mjs --map`                               | v1.36.5 `content_main.js` 的 8185 函数分类地图（按字符偏移）                                                                                                                                                                                                                                                                                                                                                                      |
| `docs/process/reports/PERFORMANCE-REPORT.md`         | `npm run test:performance`                                                | DESIGN §9 三项性能门槛实测（离线 mock，每项 3 次中位数）                                                                                                                                                                                                                                                                                                                                                                          |

**判达标前先跑 `npm run verify:snapshot`**（`tools/verify-snapshot-structure.mjs`）：
校验 16 组仅译文快照的「双侧可见块数一致」。原版 Edge 仅译文×Bing 会随机进入
F-034 降级态、把 32 个标题元素从 DOM 摘掉，此时两侧 DOM 不再可比（§8.1 前提
不成立）⇒ 必须重采，不能拿它判达标。采集器 `run.ts::runCombo()` 已内置同一判据的
对称重采门；本脚本复核落盘数据。判据与五维指标无关，不碰归一化 / 比较器 / 阈值。

## 6. 旧路径解读（历史档案不改）

`CHANGELOG.md`、`.workbuddy/memory/*.md`、归档的 `DELTA-*.md` 里保留当时的路径写法，按下表解读：

| 旧写法                                                                                                                       | 现行位置                                                                      |
| ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `docs/README.md`                                                                                                             | `docs/INDEX.md`（本文件，2026-11-11 改名）                                    |
| `docs/SPEC.md` / `docs/DESIGN.md`                                                                                            | `docs/delivery/`                                                              |
| `docs/ALIGNMENT-ORIGINAL.md` / `docs/HANDOFF.md`                                                                             | `docs/process/`                                                               |
| `docs/CODE-PARITY.md` / `docs/process/CODE-PARITY.md`                                                                        | 规范见 `docs/delivery/DESIGN.md` §17.17；原文 `docs/process/archive/`         |
| `docs/COMPARISON.md` / `docs/process/COMPARISON.md`                                                                          | 规范见 `docs/delivery/DESIGN.md` §8.6；原文 `docs/process/archive/`           |
| `docs/process/RELEASE.md`                                                                                                    | 并入 `CONTRIBUTING.md`「远程仓库、CI、Hooks 与商店发布」（已删除该文件）      |
| `docs/COMPARISON-REPORT*.md` / `docs/ORIGINAL-SOURCE-MAP.md` / `docs/PARITY-WIRING-REPORT.md` / `docs/PERFORMANCE-REPORT.md` | `docs/process/reports/`                                                       |
| `docs/process/i18n-key-mapping.json`                                                                                         | `data/i18n-key-mapping.json`（2026-12-25 迁移）                               |
| `docs/process/PARITY-A-TRIAGE.md` / `PARITY-B-TRIAGE.md`                                                                     | `data/parity/`（2026-12-25 迁移）                                             |
| `docs/process/<原 PLAN / DIFF / GAP 名>.md` / `docs/delivery/UI-REPLICA-PLAN.md`                                             | `docs/process/archive/`（定案见 `docs/delivery/DESIGN.md` §17）               |
| `docs/DELTA-1.33.3-to-1.34.3.md` / `docs/DELTA-1.34.3-to-1.34.4.md`                                                          | `docs/process/BASELINE-HISTORY.md`；原文在 `~/translator-agent-docs-archive/` |
| `recovery/` / `recovery-v1.34.4/` / `recovery-v1.34.3/` / `recovery-v1.33.3/`                                                | 见 `CLAUDE.md`「已知陷阱」节与 `docs/process/BASELINE-HISTORY.md` §3          |

## 7. 已归档（仓库外，未删除）

```
~/translator-agent-docs-archive/
├── DELTA-1.33.3-to-1.34.3.md                   v1.33.3→1.34.3 原报告（基线已过时）
├── DELTA-1.34.3-to-1.34.4.md                   v1.34.3→1.34.4 原报告（结论已整合进 BASELINE-HISTORY）
└── COMPARISON-REPORT.remote-2026-11-09.md      远端口径旧矩阵数据（被快照口径取代）

~/translator-agent-recovery-archive/             历史 recovery 基线（tar + originals/）
```

归档只用 `mv`、未执行删除；需要时可直接 `cp` 回工作区查阅。

## 8. 仓库根级文档与工程约定

本索引只管 `docs/` 内的分类；以下文件在**仓库根目录**，不要写进上面的分类表：

| 文件               | 定位                                                                           |
| ------------------ | ------------------------------------------------------------------------------ |
| `README.md`        | 项目主页：简介 / 安装 / 使用 / 开发 / 架构 / 文档 / 验收状态 / 贡献 / 许可     |
| `CONTRIBUTING.md`  | 贡献流程：开发环境、代码与测试约定、提交前门禁、PR 规范、行为准则              |
| `LICENSE`          | **MIT**。注意 `recovery-*/` 等第三方取证副本不在许可范围内（见 SPEC 附录 A.5） |
| `CLAUDE.md`        | AI 编码助手协作约定（目标、命令、架构、禁区）                                  |
| `CHANGELOG.md`     | 按轮次的流水；顶部有「最新状态指针」，**历史章节原文不回改**                   |
| `eslint.config.js` | ESLint 9 flat config（含领域误报豁免与取证资产忽略）                           |
| `.prettierrc.json` | Prettier 3 规则（`semi: false`，贴合既有无分号风格）                           |
| `.prettierignore`  | 排除逐字节取证资产、夹具、采集结果与生成报告，**不要缩小范围**                 |

**提交前门禁**：`npm run lint && npm run format:check && npm run check && npm run build`。

**UI 文案资产（2026-11-13 建，2026-12-12 更新）**：`tools/i18n-source.json` 是 popup / options / 划词弹窗共
**713 个文案键**（中 / 英两套 = 1426 条文案）的**唯一源**（新增 20 个划词自有键，原版映射见 `data/i18n-key-mapping.json`），`scripts/sync-locales.mjs --write` 派生 22 份
`public/_locales/<locale>/messages.json`（zh 中文 / 其余英文），`npm run verify:i18n`
（`--check`，已进 `check` 门禁）校验键集合、占位符一致性与代码引用无死键。
**改文案先改 `tools/i18n-source.json`，不要直接改 `messages.json`**。原版 4.18 MB
`locales.json` 属第三方素材，按 SPEC §A.1 / §A.5 不搬运。

**覆盖率口径提醒（2026-11-12 定案，2026-12-11 更新）**：Node 的 `--test-coverage-include`
**只过滤已加载文件，不会把未加载文件算进 0%**（受控实验已证）。**三个口径不要混用**：

- `npm run coverage`（仅 `exclude`）：82.00 / 82.28 / 68.76（行 / 分支 / 函数），
  运行时注入的 `*.cjs` shim 仍进分母；
- `npm run coverage:src`（`include='src/**/*.ts'`）：**87.93 / 80.95 / 75.18** —— node 原生口径，
  **同名模块只保留一个加载实例**（`ui/options/index.ts` 被 20+ 个测试文件各自 import，
  实测 node 原生 54.20% / 60.67%（不同轮次）vs c8 84.03%）⇒ **数字被压低，不可用于达标判断**；
- **c8 跨进程合并口径（达标口径）**：**94.28 / 83.60 / 89.05**（2026-12-13 · v0.0.450 实测），
  **128** 个 `src` 文件全部进分母。取法见本节「覆盖率口径提醒」。

> ⚠️ **要拿真实覆盖率一律用 c8**（node 原生那条路会因同名模块不合并而系统性偏低）。

突破点是让 8 个 MV3 浏览器入口**真正被单测加载**：`tests/entry/mock-env.ts` 提供
chrome + jsdom 桩，捕获 `onMessage` 监听器后用真实消息 / 点击事件驱动入口，
`content/index.ts`、`ui/options/index.ts`、`background/index.ts`
等因此全部进入分母，不再是「只能靠 e2e」的盲区。

⚠️ **覆盖率合并的坑**：Node 原生覆盖率对**不同 URL 的同名模块只保留其中一条**，
`?scenario=N` 之类的 query 变体会丢覆盖数据（实测：同 URL 跨进程正确合并）。
需要独立模块实例时**拆成独立测试文件**，不要用 query 后缀。

`services/ai.ts`、`deepl.ts`、`gemini.ts` 已补到 100% 行覆盖。

2026-12-13（v0.0.450）c8 口径下行覆盖 <95% 的还有 **10** 个文件（共 128 个进分母），
集中在入口型大文件与少量交互模块
（`ui/options/index.ts` 84.03、`background/index.ts` 88.67、
`ui/options-modern/index.ts` 88.96、`content/index.ts` 89.61、
`content/touch-shortcuts.ts` 90.45、`ui/components/confirm-dialog.ts` 90.76、
`ui/popup/index.ts` 94.48、`content/paragraph-grouping.ts` 94.57、
`shared/assistant-projection.ts` 94.79、`content/long-break.ts` 94.85），
剩余行多在「真实浏览器才发生的时序 / 样式」分支上；
`ui/options/ai-assistant-rules.ts` / `ai-assistant-prompt.ts` 已于 v0.0.433 补齐
（98.67 / 99.48，不再在清单内）。
**整体指标已达标，但勿引用单文件百分比宣称「全覆盖」**（单文件百分比有约 ±1pp 运行波动）。

**格式化与行号坐标**：2026-11-12 全量格式化改变了部分源码行数。历史文档中的行号一律是
「格式化前旧行号」，换算表见 `docs/delivery/SPEC.md` §A.3.1。拆分 / 移动核心源码同样会破坏坐标，
须同步更新映射；这也是三个 >1000 行文件（`collect.ts` / `content/index.ts` / `scanner.ts`）
评估后**决定不拆**的主要原因。

## 9. 版本库忽略清单（`.gitignore` 逐条，2026-12-02 核对）

> ⚠️ **被忽略 ≠ 可删**。下表区分「可随时重建」与「本机唯一副本」，
> 后者删了就**物理上无法重建**（原插件安装目录已被商店自动升级覆盖）。
> 判据见 `docs/delivery/SPEC.md` §A.5（发布边界）与 §8（不采集遥测）。

### 9.1 可重建 / 工具产物（删了跑命令即可恢复）

| 路径                                    | 来源                      | 恢复方式                                                     |
| :-------------------------------------- | :------------------------ | :----------------------------------------------------------- |
| `node_modules/`                         | `npm i`                   | `npm i --registry=https://registry.npmmirror.com`            |
| `dist/`                                 | `npm run build`           | `npm run build`（⚠️ build 先 `rm -r dist/`，失败会留空目录） |
| `coverage/` / `*.log` / `*.tsbuildinfo` | 测试与 tsc                | 重跑对应命令                                                 |
| `tests/comparison/results/`             | `npm run test:comparison` | 重采（每次实采都重生成）                                     |
| `tools/.fixture/`                       | 夹具缓存                  | 重生成                                                       |
| `.deltabox/` / `.workbuddy/`            | 本机会话工具数据          | 不需要                                                       |

### 9.2 逆向证据（**本机唯一副本，不可重建**）

| 路径                                     | 内容                                                  | 丢了会怎样                                                                                                                                                                                 |
| :--------------------------------------- | :---------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `recovery-v1.36.5-unpack/original-1365/` | **现行基线**完整安装副本（全部不入库）                | `npm run sync:original` / `npm run check:align` 与需取证副本的 `test:align` 用例硬失败；UI/浏览器取证失效（**构建、`npm test` 与 `npm run check` 只读 `data/site-rules.json`，不受影响**） |
| 历史基线取证目录                         | 已归档到仓库外 `~/translator-agent-recovery-archive/` | 仅影响旧基线取证追溯                                                                                                                                                                       |
| `.cache/trigram-golden/`                 | CLD 插桩 golden（可重跑探针重建）                     | `language-detect` 的 519 条差分组自动 skip（不判红）                                                                                                                                       |

更早的基线取证目录已全部移出工作区，归档于 `~/translator-agent-recovery-archive/`（不随仓库分发）。

### 9.3 取证资产全部不入库

`recovery-*/`、`.cache/`、`tests/comparison/results/` 均由 `.gitignore` 屏蔽，仓库不包含任何取证资产。

**构建与日常门禁不读取证目录**：`data/site-rules.json`（814 条站点规则）是扩展运行时数据；
原版对齐快照（出厂配置 / 语言表 / 映射文案 / 溯源）**不入库**，由 `npm run sync:align` 在执行对齐操作时
从本机取证副本动态生成到 `.cache/align/`。`npm run build` / `npm run check`（9 步）/
`npm test` 只读运行时文件，在干净 clone 上直接通过，不依赖对齐快照或取证副本。

**同步 / 对齐流程**才需要本机自备的现行 v1.36.5 取证副本：

| 读取点                                                                                 | 实际读的文件                                                                                         |
| :------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------- |
| `scripts/sync-original-baseline.mjs`（重建 `data/site-rules.json` 与 `.cache/align/`） | `recovery-v1.36.5-unpack/original-1365/default_config.json`、`content_main.js`、`locales/zh-CN.json` |
| `scripts/verify-config-parity.mjs --source=live`（§5.2 语言码表/语言名）               | `recovery-v1.36.5-unpack/original-1365/content_main.js`                                              |
| `tools/audit-text-parity.mjs --source=live`                                            | `recovery-v1.36.5-unpack/original-1365/locales/zh-CN.json`                                           |
| `scripts/gen-languages-data.mjs`（语言码表 + 6 套语言名）                              | `recovery-v1.36.5-unpack/original-1365/content_main.js`（`bi` + `nx/Hge/rx/ix/ox/ax`）               |
| `scripts/gen-ai-lang-overrides.mjs`（langOverrides）                                   | `recovery-v1.36.5-unpack/original-1365/default_config.json`                                          |
| `scripts/verify-code-parity.mjs`（`verify:parity`，原版读取列）                        | `recovery-v1.36.5-unpack/original-1365/content_main.js`                                              |
| `tools/verify-snapshot-structure.mjs`（`verify:snapshot`）                             | `tests/comparison/results/snapshot`（采集产物，不入库）                                              |

**取证目录缺失时的行为**：`npm run sync:original` 与 `npm run check:align` 直接**抛错**
并打印恢复路径（`~/translator-agent-recovery-archive/`），不静默降级。
构建、`npm test` 与 `npm run check` 只读 `data/site-rules.json` 等运行时文件（缺失该文件才失败），
不读 `.cache/align/` 对齐快照；`npm run test:align` 会自动运行 `npm run sync:align` 从取证副本生成
`.cache/align/`，其中源码 / locale 对照用例另需取证副本。
`language-detect` 的 golden 组按采集产物缺失 skip。

**干净克隆**：`npm i && npm run build`、`npm test` 与 `npm run check` 直接可用；
只有运行 `npm run sync:original` / `npm run check:align`（以及需要取证副本的 `test:align` 用例）时
才需要在本机准备 `recovery-v1.36.5-unpack/original-1365/`（含 `default_config.json` 与完整解包；
解包命令与执行提示词见 [`CONTRIBUTING.md`](../CONTRIBUTING.md)「原版基线与同步」）。
