# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目

`translator-agent` —— Chromium 扩展形态的网页翻译插件（Manifest V3，Edge / Chrome）。

目标：复刻 Immersive Translate **v1.34.4** 的**可观察行为、代码逻辑与配置**，但代码是**全新实现**（不搬运原插件的构建产物与源码文本）。

**当前处于实现阶段（第一版）**：`src/`、`scripts/`、`tests/` 已就位，`npm run check` 全绿。
规格全在 `docs/`；实现严格按 `docs/DESIGN.md` 走，每个行为点回引其中的证据指针。

## 开工前必读

先读 `docs/SPEC.md`（需求与验收，顶部有「三条不可协商的前提」）和 `docs/DESIGN.md`（具体规格）。

三条铁律：

1. **SPEC = 要求与验收，DESIGN = 具体规格。** 具体规格不要写进 SPEC。
2. **实现依据 = 原插件 v1.34.4 的逆向证据**（`recovery/` + 原插件安装目录）。无证据不实现；代码注释必须标注证据指针。
3. **`translator-agent-backup2` 不是实现依据**，不得复用其 `src/` 实现代码。

阶段制（SPEC §3.3）：**复刻期零改进**——只允许修可复现的 BUG 且须逐条登记；达到验收阈值后才进入改造期。

## 命令

| 命令 | 作用 | 现状 |
| --- | --- | --- |
| `npm run build` / `npm run watch` | esbuild 打包到 `dist/` | ✅ |
| `npm run typecheck` | `tsc --noEmit`，DOM 上下文 | ✅ |
| `npm run typecheck:worker` | Service Worker 上下文类型检查 | ✅ |
| `npm test` | `node --test "tests/**/*.test.ts"` | ✅ **411 / 411**（2026-11-07，macOS + Node 22.22.2 实测；0 失败 / 0 cancelled）。第十七轮 +25 条（多次采样中位数判据、D-026 请求体空格、D-027 loading）；第十八轮 +10 条（短 CODE 编号、裸 URL、rich 标志接线）；第十九轮 +26 条（配置契约与页面差异分类）；第二十轮 +27 条（`hce` 8、`Tce` 6、站点规则覆盖 3、`mutation-filter` 10）；第二十一轮 +27 条（浮动块样式 10、`Hre` 修复 2、`Ore` 回退 4、`I9` 转义 6、整页口径规则 5）。`npm run check` 已接入 `verify:parity` 接线门禁。e2e 由 `MT_E2E=1` 显式开启，见下一行 |
| `MT_E2E=1 NO_SANDBOX=1 node --test --test-concurrency=1 "tests/e2e/*.test.ts"` | 真浏览器 e2e（macOS；Linux 换成 `xvfb-run -a`） | ✅ **13 / 13**；⚠️ 品牌版 Chrome 156 加载不了未打包扩展（已知限制，见 §环境） |
| `npm run test:performance` | DESIGN §9 三项性能门槛 + D-027 loading 回归 | ✅ **4 / 4**（214 ms / 322 ms / 259 ms，报告 `docs/PERFORMANCE-REPORT.md`） |
| `npm run coverage` | 带覆盖率的单测 | ✅ |
| `npm run verify:config` | 配置保真度校验（对照原版 config） | ✅ |
| `npm run security:scan` | semgrep 安全扫描 | ✅ 零告警（2026-11-05 macOS 复跑，semgrep 1.183.0；缺命令时 `uv tool install semgrep`） |
| `npm run test:comparison:fixtures` | 夹具页精确断言（对原插件实采的黄金样本） | ✅ 9 条 |
| `npm run check` | typecheck + worker + test + verify:config | ✅ |

单文件与单用例：

```bash
node --test tests/content/renderer.test.ts
node --test --test-name-pattern="段落门槛" "tests/**/*.test.ts"
```

装依赖走国内镜像（本机到 registry.npmjs.org 慢）：

```bash
npm i --registry=https://registry.npmmirror.com
```

## 架构（规划见 DESIGN §1）

```
src/
  shared/      跨上下文共享：zod schema、消息类型、常量、语言/URL 工具
  background/  Service Worker：翻译请求、调度、限流、降级、配置持久化
  content/     内容脚本：DOM 扫描、段落切分、翻译标记注入、渲染
  ui/popup/    工具栏弹窗
  ui/options/  设置页（含 AI 引擎配置界面）
```

依赖单向，禁止环。`src/background` 只允许依赖 `src/shared`。

MV3 硬约束：content script 与 service worker 必须产出为**单文件、无 import**（esbuild bundle）；`tsc` 只做类型门禁，不产出运行代码。

**双 tsconfig**——DOM 与 WebWorker 的 lib 不能放进同一个 program（会重复声明）：

- `tsconfig.json` → lib `ES2022 + DOM + DOM.Iterable`，types `chrome + node`，include `src`（排除 `src/background`）与 `tests`
- `tsconfig.worker.json` → lib `ES2022 + WebWorker`，types `chrome`，include `src/background`

