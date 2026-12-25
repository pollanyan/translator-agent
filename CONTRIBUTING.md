# 贡献指南

感谢你愿意为 translator-agent 投入时间。这是一个以 **MIT 许可**开源的双语网页翻译扩展，
欢迎任何形式的贡献：报告问题、补充语言、改进文档，或提交代码。

## 从哪里开始

| 想做的事                | 建议入口                                                                                                                               |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 报告问题 / 提出功能建议 | 先开一个 Issue，附上复现步骤、浏览器与版本、控制台报错                                                                                 |
| 改代码                  | 先读 [`docs/delivery/SPEC.md`](docs/delivery/SPEC.md)（要求与验收）和 [`docs/delivery/DESIGN.md`](docs/delivery/DESIGN.md)（具体规格） |
| 改文档                  | 文档分类与旧路径映射见 [`docs/INDEX.md`](docs/INDEX.md)                                                                                |
| 了解项目约定            | [`CLAUDE.md`](CLAUDE.md)（AI 协作约定）与 [`docs/process/HANDOFF.md`](docs/process/HANDOFF.md)（交接与遗留）                           |

**行为规格以交付件为准。** 如果你的改动会带来有意的行为偏差，请先在 Issue 里说明动机，
并登记到 `docs/process/ALIGNMENT-ORIGINAL.md`；不要直接改核心翻译链路而不留记录。

对比测试是衡量行为一致性的手段：**不得为了让矩阵通过而调整归一化规则、比较器或阈值**。
口径本身的变更需要单独论证与记录。

## 开发环境

| 项       | 要求                                                                                 |
| -------- | ------------------------------------------------------------------------------------ |
| Node.js  | `>= 22.18`（项目基线 24.21；依赖 Node 原生类型剥离，`.ts` 测试可直接 `node --test`） |
| 浏览器   | Edge ≥ 120 / Chrome ≥ 120                                                            |
| 包管理器 | npm（**不要**引入 `ts-node` / `ts-jest`）                                            |

```sh
git clone <仓库地址>
cd translator-agent
npm install          # 国内网络可加 --registry=https://registry.npmmirror.com
npm run build        # 产物写入 dist/
```

然后在 `edge://extensions`（或 `chrome://extensions`）开启「开发人员模式」，
点「加载解压缩的扩展」并选择 **`dist/`** 目录。

> **macOS 提示**：若 `node_modules/@esbuild/` 只有 `linux-x64`，构建会报平台二进制错误，
> 补装 `npm install --no-save --package-lock=false @esbuild/darwin-arm64@0.25.12` 即可。
> 构建脚本会**先清空 `dist/` 再打包**，失败后请立即重跑一次成功构建恢复产物。

## 代码约定

- **双 tsconfig**：`tsconfig.json`（DOM 上下文）与 `tsconfig.worker.json`（Service Worker）
  必须分开，两套 lib 放进同一 program 会重复声明。`tsc` 只做类型门禁，不产出运行代码。
- **MV3 硬约束**：content script 与 service worker 的产出是**单文件、无 import** 的 esbuild bundle。
- **相对导入带 `.ts` 后缀**（`import { x } from './base.ts'`），配合 `allowImportingTsExtensions`。
- **`erasableSyntaxOnly`**：禁用 `enum` / `namespace` / 参数属性 / 装饰器。
- **配置单一事实来源**：schema 一律用 `zod` 写在 `src/shared/schema/`，用 `z.infer` 反推类型。
- **依赖单向、禁止环**：`src/background` 只允许依赖 `src/shared`。
- **不采集遥测**：翻译文本只发往用户所选服务商；API Key 只存 `chrome.storage.local`，不落文件、不回显。
- **样式**：共用 `src/styles/common.css` 的 design token；新增样式优先用 CSS 自定义属性，
  并兼顾 `prefers-color-scheme` / `prefers-reduced-motion` 与键盘焦点可见性。

