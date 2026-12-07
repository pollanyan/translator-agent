/**
 * 原版 `vge()` 队列（W:25403-25817）阶段 1 行为对照单测。
 *
 * 测试只验证按源码复刻的行为，不用来反推设计。
 * root 用字符串模拟：`contains(parent, child)` = child 以 `parent + '.'` 开头。
 */

import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import {
  createDynamicQueue,
  DYNAMIC_POST_PARSE_DELAY_MS,
  DYNAMIC_RETRY_MS,
  DYNAMIC_SPLIT_DEPTH_LIMIT,
  DYNAMIC_TICK_MS,
  Vp,
  type FoldedRecord,
  type VgeEnv,
  type VgeSession,
} from '../../src/content/dynamic-queue.ts'

type Root = string

interface Harness {
  session: VgeSession
  calls: string[]
  et: string[]
  scheduled: () => number
  cleared: () => number
  onRecords(records: readonly Record<string, unknown>[]): Promise<void>
  tick(): Promise<void>
  queue: ReturnType<typeof createDynamicQueue<Root>>
  setLimited(roots: readonly Root[]): void
  setConnected(roots: readonly Root[], value: boolean): void
  setSplit(root: Root, reused: Root[], pending: Root[]): void
  setEce(roots: readonly Root[]): void
  setBody(roots: readonly Root[]): void
  setX(fn: (root: Root) => Promise<void>): void
  advance(ms: number): void
}

function makeHarness(): Harness {
  const calls: string[] = []
  const et: string[] = []
  const limited = new Set<Root>()
  const disconnected = new Set<Root>()
  const splits = new Map<Root, { reusedRoots: Root[]; pendingRoots: Root[] }>()
  const eceHits = new Set<Root>()
  const bodyHits = new Set<Root>()
  let xImpl: (root: Root) => Promise<void> = async (root) => {
    calls.push(`x:${root}`)
  }
  let now = 1_000
  let perf = 0
  let scheduledCount = 0
  let clearedCount = 0
  let timerId = 1
  const timers = new Map<number, () => void>()
  let observerCallback: ((records: readonly unknown[]) => Promise<void>) | null = null

  const session: VgeSession = {
    ctx: { rule: { mutationExcludeContainsSelectors: [] } },
    dynamicObserverWorkCancelled: false,
  }

  const env: VgeEnv<Root> = {
    Si: () => ({}),
    Qr: () => false,
    Et: (name, value) => {
      et.push(value === undefined ? name : `${name}=${value}`)
    },
    l5: (name) => {
      calls.push(`l5:${name}`)
    },
    I: (error) => {
      calls.push(`I:${String(error)}`)
    },
    Tge: () => false,
    foldRecord: (record): FoldedRecord<Root> => {
      const r = record as { kind?: string; root?: Root }
      if (r.kind === 'throw') throw new Error('fold failed')
      if (r.kind === 'ignored') return { ignored: true }
      if (r.kind === 'translated') return { ignored: false, translated: r.root as Root }
      return { ignored: false, pending: r.root as Root }
    },
    vO: (root) => {
      calls.push(`vO:${root}`)
    },
    h: (root, rule) => {
      calls.push(`h:${root}`)
      assert.ok(rule, '原版 h(E, rule) 必须拿到 rule')
      return limited.has(root)
    },
    S: (root) => {
      calls.push(`S:${root}`)
      return splits.get(root) ?? { reusedRoots: [], pendingRoots: [] }
    },
    ece: (root) => {
      calls.push(`ece:${root}`)
      return eceHits.has(root)
    },
    c2: (root) => {
      calls.push(`c2:${root}`)
    },
    x: (root) => xImpl(root),
    contains: (parent, child) => parent !== child && child.startsWith(`${parent}.`),
    isConnected: (root) => !disconnected.has(root),
    isPendingElement: () => true,
    isBodyWithManyParagraphs: (root) => bodyHits.has(root),
    clearToParentMark: (child, parent) => {
      calls.push(`clearToParentMark:${child}<${parent}`)
    },
    now: () => now,
    performanceNow: () => ++perf,
    setTimeout: (fn, ms) => {
      assert.equal(ms, DYNAMIC_TICK_MS, '原版 A() 固定 50ms')
      scheduledCount++
      const id = timerId++
      timers.set(id, fn)
      return id
    },
    clearTimeout: (handle) => {
      clearedCount++
      timers.delete(handle as number)
    },
    newObserver: (callback) => {
      observerCallback = callback
      return { kind: 'observer' }
    },
  }

  const queue = createDynamicQueue(session, env)

  return {
    session,
    calls,
    et,
    scheduled: () => scheduledCount,
    cleared: () => clearedCount,
    queue,
    onRecords: async (records) => {
      assert.ok(observerCallback, 'g() 必须创建 observer 回调')
      await (observerCallback as (r: readonly unknown[]) => Promise<void>)(records)
    },
    tick: () => queue.tick(),
    setLimited: (roots) => {
      limited.clear()
      roots.forEach((r) => limited.add(r))
    },
    setConnected: (roots, value) => {
      roots.forEach((r) => (value ? disconnected.delete(r) : disconnected.add(r)))
    },
    setSplit: (root, reused, pending) => {
      splits.set(root, { reusedRoots: reused, pendingRoots: pending })
    },
    setEce: (roots) => {
      eceHits.clear()
      roots.forEach((r) => eceHits.add(r))
    },
    setBody: (roots) => {
      bodyHits.clear()
      roots.forEach((r) => bodyHits.add(r))
    },
    setX: (fn) => {
      xImpl = fn
    },
    advance: (ms) => {
      now += ms
    },
  }
}

