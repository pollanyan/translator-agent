# 文档索引 · docs/

> **本文件是文档分类索引**（2026-11-11 整理），不是项目入口。
> 根目录 [`README.md`](../README.md) 才是项目主页（安装 / 使用 / 开发 / 许可）；
> 这里只负责交付件与过程性文档的分类、达标口径、生成命令与旧路径映射。
>
> 项目文档按「交付件 / 过程性」分目录：
> `delivery/` 是项目交付件，`process/` 是辅助复刻的过程性文档，`process/reports/` 全部由脚本生成。
>
> 新会话阅读顺序：`docs/delivery/SPEC.md` → `docs/delivery/DESIGN.md` →
> `docs/process/HANDOFF.md` → 需要时再查下面的账本与报告。

> **命名变更（2026-11-11）**：本文件原名 `docs/README.md`，因与根目录 `README.md`
> 同名易混淆，改为 `docs/INDEX.md`。历史记录中出现的 `docs/README.md` 均指本文件。

---

## 1. 交付件（`delivery/`）

| 文件                      | 定位                                               | 备注                                                               |
| ------------------------- | -------------------------------------------------- | ------------------------------------------------------------------ |
| `docs/delivery/SPEC.md`   | **要求与验收**：做什么 / 不做什么 / 怎么算完成     | 顶部「三条不可协商的前提」必读；§8 有 DoD 状态表                   |
| `docs/delivery/DESIGN.md` | **具体规格**：模块、数据流、协议、参数、算法、阈值 | §8 对比指标口径、§12 DOM 落点；被 `src/` `tests/` 大量注释逐节回引 |

这两份是**唯一判定依据**，改行为前先查这里，不要用过程文档里的中间结论覆盖。

## 2. 过程性 · 活跃账本（`process/`）

| 文件                                 | 定位                                                          | 状态                                               |
| ------------------------------------ | ------------------------------------------------------------- | -------------------------------------------------- |
| `docs/process/ALIGNMENT-ORIGINAL.md` | 差异账本：有意差异 D-_、原版 BUG 修复 F-_、未对齐项           | 活跃，仍是「差异必须登记」的判据                   |
| `docs/process/CODE-PARITY.md`        | 原版 ↔ 本项目逐函数对照表、801 条规则字段覆盖、保真度门禁规格 | 活跃；§1「资料现状」是建档当时的快照，已加复核注记 |
| `docs/process/COMPARISON.md`         | 对比测试**规范**：怎么比、比什么、算过、采集契约、夹具        | 活跃，与 `delivery/DESIGN.md` §8 配套              |
| `docs/process/HANDOFF.md`            | 交接：现在到哪、怎么验证、还差什么；含环境踩坑表              | 活跃；头部轮次快照见文件内「最新状态指针」         |
| `docs/process/BASELINE-HISTORY.md`   | 版本基线沿革（1.33.3 → 1.34.3 → 1.34.4）+ 旧路径映射          | 2026-11-11 由两份 DELTA 报告整合而成               |

## 3. 过程性 · 自动生成报告（`process/reports/`）

⚠️ **全是脚本产物，不要手工编辑**；重跑会整份覆盖（对比矩阵按「每个浏览器只留最后一次」重写）。
当前磁盘上是 **4 份**；表中 `COMPARISON-REPORT.md` 的旧远端口径数据已归档，下次跑 `--report` 会在此重建。

