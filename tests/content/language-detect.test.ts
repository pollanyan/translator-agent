/**
 * `wr()` / `m0()` / `Tt()` 组合器对原版插桩 golden 的逐字差分。
 *
 * golden：`recovery-v1.34.4-functions/trigram/cld-probe.json`（真实扩展 popup 页里
 * 519 次 `chrome.i18n.detectLanguage` 的取证结果）。`records[].normalized`
 * 是完整 CLD handler（`wr(top)` + 空 languages→auto 兜底）的输出，
 * 即 `Tt()` 候选数组 `c[0]` 的真值；`records[].resultRecalc` 是探针用
 * `tNe([normalized,'auto','en'], false, clean)` 重算的逐段 `local`。
 *
 * ⚠️ 数据限制（如实）：该 JSON 的 `records[].clean` 是探针写盘时再
 * `clean.slice(0,100)` 截断的（golden 原始 clean 本就被采集端截到 ≤220 字），
 * 故本差分**就用它的 clean 作输入**；`tNe()` 只用到 `n.length>20`，截断仅
 * 发生在长文本（恒 >20），对布尔判断等价。`resultRecalc` 用的是未再截断
 * 的 clean（≤220 字），两者在 `>20` 判断上一致，差分因此成立。
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import {
  normalizeDetectedLanguage,
  detectChineseLocally,
  detectLocalLanguages,
} from '../../src/content/language-detect.ts'

/**
 * golden 是**采集过程产物**，不是证据源，因此不入库：
 * `recovery-v1.34.4-functions/trigram/cld-probe.json` 由
 * `recovery-v1.34.4-functions/trigram/cld-probe.mjs` 跑出来，输入是
 * `tests/comparison/results/network/original-bing-offline-*.json`
 * （该目录同样 `.gitignore`，因为它是 `npm run test:comparison` 的产物）。
 *
 * 重建方法（本机，需 Chrome for Testing + 先 `npm run build`）：
 *   node recovery-v1.34.4-functions/trigram/cld-probe.mjs
 *
 * 缺 golden ⇒ **整组 skip**（不是 fail、也不是 skip 掉断言）：缺的是对照基线，
 * 不是被测的 `detectLocalLanguages()`；用空记录去跑差分只会得到假绿。
 * 其余 3 个断言（`wr()` 归一化 / `m0()` 中文检测）不依赖 golden，照常执行。
 */
/**
 * golden 查找顺序（先档案、后过程副本）：
 * 1. `.cache/trigram-golden/` —— 本机档案副本（`.gitignore`，可长期保留）
 * 2. `recovery-v1.34.4-functions/trigram/` —— 过程副本（v1.34.4 取证目录，已归档）
 */
const GOLDEN_CANDIDATES = [
  new URL('../../.cache/trigram-golden/cld-probe.json', import.meta.url),
  new URL('../../recovery-v1.34.4-functions/trigram/cld-probe.json', import.meta.url),
]
const GOLDEN = GOLDEN_CANDIDATES.find((url) => existsSync(url))
const hasGolden = GOLDEN !== undefined
const probe = (
  hasGolden
    ? JSON.parse(readFileSync(GOLDEN!, 'utf8'))
    : { meta: { wrSanity: {} }, records: [], langTrace: { tnereal102: { text: '', local: '' } } }
) as {
  meta: { wrSanity: Record<string, string> }
  records: {
    clean: string
    expectedC0: string
    normalized: string
    resultRecalc: string
    expectedResult: string
  }[]
  // `langTrace` 是对象不是数组；`tnereal102` 的 `local` 是原版逐段真值。
  // `supplement36` 的 `recalc` 是「纯 tNe 不含 m0」结果且含 5 条 false，
  // 不作为 `detectLocalLanguages()` 的 golden。
  langTrace: {
    tnereal102: {
      text: string
      local: string
      textProbe: { normalized: string | null }
    }[]
  }
}

