import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { contourFeathers, STATIONS } from '../src/ruffle.js'
import { profile, stationAt, skinPoint } from '../src/skin.js'
import { skull } from '../src/roost.js'

const PER_FEATHER = STATIONS * 3

test('the skin contour passes through every measured station', () => {
  profile.forEach((row, i) => assert.deepEqual(stationAt(i), row))
  const between = stationAt(4.5)
  between.forEach((v, j) => {
    const expected = (9 * (profile[4][j] + profile[5][j]) - profile[3][j] - profile[6][j]) / 16
    assert.ok(Math.abs(v - expected) < 1e-9)
  })
})

for (const dense of [true, false]) {
  const { position, normal, joint, quill, widthAcross } = contourFeathers(dense).attributes
  const at = (i) => new THREE.Vector3().fromBufferAttribute(position, i)
  const feathers = Array.from({ length: position.count / PER_FEATHER }, (_, i) => i * PER_FEATHER)
  const roots = feathers.map((i) => at(i + 1))

  test(`${dense ? 'dense' : 'light'} feathers are separate vanes hinged at the skin`, () => {
    assert.ok(Number.isInteger(position.count / PER_FEATHER))
    for (const a of [position, normal, joint, quill]) assert.ok(a.array.every(Number.isFinite))
    for (const first of feathers) {
      for (let k = 0; k < PER_FEATHER; k++) {
        const i = first + k
        assert.equal(widthAcross.getX(i), (k % 3) - 1)
        assert.ok(Math.abs(quill.getX(i) - Math.floor(k / 3) / (STATIONS - 1)) < 1e-6)
        // One seed, length and softness per feather. Otherwise vanes tear in a gust.
        assert.equal(quill.getY(i), quill.getY(first))
        assert.equal(quill.getZ(i), quill.getZ(first))
        assert.equal(quill.getW(i), quill.getW(first))
        assert.ok(Math.abs(new THREE.Vector3().fromBufferAttribute(normal, i).length() - 1) < 1e-4)
      }
      const tip = at(first + PER_FEATHER - 2)
      assert.ok(tip.x < at(first + 1).x, 'feathers lie back towards the tail')
    }
    const seeds = new Set(feathers.map((i) => quill.getY(i)))
    assert.ok(seeds.size > feathers.length * 0.95)
  })

  test(`${dense ? 'dense' : 'light'} feathers cover the neck and chest and move most there`, () => {
    // Breast, throat, side of the neck and nape. Angles run from the back (0) to the breast (PI).
    for (const [u, angle] of [
      [5, Math.PI],
      [5, 2.4],
      [7, Math.PI],
      [8, 1.6],
      [8, 4.6],
      [8, 0],
    ]) {
      const p = new THREE.Vector3(...skinPoint(u, angle).p)
      assert.ok(Math.min(...roots.map((r) => r.distanceTo(p))) < 4.6)
    }
    const softness = (from, to) => {
      const list = feathers.filter((i) => at(i + 1).x >= from && at(i + 1).x < to)
      return list.reduce((sum, i) => sum + quill.getW(i), 0) / list.length
    }
    assert.ok(softness(4, 32) > 1.6 * softness(-30, -14))
    assert.ok(softness(4, 32) > 1.6 * softness(38, 50))
  })

  test(`${dense ? 'dense' : 'light'} feathers leave the eyes and bill clear`, () => {
    for (let i = 0; i < position.count; i++) {
      const p = at(i)
      const eye = Math.hypot(p.x - skull.x - 5.4, p.y - skull.y - 1.65)
      assert.ok(eye > 3.1, `vertex ${i} covers an eye`)
      assert.ok(p.x < skull.x + 11, `vertex ${i} covers the bill`)
    }
  })
}
