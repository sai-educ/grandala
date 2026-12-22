import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mobileResolution, bufferWidth } from '../src/resolution.js'

test('phone buffers use Retina pixels within a fixed budget across rotation', () => {
  assert.equal(bufferWidth(390, 3, 3, true), 1170)
  assert.equal(bufferWidth((390 * 16) / 9, 3, 3, true), 2080)
  assert.equal(bufferWidth(1200, 3, 3, true), 2304)
  assert.equal(bufferWidth(1000, 3, 3, false), 2000)
})

test('short stalls are ignored, sustained slowdown reduces resolution and recovery is gradual', () => {
  const q = mobileResolution()
  const run = (count, dt) => {
    for (let i = 0; i < count; i++) q.sample(dt)
  }
  run(100, 1 / 60)
  q.sample(1)
  assert.equal(q.ceiling, 3)
  q.reset()
  run(50, 1 / 30)
  assert.equal(q.ceiling, 2.5)
  run(300, 1 / 30)
  assert.equal(q.ceiling, 1.5)
  q.reset()
  run(270, 1 / 60)
  assert.equal(q.ceiling, 1.5)
  run(300, 1 / 60)
  assert.equal(q.ceiling, 2)
})
