# `data/` —— 原版基线数据（随仓库分发）

这里存放从原版 Immersive Translate **v1.36.5** 出厂配置/资源中同步下来的基线数据，
供构建与日常门禁直接读取。**构建与日常门禁不再读取本机取证目录**（`recovery-*/` 不入库）。

| 文件                      | 内容                                                    | 消费方                                                   |
| ------------------------- | ------------------------------------------------------- | -------------------------------------------------------- |
| `site-rules.json`         | 814 条站点规则（原版 `default_config.json` 的 `rules`） | `npm run build`（写入 `dist/site-rules.json`）、规则单测 |
| `original-config.json`    | 原版出厂配置（不含 `rules`）                            | `npm run verify:config`                                  |
| `original-languages.json` | 128 个语言码 + `<all>` × 6 套语言名                     | `npm run verify:config`、语言表单测                      |
| `original-zh-cn.json`     | 已建立映射的原版中文文案（445 条）                      | `npm run audit:text`                                     |
| `baseline.json`           | 来源版本、源文件 SHA-256、条目数                        | 溯源                                                     |

> 这些文件是**生成产物**（已加入 `.prettierignore`），不要手工编辑。

## 何时同步

原版发布新版本、决定对齐时：

```sh
# 1. 准备新版本解包副本（tools/prepare-original-plugin.mjs，见 README「与原版同步」）
# 2. 改 tools/lib/original-plugin.mjs 的 BASELINE_VERSION 与 resolvers 中的路径
# 3. 重新生成并查看变更摘要
npm run sync:original
# 4. 逐条评估变更（报告会列出规则 / 配置键 / 语言 / 文案的增删改）
# 5. 跑需要取证副本的对齐门禁
npm run check:align
```

`npm run sync:original -- --check` 只比较不写盘：仓库内数据与本机取证副本不一致时退出码为 1。

## 来源与边界

数据提取自原版 v1.36.5 的安装副本（`recovery-v1.36.5-unpack/original-1365/default_config.json`
与 `content_main.js`、`locales/zh-CN.json`）。解包副本本身仍不入库、不作再分发
（`docs/delivery/SPEC.md` 附录 A.5）；这里只保留本插件运行与校验需要的基线数据。
