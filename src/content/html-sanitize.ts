/**
 * 段落 HTML 的属性 / 标签净化 —— 对齐原版 DOMPurify 3.4.15 的默认行为。
 *
 * 证据：原版取段落 HTML 时用 DOMPurify 净化（mK_2.js:18831 `Vre`）：
 * ```js
 * r = Jt.sanitize(e.outerHTML.replace(/\s+/ig, " "), { ADD_TAGS });
 * ```
 * 以及 `t1()` @2251236 的请求体整段净化语句 @2253146：
 * ```js
 * n.purifyRichHtml && (p = Jt.sanitize(p, { ADD_TAGS: n.domPurifyAddTags }));
 * ```
 *
 * DOMPurify 默认**删掉**不在白名单里的属性（如 `typeof`、`about`），
 * 保留 `data-*` / `aria-*`（`ALLOW_DATA_ATTR` / `ALLOW_ARIA_ATTR` 默认开）。
 * 标签层面：`KEEP_CONTENT=true` —— 非法标签只剥标签、解包保留子内容；
 * `FORBID_CONTENTS` 里的标签移除时**连内容一起删**。
 *
 * 净化结果决定原版是否给标签补 `id=N`：
 * - `Fre()`（mK_2.js:18663）记下标签的**属性串**；
 * - `Ure()`（mK_2.js:18683）`if (!b.attributes) return `<${b.tag}>``
 *   —— 没有属性就不补 id。
 *
 * 例（维基信息框，抓包实测）：
 * - `<span typeof="mw:Entity">&nbsp;</span>` → 净化后无属性 → 发 `<span>&nbsp;</span>`
 * - `<span class="mw-valign-baseline noviewer">` → 净化后仍有 class → 发 `<span id=3>`
 *
 * 本项目**不引入 DOMPurify 依赖**，改为内置等价的白名单与 DFS 净化：
 * - 属性白名单 = DOMPurify 3.4.15 的 HTML / SVG / MathML 属性表 + `data-*` + `aria-*`；
 * - 标签白名单 = 从原版 bundle 偏移一次性提取后内置的 5 张表（见 `DEFAULT_ALLOWED_TAGS`）。
 */

/**
 * DOMPurify 3.4.15 默认允许的属性名（HTML + SVG + MathML）。
 *
 * 数据来源：v1.34.4 `content_main.js` 的
 *   CW@733537（118 HTML）/ Pk@734722（192 SVG）/ wW@736992（54 MathML）/ Bx@737616。
 * 与 DOMPurify 1.x 的差异（第二十二轮校正）：补 command/commandfor/exportparts/
 * inputmode/part/rev，去掉 http-equiv/imagesizes/imagesrcset/referrerpolicy/srcdoc，
 * MathML 的 columnsalign → columnalign；SVG/MathML 的其余项沿用原表。
 * 语义：HTML 属性名大小写不敏感，统一转小写比较。
 */
