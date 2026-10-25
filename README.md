# 网页翻译

把网页翻译成你的语言。段落发现、翻译服务、双语对照——全部按 Immersive Translate 的规则。

## 它做什么

- 找到页面里的段落，按原插件的规则决定哪些翻、哪些不翻；
- 送给 bing 或 google 翻译（也可以用自己的 OpenAI 兼容接口）；
- 把译文放在原文后面（双语对照），或者只留译文；
- 24 种显示样式、站点规则、延迟显示。

## 不做什么

登录与会员、AI Write、视频字幕、漫画/图片翻译、输入框翻译、悬浮球、价格、
使用教程、更新日志、隐私持续保护、问题反馈/咨询客服。

## 开发

```bash
npm install
npm run build          # 打包到 dist/
npm test               # 单元测试
MT_E2E=1 xvfb-run -a node --test "tests/e2e/*.test.mjs"   # 浏览器测试
```

在浏览器里装：`chrome://extensions` → 开发者模式 → 加载已解压的扩展程序 → 选 `dist/`。

## 与原插件的关系

本扩展复刻 Immersive Translate 的翻译逻辑与配置。每一个阈值、每一条判断的出处都在
[`docs/RULES.md`](docs/RULES.md)；续接工作看 [`docs/HANDOFF.md`](docs/HANDOFF.md)。

原插件不可再分发，因此仓库里只有它的**分析结果**（`recovery/`），没有它的代码。
