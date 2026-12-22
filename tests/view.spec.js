import { existsSync } from 'node:fs'
import { test, expect } from '@playwright/test'

for (const production of [true, false]) {
  test(
    production ? '16:9 production scene and mobile input' : 'local flight and photo correspondence',
    async ({ browser }, info) => {
      test.setTimeout(120000)
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, hasTouch: true })
      // Observe the real output bus without sending audio outside the browser.
      await page.addInitScript(() => {
        window.loops = []
        const start = AudioBufferSourceNode.prototype.start
        AudioBufferSourceNode.prototype.start = function (...args) {
          if (this.loop) window.loops.push([this.loopStart, this.loopEnd, this.buffer.duration])
          return start.apply(this, args)
        }
        const original = AudioNode.prototype.connect
        AudioNode.prototype.connect = function (node, ...args) {
          if (node === this.context.destination) {
            window.probe = this.context.createAnalyser()
            original.call(this, window.probe)
          }
          return original.call(this, node, ...args)
        }
      })
      const hasPhoto = existsSync('reference/IMG_9615.jpg') && !production
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      page.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url())
      })
      const shot = async (name) => page.screenshot({ path: info.outputPath(name + '.png') })
      const canvas = page.locator('canvas')
      await page.goto('http://127.0.0.1:' + (production ? 4197 : 5197))
      await expect(page.locator('#status')).toBeHidden({ timeout: 15000 })
      await expect(page.locator('#compare')).toBeVisible({ visible: hasPhoto })
      const fit = async () => {
        const { width, height } = await canvas.boundingBox()
        expect(Math.abs(width - (height * 16) / 9)).toBeLessThan(0.1)
        expect(width).toBeCloseTo(
          Math.min(page.viewportSize().width, (page.viewportSize().height * 16) / 9),
          0,
        )
      }
      await fit()
      const tapBird = async () => {
        const { x, y, width, height } = await canvas.boundingBox()
        await page.touchscreen.tap(x + width * 0.411, y + height * 0.565)
      }
      const airborne = () => canvas.evaluate((c) => Number(c.dataset.airborne))
      if (!production) {
        await tapBird()
        await expect.poll(airborne).toBe(1)
        await page.keyboard.press('Space')
        await expect(page.locator('#pause')).toHaveAttribute('aria-label', 'Play')
        await page.keyboard.press('Space')
        await expect.poll(airborne, { timeout: 15000 }).toBe(0)
        await expect
          .poll(() =>
            page.evaluate(() => window.loops.some(([a, b, d]) => a === 4 && b === d && d > 127)),
          )
          .toBe(true)
        await page.keyboard.press('w')
        const weather = () => canvas.evaluate((c) => JSON.parse(c.dataset.weather))
        await page.selectOption('#weather', 'rain')
        await page.selectOption('#direction', '1')
        await page.locator('#strength').fill('90')
        await expect.poll(async () => (await weather())[0]).toBeGreaterThan(0.2)
        await expect.poll(async () => (await weather())[1]).toBeGreaterThan(0.8)
        await expect.poll(async () => (await weather())[3]).toBeGreaterThan(0)
        await shot('rain')
        await page.selectOption('#weather', 'snow')
        await page.selectOption('#direction', '-1')
        await expect.poll(async () => (await weather())[0]).toBeLessThan(-0.2)
        await expect.poll(async () => (await weather())[2]).toBeGreaterThan(0.8)
        await page.keyboard.press('Escape')
        await shot('snow')
        await expect(canvas).toHaveAttribute('data-range', 'standard')
        // The wide view skips the batch of individual feathers.
        const drawCalls = () => canvas.evaluate((c) => JSON.parse(c.dataset.stats).calls)
        const wide = await drawCalls()
        await page.keyboard.press('z')
        await expect(page.locator('#focus')).toHaveAttribute('aria-pressed', 'true')
        await expect.poll(drawCalls).toBe(wide + 1)
        await page.waitForTimeout(2100)
        await shot('close')
        await page.mouse.move(640, 400)
        await page.mouse.down()
        await page.mouse.move(342, 420, { steps: 4 })
        await page.mouse.up()
        await page.waitForTimeout(1400)
        await shot('orbit')
        await page.keyboard.press('Escape')
        await page.keyboard.press('m')
        await expect(page.locator('#enabled')).toBeChecked()
        const signal = () =>
          page.evaluate(() => {
            const a = new Float32Array(2048)
            window.probe.getFloatTimeDomainData(a)
            return Math.max(...a)
          })
        await expect.poll(signal).toBeGreaterThan(0.0001)
        await page.locator('#enabled').uncheck()
        await expect.poll(signal).toBeLessThan(0.0001)
        const wav = Buffer.alloc(16044)
        wav.write('RIFF')
        wav.writeUInt32LE(wav.length - 8, 4)
        wav.write('WAVEfmt ', 8)
        wav.writeUInt32LE(16, 16)
        wav.writeUInt16LE(1, 20)
        wav.writeUInt16LE(1, 22)
        wav.writeUInt32LE(8000, 24)
        wav.writeUInt32LE(16000, 28)
        wav.writeUInt16LE(2, 32)
        wav.writeUInt16LE(16, 34)
        wav.write('data', 36)
        wav.writeUInt32LE(16000, 40)
        for (let i = 0; i < 8000; i++) wav.writeInt16LE(Math.round(2500 * Math.sin(i * 0.3)), 44 + i * 2)
        await page
          .locator('#audioFile')
          .setInputFiles({ name: 'forest.wav', mimeType: 'audio/wav', buffer: wav })
        await expect(page.locator('#track')).toHaveText('forest.wav')
        await expect.poll(signal).toBeGreaterThan(0.0001)
        await page.locator('#restore').click()
        await expect(page.locator('#track')).toHaveText('Himalayan Morning')
        await page.keyboard.press('Escape')
        await page.keyboard.press('n')
        await expect(page.locator('#labels .marker')).toHaveCount(112)
        await page.locator('#labels .marker').nth(71).click()
        if (hasPhoto) {
          await page.keyboard.press('c')
          await expect(page.locator('#print .marker.selected')).toHaveText('72')
          await expect(page.locator('#print .uncertain')).toHaveCount(17)
          await expect
            .poll(() => page.locator('#print img').evaluate((img) => img.naturalWidth))
            .toBe(4032)
          await shot('marked')
        }
        await page.keyboard.press('Escape')
        await page.keyboard.press('f')
        await expect.poll(airborne, { timeout: 15000 }).toBeGreaterThan(10)
        await shot('flight')
        console.log('Active renderer', await canvas.getAttribute('data-stats'))
        await expect.poll(airborne, { timeout: 55000 }).toBe(0)
        await shot('return')
      } else {
        await expect(page.locator('#viewer')).toHaveClass(/quiet/, { timeout: 9000 })
        await shot('rest')
        await page.setViewportSize({ width: 390, height: 844 })
        await fit()
        await tapBird()
        await page.waitForTimeout(600)
        await shot('phone')
        await page.setViewportSize({ width: 844, height: 390 })
        await fit()
        // Rotation and a screenshot can outlast the toolbar's idle timer.
        // Wake it at the empty margin before tapping its controls.
        await page.touchscreen.tap(20, 180)
        await page.locator('#wind').tap()
        await page.selectOption('#weather', 'snow')
        await expect(page.locator('#conditions')).toBeInViewport()
        await page.locator('#wind').tap()
        await page.locator('#fly').tap()
        await page.waitForTimeout(1600)
        await shot('landscape')
      }
      expect(errors).toEqual([])
      await page.close()
    },
  )
}

