import * as THREE from 'three'
import { flock, W, H, skull, billLength } from './roost.js'

const { sin, cos, PI } = Math
const { smoothstep, damp, euclideanModulo } = THREE.MathUtils

// Mild, short showers separated by longer clear spells.
export function precipitation(mode, time) {
  const t = euclideanModulo(time, 148)
  const pulse = (start, end) => smoothstep(t, start, start + 5) * (1 - smoothstep(t, end - 5, end))
  return mode === 'auto'
    ? [pulse(24, 49), pulse(89, 120)]
    : [Number(mode === 'rain'), Number(mode === 'snow')]
}
export function atmosphere() {
  const wind = { value: -0.42 },
    wet = { value: new THREE.Vector2() }
  const state = { wind, wet, mode: 'auto', strength: -0.42 }
  function advance(t, dt) {
    const [rain, snow] = precipitation(state.mode, t)
    wet.value.x = damp(wet.value.x, rain, 2.1, dt)
    wet.value.y = damp(wet.value.y, snow, 2.1, dt)
    const gust = 0.83 + 0.18 * sin(0.83 * t) + 0.105 * sin(1.99 * t + 0.25) + 0.13 * cos(0.42 * t)
    wind.value = damp(wind.value, state.strength * gust, 2.6, dt)
  }
  return Object.assign(state, { advance })
}

// Reproduce the bill transform on the CPU at emission. Each puff then
// keeps its own trajectory even if the bird turns its head or takes off.
const rotation = new THREE.Euler()
export function billTip(b, tip, axis) {
  const m = b.motion
  rotation.set(m.bank, m.yaw, m.pitch, 'YZX')
  // Aim halfway between the two jaws. The hinge sits 12 units from the
  // skull centre and the closed seam rises 1.6 units towards the tip.
  const angle = m.nod - m.gape * 0.38
  axis.set(cos(angle) * cos(m.turn), sin(angle), -cos(angle) * sin(m.turn))
  axis.applyAxisAngle(zAxis, -m.pitch).applyEuler(rotation)
  const reach = billLength * cos(m.gape * 0.5)
  const x = 12 * cos(m.nod) + reach * cos(angle) - 1.6 * sin(angle)
  const y = 12 * sin(m.nod) + reach * sin(angle) + 1.6 * cos(angle)
  tip
    .set(x * cos(m.turn), y, -x * sin(m.turn))
    .applyAxisAngle(zAxis, -m.pitch)
    .add(headOffset.set(skull.x + skull.dx * m.tuck, skull.y - skull.dy * m.tuck, 0))
    .applyEuler(rotation)
  tip.multiplyScalar(b.scale).add(m.position)
}
const zAxis = new THREE.Vector3(0, 0, 1)
const headOffset = new THREE.Vector3()