const ALLOWED_ATTRIBUTE_NAMES: ReadonlySet<string> = new Set(
  // HTML
  (
    'accept action align alt autocapitalize autocomplete autopictureinpicture autoplay background bgcolor border ' +
    'capture cellpadding cellspacing checked cite class clear color cols colspan command commandfor controls controlslist coords ' +
    'crossorigin datetime decoding default dir disabled disablepictureinpicture disableremoteplayback download ' +
    'draggable enctype enterkeyhint exportparts face for headers height hidden high href hreflang id inert ' +
    'inputmode integrity ismap kind label lang list loading loop low max maxlength media method min ' +
    'minlength multiple muted name nonce noshade novalidate nowrap open optimum part pattern placeholder playsinline ' +
    'popover popovertarget popovertargetaction poster preload pubdate radiogroup readonly rel ' +
    'required rev reversed role rows rowspan spellcheck scope selected shape size sizes slot span srclang ' +
    'src srcset start step style summary tabindex title translate type usemap valign value width wrap xmlns ' +
    // SVG
    'accent-height accumulate additive alignment-baseline alphabetic amplitude arabic-form ascent attributename ' +
    'attributetype azimuth basefrequency baseline-shift baseprofile bbox begin bias by calcmode cap-height ' +
    'clip clippathunits clip-path clip-rule color color-interpolation color-interpolation-filters color-profile ' +
    'color-rendering cx cy d descent diffuseconstant direction display divisor dominant-baseline dur dx dy ' +
    'edgemode elevation enable-background end exponent fill fill-opacity fill-rule filter filterres filterunits ' +
    'flood-color flood-opacity font-family font-size font-size-adjust font-stretch font-style font-variant ' +
    'font-weight format from fx fy g1 g2 glyph-name glyph-orientation-horizontal glyph-orientation-vertical ' +
    'glyphref gradienttransform gradientunits hanging height href id ideographic image-rendering in in2 k k1 k2 k3 ' +
    'k4 kerning keypoints keysplines keytimes lang lengthadjust letter-spacing kernelmatrix kernelunitlength ' +
    'lighting-color limitingconeangle local marker-end marker-mid marker-start markerheight markerunits ' +
    'markerwidth mask maskcontentunits maskunits max media method min mode name numoctaves offset opacity ' +
    'operator order orient orientation origin overflow overline-position overline-thickness paint-order path ' +
    'pathlength patterncontentunits patterntransform patternunits ping pointer-events points pointsatx pointsaty ' +
    'pointsatz preservealpha preserveaspectratio primitiveunits r radius refx refy rel rendering-intent ' +
    'repeatcount repeatdur requiredextensions requiredfeatures restart result rotate rx ry scale seed ' +
    'shape-rendering slope spacing specularconstant specularexponent speed spreadmethod startoffset stddeviation ' +
    'stemh stemv stitchtiles stop-color stop-opacity strikethrough-position strikethrough-thickness string stroke ' +
    'stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit stroke-opacity ' +
    'stroke-width style surfacescale systemlanguage tabindex target targetx targety transform transform-origin ' +
    'text-anchor text-decoration text-rendering textlength to type u1 u2 underline-position underline-thickness ' +
    'unicode unicode-bidi unicode-range units-per-em v-alphabetic v-hanging v-ideographic v-mathematical values ' +
    'version vert-adv-y vert-origin-x vert-origin-y viewbox viewtarget visibility width widths word-spacing wrap ' +
    'writing-mode x x-height x1 x2 xchannelselector xlink:href xlink:show xlink:title xlink:type xml:base xml:lang ' +
    'xml:space xmlns xmlns:xlink y y1 y2 ychannelselector z zoom ' +
    // MathML
    'accent accentunder align bevelled close columnalign columnlines columnspan denomalign depth dir display ' +
    'displaystyle fence frame height href id lspace lquote mathbackground mathcolor mathsize mathvariant maxsize ' +
    'minlabelspacing minsize movablelimits notation numalign open rowalign rowlines rowspacing rowspan rspace ' +
    'rquote scriptlevel scriptminsize scriptsizemultiplier selection separator separators stretchy subscriptshift ' +
    'supscriptshift symmetric voffset width xmlns'
  )
    .split(/\s+/)
    .filter(Boolean),
)

/** 判断属性是否被允许。 */
export function isAllowedAttribute(name: string): boolean {
  const lower = name.toLowerCase()
  if (lower.startsWith('data-')) return true
  if (lower.startsWith('aria-')) return true
  return ALLOWED_ATTRIBUTE_NAMES.has(lower)
}

/**
 * 递归删除元素树里**不被允许**的属性（DOMPurify 的属性白名单等价）。
 *
 * 只动属性，不动标签与内容。
 */
export function stripDisallowedAttributes(root: Element): void {
  const elements: Element[] = [root, ...Array.from(root.querySelectorAll('*'))]
  for (const element of elements) {
    for (const attribute of Array.from(element.attributes)) {
      if (!isAllowedAttribute(attribute.name)) {
        element.removeAttribute(attribute.name)
      }
    }
  }
}

/**
 * DOMPurify 3.4.15 的默认 ALLOWED_TAGS（小写化、去重）。
 *
 * 由 `tools/walk-original-source.mjs` 从本机 v1.34.4 `content_main.js` 的
 * 偏移一次性提取，不手抄猜测：
 *   - xW@731073：119 HTML 标签
 *   - Ik@731966：47 SVG 标签
 *   - Dk@732432：25 fe* 滤镜标签（小写化）
 *   - Lk@733070：30 MathML 标签
 *   - SW@733520：["#text"]
 * 合并 219 项后，按 DOMPurify 语义剔除 `FORBID_CONTENTS` 的交集
 * （这些标签被移除时应连内容一起删，等效于不进入默认白名单）。
 */
