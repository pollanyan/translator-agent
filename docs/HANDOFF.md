# 交接：网页翻译（新项目）

> **这是本项目的唯一续接入口。** 先读完本文件，再看 `docs/RULES.md`（每条规则的出处）。
> 旧项目（`translator-agent-backup2`）是**参考**，不是继续的地方——它的代码在最后一轮
> 反复出现新问题（重复翻译、越改越多），所以从零重写，只把它验证过的事实带过来。

最后更新：2026-10-25

---

## 1. 仓库状态

```
仓库    /home/yanbaoliang/work/translator-agent
版本    0.0.1   （dist/ 已 build）
参考    /home/yanbaoliang/work/translator-agent-backup2   （旧项目的完整快照，含 git 历史）
原插件  /home/yanbaoliang/.config/microsoft-edge/Default/Extensions/amkbmndfnliijdhojkpoglbnaaahippg/1.34.3_0
逆向材料 recovery/（原插件的解包与分析，1.1M；大文件在 backup2 里）
```

**不 push、不开 PR**（等用户指示）。

## 2. 现在做到了什么

| 部分 | 状态 |
|---|---|
| 段落发现 | 完成：按原插件的标签清单 + 公共祖先容器模型（`src/content/paragraphs.js`） |
| 文本装配 | 完成：纯文本 + `@0#` 标记，默认不开富文本通道（`src/content/text.js`） |
| 渲染 | 完成：三层结构、落点、行内/块判定、延迟显示、clamp 解锁（`src/content/renderer.js`） |
| 主题 | 完成：24 种样式，颜色取自原插件的 inject.css（`src/content/themes.js`、`styles.css`） |
| 站点规则 | 完成：519 条规则从原插件配置生成（`scripts/gen-rules.mjs`） |
| 服务 | bing / google / OpenAI 兼容的自定义服务（`src/background/services.js`） |
| 界面 | 配置页 + 弹窗（只有翻译本身需要的项） |
| 测试 | 13 个单元测试 + 1 个浏览器测试 + 与原插件的逐块对比（`scripts/compare.mjs`） |

### 与原插件的对比（本地快照，确定性）

```
translations ours: 140 | original: 135
-- structure (131 blocks, 3 variants)     ← 只是标签名不同（mt-x vs font），等价
-- box display (25 blocks)                ← 信息框单元格的引导条（原插件每轮摇摆，见 §4）
-- visible text (15 blocks)               ← 措辞与原插件漏出的 @0#
```

落位与颜色差异已经归零 ✓。

## 3. 结构

```
src/
  manifest.json
  background/index.js       消息路由、配置、调用服务
  background/services.js    端点、语言表、限流、批量切分
  content/paragraphs.js     段落发现（规则在 rules.js）
  content/text.js           文本装配与标记还原（质量门）
  content/renderer.js       三层结构、落点、延迟显示、clamp 解锁
  content/rules.js          规则的唯一来源（对着原插件的配置）
  content/siterules.js      站点规则 + 注入的 CSS
  content/themes.js         24 种样式
  content/styles.css        样式表
  shared/config.js          配置的默认值与读写
  ui/popup, ui/options      界面
scripts/
  build.mjs                 构建
  gen-rules.mjs             从原插件的配置生成站点规则
  compare.mjs               与原插件逐块对比（验收仪器）
tests/                      单元测试 + tests/e2e/
recovery/                   逆向材料
docs/RULES.md               规则的出处
```

## 4. 已知差异（与原插件）

| 差异 | 数量 | 说明 |
|---|---|---|
| 信息框单元格的引导条 | 25 块 | 原插件**每轮摇摆**（0~26），它自己不稳定；我们的判定按长度规则 |
| 措辞 | 15 块 | 引擎的输出抖动 + 原插件漏出的 `@0#`（我们丢弃坏译文，不漏） |
| DOM 标签名 | 全部 | `mt-x` vs `font`，等价 |

## 5. 这一版**不做**的功能（用户要求）

登录与会员、AI Write、视频字幕、漫画/图片翻译、输入框翻译、悬浮球、价格、
使用教程、更新日志、隐私持续保护、问题反馈/咨询客服。

## 6. 下一步（按建议顺序）

1. **补服务**：azure / deepl / openai / gemini / claude（按原插件的端点与限流）。
2. **术语库**：原插件的 glossary（注意：保护术语会让送给引擎的文本与原插件不同，
   要单独量一次措辞差异）。
3. **剩余的 UI**：页内的翻译开关、右键菜单、快捷键。
4. **对比**：把四个真实地址（`scripts/compare.mjs` 不带参数就是那四个）跑一遍，
   把新的差异按种类记进 `docs/RULES.md`。
5. **原插件的其余规则**：`mainFrameMinTextCount`、`bodyRule`（正文区域发现）、
   `paragraphFirstLetterFontSize`（首字下沉）、`lineBreakMaxTextCount`。

## 7. 踩过的坑（别再踩）

1. **规则要对着原插件的配置写**：`tests/rules.test.mjs` 直接读
   `recovery/original-default-config.content.json` 比对 —— 凭记忆写一定会错
   （原插件的 `extraBlockSelectors` 里有个重复项，`noTranslateRegexp` 里有一条
   含特殊字符，都是这个测试抓出来的）。
2. **段落容器是文本节点的公共祖先**，不是开始段落的那个标签 —— 否则译文的落点全错。
3. **原插件的判定只看长度**，没有"表格单元格""链接里"这些例外 —— 加例外就会和它对不上。
4. **和原插件比的时候先证明仪器能发现差异**，再相信它的结论。
5. **原插件自己不稳定**：它每轮翻译的块数、单元格的行内/块判定都在变
   ⇒ 单轮数字不可信，本地快照 + 交集口径才是稳的。
