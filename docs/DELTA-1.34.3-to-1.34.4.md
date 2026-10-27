# 1.34.3 → 1.34.4 差异报告

> **重基线日期**：2026-10-27
> **原因**：原插件在 Edge 侧**自动升级**到 `1.34.4_0`，
> `1.34.3_0` 安装目录被 Edge 覆盖删除且无法取回
> （Chrome Web Store 只发最新版；Web Archive 无该 CRX 快照；第三方归档站网络不可达）。
> **决策**：以已安装的 **1.34.4** 作为新的复刻基线与对比测试的「原版」侧。
> **前序报告**：`docs/DELTA-1.33.3-to-1.34.3.md`
> **基线备份**：`recovery-v1.34.3/`（1.34.3 的完整证据层，diff 的唯一基准）

---

## 1. 结论摘要

| 维度 | 结果 | 对本项目的影响 |
|---|---|---|
| 服务定义 | 仍为 **103 个**，字段级无变化 | 无 |
| 默认配置 | 4 处差异（2 处属会员/排除项功能） | 无 |
| 站点规则 | 800 → **801** 条（+1、−1，**两条都属排除项规则**） | 重建 `dist/site-rules.json`（801 条） |
| 打包结构 | 产物改名、模块拆分粒度变粗（content_main 文件数 882 → 586） | 证据指针需重新定位 |
| **我们依赖的行为锚点** | **13 个锚点逐条比对，行为无变化**（仅变量改名） | **实现无需改动** |

一句话：**1.34.4 对本项目是「结构变化、行为不变」的补丁版本**；
除证据指针与规则数据外，实现逻辑无需跟进。

---

## 2. 版本与来源

| 项 | 值 |
|---|---|
| 目标目录 | `~/.config/microsoft-edge/Default/Extensions/amkbmndfnliijdhojkpoglbnaaahippg/1.34.4_0` |
| `manifest.json` → `version` | `1.34.4` |
| 解包工具 | wakaru 1.14.0（`--unpack=strict` + `--unpack=auto`） |
| 解包产物 | `recovery/wakaru-unpack/`（不入 git，可由 `tools/reverse/unpack.sh` 重建） |
| 精选证据 | `recovery/original-default-config.json` 等（`tools/reverse/collect-evidence.mjs` 重建） |

重跑命令：

```bash
tools/reverse/unpack.sh "<原插件目录>" recovery
node tools/reverse/collect-evidence.mjs "<原插件目录>" recovery
```

---

## 3. 默认配置差异（4 处）

| 字段 | 1.34.3 | 1.34.4 | 性质 |
|---|---|---|---|
| `generalRule.additionalInlineSelectors` | `[…, "p > button", "p span button"]` | `[…, "p button"]`（两条合并为一条，语义变宽） | 生效字段，但**本项目未实现该字段**（无引用） |
| `blockUrls.remove_v.[1.34.4]` | — | 新增版本化删除指令 | 生效字段；**实际移除集合为空**（1.34.4 的 `blockUrls` 与 1.34.3 逐项相同） |
| `loginAiQuotaGift.claimOnPageInit` | — | 新增布尔键 | 会员功能（SPEC §3.2 排除项） |
| `loginAiQuotaGift.maxDailyAutoClaimAttempts` | `3` | `2` | 同上 |

---

## 4. 站点规则差异（+1 / −1）

| 变化 | 规则 | 内容 | 性质 |
|---|---|---|---|
| 新增 | `facebookBusinessInbox` | `inputConfig.add.autoLanguageSelectors` | 排除项（输入框翻译，SPEC §3.2 不实现） |
| 移除 | `v-comic` | `imageRule.add`（漫画站图片规则） | 排除项（漫画/图片翻译，不实现） |

**结论**：**翻译相关规则逐条一致**。规则总数由 800 → 801，
唯一 id 数 797 → 798（`v-comic` 与 `facebookBusinessInbox` 均无重复 id 冲突）。
`scripts/verify-config-parity.mjs` 的重复 id 统计结论不变（仍为 3 个重复 id）。

---

## 5. 打包结构差异

产物文件名（`EP.js` → `DP.js` 等）是构建期生成的模块标识，**每次构建都会漂移**，
不能当作稳定引用。1.34.4 的拆分粒度明显变粗：

| bundle | 1.34.3 文件数 | 1.34.4 文件数 |
|---|---|---|
| `content_main` | 882 | 586 |
| `background` | 195 | 196 |
| `options` | 322 | 324 |
| `offscreen` | 333 | 334 |
| `side_panel` | 322 | 324 |

