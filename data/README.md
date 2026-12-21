# `data/` —— 运行时数据与原版对齐基线

根目录的 `site-rules.json` 是本扩展的**运行时数据**；
`align/` 子目录里的四个快照仅用于**原版对齐路径**（修 BUG、补复刻遗漏或同步原版新版本时）。
正常构建、日常门禁与日常测试只读 `site-rules.json`，不读取 `align/`，也不读取本机取证目录
（`recovery-*/` 不入库）。

| 文件                            | 定位                         | 内容与来源                                                                                 | 消费方                                                   |
| ------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| `site-rules.json`               | **扩展运行时数据**           | 原版 `default_config.json` 的 `rules` 数组（814 条站点规则，语义原样导出）                 | `npm run build`（写入 `dist/site-rules.json`）、规则单测 |
| `align/original-config.json`    | 原版对齐基线（仅对齐路径）   | 原版 `default_config.json` 去掉 `rules` 后的其余顶层键（170 项）                           | 对齐检查 `npm run verify:config`                         |
| `align/original-languages.json` | 原版对齐基线（仅对齐路径）   | 由原版 `content_main.js` 的 128 个语言码与 6 套语言名表整理而来（外加 `<all>`，共 129 条） | 对齐检查 `npm run verify:config`、`npm run test:align`   |
| `align/original-zh-cn.json`     | 原版对齐基线（仅对齐路径）   | 原版 `locales/zh-CN.json` 的子集（已建立映射的 445 条中文文案）                            | 对齐检查 `npm run audit:text`、`npm run test:align`      |
| `align/baseline.json`           | 对齐基线元数据（仅对齐路径） | 本项目生成的溯源元数据：来源版本、源文件 SHA-256 与条目数                                  | 溯源与 `npm run sync:original -- --check`                |

> `site-rules.json` 是随扩展分发与运行的规则数据；`align/` 下都是同步产物，不要手工编辑。
> 二者均由 `scripts/sync-original-baseline.mjs` 生成，均已加入 `.prettierignore`。

## 为什么这样分层

- `site-rules.json` 属于扩展本身：`npm run build` 要把它作为 JSON 数据文件打进扩展
  （`dist/site-rules.json`），干净 clone 必须能直接构建。
- `align/` 只服务于原版对照：`verify:config`（出厂默认值 / 语言表 / 规则条数对账）、
  `audit:text`（已映射中文文案逐字比对）与 `test:align`（原版基线 / 原版源码对照测试）
  只在 `npm run check:align` 或显式对齐命令中运行，**不属于** `npm run check` / `npm test`。
- 对比采集、原版源码走读与 live 对齐仍使用本机取证副本 `recovery-*/`（不入库）；
  需要时按 [`CONTRIBUTING.md`](../CONTRIBUTING.md)「原版基线与同步」准备。

## 何时同步

修 BUG、补复刻遗漏或原版发布新版本、决定对齐时，先准备新版解包副本并更新基线常量，再运行：

```sh
npm run sync:original             # 重建 data/site-rules.json 与 data/align/，并打印变更摘要
npm run sync:original -- --check  # 只比较不写盘；不一致时退出码为 1
npm run check:align               # 对齐门禁（含 test:align）
```

完整的解包命令、反向工程走读方式与给大模型的执行提示词见
[`CONTRIBUTING.md`](../CONTRIBUTING.md)「原版基线与同步」。

## 来源与边界

数据提取自原版 v1.36.5 的安装副本（`recovery-v1.36.5-unpack/original-1365/default_config.json`
与 `content_main.js`、`locales/zh-CN.json`）。解包副本本身仍不入库、不作再分发
（`docs/delivery/SPEC.md` 附录 A.5）；这里只保留本插件运行与对齐查验所需的数据，
需要商用再分发时请自行确认上游权利。