/** `background.js` @16732 `Xi` 128 码（与 cld-probe.mjs FALLBACK_XI 逐字一致）。 */
const XI = [
  'auto',
  'zh-CN',
  'zh-TW',
  'zh-HK',
  'en',
  'ja',
  'ko',
  'es',
  'de',
  'fr',
  'pt',
  'pt-br',
  'ru',
  'yue',
  'ar',
  'it',
  'ms',
  'id',
  'vi',
  'af',
  'th',
  'ur',
  'zh-CN-NE',
  'bo',
  'wyw',
  'am',
  'az',
  'be',
  'ber-Latn',
  'ber-Tfng',
  'bg',
  'bn',
  'bs',
  'ca',
  'ceb',
  'co',
  'cs',
  'cy',
  'da',
  'nl',
  'el',
  'eo',
  'et',
  'eu',
  'fa',
  'fi',
  'fil',
  'fj',
  'fy',
  'ga',
  'gd',
  'gl',
  'gu',
  'ha',
  'haw',
  'he',
  'hi',
  'hmn',
  'hr',
  'ht',
  'hu',
  'hy',
  'ig',
  'is',
  'jw',
  'ka',
  'kk',
  'km',
  'kn',
  'ku',
  'ckb',
  'ky',
  'la',
  'lb',
  'lo',
  'lt',
  'lv',
  'mg',
  'mi',
  'mk',
  'ml',
  'mn',
  'mn-Mong',
  'mr',
  'mt',
  'mww',
  'my',
  'ne',
  'no',
  'ny',
  'otq',
  'pa',
  'pl',
  'ps',
  'ro',
  'sa',
  'sd',
  'si',
  'sk',
  'sl',
  'sm',
  'sn',
  'so',
  'sq',
  'sr',
  'sr-Cyrl',
  'sr-Latn',
  'st',
  'su',
  'sv',
  'sw',
  'ta',
  'te',
  'tg',
  'tlh',
  'tlh-Qaak',
  'to',
  'tr',
  'ty',
  'ug',
  'uk',
  'uz',
  'xh',
  'yi',
  'yo',
  'yua',
  'zu',
  'ur-roman',
]

describe('wr() CLD 语言码归一化（background.js @45032 逐字复刻）', () => {
  it('对照 cld-probe.mjs 的 wrSanity 12 例逐条一致', () => {
    for (const [input, expected] of Object.entries(probe.meta.wrSanity)) {
      assert.equal(
        normalizeDetectedLanguage(input),
        expected,
        `wr(${JSON.stringify(input)}) 应为 ${expected}`,
      )
    }
    // 任务点名分支：zh / iw / jv / und
    assert.equal(normalizeDetectedLanguage('zh'), 'zh-CN')
    assert.equal(normalizeDetectedLanguage('zh-Hans'), 'zh-CN')
    assert.equal(normalizeDetectedLanguage('zh-HK'), 'zh-HK')
    assert.equal(normalizeDetectedLanguage('zh-Hant'), 'zh-TW')
    assert.equal(normalizeDetectedLanguage('zh-TW'), 'zh-TW')
    assert.equal(normalizeDetectedLanguage('yue'), 'zh-TW')
    assert.equal(normalizeDetectedLanguage('zh-SG'), 'zh-CN') // 其它 zh-*
    assert.equal(normalizeDetectedLanguage('iw'), 'he')
    assert.equal(normalizeDetectedLanguage('jv'), 'jw')
    assert.equal(normalizeDetectedLanguage('und'), 'auto')
  })

  it('Xi 128 码白名单：大小写不敏感查表，原样返回规范码', () => {
    assert.equal(XI.length, 128)
    // zh-* / yue / iw / jv / und 是规则 3–8 的短路特例，不在「查表原样返回」口径内。
    const special = /^(zh-|yue$|iw$|jv$|und$)/i
    const plain = XI.filter((code) => !special.test(code))
    assert.ok(plain.length > 100, '普通码应占白名单绝大多数')
    for (const code of plain) {
      // 全大写输入：wr 内部 toLowerCase 后查 XI_LOWER，返回 XI[n] 原样规范码。
      assert.equal(
        normalizeDetectedLanguage(code.toUpperCase()),
        code,
        `白名单码 ${code}（大写输入）应原样返回`,
      )
    }
  })

  it('含 `-` 取主码回退 / 未命中 / 非字符串 → auto', () => {
    assert.equal(normalizeDetectedLanguage('fr-CA'), 'fr') // 主码命中
    assert.equal(normalizeDetectedLanguage('en-US'), 'en') // 主码命中（en-US 本身不在 Xi）
    assert.equal(normalizeDetectedLanguage('xx-YY'), 'auto') // 主码也未命中
    assert.equal(normalizeDetectedLanguage('qqq'), 'auto') // 完全未命中
    assert.equal(normalizeDetectedLanguage(''), 'auto') // 空串
    assert.equal(normalizeDetectedLanguage(123 as unknown as string), 'auto') // 非字符串
  })
})

