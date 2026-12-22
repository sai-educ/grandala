import * as THREE from 'three'
import { perches } from './perches.js'

export const W = 1672,
  H = (W * 9) / 16
const { sin, cos } = Math

// Local head pivot and its forward shift during flight, shared with the breath emitter.
export const skull = { x: 36, y: 5, dx: 3, dy: 3 }
export const billLength = 20

// Headings are measured from +X. Negative angles face the camera.
const headings = [0, -167, -80, 65, -145, -162, 145, -156, -126, -168, -96, 72, -148]
const pitches = [0, 0.44, 1.16, 0.98, 0.76, 0.57, 0.77, 0.67, 0.89, 0.56, 1.09, 0.94, 0.64]

export const flock = perches.map(([sx, sy, x, y, pose, size, depth, uncertain], i) => {
  const phase = (i * 2.39996) % (Math.PI * 2)
  const type = Math.abs(pose)
  const yaw =
    THREE.MathUtils.degToRad(pose < 0 ? 180 - headings[type] : headings[type]) + 0.16 * sin(phase * 4)
  const pitch = pitches[type] + 0.072 * cos(phase * 3)
  const scale = size / 84
  const z = -depth * 96 + sin(phase * 8) * 19
  const home = new THREE.Vector3(x - W / 2, H / 2 - y, z)
  const height = 36 + 6 * sin(pitch)
  return {
    i,
    sx,
    sy,
    x,
    y,
    pose,
    size,
    depth,
    uncertain,
    scale,
    phase,
    home,
    height,
    male: type <= 6,
    yaw,
    pitch,
    interest: 0,
    flight: null,
    cx: x + scale * 6 * cos(yaw),
    cy: y - height * scale,
    grip: 2.8 * scale,
  }
})

// The same displacement field is sampled by bark vertices and by foot anchors.
export function sway(p, t, out, wind = -0.42) {
  const a = p.x * 0.004 + p.y * 0.002 + p.z * 0.006
  const power = Math.abs(wind)
  return out.set(
    p.x + wind * (4.8 + 3.5 * sin(1.16 * t + a) + sin(2.14 * t - a)),
    p.y + power * (2.1 * sin(1.44 * t + a) + 0.8 * cos(2.73 * t + 2 * a)),
    p.z + power * 1.74 * sin(0.88 * t + a),
  )
}
export const windGLSL = `
uniform float wind;
vec3 sway(vec3 p,float t){
 float a=dot(p,vec3(.004,.002,.006));
 return p+vec3(wind*(4.8+3.5*sin(1.16*t+a)+sin(2.14*t-a)),
    abs(wind)*(2.1*sin(1.44*t+a)+.8*cos(2.73*t+2.*a)),abs(wind)*1.74*sin(.88*t+a));
}`