| 文件                                                 | 生成命令                                                                  | 口径 / 用途                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/process/reports/COMPARISON-REPORT-SNAPSHOT.md` | `npm run test:comparison -- --snapshot --browser=<edge\|chrome> --report` | ✅ **达标依据**：固定 DOM 快照口径，**Chrome 16/16 + Edge 16/16 = 32/32**（2026-11-13）。F-033 修好后 P4-C3 ✅；Edge P4-C4 旧 ❌ 复核为原版侧 F-034 降级态（摘掉 32 个标题元素，违反 §8.1）造成的不可比样本，按既有口径重采后四维度全 0。旧「标题覆盖差异 / FONT wrapper 结构差异 / 重采不可消除」定案均作废；阈值/归一化/比较器未改（F-029） |
| `docs/process/reports/COMPARISON-REPORT.md`          | `npm run test:comparison -- --browser=<edge\|chrome> --report`            | 常规**远端页面**口径，两侧 DOM 不对称（F-032/F-034），**不用于达标判定**；2026-11-09 及以前的旧数据已归档，运行后在此重建                                                                                                                                                                                                                     |
| `docs/process/reports/PARITY-WIRING-REPORT.md`       | `npm run verify:parity`（`npm run check` 自动跑）                         | 保真度诊断：字段零出现 / 死配置 / 未接线 / 白名单分母审计                                                                                                                                                                                                                                                                                     |
| `docs/process/reports/ORIGINAL-SOURCE-MAP.md`        | `node tools/walk-original-source.mjs --map`                               | v1.34.4 `content_main.js` 的 6929 函数分类地图（按字符偏移）                                                                                                                                                                                                                                                                                  |
| `docs/process/reports/PERFORMANCE-REPORT.md`         | `npm run test:performance`                                                | DESIGN §9 三项性能门槛实测（离线 mock，每项 3 次中位数）                                                                                                                                                                                                                                                                                      |

**判达标前先跑 `npm run verify:snapshot`**（`tools/verify-snapshot-structure.mjs`）：
校验 16 组仅译文快照的「双侧可见块数一致」。原版 Edge 仅译文×Bing 会随机进入
F-034 降级态、把 32 个标题元素从 DOM 摘掉，此时两侧 DOM 不再可比（§8.1 前提
不成立）⇒ 必须重采，不能拿它判达标。采集器 `run.ts::runCombo()` 已内置同一判据的
对称重采门；本脚本复核落盘数据。判据与五维指标无关，不碰归一化 / 比较器 / 阈值。

## 4. 旧路径解读（历史档案不改）

`CHANGELOG.md`、`.workbuddy/memory/*.md`、归档的 `DELTA-*.md` 里保留当时的路径写法，按下表解读：

| 旧写法                                                                                                                       | 现行位置                                                                      |
| ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `docs/README.md`                                                                                                             | `docs/INDEX.md`（本文件，2026-11-11 改名）                                    |
| `docs/SPEC.md` / `docs/DESIGN.md`                                                                                            | `docs/delivery/`                                                              |
| `docs/ALIGNMENT-ORIGINAL.md` / `docs/CODE-PARITY.md` / `docs/COMPARISON.md` / `docs/HANDOFF.md`                              | `docs/process/`                                                               |
| `docs/COMPARISON-REPORT*.md` / `docs/ORIGINAL-SOURCE-MAP.md` / `docs/PARITY-WIRING-REPORT.md` / `docs/PERFORMANCE-REPORT.md` | `docs/process/reports/`                                                       |
| `docs/DELTA-1.33.3-to-1.34.3.md` / `docs/DELTA-1.34.3-to-1.34.4.md`                                                          | `docs/process/BASELINE-HISTORY.md`；原文在 `~/translator-agent-docs-archive/` |
| `recovery/` / `recovery-v1.34.4/` / `recovery-v1.34.3/` / `recovery-v1.33.3/`                                                | 见 `CLAUDE.md`「逆向资产」节与 `docs/process/BASELINE-HISTORY.md` §3          |

## 5. 已归档（仓库外，未删除）

```
~/translator-agent-docs-archive/
├── DELTA-1.33.3-to-1.34.3.md                   v1.33.3→1.34.3 原报告（基线已过时）
├── DELTA-1.34.3-to-1.34.4.md                   v1.34.3→1.34.4 原报告（结论已整合进 BASELINE-HISTORY）
└── COMPARISON-REPORT.remote-2026-11-09.md      远端口径旧矩阵数据（被快照口径取代）

~/translator-agent-recovery-archive/             历史 recovery 基线（tar + originals/）
```

归档只用 `mv`、未执行删除；需要时可直接 `cp` 回工作区查阅。

## 6. 仓库根级文档与工程约定（2026-11-12）

本索引只管 `docs/` 内的分类；以下文件在**仓库根目录**，不要写进上面的分类表：

| 文件               | 定位                                                                                   |
| ------------------ | -------------------------------------------------------------------------------------- |
| `README.md`        | 项目主页：简介 / 安装 / 使用 / 开发 / 架构 / 文档 / 验收状态 / 贡献 / 许可             |
| `CONTRIBUTING.md`  | 贡献流程：开发环境、代码与测试约定、提交前门禁、PR 规范、行为准则                      |
| `LICENSE`          | **MIT**。注意 `recovery-v1.34.4-*/` 等第三方取证副本不在许可范围内（见 SPEC 附录 A.5） |
| `CLAUDE.md`        | AI 编码助手协作约定（目标、命令、架构、禁区）                                          |
| `CHANGELOG.md`     | 按轮次的流水；顶部有「最新状态指针」，**历史章节原文不回改**                           |
| `eslint.config.js` | ESLint 9 flat config（含领域误报豁免与取证资产忽略）                                   |
| `.prettierrc.json` | Prettier 3 规则（`semi: false`，贴合既有无分号风格）                                   |
| `.prettierignore`  | 排除逐字节取证资产、夹具、采集结果与生成报告，**不要缩小范围**                         |

**提交前门禁**：`npm run lint && npm run format:check && npm run check && npm run build`。

**UI 文案资产（2026-11-13）**：`tools/i18n-source.json` 是 popup / options 共 **177 条**
自有中/英文案的**唯一源**，`scripts/sync-locales.mjs --write` 派生 22 份
`public/_locales/<locale>/messages.json`（zh 中文 / 其余英文），`npm run verify:i18n`
（`--check`，已进 `check` 门禁）校验键集合、占位符一致性与代码引用无死键。
**改文案先改 `tools/i18n-source.json`，不要直接改 `messages.json`**。原版 4.18 MB
`locales.json` 属第三方素材，按 SPEC §A.1 / §A.5 不搬运。

**覆盖率口径提醒（2026-11-12 定案，补测后更新）**：Node 的 `--test-coverage-include`
**只过滤已加载文件，不会把未加载文件算进 0%**（受控实验已证）。两个口径不要混用：

- `npm run coverage`（仅 `exclude`）：82.00 / 82.28 / 68.76（行 / 分支 / 函数），
  运行时注入的 `*.cjs` shim 仍进分母；
- `npm run coverage:src`（`include='src/**/*.ts'`）：**99.26 / 91.16 / 97.69** —— **达标口径**
  （函数值在 97.65～97.69 微幅波动，以最近一次复验为准），全部 **55** 个 `src` 文件都在分母里。

突破点是让 8 个 MV3 浏览器入口**真正被单测加载**：`tests/entry/mock-env.ts` 提供
chrome + jsdom 桩，捕获 `onMessage` 监听器后用真实消息 / 点击事件驱动入口，
`content/index.ts`(1690 行)、`ui/options/index.ts`(1003 行)、`background/index.ts`(669 行)
等因此全部进入分母，不再是「只能靠 e2e」的盲区。

⚠️ **覆盖率合并的坑**：Node 原生覆盖率对**不同 URL 的同名模块只保留其中一条**，
`?scenario=N` 之类的 query 变体会丢覆盖数据（实测：同 URL 跨进程正确合并）。
需要独立模块实例时**拆成独立测试文件**，不要用 query 后缀。

`services/ai.ts`、`deepl.ts`、`gemini.ts` 已补到 100% 行覆盖。分支 <90% 只剩 5 个入口文件
（`ui/options` 75.57%、`content` 79.46%、`background` 83.78%、`scanner` 87.31%、
`in-place` 89.84%，单文件百分比同样有约 ±1pp 运行波动），剩余分支多在「真实浏览器才发生的时序 / 样式」上；
**整体指标已达标，但勿引用单文件百分比宣称「全覆盖」**。

**格式化与行号坐标**：2026-11-12 全量格式化改变了部分源码行数。历史文档中的行号一律是
「格式化前旧行号」，换算表见 `docs/delivery/SPEC.md` §A.3.1。拆分 / 移动核心源码同样会破坏坐标，
须同步更新映射；这也是三个 >1000 行文件（`collect.ts` / `content/index.ts` / `scanner.ts`）
评估后**决定不拆**的主要原因。

## 6. 版本库忽略清单（`.gitignore` 逐条，2026-12-02 核对）

> ⚠️ **被忽略 ≠ 可删**。下表区分「可随时重建」与「本机唯一副本」，
> 后者删了就**物理上无法重建**（原插件安装目录已被商店自动升级覆盖）。
> 判据见 `docs/delivery/SPEC.md` §A.5（发布边界）与 §8（不采集遥测）。

### 6.1 可重建 / 工具产物（删了跑命令即可恢复）

| 路径                                    | 来源                      | 恢复方式                                                     |
| :-------------------------------------- | :------------------------ | :----------------------------------------------------------- |
| `node_modules/`                         | `npm i`                   | `npm i --registry=https://registry.npmmirror.com`            |
| `dist/`                                 | `npm run build`           | `npm run build`（⚠️ build 先 `rm -r dist/`，失败会留空目录） |
| `coverage/` / `*.log` / `*.tsbuildinfo` | 测试与 tsc                | 重跑对应命令                                                 |
| `tests/comparison/results/`             | `npm run test:comparison` | 重采（每次实采都重生成）                                     |
| `tools/.fixture/`                       | 夹具缓存                  | 重生成                                                       |
| `.deltabox/` / `.workbuddy/`            | 本机会话工具数据          | 不需要                                                       |