beforeEach(() => {
  Vp.clear()
})

describe('原版常量（W:21212-21221 / W:25725 / W:25816）', () => {
  it('tick=50ms、重试=1100ms、解析后=100ms、S 深度上限=200', () => {
    assert.deepEqual(
      [DYNAMIC_TICK_MS, DYNAMIC_RETRY_MS, DYNAMIC_POST_PARSE_DELAY_MS, DYNAMIC_SPLIT_DEPTH_LIMIT],
      [50, 1100, 100, 200],
    )
  })
})

describe('g() record → root（W:25426-25478）', () => {
  it('pending 走 r、translated 走 i，两类都先 vO 再过 h 门禁', async () => {
    const h = makeHarness()
    await h.onRecords([
      { kind: 'pending', root: 'P' },
      { kind: 'translated', root: 'T' },
      { kind: 'ignored' },
    ])
    assert.deepEqual(
      h.calls.filter((c) => c.startsWith('vO:')),
      ['vO:P', 'vO:T'],
    )
    assert.deepEqual(
      h.calls.filter((c) => c.startsWith('h:')),
      ['h:P', 'h:T'],
    )
    assert.deepEqual(h.queue.state(), {
      pending: 1,
      translated: 1,
      inFlight: 0,
      conflicts: 0,
      delayed: 0,
      scheduled: true,
      running: false,
      cancelled: false,
    })
    assert.deepEqual(h.et, [
      'dynamic_mutation_record_count=3',
      'dynamic_pending_roots_count=1',
      'dynamic_dirty_roots_count=1',
      'dynamic_tick_count',
    ])
  })

  it('h() 判定已达 repeatTranslateNum ⇒ root 不入队，但仍空转一次 tick', async () => {
    const h = makeHarness()
    h.setLimited(['P'])
    await h.onRecords([{ kind: 'pending', root: 'P' }])
    assert.equal(h.queue.state().pending, 0)
    // ⚠️ 原版 W:25473-25477 `if (N.size > 0 || L.size > 0) A()` 判的是
    // **折算出的集合**大小，不是入队后的 r/i 大小 ⇒ 门禁全拦截也照排一次 A()。
    assert.equal(h.queue.state().scheduled, true)
    await h.tick()
    assert.deepEqual(
      h.calls.filter((c) => c.startsWith('x:')),
      [],
    )
  })

  it('Qr() 或 Tge() 接管 ⇒ 整批不做重扫', async () => {
    const h = makeHarness()
    // 直接改 session 模拟外部取消
    h.session.dynamicObserverWorkCancelled = true
    await h.onRecords([{ kind: 'pending', root: 'P' }])
    assert.equal(h.queue.state().pending, 0)
    assert.deepEqual(h.et, [])
  })
})

describe('A() 50ms tick 幂等（W:25810-25817）', () => {
  it('连续入队只排一个 timer；tick 消费后可再排', async () => {
    const h = makeHarness()
    await h.onRecords([{ kind: 'pending', root: 'P' }])
    assert.equal(h.scheduled(), 1)
    h.queue.A()
    h.queue.A()
    assert.equal(h.scheduled(), 1, 'if(!s) 保证幂等')
    await h.tick()
    assert.equal(h.queue.state().scheduled, false, 'w() 开头 s=null')
    h.queue.A()
    assert.equal(h.scheduled(), 2)
  })

  it('批处理进行中再次 tick ⇒ 只重排 timer，不并发处理', async () => {
    const h = makeHarness()
    let release: (() => void) | null = null
    h.setX(
      (root) =>
        new Promise<void>((resolve) => {
          h.calls.push(`x:${root}`)
          release = resolve
        }),
    )
    await h.onRecords([{ kind: 'pending', root: 'P' }])
    const first = h.tick()
    // 等 v() 进入 await env.x()
    await Promise.resolve()
    assert.equal(h.queue.state().running, true)
    await h.tick()
    assert.deepEqual(
      h.calls.filter((c) => c.startsWith('x:')),
      ['x:P'],
      'l=true 时不重复处理',
    )
    assert.ok(release)
    ;(release as () => void)()
    await first
    assert.equal(h.queue.state().running, false)
  })
})

