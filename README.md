# translator-agent

双语沉浸式网页翻译扩展（Chromium / Edge，Manifest V3）。

基于对 **Immersive Translate v1.34.4** 的逆向行为分析**重新实现**——
复刻其可观察行为、代码逻辑与配置，不搬运原插件的构建产物与源码文本。

- 规格：[`docs/SPEC.md`](docs/SPEC.md)（要求与验收）
- 设计：[`docs/DESIGN.md`](docs/DESIGN.md)（具体规格）
- 逆向证据：[`recovery/`](recovery/)（v1.34.4 解包产物）

---

## 环境要求

| 项 | 版本 |
|---|---|
| Node | **24.21**（原生类型剥离，`.ts` 测试可直接 `node --test` 运行） |
| 浏览器 | Edge ≥ 120（开发主用）／ Chrome ≥ 120（收尾一起验） |
| 逆向解包 | `wakaru` 1.14.0（已全局安装） |

> **不要引入 ts-node / ts-jest** —— Node 24 自带类型剥离。
>
> 项目基线是 Node 24.21；**不因本机环境上调版本**。2026-11-05 在 macOS +
> Node 22.22.2 上实测 `npm run check` / `npm run test:comparison:fixtures` /
> `npm run build` 全部通过（22.x 仍在维保期，EOL 2027-04-30），
> `.ts` 测试可直接 `node --test` 运行，无需额外转译器。
> 浏览器 e2e 用 `MT_E2E=1` 显式开启（默认不进 `npm test`）；可执行文件依次尝试
> `/usr/bin/*`（Linux）与 `/Applications/*.app/Contents/MacOS/*`（macOS），
> 也可用 `BROWSER_PATH` / `CHROME_PATH` / `EDGE_PATH` 覆盖。
> macOS 实测真浏览器 e2e 15/15、性能门槛 4/4；品牌版 Chrome 不加载未打包扩展（已知限制，见 `docs/HANDOFF.md`）。

---

## 命令

```bash
npm i --registry=https://registry.npmmirror.com   # 装依赖（国内镜像）
```

| 命令 | 作用 |
|---|---|
| `npm run build` | esbuild 打包到 `dist/` |
| `npm run watch` | 打包 + watch |
| `npm run typecheck` | `tsc --noEmit`（DOM 上下文） |
| `npm run typecheck:worker` | `tsc --noEmit`（Service Worker 上下文） |
| `npm test` | `node --test "tests/**/*.test.ts"`（618 个单测；e2e 默认不跑） |
| `MT_E2E=1 NO_SANDBOX=1 node --test --test-concurrency=1 "tests/e2e/*.test.ts"` | 真浏览器 e2e（macOS 15/15；Linux 改用 `xvfb-run -a`） |
| `npm run test:performance` | DESIGN §9 三项性能门槛 + D-027 loading 回归（4/4），报告 `docs/PERFORMANCE-REPORT.md` |
| `npm run test:comparison` | 对比采集/报告；`--repeat=N` 多次采样取中位数（F-030） |
| `node tools/compare-request-bodies.mjs --engine=bing` | 双侧离线请求体逐字符比对（先跑 `capture-original-network.mjs --offline` 两侧） |
| `npm run coverage` | 带覆盖率的单测 |
| `npm run verify:config` | **配置保真度校验**（对照原版 `default_config.json`） |
| `npm run security:scan` | **semgrep 安全扫描** |
| `npm run check` | typecheck + typecheck:worker + test + verify:config |
| `npm run clean` | 清理 `dist/` |

单文件与单用例：

```bash
node --test tests/content/renderer.test.ts
node --test --test-name-pattern="段落门槛" "tests/**/*.test.ts"
```

---

## 在浏览器中加载

1. `npm run build` → 产出 `dist/`
2. Edge 打开 `edge://extensions`
3. 开启「开发人员模式」
4. 「加载解压缩的扩展」→ 选择 `dist/` 目录

无头验证：

