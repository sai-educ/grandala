// Offline, deterministic material bake. Run with Node and ImageMagick 7.
// R = transverse tilt, G = reflected intensity, B = pale central streak.
// The repeating field is wrapped in both directions before mip generation.
import { execFileSync } from 'node:child_process'

const size = 512
const pixels = Buffer.alloc(size * size * 3)
const { sin, abs, floor, exp } = Math
let seed = 14798
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
const clamp = (x) => Math.max(0, Math.min(1, x))
const wrap = (i) => ((i % size) + size) % size

// Draw from tail to head so each ragged tip casts a soft shadow on the
// underlying vane. Repeat rows past both boundaries for a seamless tile.
const rows = 8,
  cols = 7
const field = Array.from({ length: rows }, (_, row) =>
  Array.from({ length: cols }, (_, col) => ({
    x: ((col + 0.5 * (row % 2) + 0.51 * rand()) * size) / cols,
    y: (row * size) / rows + 64 * rand(),
    radius: 42 + rand() * 19,
    curve: rand() * 0.45 - 0.225,
    tilt: 0.27 * (rand() - 0.5),
    tone: 0.92 + rand() * 0.16,
    streak: 0.22 + 0.78 * rand(),
    phase: rand() * 63,
  })),
)
for (let row = rows + 3; row >= -1; row--) {
  for (const f of field[(row + rows) % rows]) {
    const end = f.y + floor(row / rows) * size
    for (let y = floor(end) - 180; y < end + 19; y++) {
      if (y < 0 || y >= size) continue
      const v = (end - y) / f.radius
      const shaft = f.x + f.radius * (f.curve * v + 0.034 * sin(3 * v + f.phase))
      for (let x = floor(shaft) - 77; x <= shaft + 77; x++) {
        const u = (x - shaft) / f.radius
        const w = abs(u)
        // Barbs sweep out and back from the shaft. Fine separations vary
        // the edge of each feather independently of its underlying colour.
        const t =
          (v + 2.04 * w + 0.56 * w * w) * f.radius + f.phase + 1.65 * sin(7 * u + v * 4 + f.phase)
        const grain = sin(t * 1.77) + 0.65 * sin(t * 2.46) + 0.55 * sin(t * 0.78)
        const tuft = sin(0.28 * t + 1.65 * sin(t * 0.12)) + sin(0.42 * t + sin(t * 0.11)) * 0.6
        const split = Math.pow(0.5 + 0.5 * sin(t * 0.43 + sin(t * 0.056)), 10)
        const tip =
          v -
          0.71 * w * w -
          0.24 * w +
          0.066 * grain -
          0.195 * split +
          0.067 * tuft +
          0.09 * sin(9 * u + f.phase)
        const inside = Math.min(tip, 1 - w)
        if (inside < -0.24) continue
        const i = (y * size + wrap(x)) * 3
        const cover = clamp(inside * 14 + 0.5)
        const shadow = 1 - 0.5 * clamp(1 + inside * 4.2)
        const ridge = exp(-w * w * 2100)
        const edge = exp(-abs(inside - 0.055) * 19)
        const shade =
          f.tone *
          (0.68 -
            0.193 * w * w +
            0.091 * edge +
            0.205 * ridge +
            0.083 * grain -
            0.127 * split +
            0.088 * tuft)
        const tilt = 0.5 + f.tilt + 0.19 * u + 0.06 * grain + 0.046 * tuft + 0.06 * sin(3 * v + f.phase)
        const streak =
          f.streak *
          clamp((0.28 - w + 0.065 * grain - 0.055 * split) * 5) *
          clamp(1.6 - 0.74 * v) *
          clamp(tip * 5)
        pixels[i] = pixels[i] * (1 - cover) + 255 * cover * clamp(tilt)
        pixels[i + 1] = pixels[i + 1] * (1 - cover) * shadow + 255 * cover * clamp(shade)
        pixels[i + 2] = pixels[i + 2] * (1 - cover) + 255 * cover * streak
      }
    }
  }
}
execFileSync(
  'magick',
  [
    '-size',
    size + 'x' + size,
    '-depth',
    '8',
    'rgb:-',
    '-posterize',
    '32',
    '-define',
    'webp:lossless=true',
    'public/feathers.webp',
  ],
  { input: pixels },
)
