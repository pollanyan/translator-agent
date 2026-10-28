# 交接（2026-10-27 · 第二轮）

> 新会话先读本文件，再读 `docs/SPEC.md`（要求与验收）与 `docs/DESIGN.md`（具体规格）。
> 本文件只讲：**现在到哪了、怎么验证、还差什么、下一步做什么**。

---

## 0. 状态

```
仓库    /home/yanbaoliang/work/translator-agent
分支    main（未 push）
版本    0.0.1（SPEC §5.1：只递增 patch）
基线    Immersive Translate v1.34.4（原插件自动升级，已重基线）
```

### 本轮提交

| 提交 | 内容 |
|---|---|
| `chore(reverse)` | **重基线到 v1.34.4**：重跑解包、迁移 20 处证据指针、规则 797→801 条、产出 `docs/DELTA-1.34.3-to-1.34.4.md` |
| `feat(content)` | **仅译文 in-place mapping** + **富文本占位符** + **首屏优先** + **首字下沉**（DESIGN §15 的四个剩余缺口） |
| `fix(content)` ×2 | 模式切换时撤掉「仅译文」标记与主题类；文本形态不做 HTML 实体转义 |
| `fix(comparison)` | 仅译文模式的源文本回退到「按序号」查找（DOM 路径错位时整页被误判为 100% 漏译） |

---

## 1. 重基线到 v1.34.4（重要）

原插件在 Edge 侧**自动升级**到 `1.34.4_0`，`1.34.3_0` 安装目录被覆盖删除且**无法取回**
（Chrome Web Store 只发最新版；Web Archive 无该 CRX 快照；第三方归档站网络不可达）。
按决策以 **1.34.4** 为新的复刻基线与对比测试的「原版」侧。

- `recovery/` 已重建（解包 + 精选证据）；`recovery-v1.34.3/` 留作 diff 基准（不入 git 的大产物层已 gitignore）
- `docs/DELTA-1.34.3-to-1.34.4.md`：配置 4 处差异、规则 ±1（**均为排除项规则**）、
  **13 个行为锚点逐条比对无变化**（仅变量改名与打包重排）
- `src/` 内 20 处证据指针已迁移（`EP.js→DP.js`、`k6.js→I6.js`、`gK_2.js→mK_2.js`、
  `chunk_*.js→entry.js` 等）

**结论**：1.34.4 对本项目是「结构变化、行为不变」的补丁版本，实现逻辑无需跟进。

> ⚠️ **证据指针不能跨版本照抄**：产物里的模块名（`EP.js` 之类）是构建期生成的，
> 每次构建都会漂移。重新定位的方法是「拿被引用的那一行代码内容去搜」，
> 而不是按文件名找。

---

## 2. 四个功能缺口（DESIGN §15 剩余项）已实现

| 项 | 实现 | 证据 |
|---|---|---|
| **仅译文 in-place mapping** | `src/content/in-place.ts` + `index.ts` 的 `renderParagraph()`/`switchMode()` | 原版 `ode()` 19768、`Cqe()` 19673、`zN()` 19641、`ide()` 19589、`Tqe()` 19551、`tde()` 19543、`Z3()` 19890、`wqe()` 19859 |
| **富文本占位符** | `src/content/rich-text.ts`（`buildRichText`/`restoreRichVariables`）+ 扫描器把「保留原文」的行内元素收进 `Paragraph.parts` | 原版 `Rce()` 18046、`t1()` 17890、`jre()` mK_2.js:18773；`stayOriginalSelectors` 的合成见 entry.js:19126 |
| **首屏优先** | `src/content/viewport.ts` 的 `orderByViewport()` | `immediateTranslationScrollLimitScreens` = 1 |
| **首字下沉** | `src/content/scanner.ts` 的 `isDropCapLetter()` | entry.js:17305 |

### 2.1 仅译文模式此前是错的

此前「仅译文」= 插入译文元素 + **原文照旧显示** → 页面上同时出现原文和译文。
现在按原版：译文**写回原文的文本节点**（原文位置变成译文）、不插入译文元素；
配对失败（源/目标文本节点数不等）才退回「插入译文 + 清空原文」。
模式切换回双语时按 `Z3()` 语义还原。

### 2.2 富文本占位符只实现了「文本形态」（有意缩减）

