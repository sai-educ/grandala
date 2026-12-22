import * as THREE from 'three'
import { flock, sway } from './roost.js'

const { sin, cos, PI, atan2 } = Math
const { smoothstep, clamp, lerp } = THREE.MathUtils
const V = THREE.Vector3
const mixAngle = (a, b, t) => a + atan2(sin(b - a), cos(b - a)) * t

// The curve tracks the feet. The whole rig follows it through lift, bank,
// glide, flare and compression. The final point is always the moving perch.
export function launch(b, now, delay = 0, wave = false) {
  if (b.flight && now < b.flight.start + b.flight.duration + 0.47) return
  const h = b.home
  const side = wave ? (h.x > 0 ? -1 : 1) : cos(b.yaw) > 0 ? 1 : -1
  const room = 836 - side * h.x
  const dx = side * Math.min(350 + 150 * (1 + sin(b.phase * 2 + now * 0.45)), Math.max(120, room - 52))
  const rise = Math.min(385 - h.y, 125 + 95 * cos(b.phase * 3))
  const drift = 55 * sin(b.phase * 7)
  const lane = 180 + 65 * cos(b.phase * 4) + b.depth * 23
  const above = Math.min(425, h.y + 110)
  const below = Math.max(-377, Math.min(299, h.y - 70 + drift))
  const path = new THREE.CatmullRomCurve3([
    h.clone(),
    new V(h.x + dx * 0.1, above, h.z + 144),
    new V(h.x + dx * 0.54, h.y + rise, lane),
    new V(h.x + dx, h.y + rise * 0.72, lane + 94),
    new V(h.x + dx * 0.88, below, lane + 158),
    new V(h.x + dx * 0.36, below + 29, lane + 94),
    new V(h.x + dx * 0.085, h.y + 55, h.z + 138),
    h.clone(),
  ])
  path.arcLengthDivisions = 128
  b.flight = {
    start: now + delay,
    path,
    duration: Math.max(2.05, path.getLength() / (595 + 66 * sin(b.phase * 3))),
    side,
  }
}

const progress = (u) => u - 0.075 * sin(2 * PI * u) - 0.015 * sin(4 * PI * u)
const Hz = 24
// Reserve a swept corridor for each body, sampled at 24 Hz. A neighbour
// holds its launch if a previous path will pass too close to it in 3D.
export function flyFlock(now) {
  const slots = []
  const departures = flock
    .map((b) => ({
      b,
      delay: Math.max(
        0,
        Math.floor(b.x / 250) * 0.68 + (0.46 * b.y) / 940 + 0.32 * b.depth + 0.18 * sin(b.phase),
      ),
    }))
    .sort(
      (left, right) => Number(!!right.b.flight) - Number(!!left.b.flight) || left.delay - right.delay,
    )
  for (const { b, delay } of departures) {
    const existing = !!b.flight
    if (!existing) launch(b, now, delay, true)
    const f = b.flight
    const trajectory = []
    const first = Math.round((f.start - now + 0.18) * Hz)
    for (let j = 0; j < f.duration * Hz; j++) {
      const p = f.path.getPointAt(progress(j / (Hz * f.duration)))
      p.y += b.height * b.scale
      trajectory.push(p)
    }
    let slot = first
    if (!existing) {
      const blocked = () =>
        trajectory.some((p, j) => slots[slot + j]?.some((q) => p.distanceToSquared(q) < 79 ** 2))
      while (blocked()) slot++
      f.start += (slot - first) / Hz
    }
    trajectory.forEach((p, j) => (slots[slot + j] ??= []).push(p))
  }
}

const tangent = new V(),
  ahead = new V(),
  rest = new V()
// Each bird phrases its own calls. A quick opening eases into a slower
// release, sometimes followed by a softer second syllable.
function syllable(age, duration) {
  const t = age / duration
  return smoothstep(t, 0, 0.26) * (1 - smoothstep(t, 0.46, 1))
}

