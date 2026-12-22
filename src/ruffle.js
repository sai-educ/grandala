import * as THREE from 'three'
import { skull } from './roost.js'
import { profile, skinPoint, stationAt } from './skin.js'

const { PI, sin, abs, sqrt } = Math
const { smoothstep, lerp } = THREE.MathUtils

export const PLUME = 1
// Cross-sections from the root to the tip of each feather.
export const STATIONS = 5
const EPSILON = 1e-3
const position = (u, angle) => new THREE.Vector3(...skinPoint(u, angle).p)

function frame(u, angle) {
  const along = position(u + EPSILON, angle)
    .sub(position(u - EPSILON, angle))
    .divideScalar(2 * EPSILON)
  const around = position(u, angle + EPSILON)
    .sub(position(u, angle - EPSILON))
    .divideScalar(2 * EPSILON)
  const normal = new THREE.Vector3().crossVectors(around, along).normalize()
  return { normal, alongRate: along.length(), aroundRate: around.length() }
}

// Leave the bill, eyes and lores clear. The folded wings cover the flanks,
// so feathers there would only be hidden or poke through the coverts.
function isBare([x, y, z]) {
  const isCheek = abs(y - skull.y - 1.6) < 8.5
  if (x > skull.x + (isCheek ? -2 : 3)) return true
  const isBetweenWings = y > 12 && abs(z) < 7
  return x < 15 && y > -4 && !isBetweenWings
}

// Loose, long feathers on the neck and breast grade into short, tight ones
// on the crown, back and belly.
const looseness = ([x, y]) =>
  lerp(0.26, 1, smoothstep(x, -20, 2)) *
  lerp(1, 0.2, smoothstep(x, 25, 36)) *
  lerp(1, 0.55, smoothstep(y, 8, 16) * smoothstep(-x, -22, -8))

// Real, overlapping contour feathers for close inspection. Every vane follows
// the curve of the skin and keeps its root on it, so it can lift separately.
export function contourFeathers(dense) {
  const data = { position: [], normal: [], joint: [], quill: [], widthAcross: [] }
  const indices = []
  let seed = 7411
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const size = dense ? 1 : 1.32

  function feather(u, angle, length, radius) {
    const first = data.widthAcross.length
    const id = random()
    const skew = (random() - 0.5) * 0.34
    const loose = looseness(skinPoint(u, angle).p)
    const softness = loose * (0.76 + 0.42 * random())
    let v = u
    for (let i = 0; i < STATIONS; i++) {
      const s = i / (STATIONS - 1)
      const spine = frame(v, angle)
      for (let j = -1; j <= 1; j++) {
        const turn = angle + (j * radius + skew * s * length) / spine.aroundRate
        const { normal } = frame(v, turn)
        const { p, center, skin } = skinPoint(v, turn)
        // Tips rest over the roots of the next row. The shaft stands proud.
        const rise = 0.1 + ((0.62 + 0.24 * id) * s + 0.24 * (1 - j * j) * sqrt(s)) * lerp(0.5, 1, loose)
        data.position.push(...normal.clone().multiplyScalar(rise).add(new THREE.Vector3(...p)))
        data.normal.push(...normal)
        data.joint.push(PLUME, 1, center, skin)
        data.quill.push(s, id, length, softness)
        data.widthAcross.push(j)
      }
      v = Math.max(0.05, v - length / (STATIONS - 1) / spine.alongRate)
    }
    for (let i = first; i < first + (STATIONS - 1) * 3; i += 3)
      for (const j of [0, 1]) indices.push(i + j, i + j + 1, i + j + 4, i + j, i + j + 4, i + j + 3)
  }

  // Walk forward from the belly to the crown in overlapping rows.
  for (let u = 2.6, row = 0; u < profile.length - 3; row++) {
    const [x, top, bottom, width] = stationAt(u)
    const small = smoothstep(x, 14, 40)
    const radius = lerp(2.15, 1.2, small) * size
    const length = lerp(10.6, 5.2, small) * size
    const girth = PI * ((top - bottom) / 2 + width)
    const count = Math.round(girth / (radius * 1.36))
    for (let j = 0; j < count; j++) {
      const angle = ((j + 0.5 * (row % 2) + 0.42 * (random() - 0.5)) * 2 * PI) / count
      const at = u + (0.3 * (random() - 0.5) * length * 0.34) / frame(u, angle).alongRate
      if (!isBare(skinPoint(at, angle).p))
        feather(at, angle, length * (0.88 + 0.24 * random()), radius * (0.9 + 0.22 * random()))
    }
    u += (length * 0.34) / frame(u, PI / 2).alongRate
  }

  const g = new THREE.BufferGeometry()
  for (const [name, size] of Object.entries({ position: 3, normal: 3, joint: 4, quill: 4, widthAcross: 1 }))
    g.setAttribute(name, new THREE.Float32BufferAttribute(data[name], size))
  g.setIndex(indices)
  return g
}

