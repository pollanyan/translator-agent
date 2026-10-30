import { writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({ executablePath: '/usr/bin/microsoft-edge', headless: true, args: ['--disable-dev-shm-usage','--no-first-run'] })
const page = await browser.newPage()
await page.goto('https://github.com/deepseek-ai/deepseek-harness/blob/master/README.md', { waitUntil: 'domcontentloaded' })
await new Promise(r=>setTimeout(r,6000))
const html = await page.evaluate(() => {
  const ps = Array.from(document.querySelectorAll('p'))
  const hit = ps.find((p) => (p.textContent ?? '').includes('everything-is-a-plugin'))
  return hit ? hit.outerHTML : '(not found: ' + ps.length + ' p)'
})
console.log(html.slice(0, 1500))
writeFileSync('/tmp/gh-para.html', html)
await browser.close()
