import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { atmosphere, precipitation, billTip } from '../src/weather.js'
import { softenLoop } from '../src/sound.js'
import { flock, sway } from '../src/roost.js'
import { poseAt } from '../src/flight.js'

test('automatic cycle starts clear with occasional showers and snow', () => {
  assert.deepEqual(precipitation('auto', 0), [0, 0])
  assert.deepEqual(precipitation('auto', 32), [1, 0])
  assert.deepEqual(precipitation('auto', 65), [0, 0])
  assert.deepEqual(precipitation('auto', 104), [0, 1])
  assert.deepEqual(precipitation('auto', 148), [0, 0])
})

test('wind reverses gradually while the grip and bill follow the rig', () => {
  const a = atmosphere()
  a.strength = 1
  a.advance(0, 1 / 60)
  assert.ok(a.wind.value < 0)
  for (let i = 1; i < 100; i++) a.advance(i / 60, 1 / 60)
  assert.ok(a.wind.value > 0.6)
  for (const wind of [-1, 0, 1]) {
    for (const b of flock) {
      const m = poseAt(b, 1, true, wind)
      const wood = sway(b.home, 1, new Vector3(), wind)
      assert.ok(m.foot.distanceTo(wood) < 1e-6)
      assert.equal(Math.sign(wood.x - b.home.x), wind)
      const p = new Vector3(),
        dir = new Vector3()
      billTip(b, p, dir)
      assert.ok(Math.abs(dir.length() - 1) < 1e-6)
      assert.ok(p.distanceTo(m.position) > 35 * b.scale)
    }
  }
})

test('loop seam continues from the last crossfaded sample on both channels', () => {
  const channel = Float32Array.from({ length: 1000 }, (_, i) => Math.sin(i / 40))
  const channels = [channel.slice(), channel.map((x) => -x)]
  const at = softenLoop({
    sampleRate: 50,
    length: 1000,
    numberOfChannels: 2,
    getChannelData: (i) => channels[i],
  })
  assert.equal(at, 4)
  for (const data of channels) {
    assert.equal(data[999], data[199])
    assert.ok(Math.abs(data[999] - data[200]) < 0.026)
  }
})