`erasableSyntaxOnly` 禁止 enum / namespace / 参数属性 / 装饰器——保证 Node 的类型剥离与 esbuild 行为一致。

配置 schema 一律用 **zod**（运行时校验 + `z.infer` 反推类型），放在 `src/shared/schema/`；schema 是配置的单一事实来源。

## 环境

- **Node 24.21**：原生类型剥离，`.ts` 测试可直接 `node --test` 运行，**不要引入 ts-node / ts-jest**
  - 本机 worktree（macOS）实测 **Node 22.22.2** 同样跑通 `npm run check` /
    真浏览器 e2e / `npm run build`（2026-11-05）。22.x 维保到 **2027-04-30**，
    **不因此上调或下调项目基线**；WorkBuddy 的非交互 shell 会把
    `~/.workbuddy/binaries/node/versions/22.22.2-6/bin` 放在 PATH 最前面，
    交互式 zsh 走 nvm 的 v26.13.0 —— 只是 PATH 差异，不是版本要求变更。
- **浏览器验证**：Edge `/usr/bin/microsoft-edge` 为主，Chrome `/usr/bin/google-chrome` 最终一起验；无头用 `xvfb-run`
  - macOS worktree 用 `/Applications/*.app/Contents/MacOS/*`。**Chrome 136+ 默认 profile
    不能开调试端口**，对比矩阵要另起独立 `--user-data-dir` 实例；CDP 可能绑在
    IPv6 `[::1]:9222`（`--attach` 要写 `[::1]`）。完整步骤见 `docs/HANDOFF.md` §5.1.0。
  - ⚠️ **品牌版 Chrome 153 禁止加载未打包扩展**（命令行 / CDP / BiDi 三条路都实测不通）——
    Chrome 侧要走「人工加载扩展 + 采集器 `--attach` 接管」，步骤见 `docs/HANDOFF.md` §5.1
- **逆向解包**：`wakaru` 1.14.0 已全局安装（`wakaru` / `wakaru unpack --help`）
- 原插件安装目录（逆向来源，不作再分发）：
  `/home/yanbaoliang/.config/microsoft-edge/Default/Extensions/amkbmndfnliijdhojkpoglbnaaahippg/1.34.4_0`

## recovery/ —— 逆向证据

- 现有内容基于 **v1.34.4**（**2026-10-27 已重跑完成**，脚本见 `tools/reverse/`）；
  上一版证据层留在 `recovery-v1.34.3/`（diff 基准），差异报告 `docs/DELTA-1.34.3-to-1.34.4.md`
- `recovery-v1.33.3/` —— v1.33.3 的完整基线（**含解包层**，差异比对的唯一基准；勿删）
- `recovery/wakaru-unpack/<bundle>/` —— strict 解包（ESM 模块树）；`-entry-auto/` 是 strict 遗留 `entry.js` 的再拆分
- `recovery/original-services-index.json` —— **103** 个服务的注册表索引（`limit` / `concurrencyLimit` / `enableRichTranslate` / `maxTextGroupLengthPerRequest` 等字段名以它为准）
- `recovery/original-default-config.json` / `.content.json` —— 原版完整配置（服务定义、主题、**801 条站点规则**、提示词）
- `recovery/deobfuscated/content_main/` —— 关键服务模块的可读副本
- `recovery/semantic-notes/` —— 符号 → 语义映射表（端点、协议、提示词）
- `recovery/key-modules-scan.json` —— 关键字 → 模块文件 的反向索引（由功能找源码）

**关键证据定位**（实现时按此找证据，见 `recovery/README.md` 的完整索引）：
DOM 类名常量 `content_main/Se.js:297-309`；服务基类 `content_main/qn.js:64-250`；
Google 协议 `content_main/DP.js:487`；Bing 协议 `content_main/I6.js:21,369`；
段落 inline/block 判定 `content_main/entry.js:18094`；
译文 DOM 构造 `content_main/entry.js:17611`（类名表）、`17695`（容器构造）；
仅译文 in-place mapping `content_main/entry.js:19768`（`ode`）、`19673`（`Cqe`）；
富文本占位符 `content_main/entry.js:18046`（`Rce`）、`mK_2.js:18773`（`jre`）。

> ⚠️ **产物里的模块名每次构建都会漂移**（1.34.3 的 `EP.js` 在 1.34.4 叫 `DP.js`）。
> 换版本后不要按文件名找证据，要按**被引用的那行代码内容**重新定位。

## 禁区

- 不得复用 `translator-agent-backup2/src/`——上一版边复刻边改造，BUG 太多而放弃
- 不得搬运原插件的构建产物、混淆源码文本、品牌名、图标、`_locales` 会员文案
- 配置复刻 = **我们支持的字段逐字段对齐**（映射表见 DESIGN §10.1），不是整体搬运 `default_config.json`
