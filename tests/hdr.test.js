import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hdrOutput, PEAK, STABLE_FRAMES } from '../src/hdr.js'

// Just enough of a WebGPU implementation to follow the frames through.
function fakes({ high = true, adapter = true, mode = 'extended' } = {}) {
  const log = []
  const listeners = []
  let lose
  const connect = () => ({
    lost: new Promise((resolve) => (lose = resolve)),
    addEventListener() {},
    destroy: () => log.push('destroy'),
    createShaderModule: () => ({}),
    createRenderPipeline: () => ({ getBindGroupLayout: () => ({}) }),
    createTexture: ({ size }) => (log.push('texture ' + size), { createView: () => ({}), destroy() {} }),
    createBindGroup: () => ({}),
    createCommandEncoder: () => ({
      beginRenderPass: () => ({ setPipeline() {}, setBindGroup() {}, draw() {}, end() {} }),
      finish: () => ({}),
    }),
    queue: { copyExternalImageToTexture: () => log.push('copy'), submit: () => log.push('submit') },
  })
  const overlay = {
    setAttribute() {},
    remove: () => log.push('hide'),
    getContext: () => ({
      configure() {},
      getConfiguration: () => ({ toneMapping: { mode } }),
      getCurrentTexture: () => ({ createView: () => ({}) }),
    }),
  }
  const display = { matches: high, addEventListener: (_, f) => listeners.push(f) }
  return {
    log,
    canvas: { width: 1280, height: 720, after: () => log.push('show') },
    env: {
      display,
      gpu: {
        requestAdapter: async () => (log.push('adapter'), adapter ? { requestDevice: async () => connect() } : null),
        getPreferredCanvasFormat: () => 'bgra8unorm',
      },
      createCanvas: () => overlay,
    },
    lose: (reason) => lose({ reason }),
    async move(next) {
      display.matches = next
      for (const f of listeners) f()
      await settle()
    },
  }
}
const settle = () => new Promise((resolve) => setTimeout(resolve))

test('an SDR screen never touches WebGPU', async () => {
  const { canvas, env, log } = fakes({ high: false })
  const hdr = hdrOutput(canvas, () => {}, env)
  await settle()
  hdr.present()
  assert.equal(hdr.active, false)
  assert.equal(hdr.glow.value, 0)
  assert.deepEqual(log, [])
})

test('an HDR screen shows each frame through the extended canvas', async () => {
  let redraws = 0
  const { canvas, env, log } = fakes()
  const hdr = hdrOutput(canvas, () => redraws++, env)
  assert.equal(hdr.active, false)
  await settle()
  assert.equal(hdr.active, true)
  assert.equal(hdr.glow.value, 1)
  assert.equal(redraws, 1)
  assert.ok(PEAK > 1)
  hdr.present()
  hdr.present()
  canvas.width = 640
  hdr.present()
  assert.equal(log.filter((x) => x === 'copy').length, 3)
  assert.deepEqual(
    log.filter((x) => x.startsWith('texture')),
    ['texture 1280,720', 'texture 640,720'],
  )
})

test('missing adapters and ignored tone mapping keep the original output', async () => {
  for (const options of [{ adapter: false }, { mode: 'standard' }]) {
    const { canvas, env, log } = fakes(options)
    const hdr = hdrOutput(canvas, () => {}, env)
    await settle()
    assert.equal(hdr.active, false)
    assert.equal(hdr.glow.value, 0)
    assert.ok(!log.includes('show'))
  }
  const { canvas, env } = fakes()
  const hdr = hdrOutput(canvas, () => {}, { ...env, gpu: undefined })
  await settle()
  assert.equal(hdr.active, false)
})

test('moving the window between screens switches output and reuses the device', async () => {
  const { canvas, env, log, move } = fakes()
  const hdr = hdrOutput(canvas, () => {}, env)
  await settle()
  await move(false)
  assert.equal(hdr.active, false)
  assert.equal(log.at(-1), 'hide')
  await move(true)
  assert.equal(hdr.active, true)
  assert.equal(log.filter((x) => x === 'adapter').length, 1)
})

test('losing the GPU device falls back to the WebGL canvas', async () => {
  const { canvas, env, log, lose } = fakes()
  const hdr = hdrOutput(canvas, () => {}, env)
  await settle()
  env.display.matches = false
  lose('unknown')
  await settle()
  assert.equal(hdr.active, false)
  assert.ok(log.includes('hide'))
  assert.ok(log.includes('destroy'), 'the abandoned device frees its frame')
})

test('a device that keeps failing is given up, but a long session always recovers', async () => {
  const failing = fakes()
  const broken = hdrOutput(failing.canvas, () => {}, failing.env)
  await settle()
  for (let i = 0; i < 5; i++) {
    failing.lose('unknown')
    await settle()
  }
  assert.equal(broken.active, false)
  assert.equal(failing.log.filter((x) => x === 'adapter').length, 3)

  const lasting = fakes()
  const healthy = hdrOutput(lasting.canvas, () => {}, lasting.env)
  await settle()
  for (let i = 0; i < 5; i++) {
    for (let frame = 0; frame < STABLE_FRAMES; frame++) healthy.present()
    lasting.lose('unknown')
    await settle()
    assert.equal(healthy.active, true)
  }
})

test('a canvas without a size waits instead of failing', async () => {
  const { canvas, env, log } = fakes()
  canvas.width = canvas.height = 0
  const hdr = hdrOutput(canvas, () => {}, env)
  await settle()
  hdr.present()
  assert.ok(!log.some((x) => x.startsWith('texture')))
  Object.assign(canvas, { width: 1280, height: 720 })
  hdr.present()
  assert.ok(log.includes('texture 1280,720'))
})