```bash
xvfb-run -a /usr/bin/microsoft-edge --load-extension=dist ...
```

---

## 架构

```
src/
  shared/       跨上下文共享
    schema/     zod schema（配置的单一事实来源）
    protocol/   消息协议（§11）
    providers/  提供商目录数据（无 zod，供 UI 直接引用）
    constants.ts / lang.ts / text.ts / url.ts / safe-regex.ts
  background/   Service Worker：翻译请求、调度、限流、降级、配置持久化
    services/   服务基类 + Google / Bing / DeepL / OpenAI / Claude / Gemini
  content/      内容脚本：DOM 扫描、段落切分、译文 DOM 构造
  ui/popup/     工具栏弹窗
  ui/options/   设置页（含 AI 引擎配置界面）
  styles/       注入样式
```

依赖单向，禁止环。`src/background` 只依赖 `src/shared`。

**双 tsconfig** —— DOM 与 WebWorker 的 lib 不能放进同一个 program：

- `tsconfig.json` → lib `ES2022 + DOM + DOM.Iterable`，types `chrome + node`
- `tsconfig.worker.json` → lib `ES2022 + WebWorker`，types `chrome`

> **import 扩展名**：Node 24 的类型剥离要求相对导入带 **`.ts`** 后缀
> （如 `import { x } from './base.ts'`），故 tsconfig 开了 `allowImportingTsExtensions`。
> 这与 esbuild 兼容。

---

## 证据指针

实现严格以 `recovery/` 下的 v1.34.4 逆向证据为准，代码注释标注证据位置。常用入口：

| 主题 | 文件 |
|---|---|
| DOM 类名常量表 | `recovery/wakaru-unpack/content_main/Se.js:195-320` |
| 译文 DOM 构造逻辑 | `recovery/wakaru-unpack/content_main-entry-auto/chunk_MN.js` |
| 服务基类（限流/并发/重试） | `recovery/wakaru-unpack/content_main/qn.js:64-250` |
| Google 协议 | `recovery/wakaru-unpack/content_main/EP.js:487` |
| Bing 协议 | `recovery/wakaru-unpack/content_main/k6.js:21,388` |
| 段落 inline/block 判定 | `recovery/wakaru-unpack/content_main-entry-auto/chunk_kce.js:120` |
| 消息封装 | `recovery/wakaru-unpack/content_main/gK_2.js`（`Me` / `xPe`） |

---

## 复刻口径

处于**改造期**（SPEC §3.3，第十六轮起已切换）：复刻已完成，进入按验收阈值收敛阶段。

翻译质量主线已收敛：Chrome 快照对比 **16/16**、Edge **15/16** 达标（唯一未达标的
Edge P4-C4 已铁证为原版 Edge 覆盖度波动 F-034，非我方缺陷）。对比矩阵的
「多译/漏译/措辞/落点」达标口径详见 DESIGN §8.4/§8.5。

差异全部登记在 [`docs/ALIGNMENT-ORIGINAL.md`](docs/ALIGNMENT-ORIGINAL.md)：
- §2 有意差异（含「措辞不判达标」「s2 降级链发送语义」等定案项）
- §2.1 已知外部差异（原版配置 vs 厂商现状）
- §3 原插件 BUG 修复

版本间差异见 [`docs/DELTA-1.33.3-to-1.34.3.md`](docs/DELTA-1.33.3-to-1.34.3.md) 与 [`docs/DELTA-1.34.3-to-1.34.4.md`](docs/DELTA-1.34.3-to-1.34.4.md)。
对比测试规范见 [`docs/COMPARISON.md`](docs/COMPARISON.md)。

---

## 禁区

- 不得复用 `translator-agent-backup2/src/`——上一版边复刻边改造，BUG 太多而放弃
- 不得搬运原插件的构建产物、混淆源码文本、品牌名、图标、`_locales` 会员文案
- 配置复刻 = **我们支持的字段逐字段对齐**（映射表见 DESIGN §10.1），不是整体搬运 `default_config.json`
