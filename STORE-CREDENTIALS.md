# 商店发布凭据填写清单（打标签自动发布）

GitHub 新版侧栏把入口归到了 **Settings → Security and quality → Secrets and variables → Actions**；
另外本仓库的发布 job 使用的是环境 `store-release`，所以凭据要填在
**Settings → Environments → `store-release` → Environment secrets / Environment variables** 下
（`publish` job 声明了 `environment: store-release`，仓库级变量/密钥在该 job 中不会生效）。

> 也可以直接打开：https://github.com/pollanyan/translator-agent/settings/environments/31862462971/edit
> （或进入仓库 Settings → Environments → `store-release`，该环境已创建好）。

## 方式 A：网页填写（推荐）

在 `store-release` 环境的 **Environment variables** 添加：

| 名称               | 值                | 说明                                     |
| ------------------ | ----------------- | ---------------------------------------- |
| `CWS_ENABLED`      | `true`            | 已预填，启用 Chrome 自动发布             |
| `EDGE_ENABLED`     | `true`            | 已预填，启用 Edge 自动发布               |
| `CWS_PUBLISHER_ID` | 你的 Publisher ID | Chrome 开发者后台 `Publisher > Settings` |

在 **Environment secrets** 添加：

| 名称                 | 获取位置                                                |
| -------------------- | ------------------------------------------------------- |
| `CWS_EXTENSION_ID`   | Chrome Web Store 商品页 / 开发者后台 32 位扩展 ID       |
| `CWS_CLIENT_ID`      | Google Cloud OAuth2 客户端 ID（`chromewebstore` scope） |
| `CWS_CLIENT_SECRET`  | Google Cloud OAuth2 客户端密钥                          |
| `CWS_REFRESH_TOKEN`  | OAuth2 授权后得到的 refresh token                       |
| `EDGE_PRODUCT_ID`    | Microsoft Partner Center 的 128 位 Product ID（GUID）   |
| `EDGE_CLIENT_ID`     | Microsoft Entra 应用（API）Client ID                    |
| `EDGE_CLIENT_SECRET` | Microsoft Entra 应用 Client Secret                      |

> 如果暂时只发布其中一家商店，先只填那家对应的凭据即可；另一家在 `store-release` 中把对应
> `*_ENABLED` 设为 `false` 或删除。

## 方式 B：命令行一键写入（凭据不落盘）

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
EDGE_CLIENT_SECRET='...' \
node scripts/release/setup-store-secrets.mjs
```

也可以只填其中一家商店的变量（脚本会跳过未提供的项）。

## 首次上架的前置条件

Chrome Web Store 与 Edge Add-ons 的 Publish API **只能更新已存在的商品**，不能首次创建商品。
请先各手动创建一次商品并发布初始版本，填好商店描述、上传 `store-assets/` 截图与
`public/icons/128.png`；之后打 `v<version>` 标签即可自动上传 ZIP、提交审核并创建 GitHub Release。

## 本机已就绪

- 环境 `store-release` 已创建；`CWS_ENABLED=true`、`EDGE_ENABLED=true` 已预填。
- 可直接点此打开环境配置页：https://github.com/pollanyan/translator-agent/settings/environments/31862462971/edit