原版有文本形态与 HTML 形态两条通路；HTML 形态要改写各引擎的请求协议
（Google 需 `format=html` 等），会动到已用契约测试锁定的协议。
本项目实现文本形态：命中「保留原文」的行内元素（CODE / IMG / SUP / SUB / math…）
在发往引擎的文本里用 token 占位，译文回来后原地还原。
**缩减登记**：`docs/ALIGNMENT-ORIGINAL.md` D-012。

---

## 3. 对比矩阵

完整结果见 `docs/COMPARISON-REPORT.md` 最后一节（`2026-10-28 · edge`，16 组）。

**采集**（两侧各 16 组，Edge）：

```bash
npm run build
npm run test:comparison -- --browser=edge --side=ours      # 我们侧
npm run test:comparison -- --browser=edge --side=original  # 原版侧（1.34.4）
npm run test:comparison -- --browser=edge --report           # 比对并追加报告
```

> ⚠️ **`--side` 是本轮新增的参数**：原版侧要装原插件、耗时约 40 分钟，
> 两侧可以分开跑、互不覆盖。
> ⚠️ **不要 `rm -rf tests/comparison/results/edge`**：那会连原版侧的结果一起删掉
> （本轮已犯过一次，白跑 40 分钟）。要重采某一侧就只删那一侧的文件。

### 3.1 本轮的变化（与上一轮对比）

| 指标 | 上一轮 | 本轮 |
|---|---|---|
| 仅译文模式 漏译 / 多译 | 0%～2% | **0%～1.7%**（P1-C4 除外） |
| 仅译文模式 落点差异 | 0%～1.7% | **0%～1.7%**（P1-C4 100%：页面不稳定） |
| **回声**（译文 == 原文） | 0～153 条 | **0**（P4 除外：2～7 条） |
| 多译（P4 双语×Google） | 268/279 (96%) | 149/162 (92%) |

回声清零靠的是「**译文与原文相同 → 不产生译文元素**」（DESIGN §12.11）。

### 3.2 仍未达标的原因

| 编号 | 现象 | 性质 | 状态 |
|---|---|---|---|
| E-002 | 页头页脚、GitHub README、Chrome 文档站：原版译的段落比我们多（或反之） | **规则数据错位**：原版运行时用**服务端下发的规则**（内置规则里 `developer.chrome.google.cn` 根本没有规则 → 我们译整页 162 段，原版只译 18 段） | 已登记，不可消除（需取原版服务端规则版本，离线不可得） |
| U-003 | 措辞差异 17%～96% | 段落集合不同 → 送进引擎的批量组成不同 → 同一引擎输出不同 | 待收敛 |
| U-004 | P1（code.claude.com）两侧 DOM 路径整体错位（`nth-child(5)` vs `nth-child(111)`） | **页面不稳定**（cookie 弹窗、动态导航、401/403） | 已加序号回退；页面本身建议换成稳定站点 |

## 4. 验证命令

```bash
npm test                                                   # 161/161
npm run typecheck && npm run typecheck:worker              # 类型门禁
npm run verify:config                                      # 配置保真度（801 条规则）
npm run build                                              # 产物
MT_E2E=1 xvfb-run -a node --test --test-concurrency=2 "tests/e2e/*.test.ts"   # 7/7
npm run test:comparison -- --browser=edge --page=P2 --combo=C2             # 单组对比
npm run security:scan                                     # semgrep（零告警）
```

> **e2e 必须限并发**：每个用例都开一个真浏览器，机器内存 15G 会被吃光。

---

## 5. 下一步建议

1. **Chrome 矩阵被浏览器挡住了**（见下）—— 需要你决定路线
2. **收敛 U-003 措辞差异**：需要让双方的**分批组成**一致
   （我们的批大小固定 8，原版按服务的 `maxTextGroupLengthPerRequest`）
3. **把 P1 换成稳定页面**：`code.claude.com/docs` 有 cookie 弹窗与动态导航，
   两侧 DOM 结构不稳定，路径类指标失真
4. **富文本 HTML 形态**：若要补，需要改写各引擎的请求协议，
   先补协议契约测试再动（`tests/background/services/protocol.test.ts`）
5. **原版服务端规则**：E-002 的根因。若能取到原版服务端下发的规则集，
   漏译/多译指标会大幅收敛

### 5.1 Chrome 矩阵为什么跑不了（2026-10-28 查实）

本机 **Google Chrome 153.0.8010.36 是品牌版**，二进制里明确写着：

```
load-extension is not allowed in Google Chrome, ignoring
```

即品牌版 Chrome **无条件禁止**命令行加载未打包扩展：

