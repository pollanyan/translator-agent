# `data/` —— 原版基线数据（随仓库分发）

这里存放从原版 Immersive Translate **v1.36.5** 出厂配置 / 资源同步下来的基线数据，
供构建与日常门禁直接读取。**构建与日常门禁不读取本机取证目录**（`recovery-*/` 不入库）。

| 文件                      | 内容与来源                                                                                 | 消费方                                                   |
| ------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| `site-rules.json`         | 原版 `default_config.json` 的 `rules` 数组（814 条站点规则，语义原样导出）                 | `npm run build`（写入 `dist/site-rules.json`）、规则单测 |
| `original-config.json`    | 原版 `default_config.json` 去掉 `rules` 后的其余顶层键（170 项）                           | `npm run verify:config`                                  |
| `original-languages.json` | 由原版 `content_main.js` 的 128 个语言码与 6 套语言名表整理而来（外加 `<all>`，共 129 条） | `npm run verify:config`、语言表单测                      |
| `original-zh-cn.json`     | 原版 `locales/zh-CN.json` 的子集（已建立映射的 445 条中文文案）                            | `npm run audit:text`                                     |
| `baseline.json`           | 本项目生成的溯源元数据：来源版本、源文件 SHA-256 与条目数                                  | 溯源与 `sync:original -- --check`                        |

> 前四项都是**原版数据**（其中语言表与中文文案做过结构整理 / 子集筛选），`baseline.json`
> 是生成元数据。所有文件都是同步产物，不要手工编辑，已加入 `.prettierignore`。

## 为什么放在仓库里、构建为什么读它

- `npm run build` 需要把站点规则作为 JSON 数据文件打进扩展（`dist/site-rules.json`），
  干净 clone 必须能直接构建；因此规则基线随仓库分发，而不是要求先准备本机取证副本。
- `npm run verify:config` / `npm run audit:text` 等日常门禁在干净 clone 上也要能对账原版
  默认值、语言表与已映射文案，因此它们读这里的只读快照。
- 对比采集、原版源码走读与 live 对齐仍使用本机取证副本 `recovery-*/`（不入库）；
  需要时按 [`CONTRIBUTING.md`](../CONTRIBUTING.md)「原版基线与同步」准备。

## 何时同步

原版发布新版本、决定对齐时，先准备新版解包副本并更新基线常量，再运行：

```sh
npm run sync:original             # 重新生成 data/，并打印规则 / 配置 / 语言 / 文案变更摘要
npm run sync:original -- --check  # 只比较不写盘；不一致时退出码为 1
npm run check:align               # 需要本机取证副本的对齐门禁
```

完整的解包命令、反向工程走读方式与给大模型的执行提示词见
[`CONTRIBUTING.md`](../CONTRIBUTING.md)「原版基线与同步」。

## 来源与边界

数据提取自原版 v1.36.5 的安装副本（`recovery-v1.36.5-unpack/original-1365/default_config.json`
与 `content_main.js`、`locales/zh-CN.json`）。解包副本本身仍不入库、不作再分发
（`docs/delivery/SPEC.md` 附录 A.5）；这里只保留本插件构建、运行与校验需要的基线数据，
需要商用再分发时请自行确认上游权利。
