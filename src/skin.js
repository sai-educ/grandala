import { MathUtils } from 'three'

// A single skin from the vent to the forehead. Each station specifies
// length, back, breast, half-width and the contribution of the head joint.
// The rear of the crown stays anchored to the nape during a quick look.
export const profile = [
  [-54, 3, 2, 0.6, 0],
  [-43, 8, -4.5, 8, 0],
  [-30, 13, -11, 14, 0],
  [-16, 16.7, -18.8, 18.8, 0],
  [-4, 18, -23.1, 21, 0],
  [7, 18.3, -24, 21.3, 0],
  [16, 18, -22, 19.2, 0.018],
  [23, 18.1, -17.7, 16.9, 0.12],
  [29, 18.9, -12, 15.1, 0.42],
  [35, 19.7, -8.9, 14.1, 0.82],
  [39, 19.5, -7.7, 13.5, 0.98],
  [44, 17.8, -6, 12, 1],
  [48, 14.8, -3.2, 9, 1],
  [51, 10.7, 0.8, 5.7, 1],
  [52.7, 6.1, 5.3, 0.4, 1],
]
const last = profile.length - 1

// Interpolate the contour between stations without flattening the crown.
export function stationAt(u) {
  const k = MathUtils.clamp(Math.floor(u), 0, last)
  const t = u - k
  if (t === 0) return profile[k]
  const before = profile[Math.max(k - 1, 0)],
    to = profile[Math.min(k + 1, last)],
    after = profile[Math.min(k + 2, last)]
  return profile[k].map((a, j) => {
    const p = before[j],
      b = to[j],
      q = after[j]
    return a + 0.5 * t * (b - p + t * (2 * p - 5 * a + 4 * b - q + t * (3 * (a - b) + q - p)))
  })
}

// Angles run around the loft from the back (0) to the breast (PI).
export function skinPoint(u, angle) {
  const [x, top, bottom, width, weight] = stationAt(u)
  const c = Math.cos(angle)
  return {
    p: [x, top + (bottom - top) * (0.5 - 0.5 * c), width * Math.sin(angle)],
    center: (top + bottom) * 0.5,
    skin: MathUtils.clamp(weight + 0.38 * c * weight * (1 - weight), 0, 1),
  }
}