1.34.4 里原先的 `chunk_*.js` 聚合块被合并进 `entry.js`
（如 `chunk_MN.js` / `chunk_e2.js` / `chunk_kce.js` 的内容都进了 `content_main/entry.js`）。

**对工作流的影响**：证据指针不能跨版本照抄，
必须用「被引用的那一行代码内容」重新定位（见 §6）。

---

## 6. 证据锚点迁移表

| 主题 | 1.34.3 | 1.34.4 | 行为核对 |
|---|---|---|---|
| DOM 类名常量表 | `content_main/Se.js:195-320` | `content_main/Se.js:195-320` | 同名同位置（仅内部变量微改） |
| Google 协议 | `content_main/EP.js:487` | `content_main/DP.js:487` | **一致**（端点、请求体、响应形状均未变） |
| Google `langMap` | `content_main/EP.js:474` | `content_main/DP.js:474` | 一致 |
| Google `translateList` | `content_main/EP.js` | `content_main/DP.js:498` | 一致 |
| Bing 协议 | `content_main/k6.js:21,388` | `content_main/I6.js:21,369` | **一致**（端点常量在 `:21`，`translateList` 由 388 移到 369） |
| 服务基类 `Bt` | `content_main/qn.js:64-250` | `content_main/qn.js:64-250` | 一致（385–410 行**逐字节相同**） |
| 本地语言检测 `Tt` | `content_main/gK_2.js:7313` | `content_main/mK_2.js:7319`（函数改名 `PX`） | 一致（`LanguageDetector` + 0.3 阈值 + 500ms 超时） |
| 批处理调度 `iBe` | `content_main/gK_2.js:16992` | `content_main/mK_2.js:16921` | 一致 |
| 消息封装 `Me`/`xPe` | `content_main/gK_2.js:2594` | `content_main/mK_2.js:2508` | 一致 |
| 段落 inline/block 判定 | `content_main-entry-auto/chunk_kce.js:120` | `content_main/entry.js:18094` | **逐条一致**（`blockMinWordCount` / `blockMinTextCount` / 换行数 / flex 四个条件完全相同） |
| 译文 DOM 类名表（`MN`） | `content_main-entry-auto/chunk_MN.js` | `content_main/entry.js:17611` | 一致 |
| 译文 DOM 构造（`e2`） | `content_main-entry-auto/chunk_e2.js` | `content_main/entry.js:17695` | 一致 |
| 源语言检测 `Rs` | `content_main/entry.js:2955-2980` | `content_main/entry.js:2951-2980` | 一致（决策顺序不变） |
| 白名单匹配 | `content_main/entry.js:17250-17258` | `content_main/entry.js:17197` | 一致（`isMatchedSelection` 判定不变） |
| `bodyRule` 解析（`jce`） | `content_main/entry.js:18857-18935` | `content_main/entry.js:18863-18941` | 一致 |
| `inject.css` 内联版 | `content_main/T.js:4482-4700` | `content_main/T.js:4488-4706` | 一致 |

`src/` 内 20 处证据指针已按本表更新（`src/content/scanner.ts`、
`src/content/renderer.ts`、`src/content/source-language.ts`、
`src/background/services/{google,bing,base}.ts`、`src/shared/{text,lang,constants,protocol/index}.ts`、
`src/shared/schema/translate-response.ts`、`src/styles/inject.css`）。

---

## 7. 对本项目已做的改动

| # | 改动 | 文件 |
|---|---|---|
| 1 | 证据层重建为 1.34.4（解包 + 精选证据） | `recovery/`（`recovery-v1.34.3/` 留作 diff 基准） |
| 2 | 规则条数 797 → **801** | `src/shared/schema/site-rules.ts`、`src/background/site-rules.ts`、`scripts/build.mjs` |
| 3 | 20 处证据指针迁移 | `src/**` |
| 4 | 对比测试的原版路径指向 `1.34.4_0` | `tests/comparison/collect.ts` |
| 5 | 版本化合并指令的注释示例 1.34.3 → 1.34.4 | `src/shared/schema/site-rules.ts` |
| 6 | `package.json` 描述的基线版本 | `package.json` |

---

## 8. 未覆盖的部分

- **`recovery/deobfuscated/content_main/`** 仍是 **v1.33.3** 的可读副本（历史遗留），
  1.34.3/1.34.4 均未重跑反混淆；等价内容在 `recovery/wakaru-unpack/content_main/`。
- **`recovery/key-modules-scan.json`** 仍是 v1.33.3 的关键字索引
  （文件名指向旧的 `webpack-splits/` 布局），未重建。
- **服务端下发的站点规则**仍不可得（E-002），与本报告无关。