test('an HDR screen shows the extended canvas and keeps every control', async ({ browser }, info) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, hasTouch: true })
  const problems = []
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && /HDR|WebGPU/.test(m.text())) problems.push(m.text())
  })
  // Headless browsers report an SDR screen. Let the test plug in another one.
  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window)
    const display = Object.assign(new EventTarget(), { matches: true })
    window.matchMedia = (query) => (query.includes('dynamic-range') ? display : original(query))
    window.plug = (isHigh) => {
      display.matches = isHigh
      display.dispatchEvent(new Event('change'))
    }
  })
  await page.goto('http://127.0.0.1:5197')
  const hasAdapter = await page.evaluate(async () => Boolean(await navigator.gpu?.requestAdapter()))
  test.skip(!hasAdapter, 'This browser has no WebGPU adapter')
  await expect(page.locator('#status')).toBeHidden({ timeout: 15000 })
  const scene = page.locator('canvas:not(.hdr)')
  const overlay = page.locator('canvas.hdr')
  await expect(scene).toHaveAttribute('data-range', 'high')
  const box = await scene.boundingBox()
  expect(await overlay.boundingBox()).toEqual(box)
  // Read both in one step. The scene resizes a frame after the window does.
  const buffers = () =>
    page.evaluate(() => [...document.querySelectorAll('#stage canvas')].map((c) => c.width + 'x' + c.height))
  await expect.poll(buffers).toEqual(['1728x972', '1728x972'])
  await page.screenshot({ path: info.outputPath('hdr.png') })
  // Input falls through to the scene.
  await page.touchscreen.tap(box.x + box.width * 0.411, box.y + box.height * 0.565)
  await expect.poll(() => scene.evaluate((c) => Number(c.dataset.airborne))).toBe(1)
  await page.setViewportSize({ width: 960, height: 540 })
  await expect.poll(buffers).toEqual(['1296x729', '1296x729'])
  // Dragging the window to an SDR screen and back keeps the scene running.
  await page.evaluate(() => window.plug(false))
  await expect(overlay).toHaveCount(0)
  await expect(scene).toHaveAttribute('data-range', 'standard')
  await page.evaluate(() => window.plug(true))
  await expect(overlay).toHaveCount(1)
  await expect(scene).toHaveAttribute('data-range', 'high')
  expect(problems).toEqual([])
  await page.close()
})

