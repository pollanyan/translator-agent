# 商店发布凭据填写清单（打标签自动发布）

GitHub 新版侧栏把入口归到了 **Settings → Security and quality → Secrets and variables → Actions**；
另外本仓库的发布 job 使用的是环境 `store-release`，所以凭据要填在
**Settings → Environments → `store-release` → Environment secrets / Environment variables** 下
（`publish` job 声明了 `environment: store-release`，仓库级变量/密钥在该 job 中不会生效）。

直达配置页：https://github.com/pollanyan/translator-agent/settings/environments/31862462971/edit

## 当前状态（Edge 已配置，Chrome 暂不发布）

| 项                  | 状态                                                |
| ------------------- | --------------------------------------------------- |
| `EDGE_ENABLED=true` | ✅ 已预填                                           |
| `EDGE_CLIENT_ID`    | ✅ 已配置（Partner Center → Publish API 页面）      |
| `EDGE_API_KEY`      | ✅ 已配置（同上）                                   |
| `EDGE_PRODUCT_ID`   | ✅ 已配置（Partner Center → 扩展概览页 Product ID） |
| `CWS_ENABLED=false` | ✅ 已关闭（Chrome 暂不发布）                        |

## Edge 凭据说明（v1.1）

| 名称              | 获取位置                                                                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------ |
| `EDGE_CLIENT_ID`  | Microsoft Partner Center → Microsoft Edge → Publish API 页面的 Client ID                               |
| `EDGE_API_KEY`    | 同页的 API key（不是 Microsoft Entra 客户端密钥）                                                      |
| `EDGE_PRODUCT_ID` | Partner Center → 扩展概览页的 128 位 Product ID（GUID），也在地址栏 `microsoftedge/<GUID>/packages` 中 |

> Publish API 只能更新已存在的商品；如果提交发布时返回
> `CreateNotAllowed / Can't create new extension.`，说明该 `Product ID` 对应的商品尚未在
> Partner Center 手动创建并发布过首版，需要先手动上架一次。

## Chrome 凭据说明（后续启用时再填）

在 `store-release` 环境的 **Environment variables** 添加 `CWS_ENABLED=true`、`CWS_PUBLISHER_ID`；
在 **Environment secrets** 添加 `CWS_EXTENSION_ID`、`CWS_CLIENT_ID`、`CWS_CLIENT_SECRET`、
`CWS_REFRESH_TOKEN`。

## 命令行一键写入（凭据不落盘）

在本机终端执行（依赖已登录的 `gh`；脚本只回显名称，不回显值）：

```sh
cd /Users/yanbl/work/translator-agent
CWS_PUBLISHER_ID='...' \
CWS_EXTENSION_ID='...' \
CWS_CLIENT_ID='...' \
CWS_CLIENT_SECRET='...' \
CWS_REFRESH_TOKEN='...' \
EDGE_PRODUCT_ID='...' \
EDGE_CLIENT_ID='...' \
EDGE_API_KEY='...' \
node scripts/release/setup-store-secrets.mjs
```

## 本机已就绪

- 环境 `store-release` 已创建；`CWS_ENABLED=false`、`EDGE_ENABLED=true`。
- 直接打开环境配置页：https://github.com/pollanyan/translator-agent/settings/environments/31862462971/edit