describe('m0() 本地中文检测（content_main.js @1210202 逐字复刻）', () => {
  it('纯英文 → auto（不会像 guessLanguage 那样兜底成 en）', () => {
    assert.equal(detectChineseLocally('Hello world, this is a plain English sentence.'), 'auto')
    assert.equal(detectChineseLocally('The quick brown fox jumps over the lazy dog.'), 'auto')
    assert.equal(detectChineseLocally(''), 'auto')
  })
  it('简体中文 → zh-CN、繁体中文 → zh-TW、日文假名 → ja、韩文 → ko', () => {
    assert.equal(detectChineseLocally('这是一段简体中文测试文本，用来验证本地中文检测。'), 'zh-CN')
    assert.equal(detectChineseLocally('這是一段繁體中文測試文本，用來驗證正體判定。'), 'zh-TW')
    assert.equal(detectChineseLocally('これは日本語のテキストです。仮名が含まれます。'), 'ja')
    assert.equal(detectChineseLocally('이것은 한국어 텍스트입니다. 한글이 포함됩니다.'), 'ko')
  })
})

describe(
  'Tt() 组合器 detectLocalLanguages 对 519 条 CLD golden 差分',
  { skip: hasGolden ? false : '原版 trigram 插桩 golden 缺失（未入库，SPEC §A.5）' },
  () => {
    it('逐段 local 与探针 tNe 重算一致率 ≥ 99%，并如实写出具体数字', () => {
      const records = probe.records
      assert.equal(records.length, 519, 'golden 应为 519 条 tneTrace')

      const texts = records.map((r) => r.clean)
      const cldLangs = records.map((r) => r.normalized)
      // 探针重算固定 c[1]='auto'、c[2]='en'（离线下 locale-chinese 不可用、页面英文）；
      // 这里用真实 pageLang='en'，与探针口径一致，m0() 对英文段落恒为 auto。
      const locals = detectLocalLanguages(texts, 'en', cldLangs)
      assert.equal(locals.length, records.length)

      // 差分 1：CLD handler 输出（c[0] 真值）质量 —— normalized vs expectedC0
      const c0Match = records.filter((r) => r.normalized === r.expectedC0).length
      // 差分 2：组合器逐段 local vs 探针 tNe 重算 resultRecalc
      const recalcMatch = records.filter((r, i) => locals[i] === r.resultRecalc).length
      // 差分 3：组合器逐段 local vs golden tneTrace.result（端到端参照）
      const resultMatch = records.filter((r, i) => locals[i] === r.expectedResult).length

      const pct = (n: number) =>
        `${n}/${records.length} = ${((100 * n) / records.length).toFixed(2)}%`
      console.log(`  [language-detect] normalized===expectedC0 : ${pct(c0Match)}`)
      console.log(`  [language-detect] local===resultRecalc    : ${pct(recalcMatch)}`)
      console.log(`  [language-detect] local===expectedResult  : ${pct(resultMatch)}`)

      assert.ok(c0Match / records.length >= 0.99, `CLD c[0] 一致率 ${pct(c0Match)} 低于 99%`)
      assert.ok(
        recalcMatch / records.length >= 0.99,
        `组合器 vs tNe 重算一致率 ${pct(recalcMatch)} 低于 99%`,
      )
      assert.ok(
        resultMatch / records.length >= 0.99,
        `组合器 vs golden result 一致率 ${pct(resultMatch)} 低于 99%`,
      )

      // 分布也应逐码对齐（组合器没有把段落整体带偏）。
      const dist = (vals: string[]) => {
        const d: Record<string, number> = {}
        for (const v of vals) d[v] = (d[v] ?? 0) + 1
        return d
      }
      assert.deepEqual(dist(locals), dist(records.map((r) => r.resultRecalc)))
    })

    it('对 langTrace.tnereal102 的 102 段原版 local 逐段一致（text 作 clean、textProbe.normalized 作 cld）', () => {
      const rows = probe.langTrace.tnereal102
      assert.equal(rows.length, 102, 'tnereal102 应为 102 段')
      const texts = rows.map((r) => r.text)
      const cldLangs = rows.map((r) => r.textProbe.normalized)
      const locals = detectLocalLanguages(texts, 'en', cldLangs)
      const match = rows.filter((r, i) => locals[i] === r.local).length
      console.log(
        `  [language-detect] tnereal102 local 一致: ${match}/102 = ${((100 * match) / rows.length).toFixed(2)}%`,
      )
      assert.ok(match / rows.length >= 0.99, `tnereal102 一致率 ${match}/102 低于 99%`)
      // 关键：统一后的 `detected` 只会取投票后的 auto/en，不会出现 CLD 冷门码
      // （如 zh-CN）被 `isSameTargetLang()` 误判为同语言而漏译。
      const dist = (vals: string[]) => {
        const d: Record<string, number> = {}
        for (const v of vals) d[v] = (d[v] ?? 0) + 1
        return d
      }
      assert.deepEqual(dist(locals), { auto: 70, en: 32 })
    })
  },
)
