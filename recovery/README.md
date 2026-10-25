# recovery/ — 原插件（Immersive Translate v1.33.3）逆向源文件层

本目录是从原 Edge 插件产物反推得到的**分层恢复源文件**，供继续优化/扩展使用：

>$target$: ../1.33.3_0 (sha256 78b4fd53…42c43)
>$evidence$: REA `ev_063641e1a1b2407a5ae4fed516014fed05e512f98429010511248ae8fb924855`
>$recovery tools$: wakaru 1.14.0（webpack/bundler 解包 + 反编译）

## 目录引导

| 层 | 内容 | 何时用 |
| --- | --- | --- |
| `../evidence.json` | 各层元数据与证据指针 | 校验与引用 |
| `webpack-splits/<bundle>/` | 字节级顶层语句切分（3585 段，`splits-index.json` 记录 offset/size） | 精确定位某个符号在产物中的字节位置 |
| `wakaru-unpack/<bundle>/` | ESM 模块树（strict 解包；模块文件含 import/export 边） | 逐模块阅读、跨模块追溯依赖 |
| `wakaru-unpack/<bundle>-entry-auto/` | 聚合 entry 的启发式再拆分（content_main#663、options#800、side_panel#753、offscreen#156、background#111） | 覆盖 strict 未拆出的 scope-hoisted 代码 |
| `deobfuscated/content_main/` | 18 个关键服务模块反混淆可读副本 | 快速读懂/移植服务实现 |
| `semantic-notes/` | 反混淆符号 → 语义映射表（服务端点、协议、提示词） | 扩展新服务/复刻协议 |
| `original-default-config.json` (+content) | 原插件完整配置（102 个服务定义、主题、站点规则、提示词） | 数据驱动的扩展与对照 |
| `original-services-index.json` | 服务注册表索引（extends/group/rate/timeout 等字段摘要） | 设计插件服务矩阵 |
| `key-unpack-modules.json` / `key-modules-scan.json` | 端点/关键字 → 模块文件 的反向索引 | 由功能找源码 |

**覆盖率提示**：popup.js 无法再拆（打包为单模块）— 已在 `wakaru-unpack/popup/popup.js`（3.5MB）；options/side_panel/entry 走 -entry-auto 层。

## 如何扩展一个新翻译服务（推荐路径）

1. 在 `original-default-config.json` 的 `translationServices` 下按既有 schema 定义服务（或直接扩展 `background/services.js` 的 `SERVICE_META`）。
2. 若官方走 OpenAI 兼容协议：无需写代码，`custom-ai`/preset 即可。
3. 若厂商私有协议：对照 `semantic-notes/translation-services.md` 的符号表移植 `translateList()`（deepL jsonrpc 类协议已完整复原，包括 timestamp/type 混淆）。
4. 改动 content 渲染管线时先读 `content-pipeline.md`。