### 6.2 逆向证据（**本机唯一副本，不可重建**）

| 路径                                                 | 内容                                    | 丢了会怎样                                                |
| :--------------------------------------------------- | :-------------------------------------- | :-------------------------------------------------------- |
| `recovery-v1.35.4-unpack/original-1354/`             | v1.35.4 完整安装副本（52M）             | **UI 取证全部失效**；`/tmp/o1354` 是临时副本，重启即失    |
| `recovery-v1.35.4-unpack/wakaru-unpack/`             | v1.35.4 解包 ESM 树（83M）              | 深度调用链取证失效                                        |
| `recovery-v1.34.4-unpack/wakaru-unpack/`             | v1.34.4 解包树                          | `gen-languages-data` 的语言码对照失效（门禁改跳过，不崩） |
| `recovery-v1.34.4-unpack/`（除 §6.3 的 1 份真值）    | 语义笔记 / 关键字索引 / 其余取证文件    | 证据指针失效                                              |
| `recovery-v1.34.4-functions/`（除 §6.3 的 1 份真值） | 6929 函数走读副本 + trigram 插桩 golden | `language-detect` 的 golden 缺失（该组测试自动 skip）     |

历史基线（v1.34.3 / v1.33.3）已归档到 `~/translator-agent-recovery-archive/`（tar + originals 双份）。

