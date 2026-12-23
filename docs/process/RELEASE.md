# 远程仓库、CI、Hooks 与商店发布

## 远程仓库

- 远端：`git@github.com:pollanyan/translator-agent.git`（`https://github.com/pollanyan/translator-agent`）
- 分支：`main`

## Git hooks（Husky 9）

`npm install` 时 `prepare: husky` 自动设置 `core.hooksPath=.husky/_`：

| Hook | 命令 | 作用 |
|---|---|---|
| `.husky/pre-commit` | `npm run lint && npm run format:check` | 提交前静态检查与格式 |
| `.husky/pre-push` | `npm run check` | 推送前 9 步全量门禁（含 3285 单测） |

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
[`STORE-CREDENTIALS.md`](../../STORE-CREDENTIALS.md) 与 `scripts/release/setup-store-secrets.mjs`。

**Variables（控制是否启用商店发布）**

| 变量 | 说明 |
|---|---|
| `CWS_ENABLED` | 设为 `true` 启用 Chrome Web Store 自动发布 |
| `CWS_PUBLISHER_ID` | 开发者后台 `Publisher > Settings` 中的 Publisher ID |

**Secrets（Chrome Web Store）**

| Secret | 说明 |
|---|---|
| `CWS_EXTENSION_ID` | 商店 32 位扩展 ID |
| `CWS_CLIENT_ID` | Google Cloud OAuth2 客户端 ID（`https://www.googleapis.com/auth/chromewebstore` scope） |
| `CWS_CLIENT_SECRET` | Google OAuth2 客户端密钥 |
| `CWS_REFRESH_TOKEN` | OAuth2 授权后获得的 refresh token |

**Secrets（Microsoft Edge Add-ons）**

| Secret | 说明 |
|---|---|
| `EDGE_ENABLED` | 设为 `true` 启用 Edge 自动发布（Variable，已预填） |
| `EDGE_PRODUCT_ID` | Partner Center 的 128 位 product ID（GUID） |
| `EDGE_CLIENT_ID` | Microsoft Entra 应用 Client ID |
| `EDGE_CLIENT_SECRET` | Microsoft Entra 应用 Client Secret |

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
