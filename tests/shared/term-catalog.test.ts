/**
 * 多术语库模型（原版 `xK()` / `rLe()` / `oLe()` / `SCe()` 的等价实现）。
 * 覆盖 `src/shared/term-catalog.ts`。
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  compareTermLibraries,
  createCustomTermLibrary,
  createDefaultTermLibrary,
  isCustomTermLibrary,
  isTermLanguageCompatible,
  mergeTermCatalog,
  parseGlossaryCsv,
  sortTermLibraries,
  termLibraryMatchesUrl,
  type TermLibrary,
} from '../../src/shared/term-catalog.ts'

describe('isCustomTermLibrary（原版 xK()）', () => {
  it('author 为 self 或 id 以 custom- 开头 ⇒「我的术语库」', () => {
    assert.equal(isCustomTermLibrary({ id: 'default', author: 'self' }), true)
    assert.equal(isCustomTermLibrary({ id: 'custom-abc', author: 'immersive' }), true)
    assert.equal(isCustomTermLibrary({ id: 'twitter', author: 'immersive' }), false)
  })
})

describe('默认/自定义术语库骨架', () => {
  it('默认库 author=self、langs=auto，且不可删（id 固定）', () => {
    const library = createDefaultTermLibrary([{ k: 'A', v: 'B' }])
    assert.equal(library.id, 'default')
    assert.equal(library.author, 'self')
    assert.deepEqual(library.langs, ['auto'])
    assert.deepEqual(library.glossaries, [{ k: 'A', v: 'B' }])
    assert.equal(library.i18ns?.['zh-CN']?.name, '默认术语库')
  })

  it('自定义库 id 带 custom- 前缀', () => {
    const library = createCustomTermLibrary('My terms')
    assert.match(library.id, /^custom-/)
    assert.equal(library.author, 'self')
    assert.equal(library.name, 'My terms')
  })
})

describe('rLe() 排序', () => {
  it('启用优先 → order↑ → lastUserOpTime↓ → id', () => {
    const list: TermLibrary[] = [
      { id: 'b', active: false, order: 1 },
      { id: 'a', active: true, order: 9 },
      { id: 'c', active: true, order: 2 },
      { id: 'd', active: true, order: 2, lastUserOpTime: 100 },
      { id: 'e', active: true, order: 2, lastUserOpTime: 200 },
    ]
    assert.deepEqual(
      sortTermLibraries(list).map((item) => item.id),
      ['e', 'd', 'c', 'a', 'b'],
    )
    assert.equal(compareTermLibraries({ id: 'x', active: true }, { id: 'y' }), -1)
  })
})

describe('ZSt() 语言兼容', () => {
  it('无 langs / auto / 命中目标语言 ⇒ 兼容', () => {
    assert.equal(isTermLanguageCompatible({}, 'zh-CN'), true)
    assert.equal(isTermLanguageCompatible({ langs: [] }, 'zh-CN'), true)
    assert.equal(isTermLanguageCompatible({ langs: ['auto'] }, 'zh-CN'), true)
    assert.equal(isTermLanguageCompatible({ langs: ['zh-CN'] }, 'zh-CN'), true)
    assert.equal(isTermLanguageCompatible({ langs: ['zh-TW'] }, 'zh-CN'), false)
  })
})

describe('mergeTermCatalog（原版 oLe()）', () => {
  it('mine = 本地自定义库；builtin 排除 default，已安装项覆盖目录项', () => {
    const installed: TermLibrary[] = [
      { id: 'default', author: 'self', active: true },
      { id: 'custom-1', author: 'self', name: 'My', active: true },
      { id: 'twitter', author: 'immersive', active: true, glossaries: [{ k: 'a', v: 'b' }] },
      { id: 'orphan', author: 'immersive', active: false },
    ]
    const catalog = [
      { id: 'default', author: 'self', name: 'Default' },
      { id: 'twitter', author: 'immersive', name: 'Twitter', langs: ['zh-CN'] },
      { id: 'ao3', author: 'immersive', name: 'AO3', langs: ['zh-CN'] },
      { id: 'zh-tw-only', author: 'immersive', name: 'TW', langs: ['zh-TW'] },
    ]
    const { mine, builtin } = mergeTermCatalog(catalog, installed, 'zh-CN')
    assert.deepEqual(
      mine.map((entry) => entry.term.id),
      ['custom-1', 'default'],
      '启用优先：custom-1 与 default 都启用，按 id 字典序',
    )
    assert.deepEqual(
      builtin.map((entry) => entry.term.id),
      ['twitter', 'ao3', 'orphan'],
      '启用优先 → 其余按 id；default 排除；zh-TW 库不兼容',
    )
    const twitter = builtin.find((entry) => entry.term.id === 'twitter')
    assert.equal(twitter?.configured, true)
    assert.deepEqual(twitter?.term.glossaries, [{ k: 'a', v: 'b' }])
    const ao3 = builtin.find((entry) => entry.term.id === 'ao3')
    assert.equal(ao3?.configured, false)
    assert.equal(ao3?.active, false)
  })
})

describe('parseGlossaryCsv（原版 SCe() 下载文件）', () => {
  it('跳过表头、解析 tgt_lng、支持引号与逗号', () => {
    const csv = [
      'source,target,tgt_lng',
      'Elon Musk,埃隆·马斯克,zh-CN',
      '"Hello, world",你好，世界,',
      '""quoted""', // 非法行（缺 target）⇒ 忽略
    ].join('\n')
    const pairs = parseGlossaryCsv(csv, 'zh-CN')
    assert.deepEqual(pairs, [
      { k: 'Elon Musk', v: '埃隆·马斯克', tl: 'zh-CN' },
      { k: 'Hello, world', v: '你好，世界', tl: 'zh-CN' },
    ])
  })

  it('BOM 与空行被忽略', () => {
    assert.deepEqual(parseGlossaryCsv('\uFEFFA,B\n\n'), [{ k: 'A', v: 'B' }])
  })
})

describe('termLibraryMatchesUrl（原版 matches 语义）', () => {
  it('缺省 matches ⇒ 所有网站；空数组 ⇒ 不适用', () => {
    assert.equal(termLibraryMatchesUrl({}, 'https://example.com/a'), true)
    assert.equal(termLibraryMatchesUrl({ matches: [] }, 'https://example.com/a'), false)
  })

  it('按通配规则匹配，`*` 命中所有网站', () => {
    assert.equal(termLibraryMatchesUrl({ matches: ['*'] }, 'https://example.com'), true)
    assert.equal(
      termLibraryMatchesUrl({ matches: ['*.example.com'] }, 'https://a.example.com/p'),
      true,
    )
    assert.equal(
      termLibraryMatchesUrl({ matches: ['*.example.com'] }, 'https://example.org/p'),
      false,
    )
  })
})