describe('w() 出队顺序（W:25695-25809）', () => {
  it('r 先经 S() 分解，i 逐个过滤后 c2()，再合并交给 v()', async () => {
    const h = makeHarness()
    h.setSplit('P', ['REUSE'], ['SUB'])
    await h.onRecords([
      { kind: 'pending', root: 'P' },
      { kind: 'translated', root: 'T' },
    ])
    await h.tick()
    // ⚠️ 原版 W:25751 `for (let P of Array.from(r))` 用的是**快照**：
    // S() 本轮新入队的 SUB 不会在同一轮再次被分解。
    assert.deepEqual(
      h.calls.filter((c) => c.startsWith('S:')),
      ['S:P'],
    )
    assert.deepEqual(
      h.calls.filter((c) => c.startsWith('c2:')),
      ['c2:T', 'c2:REUSE'],
    )
    assert.equal(h.et.includes('dynamic_reused_roots_count=1'), true)
    assert.equal(h.et.includes('dynamic_ready_roots_count=4'), true)
  })

  it('i 里的 root 若断连 / ece 命中 / body 特例 ⇒ 只删不处理', async () => {
    const h = makeHarness()
    h.setConnected(['A'], false)
    h.setEce(['B'])
    h.setBody(['C'])
    await h.onRecords([
      { kind: 'translated', root: 'A' },
      { kind: 'translated', root: 'B' },
      { kind: 'translated', root: 'C' },
      { kind: 'translated', root: 'D' },
    ])
    await h.tick()
    assert.deepEqual(
      h.calls.filter((c) => c.startsWith('c2:')),
      ['c2:D'],
    )
    assert.deepEqual(
      h.calls.filter((c) => c.startsWith('x:')),
      ['x:D'],
    )
    assert.equal(h.queue.state().translated, 0)
  })

  it('r.clear() 在 v() 之前 ⇒ 本轮合并的 root 全部算已消费，不再排 A()', async () => {
    const h = makeHarness()
    h.setSplit('P', [], ['SUB'])
    await h.onRecords([{ kind: 'pending', root: 'P' }])
    assert.equal(h.scheduled(), 1)
    await h.tick()
    // ⚠️ 原版 W:25799-25801：merged = ready ∪ r → r.clear() → await v(U)。
    // S() 新入队的 SUB 已并入 merged 并在本轮处理，末尾 r/i/Vp/o 全空 ⇒ 不 A()。
    assert.equal(h.scheduled(), 1)
    assert.equal(h.queue.state().pending, 0)
    assert.equal(h.calls.filter((c) => c === 'x:SUB').length, 1)
  })

  it('r/i 全空但 Vp 或 o 非空 ⇒ 早退分支仍排 A()', async () => {
    const h = makeHarness()
    h.queue.delayRoot('LATER')
    await h.tick()
    assert.equal(h.scheduled(), 1, 'W:25747 if (o.size>0 || Vp.size>0) A()')
    assert.deepEqual(
      h.calls.filter((c) => c.startsWith('x:')),
      [],
    )
  })
})

describe('C() 祖先/后代去重（W:25663-25694）', () => {
  it('同批 A 与 A.child 只保留祖先，并调 clearToParentMark', async () => {
    const h = makeHarness()
    await h.onRecords([
      { kind: 'pending', root: 'A' },
      { kind: 'pending', root: 'A.child' },
    ])
    await h.tick()
    assert.deepEqual(
      h.calls.filter((c) => c.startsWith('x:')),
      ['x:A'],
    )
    assert.deepEqual(
      h.calls.filter((c) => c.startsWith('clearToParentMark:')),
      ['clearToParentMark:A.child<A'],
    )
  })

  it('断连的 root 直接丢弃，不进入处理', async () => {
    const h = makeHarness()
    h.setConnected(['A'], false)
    await h.onRecords([{ kind: 'pending', root: 'A' }])
    await h.tick()
    assert.deepEqual(
      h.calls.filter((c) => c.startsWith('x:')),
      [],
    )
  })
})