代码格式与静态检查由 ESLint 9（flat config）+ Prettier 3 负责：

```sh
npm run lint             # 静态检查
npm run lint:fix         # 自动修复可修复项
npm run format           # 全量格式化
npm run format:check     # 只检查不写入
```

`.prettierignore` 与 `eslint.config.js` 里的 `ignores` 排除了逆向取证副本、测试夹具、
采集结果与脚本生成报告 —— 这些是逐字节比对的资产，不要格式化它们。

## 测试

| 位置 / 后缀             | 是否进 `npm test` | 说明                                                               |
| ----------------------- | ----------------- | ------------------------------------------------------------------ |
| `tests/**/*.test.ts`    | ✅                | 单元 / 集成测试与带环境变量 guard 的 e2e；e2e 未设环境变量时 skip  |
| `tests/align/*.test.ts` | ❌                | 原版对齐测试，由 `npm run test:align` / `npm run check:align` 运行 |
| `*.spec.ts`             | ❌                | 唯一的 `tests/e2e/performance.spec.ts`：真浏览器性能测量           |

`.spec.ts` 是**刻意保留的例外**，靠后缀避开默认门禁的 glob，由 `npm run test:performance`
（设 `MT_PERF=1`）显式运行。**不要为了命名统一而把它改成 `.test.ts`** —— 那会让
`npm test` 真起浏览器并改变测试统计口径。

`tests/align/` 是原版对齐测试：依赖动态生成的对齐快照 `.cache/align/` 或本机取证副本
（`recovery-v1.36.5-unpack/`），只在修 BUG、补复刻遗漏或同步原版新版本时运行。
`npm run test:align` 会先运行 `npm run sync:align`，从本机取证副本生成 `.cache/align/`（不入库）。
正常构建、`npm test` 与 `npm run check` 不读取它们，也不依赖对齐快照或取证副本。

```sh
npm test                                    # 全部日常单测（不含 tests/align/）
npm run test:align                          # 原版对齐测试（自动运行 sync:align 生成 .cache/align/，部分用例需取证副本）
node --test tests/content/renderer.test.ts  # 单文件
node --test --test-name-pattern="段落门槛" tests/content/renderer.test.ts   # 单用例
npm run coverage                             # 带覆盖率的日常单测
MT_E2E=1 NO_SANDBOX=1 node --test --test-concurrency=1 "tests/e2e/*.test.ts"
npm run test:performance                    # 性能门槛
npm run test:comparison:fixtures             # 夹具精确断言
```

新增行为请同时补单测；涉及 DOM 落点或译文渲染的改动，建议再跑一次
`npm run test:comparison -- --snapshot --browser=edge --report` 做前后对照。

## 提交前门禁

```sh
npm run lint && npm run format:check && npm run check && npm run build
```

`npm run check` 是**九步**日常门禁，全部读取仓库内运行时文件（不依赖取证副本，
也不依赖动态对齐快照 `.cache/align/`）：
`lint` → `format:check` → `typecheck` → `typecheck:worker` → `test` →
`audit:manifest --strict` → `verify:i18n` → `audit:ui-controls --strict` →
`audit:doc-facts --strict`。

