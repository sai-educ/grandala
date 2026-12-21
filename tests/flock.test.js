import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { flock, W, H, sway } from '../src/roost.js'
import { launch, flyFlock, poseAt } from '../src/flight.js'
import { woodGeometry } from '../src/tree.js'

test('one distinct perch per marked silhouette in the frame', () => {
  assert.equal(flock.length, 112)
  assert.equal(new Set(flock.map((b) => [b.sx, b.sy].join())).size, flock.length)
  assert.equal(new Set(flock.map((b) => [b.x, b.y].join())).size, flock.length)
  assert.equal(flock.filter((b) => b.uncertain).length, 17)
  for (const b of flock) assert.ok(b.cx > 0 && b.cx < W && b.cy > 0 && b.cy < H)
})

test('each moving grip spans both feet at takeoff, contact and recovery', () => {
  const { g, contacts } = woodGeometry()
  assert.equal(contacts.size, flock.length)
  assert.ok(g.attributes.position.array.every(Number.isFinite))
  for (const b of flock) {
    const { left, right, r } = contacts.get(b.i)
    assert.equal(r, b.scale * 2.8)
    assert.ok(left.distanceTo(right) >= 20 * b.scale)
    launch(b, 0)
    const flight = b.flight
    launch(b, 0.1)
    assert.equal(b.flight, flight)
    const touch = flight.duration + 0.18
    assert.ok(flight.path.getPointAt(1).distanceTo(b.home) < 1e-6)
    assert.ok(poseAt(b, touch - 0.001).foot.distanceTo(sway(b.home, touch, new Vector3())) < 0.5)
    for (const t of [0.18, touch, touch + 0.12, touch + 0.88]) {
      const m = poseAt(b, t)
      const midpoint = sway(left, t, new Vector3()).lerp(sway(right, t, new Vector3()), 0.5)
      midpoint.y += m.flex
      if (t === touch + 0.12) assert.ok(m.flex < 0)
      assert.ok(m.foot.distanceTo(midpoint) < 0.02)
      assert.equal(m.tuck, 0)
      assert.ok(Math.abs(m.position.x - midpoint.x) < 0.02)
    }
    assert.equal(b.flight, null)
  }
})

test('flock takes off in waves, banks smoothly and separates airborne bodies', () => {
  const seen = new Set()
  flyFlock(0)
  for (let tick = 0; tick < 16 * 60; tick++) {
    const air = []
    for (const b of flock) {
      const before = b.motion.yaw
      const m = poseAt(b, tick / 60)
      const delta = m.yaw - before
      assert.ok(Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) < 0.5)
      if (m.airborne) {
        seen.add(b.i)
        for (const q of air) assert.ok(m.position.distanceTo(q) > 52)
        air.push(m.position)
      }
    }
  }
  assert.equal(seen.size, 112)
  assert.ok(flock.every((b) => !b.flight))
})