test('paused feather inspection zooms consistently by pinch, wheel and keyboard', async ({
  browser,
}, info) => {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  const texture = page.waitForResponse((r) => r.url().endsWith('/feathers.webp'))
  await page.goto('http://127.0.0.1:4197/')
  await expect(page.locator('#status')).toBeHidden({ timeout: 15000 })
  expect((await texture).ok()).toBe(true)
  const session = await page.context().newCDPSession(page)
  const touch = (type, span) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: span
        ? [
            { x: 422 - span, y: 182, id: 1 },
            { x: 422 + span, y: 182, id: 2 },
          ]
        : [],
    })
  // Ignore the controls. With reduced motion the same camera should
  // produce exactly the same image even when the input changes.
  async function capture() {
    await page.evaluate(
      () =>
        new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    )
    return page.screenshot({ clip: { x: 150, y: 25, width: 540, height: 285 } })
  }
  const inspect = page.locator('#focus')
  await inspect.tap()
  const initial = await capture()
  await touch('touchStart', 45)
  await touch('touchMove', 110)
  await touch('touchEnd', 0)
  const macro = await capture()
  expect(macro.equals(initial)).toBe(false)
  await page.screenshot({ path: info.outputPath('feathers.png') })
  await page.mouse.move(422, 180)
  await page.mouse.wheel(0, 600)
  await expect.poll(async () => initial.equals(await capture())).toBe(true)
  for (let i = 0; i < 4; i++) await page.keyboard.press('=')
  expect(macro.equals(await capture())).toBe(true)
  await inspect.tap()
  await inspect.tap()
  expect(initial.equals(await capture())).toBe(true)
  await page.close()
})