const DOMPURIFY_TAG_UNION: ReadonlySet<string> = new Set(
  // xW@731073 —— HTML (119)
  (
    'a abbr acronym address area article aside audio b bdi bdo big blink blockquote body br button canvas caption ' +
    'center cite code col colgroup content data datalist dd decorator del details dfn dialog dir div dl dt element ' +
    'em fieldset figcaption figure font footer form h1 h2 h3 h4 h5 h6 head header hgroup hr html i img input ins ' +
    'kbd label legend li main map mark marquee menu menuitem meter nav nobr ol optgroup option output p picture ' +
    'pre progress q rp rt ruby s samp search section select shadow slot small source spacer span strike strong ' +
    'style sub summary sup table tbody td template textarea tfoot th thead time tr track tt u ul var video wbr ' +
    // Ik@731966 —— SVG (47)
    'svg a altglyph altglyphdef altglyphitem animatecolor animatemotion animatetransform circle clippath defs ' +
    'desc ellipse enterkeyhint exportparts filter font g glyph glyphref hkern image inputmode line ' +
    'lineargradient marker mask metadata mpath part path pattern polygon polyline radialgradient rect stop ' +
    'style switch symbol text textpath title tref tspan view vkern ' +
    // Dk@732432 —— fe* 滤镜 (25，小写化)
    'feblend fecolormatrix fecomponenttransfer fecomposite feconvolvematrix fediffuselighting ' +
    'fedisplacementmap fedistantlight fedropshadow feflood fefunca fefuncb fefuncg fefuncr fegaussianblur ' +
    'feimage femerge femergenode femorphology feoffset fepointlight fespecularlighting fespotlight fetile ' +
    'feturbulence ' +
    // Lk@733070 —— MathML (30)
    'math menclose merror mfenced mfrac mglyph mi mlabeledtr mmultiscripts mn mo mover mpadded mphantom mroot ' +
    'mrow ms mspace msqrt mstyle msub msup msubsup mtable mtd mtext mtr munder munderover mprescripts ' +
    // SW@733520
    '#text'
  )
    .split(/\s+/)
    .filter(Boolean),
)

/**
 * DOMPurify 的 `FORBID_CONTENTS`（bundle `Vt` @714656，26 项）。
 *
 * 这些标签被移除时**连内容一起删**（而非解包保留子内容）。
 * ADD_TAGS（`domPurifyAddTags`）会覆盖此表：出现在 addTags 里的标签
 * 会合并进 allowed，因此保留（原版 @5377 的 ADD_TAGS 追加语义）。
 */
export const FORBID_CONTENTS: ReadonlySet<string> = new Set(
  (
    'annotation-xml audio colgroup desc foreignobject head iframe math mi mn mo ms mtext noembed noframes ' +
    'noscript plaintext script selectedcontent style svg template thead title video xmp'
  )
    .split(/\s+/)
    .filter(Boolean),
)

/** 默认允许标签（并集剔除 FORBID_CONTENTS 交集）。 */
export const DEFAULT_ALLOWED_TAGS: ReadonlySet<string> = new Set(
  [...DOMPURIFY_TAG_UNION].filter((tag) => !FORBID_CONTENTS.has(tag)),
)

/** DOMPurify `ADD_DATA_URI_TAGS`（bundle `cr` @714777）：仅这些标签放行 `data:` URI。 */
const DATA_URI_TAGS: ReadonlySet<string> = new Set([
  'audio',
  'video',
  'img',
  'source',
  'image',
  'track',
])

/** 需要做协议检查的 URI 属性。 */
const URI_ATTRIBUTES = ['href', 'src', 'xlink:href'] as const

/** 删除含危险协议的 URI 属性（DOMPurify `_isAllowedUri` 等价）。 */
function stripUnsafeUriAttributes(element: Element): void {
  for (const name of URI_ATTRIBUTES) {
    const value = element.getAttribute(name)
    if (value === null) continue
    // 去控制字符/空白后判协议；javascript:/vbscript: 一律拒绝，
    // data: 仅 ADD_DATA_URI_TAGS 放行。
    const normalized = value.replace(/[\u0000-\u0020]+/g, '').toLowerCase()
    if (normalized.startsWith('javascript:') || normalized.startsWith('vbscript:')) {
      element.removeAttribute(name)
      continue
    }
    if (normalized.startsWith('data:') && !DATA_URI_TAGS.has(element.tagName.toLowerCase())) {
      element.removeAttribute(name)
    }
  }
}

