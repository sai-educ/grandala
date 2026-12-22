import { test } from 'node:test'
import assert from 'node:assert/strict'
import { flock } from '../src/roost.js'
import { poseAt } from '../src/flight.js'
import { birds } from '../src/birds.js'

test('individual bills open and rest at different times across the flock', () => {
  const heard = new Set(),
    resting = new Set()
  for (let i = 0; i < 600; i++) {
    let calling = 0
    for (const b of flock) {
      const { gape } = poseAt(b, i / 60)
      assert.ok(gape >= 0 && gape <= 0.55)
      if (gape > 0.3) {
        heard.add(b)
        calling++
      }
      if (gape === 0) resting.add(b)
    }
    assert.ok(calling < flock.length / 3)
  }
  assert.equal(heard.size, flock.length)
  assert.equal(resting.size, flock.length)
})
test('both mesh detail levels follow the jaw pose during cold exhalation', () => {
  const rig = birds(null, true, { value: 0 }, { value: -0.42 })
  rig.update(0, false, 1)
  let exhaling = 0
  for (const b of flock) {
    if (b.motion.exhale < 0.304) {
      assert.ok(b.motion.gape > 0.06)
      exhaling++
    }
  }
  assert.ok(exhaling > 0)
  for (const { geometry } of rig.group.children) {
    const { position, joint, gape } = geometry.attributes
    assert.ok(geometry.index.array.every((i) => i < position.count))
    assert.ok(gape.array.some((v) => v > 0))
    const sides = new Set()
    for (let i = 0; i < joint.count; i++) if (joint.getX(i) === 2) sides.add(joint.getZ(i))
    assert.ok(sides.has(-1) && sides.has(1))
  }
})
