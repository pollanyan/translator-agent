import { startFixtureServer } from './tests/e2e/fixture-server.ts'
import { collect } from './tests/comparison/collect.ts'
import { writeFileSync } from 'node:fs'

const server = await startFixtureServer('tests/comparison/fixtures')
console.log('server', server.url)
for (const page of ['edge-cases.html', 'rich.html', 'article.html']) {
  const url = `${server.url}/${page}`
  try {
    const res = await collect({ side: 'original', browser: 'edge', url, engine: 'bing', mode: 'dual', timeoutMs: 30000 })
    writeFileSync(`/tmp/orig-${page}.json`, JSON.stringify(res, null, 2))
    console.log(page, 'paragraphs', res.paragraphs.length)
    for (const p of res.paragraphs) console.log(' ', JSON.stringify(p))
  } catch (e) {
    console.log(page, 'FAILED', (e as Error).message)
  }
}
await server.close()