describe('Vp 1100ms 延迟重试（W:25725-25743）', () => {
  it('未满 1100ms 不重试；超过后 f(P) 重新入 i 并处理', async () => {
    const h = makeHarness()
    h.queue.delayRoot('LATER')
    assert.equal(h.queue.state().delayed, 1)
    h.advance(1099)
    await h.tick()
    assert.equal(h.queue.state().delayed, 1, 'L - B > N 才重试，等于不算')
    assert.deepEqual(
      h.calls.filter((c) => c.startsWith('x:')),
      [],
    )

    h.advance(2)
    await h.tick()
    assert.equal(h.queue.state().delayed, 0)
    assert.equal(h.et.includes('dynamic_delay_retry_count'), true)
    assert.deepEqual(
      h.calls.filter((c) => c.startsWith('x:')),
      ['x:LATER'],
    )
  })

  it('P 已在 r 队列 ⇒ 只删 r、**Vp 条目保留**、本轮不处理', async () => {
    const h = makeHarness()
    h.queue.delayRoot('P')
    await h.onRecords([{ kind: 'pending', root: 'P' }])
    await h.tick()
    // ⚠️ 原版 W:25732-25738：`if (i.has(P)) { i.delete(P); continue; }` /
    // `if (r.has(P)) { r.delete(P); continue; }` —— **没有 Vp.delete(P)**，
    // 且 continue 跳过 1100ms 重试分支。唯二删 Vp 的是「断连」和「超时重试」。
    assert.equal(h.queue.state().delayed, 1)
    assert.equal(h.queue.state().pending, 0)
    assert.deepEqual(
      h.calls.filter((c) => c.startsWith('x:')),
      [],
    )
    assert.equal(h.et.includes('dynamic_delay_retry_count'), false)
  })

  it('P 已在 i 队列 ⇒ 只删 i、**Vp 条目保留**、本轮不处理（W:25732）', async () => {
    const h = makeHarness()
    h.queue.delayRoot('P')
    // ⚠️ `Vp` 的重试分支先查 `i.has(P)`（`i.delete(P); continue;`），
    // 与 r 队列那条是**两个不同的分支**（源码 :251-258）。
    await h.onRecords([{ kind: 'translated', root: 'P' }])
    await h.tick()
    assert.equal(h.queue.state().delayed, 1, 'Vp 条目应保留（不 delete）')
    assert.equal(h.et.includes('dynamic_delay_retry_count'), false, '不应走到 1100ms 重试')
  })

  it('P 已断连 ⇒ 直接从 Vp 删除', async () => {
    const h = makeHarness()
    h.queue.delayRoot('GONE')
    h.setConnected(['GONE'], false)
    await h.tick()
    assert.equal(h.queue.state().delayed, 0)
    assert.deepEqual(
      h.calls.filter((c) => c.startsWith('x:')),
      [],
    )
  })
})

it('foldRecord 抛错 ⇒ 调 env.I 记诊断，整批继续（W:25457-25459）', async () => {
  const h = makeHarness()
  await h.onRecords([{ kind: 'throw' }, { kind: 'pending', root: 'P' }])
  await h.tick()
  assert.deepEqual(
    h.calls.filter((c) => c.startsWith('I:')),
    ['I:Error: fold failed'],
    '应把异常交给诊断回调',
  )
  // 同一批里合法的 record 仍要处理
  assert.deepEqual(
    h.calls.filter((c) => c.startsWith('vO:')),
    ['vO:P'],
  )
})

describe('cancelDynamicObserverWork（W:25413-25423）', () => {
  it('清 r/i/o/a 与 timer，但**不清 Vp**（阶段 0 取证结论③）', async () => {
    const h = makeHarness()
    h.queue.delayRoot('LATER')
    await h.onRecords([
      { kind: 'pending', root: 'P' },
      { kind: 'translated', root: 'T' },
    ])
    assert.equal(h.queue.state().scheduled, true)
    h.queue.cancel()
    const state = h.queue.state()
    assert.equal(state.pending, 0)
    assert.equal(state.translated, 0)
    assert.equal(state.inFlight, 0)
    assert.equal(state.conflicts, 0)
    assert.equal(state.scheduled, false)
    assert.equal(state.cancelled, true)
    assert.equal(state.delayed, 1, '⚠️ 原版 cancel() 不清理模块级 Vp')
    assert.equal(h.cleared(), 1)
    assert.equal(h.session.cancelDynamicObserverWork, h.queue.cancel)
  })

  it('取消后 w() / A() 都不再工作', async () => {
    const h = makeHarness()
    await h.onRecords([{ kind: 'pending', root: 'P' }])
    const before = h.scheduled()
    h.queue.cancel()
    await h.tick()
    h.queue.A()
    assert.equal(h.scheduled(), before, 'A() 被 shouldContinue 挡住')
    assert.deepEqual(
      h.calls.filter((c) => c.startsWith('x:')),
      [],
    )
  })
})

describe('v() 的 finally 与异常（W:25522-25549）', () => {
  it('x() 抛错也会释放 in-flight 并把 l 置回 false', async () => {
    const h = makeHarness()
    h.setX(async () => {
      throw new Error('boom')
    })
    await h.onRecords([{ kind: 'pending', root: 'P' }])
    await assert.rejects(h.tick(), /boom/)
    assert.equal(h.queue.state().inFlight, 0)
    assert.equal(h.queue.state().running, false)
  })
})