// Vertex stage. Gust fronts roll over the body with the wind. Each feather
// answers with its own stiffness and flutter while its root stays put.
export const ruffleGLSL = `
attribute vec4 quill;
// Root-to-tip position, seed, lift and softness.
varying vec4 vaneAt;
void ruffle(inout vec3 p,inout vec3 n,vec3 forward,float tuck){
  float s=quill.x,seed=quill.y,reach=quill.z,soft=quill.w*(1.-.72*tuck);
  vec3 air=vec3(instanceMatrix[0].x,instanceMatrix[1].x,instanceMatrix[2].x)*wind/pose.w;
  vec3 fore=normalize(forward-n*dot(forward,n)), across=cross(n,fore);
  vec3 at=(instanceMatrix*vec4(p,1.)).xyz;
  float speed=abs(wind);
  float front=clock*2.15-sign(wind)*at.x*.062+at.y*.034+at.z*.027;
  float gust=.5+.5*sin(front+1.35*sin(front*.41+at.y*.05)+seed*1.1);
  gust=.12+.88*gust*gust;
  float flutter=sin(clock*(6.2+4.6*seed)+seed*61.-2.1*s)*gust;
  // Air from behind gets under the vanes. A headwind presses them flat and
  // the sheltered side of the body lifts in the eddy.
  float open=max(speed*.24,speed+.85*dot(air,fore)+.42*dot(air,n));
  float lift=open*gust*(.72+.62*seed)*(1.+.3*flutter);
  lift/=1.+.55*lift;
  float slide=dot(air,across)*(.2+.8*gust)+speed*.34*flutter;
  float bend=s*s*reach*soft;
  p+=(n*lift*.40+across*slide*.26)*bend;
  n=normalize(n+(fore*lift*.62-across*slide*.5)*s*soft);
  vaneAt=vec4(s,seed,lift,quill.w);
}
`

// Fragment stage. Match the baked material map: transverse tilt, reflected
// intensity and the pale central streak. Negative coverage is outside the vane.
export const vaneGLSL = `
varying vec4 vaneAt;
vec4 vaneField(float across){
  float s=vaneAt.x,soft=vaneAt.w,phase=vaneAt.y*63.,w=abs(across);
  float v=(1.-s)*4.9;
  // Barbs sweep out and back from the shaft. They clump and part near the
  // edge, which leaves a frayed outline in place of a smooth scale.
  float t=(v+1.5*w+.62*w*w)*31.+phase+2.3*sin(3.1*across+v*1.9+phase)+.8*sin(8.*w+v*4.3);
  float pixel=fwidth(t);
  float fine=1.-smoothstep(1.2,3.,pixel),coarse=1.-smoothstep(2.6,8.,pixel);
  float barb=.8*sin(t)*fine+(.34+.2*sin(t*.061+phase))*sin(t*.47+1.9*sin(t*.093))*coarse;
  float clump=sin(t*.14+phase+1.4*sin(t*.043));
  float gap=pow(max(0.,.5+.5*sin(t*.21+1.7*sin(t*.055+phase))),7.)*coarse;
  float free=smoothstep(.15,.95,w)+.55*(1.-smoothstep(.2,1.7,v));
  float tip=v-.95*w*w-.3*w+.11*sin(7.*across+phase);
  float inside=min(tip*.55,1.-w)-free*(.10+.085*barb+.09*clump+.44*gap);
  // The root lies under the feather ahead. Let the skin show through there.
  inside=min(inside,(s-.2-.07*clump-.1*w)*4.);
  float tone=.90+.2*fract(phase*7.13),shift=.27*(fract(phase*3.77)-.5);
  float shaft=exp(-w*w*620./(1.+pixel*pixel*2.));
  float shade=tone*(.60-.15*w*w+.13*shaft+.105*barb+.055*clump-.24*gap*free);
  // The feather ahead shades the root. More of the shadow shows as it lifts.
  float loose=smoothstep(.3,.75,soft);
  shade*=mix(1.,mix(.40,1.,smoothstep(.34,.80,s)),.25+.75*loose);
  float tilt=.47+shift+.17*across+.115*barb+.06*clump;
  float streak=(.22+.78*fract(phase*5.31))*clamp((.33-w+.07*barb-.06*gap)*4.,0.,1.)
    *clamp(1.5-.5*v,0.,1.);
  return vec4(tilt,shade,streak,inside);
}
`
