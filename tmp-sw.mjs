const puppeteer = (await import('puppeteer-core')).default
const ver = await (await fetch('http://127.0.0.1:9222/json/version')).json()
const b = await puppeteer.connect({
  browserWSEndpoint: ver.webSocketDebuggerUrl,
  defaultViewport: null,
  protocolTimeout: 15000,
})
const ours = 'kogdaglalgijnnnkfeohjbfffllmhdnj'
const list = await (await fetch('http://127.0.0.1:9222/json/list')).json()
const swTargets = list.filter((t) => t.type === 'service_worker' && t.url.includes(ours))
console.log('我们的 SW target 数', swTargets.length, swTargets.map((t) => t.url.slice(0, 60)))
for (const t of swTargets) {
  const target = b.targets().find((x) => x._targetId === t.id || x.url() === t.url)
  if (!target) {
    console.log('  找不到 target', t.id.slice(0, 8))
    continue
  }
  try {
    const w = await target.worker()
    const alive = await Promise.race([
      w.evaluate(() => 1 + 1).catch((e) => 'ERR ' + String(e).slice(0, 80)),
      new Promise((r) => setTimeout(() => r('TIMEOUT'), 5000)),
    ])
    console.log('  alive =', alive)
  } catch (e) {
    console.log('  ERR', String(e).slice(0, 120))
  }
}
await b.disconnect()