- `--load-extension` → 被忽略（Edge 仍认这个参数，所以 Edge 一切正常）
- `--disable-features=DisableLoadExtensionCommandLineSwitch` → 该 feature 名在
  153 的二进制里**已不存在**（`grep` 不到），开关无效
- `--enable-unsafe-extension-debugging` → 同样**不存在**于 153
- CDP 的 `Extensions.loadUnpacked`（puppeteer 的 `installExtension`）→
  返回了扩展 id，但扩展**没有真正装上**（访问自己的 popup 得到 `ERR_BLOCKED_BY_CLIENT`）
- **WebDriver BiDi 的 `webExtension.install`**（Chrome 142+ 的官方替代方案，
  puppeteer 的 `protocol: 'webDriverBiDi'` + `installExtension()`）→
  同样只是返回 id，扩展没装上：**实测最小扩展（一个 content script）也不运行**
  （页面上的标记属性为 null）。这条路在 153 上也不通。

**已选定的路线：人工加载扩展 + 采集器接管已有 Chrome**（`--attach` 模式，已实现）。

### 5.2 Chrome 矩阵的操作步骤（人工加载 + 接管）

```bash
# 1) 用独立 profile 启动 Chrome，开 CDP 端口
/usr/bin/google-chrome \
  --remote-debugging-port=9222 \
  --user-data-dir=/tmp/chrome-matrix-profile \
  --no-first-run --no-default-browser-check &

# 2) 在这个 Chrome 里打开 chrome://extensions
#    → 右上角开「开发者模式」→「加载已解压的扩展程序」，分别选：
#      我们的：/home/yanbaoliang/work/translator-agent/dist
#      原版  ：/tmp/original-plugin-1.34.4
#              （原插件安装目录的副本，去掉了 _metadata —— Chrome 不接受
#                带 _metadata 的目录作为「已解压的扩展程序」）
#    → 加载后**点一次两个插件的弹窗**（让 service worker 起来）

# 3) 采集（注意 Chrome 把 CDP 绑在 IPv6 上，要用 [::1]）
npm run test:comparison -- --browser=chrome --attach=http://[::1]:9222 --side=ours
npm run test:comparison -- --browser=chrome --attach=http://[::1]:9222 --side=original
npm run test:comparison -- --browser=chrome --report
```

- 接管模式**不会关闭**用户的浏览器（只 `disconnect`）。
- 采集器靠 `chrome-extension://<id>/manifest.json` 里的 `name` 区分两侧：
  我们的名字带 `translator-agent`，原版是 `__MSG_brandName__`。
- 备选路线（未采用）：下载 Chrome for Testing（Chromium 构建，允许
  `--load-extension`）—— 与品牌版 Chrome 的行为差异需登记。

## 6. 文件索引

| 用途 | 文件 |
|---|---|
| 要求与验收 | `docs/SPEC.md` |
| 具体规格（协议、落点、规则、指标） | `docs/DESIGN.md` |
| 差异账本（有意差异 / BUG 修复 / 未对齐项） | `docs/ALIGNMENT-ORIGINAL.md` |
| 对比测试规范与状态 | `docs/COMPARISON.md` |
| 对比报告（每次运行追加） | `docs/COMPARISON-REPORT.md` |
| 1.33.3 → 1.34.3 差异 | `docs/DELTA-1.33.3-to-1.34.3.md` |
| **1.34.3 → 1.34.4 差异（本轮）** | `docs/DELTA-1.34.3-to-1.34.4.md` |
| 段落扫描（白名单 / inline-block 判定 / 公共祖先 / 首字下沉） | `src/content/scanner.ts` |
| 译文 DOM 三层构造 | `src/content/renderer.ts`、`src/content/index.ts` |
| **仅译文 in-place mapping** | `src/content/in-place.ts` |
| **富文本占位符** | `src/content/rich-text.ts` |
| **首屏优先** | `src/content/viewport.ts` |
| 源语言判定 | `src/content/source-language.ts` |
| 站点规则加载与合并 | `src/background/site-rules.ts`、`src/shared/schema/site-rules.ts` |
| 站点规则注入的 CSS | `src/content/sitecss.ts` |
| 服务协议（Google / Bing / AI） | `src/background/services/` |
| 协议契约测试 | `tests/background/services/protocol.test.ts` |
| 对比工具链 | `tests/comparison/` |

原插件安装目录（逆向来源，不作再分发）：
`/home/yanbaoliang/.config/microsoft-edge/Default/Extensions/amkbmndfnliijdhojkpoglbnaaahippg/1.34.4_0`
