import assert from 'node:assert/strict'
import { webkit, chromium, devices } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const [url = 'http://127.0.0.1:4173/', name = 'mobile', engine = 'webkit'] = process.argv.slice(2)
assert.ok(['webkit', 'chromium'].includes(engine))
assert.match(name, /^[a-z0-9_-]+$/i)
const dir = 'test-results/' + name
mkdirSync(dir, { recursive: true })
const browser = await (engine === 'webkit' ? webkit : chromium).launch(
  engine === 'webkit'
    ? {}
    : { channel: 'chromium', args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] },
)
try {
  const page = await browser.newPage({ ...devices['iPhone 14'] })
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 350))
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url() + ' ' + r.status())
  })
  await page.addInitScript(() => {
    const prototype = WebGL2RenderingContext.prototype
    window.counts = []
    for (const key of ['drawElements', 'drawElementsInstanced', 'drawArrays', 'drawArraysInstanced']) {
      const src = prototype[key]
      prototype[key] = function (...a) {
        const n = a[key.startsWith('drawArrays') ? 2 : 1]
        window.counts.push(Math.round((n * (key.endsWith('Instanced') ? a[a.length - 1] : 1)) / 3))
        return src.apply(this, a)
      }
    }
  })
  const info = async () => {
    const state = await page.evaluate(() => {
      const c = document.querySelector('canvas'),
        gl = c.getContext('webgl2')
      const d = gl?.getExtension('WEBGL_debug_renderer_info')
      return {
        viewport: [innerWidth, innerHeight, devicePixelRatio],
        buffer: [c.width, c.height],
        gpu: d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : null,
        fit: [
          ...document.querySelectorAll('canvas:not(.hdr),nav,#conditions:not([hidden]),#mixer:not([hidden])'),
        ].map((e) => {
          let b = e.getBoundingClientRect()
          return [e.id || e.nodeName, ...[b.x, b.y, b.width, b.height].map(Math.round)]
        }),
        // Present only on HDR screens.
        overlay: [...document.querySelectorAll('.hdr')].map((e) => {
          let b = e.getBoundingClientRect()
          return [b.x, b.y, b.width, b.height].map(Math.round)
        }),
        buttons: [...document.querySelectorAll('nav button:not([hidden])')].map((e) => e.offsetWidth),
        opacity: getComputedStyle(document.querySelector('#tools')).opacity,
      }
    })
    console.log(state)
    for (const box of state.overlay) assert.deepEqual(box, state.fit[0].slice(1))
    const [w, h] = state.viewport
    const [, , , cw, ch] = state.fit[0]
    assert.ok(Math.abs(cw - (ch * 16) / 9) < 1.5 && Math.abs(cw - Math.min(w, (h * 16) / 9)) < 1)
    for (const [id, x, y, width, height] of state.fit) {
      assert.ok(x >= -1 && y >= -1 && x + width <= w + 1 && y + height <= h + 1, id + ' overflow')
    }
    assert.ok(state.buttons.every((size) => size >= 44))
    assert.ok(Math.abs(state.buffer[0] - (state.buffer[1] * 16) / 9) < 1)
    assert.ok(state.buffer[0] >= cw * 1.5 - 2 && state.buffer[0] <= 2304)
    return state
  }
  const frames = async () =>
    console.log(
      await page.evaluate(async () => {
        const ms = []
        let prev
        for (let i = 0; i < 66; i++) {
          const now = await new Promise(requestAnimationFrame)
          if (i > 5) ms.push(now - prev)
          prev = now
        }
        ms.sort((a, b) => a - b)
        return {
          fps: Math.round(60000 / ms.reduce((a, b) => a + b)),
          median: ms[30].toFixed(1),
          p95: ms[56].toFixed(1),
          trianglesByDraw: window.counts.slice(-6),
        }
      }),
    )
  const shot = (id) => page.screenshot({ path: dir + '/' + id + '.png' })
  const rotate = async (width, height) => {
    await page.setViewportSize({ width, height })
    await page.waitForFunction(
      ([w, h]) => {
        const canvas = document.querySelector('canvas')
        const expected = Math.min(w, (h * 16) / 9)
        return (
          Math.abs(canvas.getBoundingClientRect().width - expected) < 0.1 &&
          [1.5, 2, 2.5, 3].some((d) => Math.abs(canvas.width - Math.min(expected * d, 2304)) < 1)
        )
      },
      [width, height],
    )
  }
  await page.goto(url)
  await page.waitForFunction(() => document.querySelector('#status').hidden)
  assert.equal((await info()).buffer[0], 1170)
  const prompt = page.locator('#rotate')
  assert.ok(await prompt.isVisible())
  await shot('portrait')
  await frames()
  await rotate(844, 390)
  assert.ok(await prompt.isHidden())
  await rotate(390, 664)
  assert.ok(await prompt.isHidden())
  await page.reload()
  await page.waitForFunction(() => document.querySelector('#status').hidden)
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#tools')).opacity === '0')
  assert.ok(await prompt.isVisible())
  await page.locator('#portrait').tap()
  assert.ok(await prompt.isHidden())
  await page.locator('#wind').tap()
  await page.selectOption('#weather', 'snow')
  await rotate(844, 390)
  await info()
  await shot('landscape')
  await page.locator('#wind').tap()
  await page.locator('#fly').tap()
  await frames()
  await shot('flight')
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#tools')).opacity === '0')
  await info()
  await shot('idle')
  await page.touchscreen.tap(20, 180)
  await page.locator('#pause').tap()
  await rotate(390, 664)
  assert.equal(await page.locator('#pause').getAttribute('aria-label'), 'Play')
  await shot('paused')
  await rotate(667, 287)
  await page.locator('#wind').tap()
  await info()
  await shot('short')
  await page.locator('#sound').tap()
  await info()
  // Playwright does not provide a physical sensor housing or home indicator.
  const insets = await page.addStyleTag({ content: '#viewer { --bottom: 27px; --edge: 59px; }' })
  await rotate(932, 430)
  const wide = await info()
  for (const [id, x, y, w, h] of wide.fit.slice(1)) {
    assert.ok(x >= 59 && x + w <= 932 - 59 && y + h <= 430 - 27, id + ' crosses simulated safe area')
  }
  await insets.evaluate((el) => el.remove())
  await page.locator('#sound').tap()
  await page.locator('#focus').tap()
  await rotate(375, 667)
  await info()
  await rotate(812, 375)
  assert.equal(await page.locator('#focus').getAttribute('aria-pressed'), 'true')
  await shot('close')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