export function poseAt(b, now, inspect = false, wind = -0.42, cold = 0) {
  const { phase, scale } = b
  const t = now * (0.91 + 0.11 * cos(phase * 4)) + phase * 11
  const flight = inspect ? null : b.flight
  const elapsed = flight ? now - flight.start : -1
  const sec = elapsed - 0.18
  const duration = flight?.duration ?? 1
  const u = clamp(sec / duration, 0, 1)
  const lift = smoothstep(sec, 0, 0.24) * (1 - smoothstep(sec, duration - 0.34, duration))
  const open = smoothstep(sec, -0.08, 0.14) * (1 - smoothstep(sec, duration - 0.09, duration + 0.17))
  const braking =
    smoothstep(sec, duration - 0.51, duration - 0.18) * (1 - smoothstep(sec, duration, duration + 0.2))
  const compression =
    sin(PI * smoothstep(elapsed, 0, 0.18)) + sin(PI * smoothstep(sec - duration, 0, 0.29)) * 0.73
  const beat = sec * (36 + 3.8 * cos(phase)) + phase
  const glide = smoothstep(u, 0.22, 0.34) * (1 - smoothstep(u, 0.43, 0.55))
  const feet = sway(b.home, now, rest, wind)
  const m = (b.motion ??= { position: new V(), foot: new V() })
  // Upward release, then a damped deflection as the toes load the twig.
  // The same offset drives the wood and the planted legs.
  const spring = (age) => (age > 0 ? sin(age * 21) * Math.exp(-age * 7) : 0)
  m.flex = scale * (2.1 * spring(sec) - 3.9 * spring(sec - duration))
  feet.y += m.flex
  m.foot.copy(feet)
  let yaw = b.yaw,
    pitch = b.pitch,
    bank = 0
  m.airborne = sec > 0 && sec < duration
  if (m.airborne) {
    // Slow both ends of the arc so the claws open and close at contact.
    const f = progress(u)
    flight.path.getPointAt(f, m.foot)
    m.foot.sub(b.home).add(feet)
    // Look across a short arc so that heading does not snap at a tight bank.
    flight.path.getPointAt(Math.max(0, f - 0.065), ahead)
    flight.path
      .getPointAt(Math.min(1, f + 0.065), tangent)
      .sub(ahead)
      .normalize()
    const heading = -atan2(tangent.z, tangent.x)
    yaw = mixAngle(b.yaw, heading, lift)
    pitch = lerp(b.pitch, clamp(Math.asin(tangent.y) * 0.72, -0.5, 0.55) + 0.055 + 0.46 * braking, lift)
    bank = -flight.side * lift * (0.65 * Math.exp(-(((u - 0.52) * 9) ** 2)) - 0.24 * sin(u * PI * 3))
  }
  if (flight && sec > duration + 0.85) b.flight = null
  const breathing = sin(t * 3.8 + 0.5 * sin(t)) * 0.6
  m.position.copy(m.foot)
  m.position.y +=
    scale * (b.height + breathing - 8 * compression + lift * (3 * sin(beat - 0.5) * (1 - glide) - 4))
  m.yaw = yaw
  m.pitch = pitch + 0.018 * sin(t * 1.72) + 0.035 * lift * sin(beat - 0.47)
  m.bank = bank
  m.open = open
  m.tuck = lift
  m.beat = beat
  m.power = 1 - 0.94 * glide
  m.breath = breathing
  // Short looks separated by long steady holds, with independent blinks.
  const sample = t * 0.62,
    tick = Math.floor(sample)
  const look = lerp(sin(tick * 16.34), sin((tick + 1) * 16.34), smoothstep(sample - tick, 0, 0.095))
  m.turn = (0.48 * look + 0.06 * sin(t * 2) - 0.34 * b.interest * cos(yaw)) * (1 - lift)
  m.nod =
    (0.08 + 0.12 * cos(look * 4) - 0.45 * smoothstep(0.91, 1, sin(t * 1.27)) + 0.12 * b.interest) *
    (1 - lift)
  const period = 4.65 + 1.48 * sin(phase * 7)
  const phrase = (now + phase * 6.4) / period
  const age = (phrase - Math.floor(phrase)) * period
  const variation = sin(Math.floor(phrase) * 2.37 + phase * 13)
  const first = syllable(age, 0.49 + 0.13 * variation)
  const reply = variation > -0.32 ? syllable(age - 0.66, 0.32) * 0.7 : 0
  const call = (first + reply) * (0.46 + 0.09 * cos(phase * 8)) * (1 - 0.78 * lift)
  const breathPeriod = 3.45 + 0.8 * sin(phase * 5)
  m.exhale = (now + phase * 4) % breathPeriod
  const breathGap = syllable((m.exhale + 0.18) % breathPeriod, 0.72) * (0.02 + cold * 0.115)
  m.gape = Math.max(call, breathGap * (1 - lift))
  m.nod += call * 0.32
  m.blink = smoothstep(0.998, 1, cos(t * 1.37))
  m.tail =
    (0.17 * smoothstep(0.76, 1, sin(t * 1.71)) * sin(t * 9) + 0.045 * sin(t * 1.8)) * (1 - lift) -
    0.29 * braking
  m.fan = braking + 0.37 * lift
  return m
}
