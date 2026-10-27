# recovery/ — 原插件（Immersive Translate **v1.34.4**）逆向源文件层

本目录是从原 Edge 插件产物反推得到的**分层恢复源文件**，是本项目的**实现依据**。

>$target$: ../1.34.4_0
>$recovery tools$: wakaru 1.14.0（webpack/bundler 解包 + 反编译）
>$baseline for diff>: ../recovery-v1.34.3/ （v1.34.3 完整基线，含解包层）
>$diff report>: ../../docs/DELTA-1.33.3-to-1.34.3.md、../../docs/DELTA-1.34.3-to-1.34.4.md

> **重跑记录**：v1.34.4 的解包于 2026-10-27 重跑完成（v1.34.3 于同日被 Edge 自动升级覆盖，
> 其产物已备份到 `recovery-v1.34.3/`）。
> 重跑前已把 v1.33.3 产物备份到 `recovery-v1.33.3/`（差异比对的唯一基准）。
> 1.33.3 的插件安装目录已被 Edge 覆盖删除，其完整解包层
> （`webpack-splits/` 28MB + `wakaru-unpack/` 53MB）来自上一版仓库的 `recovery/`。

## 目录引导

| 层 | 内容 | 何时用 |
| --- | --- | --- |
| `evidence.json` | 各层元数据与证据指针 | 校验与引用 |
| `wakaru-unpack/<bundle>/` | ESM 模块树（`--unpack=strict`，含 import/export 边） | 逐模块阅读、跨模块追溯依赖 |
| `wakaru-unpack/<bundle>-entry-auto/` | strict 遗留的 `entry.js` 的启发式再拆分（覆盖 scope-hoisted 代码） | 读被 scope-hoist 合并的逻辑 |
| `deobfuscated/content_main/` | 18 个关键服务模块反混淆可读副本 | ⚠️ **仍是 v1.33.3 的副本**，未重跑反混淆；1.34.4 的等价内容在 `wakaru-unpack/content_main/` |
| `semantic-notes/` | 反混淆符号 → 语义映射表（服务端点、协议、提示词） | 扩展新服务/复刻协议 |
| `original-default-config.json` (+content) | 原插件完整配置（103 个服务定义、主题、801 条站点规则、提示词） | 数据驱动的扩展与对照 |
| `original-services-index.json` | 服务注册表索引（`limit`/`concurrencyLimit`/`requestTimeout` 等字段摘要） | 设计插件服务矩阵 |
| `request_modifier_rule.json` | 原版请求改写规则（**本项目不使用**，仅存档对照） | — |
| `key-unpack-modules.json` / `key-modules-scan.json` | 端点/关键字 → 模块文件 的反向索引 | 由功能找源码 |

**覆盖率提示**：`popup.js` 打包为单模块，无法再拆（`wakaru-unpack/popup/popup.js`）。
1.34.4 的 strict 层拆分比 1.34.3 **更粗**（content_main 文件数 882 → 586，原 `chunk_*.js`
聚合块并入 `entry.js`），是打包结构变化而非覆盖率退化；
**跨版本的证据指针必须重新定位**（见 `docs/DELTA-1.34.3-to-1.34.4.md` §6）。

## 关键证据索引

DESIGN 各节的证据指针集中在下表，实现时按此定位：

| 主题 | 文件 | 位置 |
| --- | --- | --- |
| DOM 类名常量表 | `wakaru-unpack/content_main/Se.js` | 195-320 |
| 译文 DOM 构造逻辑 | `wakaru-unpack/content_main/entry.js` | 17611（类名表）、17695（译文 DOM 构造） |
| 服务基类（限流/并发/重试） | `wakaru-unpack/content_main/qn.js` | 64-250 |
| 批处理调度器 `iBe` | `wakaru-unpack/content_main/mK_2.js` | `iBe`（16921） |
| Google 免费引擎协议 | `wakaru-unpack/content_main/DP.js` | 487 |
| Bing 免费引擎协议 | `wakaru-unpack/content_main/I6.js` | 21, 369 |
| 段落 inline/block 判定 | `wakaru-unpack/content_main/entry.js` | 18094 |
| 消息封装 `Me` / `xPe` | `wakaru-unpack/content_main/mK_2.js` | `Me`（2508） |
| 语言检测 `Tt`/`M0`/`JRe` | `wakaru-unpack/content_main/mK_2.js` | 7324（`PX`）/ 16921（`iBe`） |
| 背景消息常量表 | `wakaru-unpack/background/fe.js` | 177-260 |

## 重跑与扩展

```bash
# 重跑解包（单个 bundle）
tools/reverse/unpack-one.sh content_main <原插件目录> recovery

# 采集精选证据层（配置 + 服务索引）
node tools/reverse/collect-evidence.mjs <原插件目录> recovery
```

**如何扩展一个新翻译服务（推荐路径）**

1. 在 `original-default-config.json` 的 `translationServices` 下按既有 schema 定义服务
   （或直接扩展 `background/services.js` 的 `SERVICE_META`）。
2. 若官方走 OpenAI 兼容协议：无需写代码，`custom-ai`/preset 即可。
3. 若厂商私有协议：对照 `semantic-notes/translation-services.md` 的符号表移植 `translateList()`。
4. 改动 content 渲染管线时先读 `content-pipeline.md`。