需要原版对齐基线或取证副本的检查已拆到 **`npm run check:align`**（含 `test:align`、
`verify:config`、`audit:text` 等），只在修 BUG、补复刻遗漏或同步原版新版本时运行，详见下文
「[原版基线与同步](#原版基线与同步)」一节。

请确认构建后 `dist/site-rules.json` 是 **814 条**站点规则。
`docs/process/reports/` 下的报告是脚本生成的，重跑会整份覆盖，**不要手工编辑**；
若门禁自动刷新了报告时间戳，提交前把时间戳差异还原，避免混入无关 diff。

## 原版基线与同步

本项目是独立扩展：**正常构建、检查与测试不依赖取证资产，也不依赖任何原版对齐快照**。
只有修 BUG、补复刻遗漏，或原版 Immersive Translate 发布新版本需要同步时，才执行本节的对齐动作。

### 数据分层

仓库内 `data/` 只保留**扩展运行时数据**；原版对齐快照**不入库**，在执行对齐操作时从原版取证副本
动态生成到 `.cache/align/`（`.cache/` 已被 `.gitignore` 整目录忽略）：

| 路径                                   | 定位                         | 内容与来源                                                                                 | 消费方                                                   | 入库 |
| -------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------- | ---- |
| `data/site-rules.json`                 | **扩展运行时数据**           | 原版 `default_config.json` 的 `rules` 数组（814 条站点规则，语义原样导出）                 | `npm run build`（写入 `dist/site-rules.json`）、规则单测 | ✅   |
| `.cache/align/original-config.json`    | 原版对齐快照（仅对齐路径）   | 原版 `default_config.json` 去掉 `rules` 后的其余顶层键（170 项）                           | 对齐检查 `npm run verify:config`（默认读缓存）           | ❌   |
| `.cache/align/original-languages.json` | 原版对齐快照（仅对齐路径）   | 由原版 `content_main.js` 的 128 个语言码与 6 套语言名表整理而来（外加 `<all>`，共 129 条） | `npm run verify:config`、`npm run test:align`            | ❌   |
| `.cache/align/original-zh-cn.json`     | 原版对齐快照（仅对齐路径）   | 原版 `locales/zh-CN.json` 的子集（已建立映射的 445 条中文文案）                            | `npm run audit:text`、`npm run test:align`               | ❌   |
| `.cache/align/baseline.json`           | 对齐快照元数据（仅对齐路径） | 本项目生成的溯源元数据：来源版本、源文件 SHA-256 与条目数                                  | 溯源与 `npm run sync:original` 变更摘要                  | ❌   |

**为什么这样分层**：

- `data/site-rules.json` 属于扩展本身：`npm run build` 要把它作为 JSON 数据文件打进扩展
  （`dist/site-rules.json`），干净 clone 必须能直接构建。
- `.cache/align/` 只服务于原版对照：`verify:config`（出厂默认值 / 语言表 / 规则条数对账）、
  `audit:text`（已映射中文文案逐字比对）与 `test:align`（原版基线 / 原版源码对照测试）
  只在 `npm run check:align` / `npm run test:align` 或显式对齐命令中运行，**不属于**
  `npm run check` / `npm test`。它们是同步产物，不要手工编辑，也不提交进仓库。
- 对比采集、原版源码走读与 live 对齐仍使用本机取证副本 `recovery-*/`（不入库）；
  需要时按本节准备。

**何时同步**：修 BUG、补复刻遗漏或原版发布新版本、决定对齐时，先准备原版取证副本，再运行：

```sh
npm run sync:original             # 重建 data/site-rules.json 与 .cache/align/，并打印变更摘要
npm run sync:original -- --check  # 只比较 data/site-rules.json，不写盘；不一致退出码 1
npm run sync:align                # 只生成 .cache/align/（test:align 前置，已自动执行）
npm run test:align                # 自动运行 sync:align 后跑对齐测试
npm run check:align               # 对齐门禁（含 live 校验、test:align 等）
```

完整的同步步骤见下文「同步与对齐步骤」。

**来源与边界**：数据提取自原版 v1.36.5 的安装副本（`recovery-v1.36.5-unpack/original-1365/default_config.json`、
`content_main.js`、`locales/zh-CN.json`）。解包副本本身仍不入库、不作再分发
（`docs/delivery/SPEC.md` 附录 A.5）；`data/site-rules.json` 作为扩展运行时数据随仓库以 MIT 分发，
第三方事实数据的权利边界见附录 A.5，需要商用再分发时请自行确认上游权利。
取证副本 `recovery-*/` 与对比采集结果同样不入库（见 `SPEC.md` §A.5 与 `docs/INDEX.md` §6）。

**原版副本只有一个**（F-353）：所有工具统一经 `tools/lib/original-plugin.mjs` 解析
`recovery-v1.36.5-unpack/original-1365/`，**版本不符直接抛错**，显式指定
`ORIGINAL_PLUGIN_PATH` 时**不静默回退**。需要历史基线对照时，从仓库外归档解到临时目录，
不要放回工作区。请勿把新增取证文件提交进仓库。

### 准备原版副本（解包）

> 以下命令中的 `v1.36.5` / `recovery-v1.36.5-unpack/original-1365` 是当前基线；
> 对齐新版本时替换为新版本号与对应目录名（见下一节步骤 1）。

需要区分两层产物：

| 产物                                      | 用途                                                                                                                                             | 是否入库 |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| `recovery-<版本>-unpack/original-<简写>/` | 原版扩展目录：`manifest.json`、`default_config.json`、`content_main.js`、`locales/zh-CN.json` 等；`sync:original` / `check:align` 与对比工具读取 | ❌       |
| `<输出目录>/wakaru-unpack/`               | `wakaru` strict / auto 反混淆出的模块树，供人工阅读源码与定位函数                                                                                | ❌       |

`sync:original` / `check:align`（及部分需要原版源码或中文包的对齐测试）需要第一层；
构建与日常 `npm run check` / `npm test` 直接读仓库内运行时数据 `data/site-rules.json`，
不依赖取证副本；对齐快照 `.cache/align/` 在每次对齐操作前由同步脚本从取证副本动态生成（不入库）；
`wakaru` 解包不参与构建或门禁。

#### 方式 A：从本机已安装的扩展复制（推荐）

```sh
# 默认复制到 recovery-v1.36.5-unpack/original-1365/（目标已存在时拒绝覆盖）
node tools/prepare-original-plugin.mjs

# 自动扫描找不到时（macOS TCC 无权限 / 自定义 profile）：显式指定源目录
node tools/prepare-original-plugin.mjs \
  --source="$HOME/Library/Application Support/Google/Chrome/Default/Extensions/bpoadfkcbjbfhfodiogcnhhhpibjhbnh/1.36.5_0" \
  --dest=recovery-v1.36.5-unpack/original-1365
```

源目录必须包含 `manifest.json`。macOS 若提示无权读取浏览器目录，请为终端开启
「系统设置 → 隐私与安全性 → 完全磁盘访问」，或用 `--source=<扩展目录>` 直接指定。
脚本会跳过 `_metadata/`（Chrome 不接受带它的「已解压的扩展程序」目录），并打印版本是否与基线一致。

#### 方式 B：下载 Chrome 应用商店 CRX 并解包

商店版原版扩展 ID 是 `bpoadfkcbjbfhfodiogcnhhhpibjhbnh`（与 Edge / Linux 安装目录里的 ID 不同）。
目标目录若已存在会按文件覆盖，建议先自行移走旧目录：

```sh
curl -L -s --max-time 60 -o /tmp/translator-agent-original.crx \
  'https://clients2.google.com/service/update2/crx?response=redirect&prodversion=156.0&acceptformat=crx2,crx3&x=id%3Dbpoadfkcbjbfhfodiogcnhhhpibjhbnh%26uc'

python3 - recovery-v1.36.5-unpack/original-1365 <<'PY'
import io, json, os, struct, sys, zipfile
src, dest = '/tmp/translator-agent-original.crx', sys.argv[1]
data = open(src, 'rb').read()
if data[:4] != b'Cr24':
    raise SystemExit('不是 CRX：' + src)
hlen = struct.unpack('<I', data[8:12])[0]
with zipfile.ZipFile(io.BytesIO(data[12 + hlen:])) as z:
    for info in z.infolist():
        name = info.filename
        if name.startswith(('_metadata/', '__MACOSX', '/')):
            continue
        target = os.path.abspath(os.path.join(dest, name))
        if not target.startswith(os.path.abspath(dest) + os.sep):
            continue
        if info.is_dir():
            os.makedirs(target, exist_ok=True)
        else:
            os.makedirs(os.path.dirname(target), exist_ok=True)
            with z.open(info) as f, open(target, 'wb') as out:
                out.write(f.read())
manifest = json.load(open(os.path.join(dest, 'manifest.json'), encoding='utf-8'))
print('解包完成：version =', manifest.get('version'))
PY
```

`tools/chrome-matrix-setup.mjs` 在默认目录缺失时也会从同一端点下载并解包，但它还会检查
`dist/` 并连接 `CDP_URL`（默认 `http://[::1]:9222`），适合采集矩阵前使用。

#### 反向工程 / 反混淆（可选，不参与构建）

要阅读混淆 bundle 的函数结构时再运行。`node tools/walk-original-source.mjs` 直接读
`content_main.js` 解析函数边界，不需要先跑 wakaru：

```sh
node tools/walk-original-source.mjs --list          # 列出函数与偏移
node tools/walk-original-source.mjs --fn=<函数名>   # 打印函数体
node tools/walk-original-source.mjs --grep=<关键词> # 按名字 / 函数体搜索
```

需要完整模块树时使用 `wakaru`（本项目实测 1.14.0）：

```sh
# 对全部原版 bundle 依次执行 strict 与 auto，输出到临时目录
tools/reverse/unpack.sh recovery-v1.36.5-unpack/original-1365 /tmp/original-1365-wakaru

# 或只解一个 bundle（以 content_main.js 为例）
wakaru --unpack=strict --provenance -o /tmp/original-1365-wakaru/content_main \
  recovery-v1.36.5-unpack/original-1365/content_main.js
wakaru --unpack=auto -o /tmp/original-1365-wakaru/content_main-auto \
  /tmp/original-1365-wakaru/content_main/entry.js
```

`wakaru-unpack/` 是可选的临时阅读材料：可输出到 `recovery-<版本>-unpack/wakaru-unpack/`
（本机已为 v1.36.5 生成，位于 `recovery-v1.36.5-unpack/wakaru-unpack/`）或 `/tmp`；
`recovery-*/` 已被 `.gitignore` 屏蔽，**都不要提交进仓库**（也不要 `git add -f`）。
脚本覆盖 `content_main.js`、`options.js`、`options_v2.js`、`side-panel.js`、`popup.js`、
`background.js`、`offscreen.js`、`content_guard.js`，只解单个用 `tools/reverse/unpack-one.sh`；
兼容 macOS 自带 bash 3.2。
实现依据仍是原版 bundle / 运行行为；走读与反混淆结果用于定位函数、配置字段与行号，
源码注释里要写明证据位置。

### 同步与对齐步骤

原版发布新版本、决定对齐时，按以下步骤执行：

1. **更新基线标识**：修改 `tools/lib/original-plugin.mjs` 的 `BASELINE_VERSION`、
   `REPO_ORIGINAL_DIR` 与 `resolveOriginalPluginDir()` 中的仓库内路径；用
   `rg '1\.36\.5|original-1365|recovery-v1\.36\.5'` 搜出 `scripts/`、`tools/`、`tests/`
   里硬编码的旧版本号与旧路径并同步替换（只替换现行引用，历史流水记录保留原文）。
2. **准备新版原版副本**：用上一节任一方式放到新的
   `recovery-<版本>-unpack/original-<简写>/`，确认 `manifest.json` 的 `version` 等于
   `BASELINE_VERSION`，且 `default_config.json`、`content_main.js`、`locales/zh-CN.json` 齐全。
3. **生成并查看基线差异**：

   ```sh
   npm run sync:original             # 重建 data/site-rules.json 与 .cache/align/，并打印变更摘要
   npm run sync:original -- --check  # 只比较 data/site-rules.json 不写盘；不一致退出 1
   ```

   `data/site-rules.json` 是随仓库分发的生成产物，不要手工编辑；来源变化后重新运行同步脚本。
   `.cache/align/` 的对齐快照不入库、不要提交；`npm run test:align` / `npm run check:align`
   会按需从取证副本重新生成。

4. **逐项评估与实现**：对新增 / 删除 / 变更的规则、配置字段、语言名与文案逐条判断是否纳入；
   涉及行为或规格的改动同步更新 `src/`、`tests/`、`docs/delivery/DESIGN.md` 与
   `docs/process/ALIGNMENT-ORIGINAL.md`（写明原版依据）。
5. **跑门禁与构建**：

   ```sh
   npm run check         # 9 步日常门禁，只读仓库内运行时文件（不依赖 .cache/align/ 或取证副本）
   npm run check:align   # 原版对齐门禁：live 校验、对齐测试、代码保真度与快照结构检查
   npm run build         # 确认 dist/site-rules.json 条数随新版更新
   ```

   涉及界面或翻译行为的改动，请按上一节与 Pull Request 一节补对应测试与真浏览器验证。

### 给大模型的执行提示词（新版本对齐）

可以复制下面的提示词交给编码代理，把 `<新版本>` 与 `<简写>` 换成实际值：

```text
请按本仓库 CLAUDE.md 与 CONTRIBUTING.md「原版基线与同步」对齐原版 Immersive Translate <新版本>：

1. 先读 CLAUDE.md、docs/delivery/SPEC.md、docs/delivery/DESIGN.md 与 tools/lib/original-plugin.mjs，确认当前基线版本与仓库内取证副本路径（当前为 v1.36.5：recovery-v1.36.5-unpack/original-1365/）。
2. 准备原版扩展目录 recovery-v<新版本>-unpack/original-<简写>/：优先从已安装扩展执行 node tools/prepare-original-plugin.mjs --dest=<目录>；或用 CONTRIBUTING.md「方式 B」下载 CRX 并解包，跳过 _metadata。确认 manifest.json.version 等于 <新版本>，且 default_config.json、content_main.js、locales/zh-CN.json 存在。
3. 更新 tools/lib/original-plugin.mjs 的 BASELINE_VERSION、REPO_ORIGINAL_DIR 与 resolveOriginalPluginDir() 路径，并用 rg 搜索 scripts/、tools/、tests/ 里旧的版本号和旧取证目录名，全部同步修改。禁止提交任何 recovery-* 文件。
4. 运行 npm run sync:original，读取输出的站点规则 / 出厂配置 / 语言表 / 映射文案增删改摘要；逐项判断是否纳入实现，不要盲目接受全部差异。同步后检查 git diff data/（只有 site-rules.json 是入库文件；.cache/align/ 不入库、不提交）。
5. 需要阅读原版实现时，先用 node tools/walk-original-source.mjs --grep=<关键词> 或 --fn=<函数名>；需要模块树时再用 wakaru strict/auto 解到 /tmp（不要放进仓库）。每个实现改动都要对照原版对应函数/配置，在源码注释标注证据位置，禁止凭规格或猜测改默认值与算法。
6. 若修改代码：同步更新测试、docs/delivery/DESIGN.md、docs/process/ALIGNMENT-ORIGINAL.md、CHANGELOG.md、HANDOFF.md 等文档；版本号常规只递增 patch（里程碑可升 minor），并保持 package.json、public/manifest.json、package-lock.json、dist/manifest.json 四处一致。纯文档同步不升版本。
7. 最后运行 npm run check、npm run check:align（若缺少 tests/comparison/results/ 采集结果，记录跳过项，不要伪造结果）与 npm run build，汇报每项结果和仍未对齐的差异。不得为了让门禁变绿而跳过检查、改阈值或改归一化规则；遇到缺失的取证副本时停下并说明恢复方式。
```

### 对齐门禁

`npm run check:align` 由以下检查组成（修 BUG / 补复刻遗漏 / 原版发布新版本、对齐时运行）：

- `sync:original -- --check`：`data/site-rules.json` 与当前本机取证副本
  （`recovery-v1.36.5-unpack/original-1365/`）一致；对齐快照 `.cache/align/` 不入库，
  由下一步 `test:align` 按需重新生成；
- `verify:config --source=live`、`audit:text --strict --source=live`：直接对取证副本校验；
- `test:align`：先运行 `sync:align` 从取证副本生成 `.cache/align/`，再跑原版对齐测试
  （`tests/align/*.test.ts`：原版基线、源码对照与 locale 对齐）；
- `verify:parity`（原版源码读取列）与 `verify:snapshot`（对比采集结果 `tests/comparison/results/`，
  不入库）：缺失时按设计失败/跳过，仅在持有这些数据的维护者机器上运行。

日常构建与 `npm run check` 只读 `data/site-rules.json` 等运行时文件；
`.cache/align/` 对齐快照仅在上述对齐路径中动态生成与使用，不入库。

## Pull Request

1. 从 `main` 建分支，一个 PR 只解决一件事。
2. 提交信息建议用 Conventional Commits（`feat:` / `fix:` / `docs:` / `test:` / `chore:`）。
3. 描述里写清：**改了什么、为什么、怎么验证**（贴上门禁输出与必要的对比结果）。
4. 确保上面的门禁全绿；若某项失败，说明原因，不要用跳过或白名单绕过。
5. 涉及界面改动请附**数值证据**，不要只附截图：用面板尺寸 / 计算样式 /
   `innerText` 这类可复核的量（本项目判定 UI 从不看「像不像」，只看是否与原版一致）。
   设置页改动请先跑逐页对比：

   ```sh
   npm run build
   node tools/audit-options-vs-original.mjs original > /tmp/o.json   # 需本机持有现行 v1.36.5 取证副本
   node tools/audit-options-vs-original.mjs ours     > /tmp/u.json
   ```

   它按「卡片 → 行(标题/target/值)」自动 diff 出卡缺失 / 卡顺序 / 行缺失 /
   行顺序 / 控件值五类差异。差异要么归零，要么在
   `docs/process/ALIGNMENT-ORIGINAL.md` 里定性（写清原版依据）。

## 远程仓库、CI、Hooks 与商店发布

> 原 `docs/process/RELEASE.md` 的规范内容于 2026-12-25 并入本节（该文件已删除）；
> 内容与 `.github/workflows/ci.yml`、`.husky/`、`scripts/release/` 同步。

## 远程仓库

- 远端：`https://github.com/pollanyan/translator-agent.git`（HTTPS + `gh` 凭据，token 含 `workflow` scope）
- 分支：`main`

## Git hooks（Husky 9）

`npm install` 时 `prepare: husky` 自动设置 `core.hooksPath=.husky/_`：

| Hook                | 命令                                   | 作用                                |
| ------------------- | -------------------------------------- | ----------------------------------- |
| `.husky/pre-commit` | `npm run lint && npm run format:check` | 提交前静态检查与格式                |
| `.husky/pre-push`   | `npm run check`                        | 推送前 9 步全量门禁（含 3293 单测） |

## CI（`.github/workflows/ci.yml`）

- `push` 到 `main`、所有 `v*` 标签、`pull_request`、`workflow_dispatch` 触发 `ci` job：
  `npm ci` → `npm run build` → `npm run check`（9 步全量门禁）→ 上传 `dist/` 产物。
  `npm run test:align` / `npm run check:align` 依赖维护者本机的原版解包副本，不进 CI。
- 打 `v*` 标签时 `ci` 通过后自动运行 `publish` job：
  1. 校验标签名 `v<version>` 与 `package.json` 版本完全一致；
  2. `npm run build` + `node scripts/release/package-extension.mjs` 生成商店包 `dist-release/extension.zip`；
  3. 上传发布包 artifact 并创建 GitHub Release；
  4. 若启用对应商店变量，自动上传 ZIP 并提交发布到 Chrome Web Store / Microsoft Edge Add-ons。

## 商店凭据配置

发布 job 声明了 `environment: store-release`，凭据必须填在该**环境**下，而不是仓库级：
**Settings → Environments → `store-release` → Environment secrets / Environment variables**
（直接链接：https://github.com/pollanyan/translator-agent/settings/environments/31862462971/edit）。
环境已创建，`CWS_ENABLED=true` 与 `EDGE_ENABLED=true` 已预填；填写清单与 `gh` 一键写入脚本见
[`STORE-CREDENTIALS.md`](STORE-CREDENTIALS.md) 与 `scripts/release/setup-store-secrets.mjs`。

**Variables（控制是否启用商店发布）**

| 变量               | 说明                                                |
| ------------------ | --------------------------------------------------- |
| `CWS_ENABLED`      | 设为 `true` 启用 Chrome Web Store 自动发布          |
| `CWS_PUBLISHER_ID` | 开发者后台 `Publisher > Settings` 中的 Publisher ID |

**Secrets（Chrome Web Store）**

| Secret              | 说明                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------- |
| `CWS_EXTENSION_ID`  | 商店 32 位扩展 ID                                                                       |
| `CWS_CLIENT_ID`     | Google Cloud OAuth2 客户端 ID（`https://www.googleapis.com/auth/chromewebstore` scope） |
| `CWS_CLIENT_SECRET` | Google OAuth2 客户端密钥                                                                |
| `CWS_REFRESH_TOKEN` | OAuth2 授权后获得的 refresh token                                                       |

**Secrets（Microsoft Edge Add-ons）**

| Secret               | 说明                                               |
| -------------------- | -------------------------------------------------- |
| `EDGE_ENABLED`       | 设为 `true` 启用 Edge 自动发布（Variable，已预填） |
| `EDGE_PRODUCT_ID`    | Partner Center 的 128 位 product ID（GUID）        |
| `EDGE_CLIENT_ID`     | Microsoft Entra 应用 Client ID                     |
| `EDGE_CLIENT_SECRET` | Microsoft Entra 应用 Client Secret                 |

> 首次上架新扩展需在 Chrome Web Store Developer Dashboard / Microsoft Partner Center 手动创建商品；
> 之后的版本更新可由上述 API 自动完成。未配置凭据时打标签仍会执行 CI、打包并创建 GitHub Release，
> 不会静默跳过或报错。Chrome 与 Edge 商店审核通过后对用户生效。

## 发布流程

```sh
# 1. 四处版本号升级（package.json、public/manifest.json、package-lock.json），然后
npm run build

# 2. 同步文档（CHANGELOG / ALIGNMENT / HANDOFF）并提交
git add -A && git commit -m "release: v0.0.xxx"

# 3. 打标签并推送（pre-push 执行 npm run check，远端 CI 执行完整门禁 + 自动发布）
git tag v0.0.xxx
git push origin main --follow-tags
```

> 干净 clone 上上述门禁不依赖取证目录。问题与建议请记入 `docs/process/HANDOFF.md` 或项目 Issue。

## 行为准则

保持友善、就事论事，尊重不同意见。不接受人身攻击、骚扰或任何形式的歧视。
维护者有权关闭偏离主题的讨论。

## 许可

本项目采用 [MIT License](LICENSE)。提交贡献即表示你同意你的贡献以同一许可发布，
并确认你有权提交这些内容。逆向取证产生的第三方资产不在本许可范围内，详见
`docs/delivery/SPEC.md` 附录 A.5。`data/site-rules.json` 作为扩展运行时数据随仓库分发；
对齐快照 `.cache/align/` 不入库、仅在对齐时本机生成；需要商用再分发时，
请自行确认上游权利。
