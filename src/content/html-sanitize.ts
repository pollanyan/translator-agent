/**
 * 段落 HTML 的属性净化 —— 对齐原版 DOMPurify 的默认行为。
 *
 * 证据：原版取段落 HTML 时用 DOMPurify 净化（mK_2.js:18831 `Vre`）：
 * ```js
 * r = Jt.sanitize(e.outerHTML.replace(/\s+/ig, " "), { ADD_TAGS });
 * ```
 *
 * DOMPurify 默认**删掉**不在白名单里的属性（如 `typeof`、`about`），
 * 保留 `data-*` / `aria-*`（`ALLOW_DATA_ATTR` / `ALLOW_ARIA_ATTR` 默认开）。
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
 * 本项目**不引入 DOMPurify 依赖**，改为内置等价的白名单：
 * 白名单 = DOMPurify 默认的 HTML / SVG / MathML 属性表 + `data-*` + `aria-*`。
 * 与 DOMPurify 的差异（登记在 docs/ALIGNMENT-ORIGINAL.md）：
 * **不实现标签白名单**（原版会删掉 `<script>` 等不允许的标签）。
 */

/**
 * DOMPurify 默认允许的属性名（HTML + SVG + MathML）。
 *
 * 数据来源：DOMPurify 1.x 的 `src/attrs.js`（`html` / `svg` / `mathMl` 三张表）。
 * 语义：HTML 属性名大小写不敏感，统一转小写比较。
 */
const ALLOWED_ATTRIBUTE_NAMES: ReadonlySet<string> = new Set(
  (
    // HTML
    'accept action align alt autocapitalize autocomplete autopictureinpicture autoplay background bgcolor border ' +
    'capture cellpadding cellspacing checked cite class clear color cols colspan controls controlslist coords ' +
    'crossorigin datetime decoding default dir disabled disablepictureinpicture disableremoteplayback download ' +
    'draggable enctype enterkeyhint face for headers height hidden high href hreflang http-equiv id imagesizes ' +
    'imagesrcset inert integrity ismap kind label lang list loading loop low max maxlength media method min ' +
    'minlength multiple muted name nonce noshade novalidate nowrap open optimum pattern placeholder playsinline ' +
    'popover popovertarget popovertargetaction poster preload pubdate radiogroup readonly referrerpolicy rel ' +
    'required reversed role rows rowspan spellcheck scope selected shape size sizes slot span src srcdoc srclang ' +
    'srcset start step style summary tabindex title translate type usemap valign value width wrap xmlns ' +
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
    'accent accentunder align bevelled close columnsalign columnlines columnspan denomalign depth dir display ' +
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