/**
 * 请求体**整段净化**（原版 `t1()` 的 `Jt.sanitize(p, {ADD_TAGS})` @2253146）。
 *
 * 用 `<template>` 解析后做 DFS：
 * - 注释节点全部删除；
 * - 标签名小写化；allowed = `DEFAULT_ALLOWED_TAGS` ∪ addTags（小写化）；
 * - **占位标签豁免**（方案 c）：若 tag 形如「preserveTagPrefixes 里的前缀
 *   + 纯数字」（如 `b0` / `c0`），视为合法占位标签 —— 不删除、不解包、
 *   不剥属性，仅递归子节点。请求体整段净化发生在 `Bre` 之后，此时
 *   `<b0></b0>` token 已在 HTML 里；DOMPurify 会把它们当未知空标签
 *   解包删除 ⇒ 变量占位丢失、行内元素永久丢失（默认 `purifyRichHtml=true`
 *   的真实回归）。豁免是**显式开关**：`preserveTagPrefixes=[]` 时仍照常删。
 * - 不在 allowed：FORBID_CONTENTS → 整个元素 remove()（连内容）；
 *   其余 → **解包**（子节点上移替换自身）；
 * - 在 allowed：删非法属性 / 所有 on* 属性 / 危险协议 URI，再递归子节点。
 *
 * **无 DOM 环境时返回原串**：内容脚本运行在浏览器里 `document` 一定存在；
 * 单测若不挂载全局 `document`，降级可保证既有请求体逐字符零回归
 * （净化接线点仍在 `buildRichHtml` / `escapePlainTranslation` 里）。
 */
export function sanitizeRichHtml(
  html: string,
  addTags: readonly string[],
  preserveTagPrefixes: readonly string[] = [],
): string {
  if (typeof document === 'undefined') return html
  const template = document.createElement('template')
  template.innerHTML = html

  const allowed = new Set(DEFAULT_ALLOWED_TAGS)
  for (const tag of addTags) allowed.add(tag.toLowerCase())
  const lowerPrefixes = preserveTagPrefixes
    .filter((prefix) => prefix.length > 0)
    .map((prefix) => prefix.toLowerCase())

  /** 「前缀 + 纯数字」的占位标签（b0 / c0 …），显式豁免才算。 */
  const isPlaceholderTag = (tag: string): boolean => {
    for (const prefix of lowerPrefixes) {
      if (tag.startsWith(prefix) && /^\d+$/.test(tag.slice(prefix.length))) return true
    }
    return false
  }

  const sanitizeNode = (node: Node): void => {
    if (node.nodeType === 8) {
      // COMMENT_NODE
      node.parentNode?.removeChild(node)
      return
    }
    if (node.nodeType !== 1) return
    const element = node as Element
    const tag = element.tagName.toLowerCase()
    if (isPlaceholderTag(tag)) {
      // 占位标签：不删、不解包、不剥属性，仅递归子节点
      for (const child of Array.from(element.childNodes)) sanitizeNode(child)
      return
    }
    if (!allowed.has(tag)) {
      const parent = element.parentNode
      if (!parent) return
      if (FORBID_CONTENTS.has(tag)) {
        parent.removeChild(element)
        return
      }
      // 解包：子节点上移后删掉自身，再递归处理移上来的子节点
      const children = Array.from(element.childNodes)
      for (const child of children) parent.insertBefore(child, element)
      parent.removeChild(element)
      for (const child of children) sanitizeNode(child)
      return
    }
    stripDisallowedAttributes(element)
    for (const attribute of Array.from(element.attributes)) {
      if (attribute.name.toLowerCase().startsWith('on')) {
        element.removeAttribute(attribute.name)
      }
    }
    stripUnsafeUriAttributes(element)
    for (const child of Array.from(element.childNodes)) sanitizeNode(child)
  }

  for (const child of Array.from(template.content.childNodes)) sanitizeNode(child)
  return template.innerHTML
}
