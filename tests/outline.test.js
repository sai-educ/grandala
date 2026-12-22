import { test } from 'node:test'
import assert from 'node:assert/strict'
import { birds } from '../src/birds.js'
import { skull, billLength } from '../src/roost.js'

const { children } = birds(null, true, { value: 0 }, { value: 0 }).group

for (const [level, { geometry }] of children.entries()) {
  const { position, extended, normal, joint, widthAcross } = geometry.attributes
  const vertices = Array.from({ length: position.count }, (_, i) => i)
  const part = (id) => vertices.filter((i) => joint.getX(i) === id)

  test(`detail ${level} keeps a central shaft on every folded, flight and tail feather`, () => {
    assert.equal(widthAcross.count, position.count)
    for (const id of [5, 6, 10]) {
      const vane = part(id)
      assert.ok(vane.length > 0)
      for (let i = 0; i < vane.length; i += 3) {
        const row = vane.slice(i, i + 3)
        assert.deepEqual(row.map((j) => widthAcross.getX(j)), [-1, 0, 1])
        assert.ok(row.every((j) => joint.getW(j) === joint.getW(row[0])))
      }
    }
  })

  test(`detail ${level} has a continuous skin from the breast to the crown`, () => {
    for (const a of [position, extended, normal, joint]) assert.ok(a.array.every(Number.isFinite))
    const skin = part(0)
    const neighbors = new Map(skin.map((i) => [i, []]))
    const indices = geometry.index.array
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i],
        b = indices[i + 1],
        c = indices[i + 2]
      if (!neighbors.has(a)) continue
      neighbors.get(a).push(b, c)
      neighbors.get(b).push(a, c)
      neighbors.get(c).push(a, b)
    }
    const visited = new Set([skin[0]])
    for (const i of visited) {
      for (const j of neighbors.get(i)) visited.add(j)
      assert.ok(joint.getW(i) >= 0 && joint.getW(i) <= 1)
    }
    assert.equal(visited.size, skin.length)
    assert.ok(skin.some((i) => position.getX(i) < 0 && joint.getW(i) === 0))
    assert.ok(skin.some((i) => joint.getW(i) > 0.25 && joint.getW(i) < 0.75))
    assert.ok(skin.some((i) => position.getX(i) > skull.x && joint.getW(i) === 1))
    assert.equal(Math.max(...part(2).map((i) => position.getX(i))), 12 + billLength)
  })

  test(`detail ${level} keeps both folded wings near a shallowly forked tail`, () => {
    const rear = (id, side) =>
      Math.min(
        ...part(id)
          .filter((i) => joint.getZ(i) === side)
          .map((i) => position.getX(i)),
      )
    const center = rear(5, 0)
    for (const side of [-1, 1]) {
      const outer = rear(5, side * 3)
      const folded = rear(10, side)
      assert.ok(outer < center && center - outer < 0.1 * Math.abs(center))
      assert.ok(center < folded && folded - outer < 0.15 * Math.abs(outer))
      assert.ok(part(6).some((i) => extended.getZ(i) * side > Math.abs(outer)))
    }
  })
}