### 6.3 入库白名单（**只有这 5 个文件**）

被忽略目录里只有下面 5 个是**构建 / 门禁的输入**，因此用 `!` 显式放行：

| 文件                                                              | 谁在读                                                                         | 缺失后果                             |
| :---------------------------------------------------------------- | :----------------------------------------------------------------------------- | :----------------------------------- |
| `recovery-v1.35.4-unpack/original-default-config.json`            | `scripts/build.mjs`（生成 808 条站点规则）、`scripts/verify-config-parity.mjs` | **build 硬失败**（不会产出残缺扩展） |
| `recovery-v1.35.4-unpack/original-default-config.content.json`    | 保真度对照                                                                     | 对照缺一路                           |
| `recovery-v1.35.4-functions/original-default-config.content.json` | `scripts/verify-config-parity.mjs`                                             | 门禁比对缺一路                       |
| `recovery-v1.34.4-unpack/original-default-config.json`            | `gen-ai-lang-overrides` 等生成器                                               | 生成器不可复跑                       |
| `recovery-v1.34.4-functions/original-default-config.content.json` | `scripts/verify-config-parity.mjs`                                             | 门禁比对缺一路                       |

**干净克隆后的门禁行为**（已实测）：

- `npm run check` ✅ 通过 —— `verify-config-parity` 对缺失的 `wakaru-unpack/`
  证据**跳过并打印「跳过 语言码表逐字比对（原版证据文件缺失，非失败）」**，
  绝不判红（产物 `src/shared/languages-data.ts` 已入库）。
- `npm run build` ✅ 通过 —— 3 个入库真值随仓库下发。
- 需要原版证据的**重生成命令**（`gen-languages-data` / `gen-ai-lang-overrides` /
  `walk-original-source` / `verify-code-parity` 的「原版读取」列）在干净克隆里
  **不可用**，这是有意设计：它们只在持有取证副本的机器上运行。
