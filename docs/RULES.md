# 规则：每一个数字和每一条判断的出处

这份文档是新项目的**唯一规则来源**：代码里的每个阈值、每个选择器、每个判断都能在这里找到出处。
出处是原插件（Immersive Translate 1.34.3）的配置与代码，文件在 `recovery/`。

> 原则：**完全遵循原插件的逻辑与配置**，除非原插件有 BUG（那就在文档里写明修的是什么、为什么）。

## 1. 段落（哪些文字被翻译）

| 规则 | 值 | 出处 |
|---|---|---|
| 一段文字至少要有多长才翻译 | 2 个字符（ASCII）或 1 个词（其它文字） | `generalRule.paragraphMinTextCount` / `paragraphMinWordCount` |
| 哪些标签另起一段 | `allBlockTags`（BODY/P/DIV/LI/TD/TH/H1~H6/… 共 62 个） | `generalRule.allBlockTags` |
| 哪些元素一定是独立的一块 | `extraBlockSelectors`（`ul > li`、`label`、`button`、`br`…） | `generalRule.extraBlockSelectors` |
| 哪些标签原样保留（变成标记） | `stayOriginalTags`（CODE/TT/IMG/SUP/SUB/…） | `generalRule.stayOriginalTags` |
| 哪些标签完全不翻 | `excludeTags`（SCRIPT/STYLE/TEXTAREA/MATH/…） | `generalRule.excludeTags` |
| 引擎不翻的文字 | `noTranslateRegexp`（8 条） | `generalRule.noTranslateRegexp` |

**段落模型**（原插件 `entry.js` 的 walker）：

1. 遇到"另起一段"的标签 → 结束当前段落，开始新的一段；
2. 段落里的节点一直收集，直到出现一个**不在当前段落容器里**的节点 → 结束段落；
3. 段落的**容器 = 它的文本节点的公共祖先**（不是开始它的那个标签）——
   这一条决定了译文落在哪里：链接的译文落在**链接内部**（并继承链接的颜色），
   单元格的译文落在**单元格内**。

## 2. 行内还是块（译文有没有自己的框）

| 规则 | 值 | 出处 |
|---|---|---|
| 短文本跟在原文后面，长文本独占一行 | ≤ 4 个词 **且** ≤ 24 个字符 **且** 不是多行 | `generalRule.blockMinTextCount` / `blockMinWordCount` |
| 判定用的是**原文**的长度，不是译文 | — | `entry.js` 的 `YC()`：`e_text = e.text` |

**没有例外**：表格单元格、浮动元素都不是例外。原插件只看长度。

## 3. 发给引擎的文本

| 规则 | 值 | 出处 |
|---|---|---|
| 标记的形式 | `@0#`、`@1#`… | `ve.js` 的默认分隔符 `["@", "#"]` |
| 原样保留的元素 → 标记 | 代码、公式、图片 | `stayOriginalTags` |
| 一个请求最多多少字 | 1800 | `generalRule.maxTextLengthPerRequest` |
| 一个请求最多多少段 | google 50、bing 20 | `generalRule` 的服务配置 |
| 内容侧一批多少段、几个并发 | 24 段、3 个并发 | `recovery/semantic-notes/content-pipeline.md` |

**默认不开富文本通道**：原插件的用户配置里 bing 的 `enableRichTranslate` 是空的，
`Yu()`（`entry.js:12007`）于是返回 false ⇒ 它发给 bing 的是**纯文本 + 标记**。
本项目默认相同（`richTranslate: false`），所以**引擎看到的文本和原插件一模一样**。

> 旧项目（`translator-agent-backup2`）默认发 `<c0>…</c0>`，这既是它措辞与原插件对不上的
> 唯一原因，也是它"翻译了链接标签"这个偏差的来源。新项目按原插件来。

**修掉的原插件 BUG**：引擎有时会把标记挪动或吞掉（"关于维基百科@0 的学术研究#"）。
原插件把这样的答案原样放上页面，读者会看到句中的 `@0`。本项目**丢弃**这样的译文
（`src/content/text.js` 的 `restoreMarkers`）：宁可没有译文，不要坏句子。
注意：**送给引擎的文本不变**，所以措辞仍然与原插件一致。

## 4. 渲染

| 规则 | 出处 |
|---|---|
| 三层结构：unit > box > inner | 原插件的 target wrapper / inline-block wrapper / inner |
| 装饰在 box 这一层 | `inject.css` |
| 译文的位置：`after` / `before` | `generalRule.translationPosition` |
| 分隔符：行内两个不断行空格，独占一行时一个 `<br>` | `entry.js` 的 `g_()` |
| 24 种显示样式与它们的颜色 | 原插件的 `inject.css`（`src/content/styles.css`） |

**延迟显示**（`enableDeferredRender`，默认开）：译文先 `display:none`，
等**它所属的段落**进入视口（`IntersectionObserver`，rootMargin `0% 0px 35% 0px`）才显示。
观察哪个元素：段落本身（只有 `display:contents` 的元素才找最近的可渲染祖先）——
`entry.js` 的 `QC()`。

**被截断的元素先解锁**（`dualUnlockStyle`）：译文放进一个被截断的元素之前，
原插件先把它解锁（`-webkit-line-clamp: unset; text-overflow: unset; max-height: none; …`），
这样译文才有自己的一行、不会跟着被截断；清除译文时样式还原。

## 5. 服务

| 服务 | 端点 | 限流 | 批量 |
|---|---|---|---|
| bing | `edge.microsoft.com/translate/translatetext` | 20 / 1250 ms | 20 段 |
| google | `translate.googleapis.com/translate_a/t` | 20 / 1250 ms | 50 段 |

语言表、请求格式、错误判断都按原插件（`jS.js`、`YI.js`）。

## 6. 站点规则

原插件有 519 条会影响翻译的站点规则（`scripts/gen-rules.mjs` 生成到
`src/content/siterules-data.js`）：每站的阈值覆盖和**注入页面的 CSS**
（维基的规则会把译文的块级框变成 `display:block`）。

## 7. 与原插件的对比（验收）

```bash
npm test                                                   # 单元测试
MT_E2E=1 xvfb-run -a node --test "tests/e2e/*.test.mjs"    # 浏览器测试
node scripts/compare.mjs tests/fixtures/wikipedia-snapshot.html   # 与原插件逐块对比
node scripts/compare.mjs                                    # 四个真实地址
```

`compare.mjs` 把差异**按种类分组**，每组给出块的身份（标签/是否在单元格/原文长度），
本地快照的结果每次都一样 ⇒ 可以当作验收标准。