// One draw for wind-borne motes, streaks, rain, snow and condensed breath.
// The first three use a volume around the viewer. Puffs use world coordinates.
export function weatherLayer(air, depth, small, glow) {
  const rainCount = small ? 440 : 860,
    snowCount = small ? 335 : 640,
    dustCount = 84
  const precipCount = rainCount + snowCount + dustCount
  const count = precipCount + flock.length * 5
  const g = new THREE.PlaneGeometry(1, 1)
  const shape = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4)
  g.setAttribute('shape', shape.setUsage(THREE.DynamicDrawUsage))
  const material = new THREE.ShaderMaterial({
    uniforms: { glow, depth: { value: depth }, surface: { value: new THREE.Vector2() } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      attribute vec4 shape;
      varying vec2 q;
      varying vec3 style;
      void main(){
        q=position.xy*2.;
        style=shape.xyz;
        vec3 centre=instanceMatrix[3].xyz;
        vec3 axis=instanceMatrix[0].xyz;
        vec3 v;
        float zoom=projectionMatrix[0][0]*${W / 2}.;
        if(shape.x>2.5){
          v=(viewMatrix*vec4(centre,1.)).xyz;
          v.xy+=position.xy*axis.xy;
        }else{
          v=vec3(centre.xy/zoom,centre.z-1000.);
          vec2 side=vec2(-axis.y,axis.x)/max(.001,length(axis.xy));
          v.xy+=(axis.xy*position.x+side*position.y*shape.w)/zoom;
        }
        gl_Position=projectionMatrix*vec4(v,1.);
      }`,
    fragmentShader: `
      uniform sampler2D depth;
      uniform vec2 surface;
      uniform float glow;
      varying vec2 q;
      varying vec3 style;
      void main(){
        float opaque=texture2D(depth,gl_FragCoord.xy/surface).a;
        if(opaque>.005&&opaque+.002<gl_FragCoord.z)discard;
        float a=style.y;
        vec3 colour=vec3(.965,.98,1.);
        if(style.x>2.5){
          vec2 p=q;
          p.y+=.18*sin(4.*q.x+style.z)+.085*sin(8.*q.x+style.z*2.);
          float billow=.78+.19*cos(5.*p.y+3.*p.x+style.z)+.08*sin(8.*p.x-style.z);
          a*=billow*pow(max(0.,1.-dot(p,p)),2.);
        }else if(style.x>1.5){
          float bend=.32*sin(3.*q.x+style.z);
          a*=max(0.,1.-q.x*q.x)*(1.-smoothstep(.03,.64,abs(q.y-bend)));
        }else if(style.x>.5){
          a*=1.-smoothstep(.17,1.,length(q));
          colour*=1.+.42*glow;
        }else{
          a*=(1.-smoothstep(.05,1.,abs(q.y)))*(1.-q.x*q.x);
          colour=vec3(.77,.88,1.);
        }
        gl_FragColor=vec4(colour,a);
      }`,
  })
  const scene = new THREE.Scene()
  const mesh = new THREE.InstancedMesh(g, material, count)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  scene.add(mesh)
  let seed = 1288
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const drops = Array.from({ length: precipCount }, (_, i) => ({
    type: i < rainCount ? 0 : i < rainCount + snowCount ? 1 : 2,
    x: random() * (W + 150),
    y: random() * (H + 110),
    z: random() * 910 - 405,
    rate: 0.65 + random() * 0.68,
    phase: random() * PI * 2,
  }))
  const puffs = flock.map(() =>
    Array.from({ length: 5 }, () => ({
      p: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      life: 0,
    })),
  )
  const matrix = new THREE.Matrix4()
  function add(x, y, z, dx, dy, kind, opacity, phase, width) {
    if (opacity < 0.002) return
    matrix.setPosition(x, y, z)
    matrix.elements[0] = dx
    matrix.elements[1] = dy
    mesh.setMatrixAt(mesh.count, matrix)
    shape.setXYZW(mesh.count++, kind, opacity, phase, width)
  }
  function update(t, dt, camera) {
    const wind = air.wind.value
    const [rain, snow] = air.wet.value
    const cross = wind * camera.matrixWorld.elements[0]
    mesh.count = 0
    for (const d of drops) {
      const { type, phase, z, rate } = d
      const xSpeed = cross * (type === 0 ? 280 : type === 1 ? 112 : 260) * rate
      const fall = type === 0 ? 690 * rate : type === 1 ? 70 * rate : 4 * cos(phase + t)
      d.x = euclideanModulo(d.x + xSpeed * dt, W + 150)
      d.y = euclideanModulo(d.y - fall * dt, H + 110)
      const x = d.x - (W + 150) / 2,
        y = d.y - (H + 110) / 2
      const near = 1 + z * 0.00091
      if (type === 0)
        add(x, y, z, xSpeed * 0.026, -fall * 0.026, 0, rain * 0.45 * near, phase, 2.6 * near)
      else if (type === 1) {
        const size = 5.5 * near * rate
        add(
          x + sin(t * 1.54 + phase) * 12,
          y + cos(t + phase) * 5,
          z,
          size,
          0,
          1,
          snow * 0.83 * near,
          phase,
          size,
        )
      } else {
        const trail = phase < 1.3
        const glow = 0.5 + 0.5 * cos(phase * 11 + t * rate)
        const strength = Math.abs(cross)
        add(
          x,
          y + 10 * sin(phase + t * rate),
          z,
          trail ? xSpeed * 0.46 : 3.4,
          trail ? 7 * sin(phase + t) : 0,
          trail ? 2 : 1,
          glow * strength * (trail ? 0.19 : 0.63),
          phase + t * 2,
          trail ? 5 : 3.4,
        )
      }
    }
    const cold = 0.72 * rain + snow
    let wisps = 0
    for (const b of flock) {
      for (const [i, puff] of puffs[b.i].entries()) {
        const since = b.motion.exhale - i * 0.076
        if (since >= 0 && since < dt && !b.motion.airborne && cold > 0.02) {
          billTip(b, puff.p, puff.dir)
          puff.life = 1
        }
        if (puff.life <= 0) continue
        const age = 1 - puff.life
        puff.p.addScaledVector(puff.dir, dt * (12 + 49 * puff.life ** 3) * b.scale)
        puff.p.y += dt * (13 + age * 15 + 6 * sin(i * 7 + age * 4))
        puff.p.x += dt * (wind * (20 + age * 72) + 4 * cos(i + age * 5))
        const size = (10 + 42 * age) * b.scale
        const a = cold * 0.34 * smoothstep(age, 0, 0.15) * puff.life ** 1.55
        add(puff.p.x, puff.p.y, puff.p.z, size * 1.22, size, 3, a, i * 3 + age * 3, 0)
        puff.life -= dt * 0.98
        wisps++
      }
    }
    material.uniforms.surface.value.set(depth.image.width, depth.image.height)
    mesh.instanceMatrix.needsUpdate = shape.needsUpdate = true
    return wisps
  }
  return { scene, update }
}
