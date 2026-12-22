import * as THREE from 'three'
import { flock } from './roost.js'
import { poseAt } from './flight.js'

const { sin, cos, PI } = Math
// Part numbers are also the joint IDs in the vertex shader.
const torso = 0,
  head = 1,
  bill = 2,
  eye = 3,
  glint = 4,
  tail = 5,
  wing = 6,
  leg = 7,
  claw = 8,
  mantle = 9,
  covert = 10

// Local axes: X towards the bill, Y towards the back, Z across the shoulders.
// Each wing feather has folded and extended coordinates in the same mesh.
function anatomy(detail) {
  const vertices = [],
    kinds = [],
    expanded = [],
    indices = []
  function point(p, part, shade = 1, s = 0, t = 0, other = p) {
    vertices.push(...p)
    expanded.push(...other)
    kinds.push(part, shade, s, t)
    return vertices.length / 3 - 1
  }
  function quad(a, b, c, d) {
    indices.push(a, b, c, a, c, d)
  }
  function loft(rings, part, n, side = 0) {
    if (detail && (part === head || part === torso)) {
      // Round the contours between cross-sections without changing proportions.
      const samples = []
      rings.forEach((ring, i) => {
        if (i === 0 || i === rings.length - 1) samples.push(ring)
        else
          for (const direction of [-1, 1])
            samples.push(ring.map((v, k) => 0.75 * v + 0.25 * rings[i + direction][k]))
      })
      rings = samples
    }
    const first = vertices.length / 3
    rings.forEach(([x, y, z, h, w], i) => {
      for (let j = 0; j < n; j++) {
        const a = (2 * PI * j) / n
        const id = point([x, y + h * cos(a), z + w * sin(a)], part, 1, side)
        const prev = j ? id - 1 : first + n * (i + 1) - 1
        if (i) quad(id, prev, prev - n, id - n)
      }
    })
  }
  // Unequal dorsal and ventral contours, taper through the rump and nape.
  loft(
    [
      [-48, 4, 0, 0.3, 0.3],
      [-39, 3, 0, 9, 10],
      [-28, 1, 0, 15, 16],
      [-14, -1, 0, 21, 22],
      [1, -2, 0, 25, 24.5],
      [13, -2, 0, 24, 23],
      [24, 1, 0, 20, 19],
      [31, 4, 0, 15, 16],
      [37, 8, 0, 9, 10],
      [40, 9, 0, 0.4, 0.4],
    ],
    torso,
    detail ? 20 : 10,
  )
  loft(
    [
      [-19, -3, 0, 0.4, 0.4],
      [-16, -2, 0, 10, 10],
      [-10, -1, 0, 15, 15],
      [-3, 0, 0, 17.3, 17],
      [5, -0.55, 0, 16.2, 15.6],
      [12, -0.3, 0, 12, 12],
      [16, 0, 0, 7, 7],
      [17, 0, 0, 0.2, 0.2],
    ],
    head,
    detail ? 18 : 10,
  )
  // Beak sections from hinge to tip: seam, half-width and the heights
  // of the rounded upper and shallower lower shells. Duplicate the rims
  // so the inner palate has a sharp edge and separate normals.
  const sections = [
    [11, -0.65, 5, 3.8, 3],
    [16, 0.1, 4.55, 3.35, 2.45],
    [21, 0.92, 3.18, 2.54, 1.76],
    [29, 1.61, 1.64, 1.44, 1],
    [36, 1.6, 0.06, 0.08, 0.06],
  ]
  for (const side of [-1, 1]) {
    const steps = detail ? 8 : 4
    sections.forEach(([x, seam, w, upper, lower], i) => {
      const width = side > 0 ? w : w * 0.94
      if (side < 0 && i === sections.length - 1) x -= 0.7
      for (let j = 0; j <= steps; j++) {
        const a = (PI * j) / steps
        const y = seam + (side > 0 ? upper : -lower) * sin(a)
        const id = point([x, y, width * cos(a)], bill, side, side)
        if (i && j) quad(id, id - 1, id - steps - 4, id - steps - 3)
      }
      const rim = point([x, seam, width], bill, side, side, 1)
      point([x, seam, -width], bill, side, side, 1)
      if (i) quad(rim, rim + 1, rim - steps - 2, rim - steps - 3)
    })
  }
  // Flexible corners close the gap between the mandibles at the throat.
  // The inner edge recedes behind the lip as the bill opens.
  for (const s of [-1, 1]) {
    const cheek = point([12, -0.45, s * 4.5], bill, 0, 1, 2)
    const top = point([21, 0.92, s * 3.1], bill, 1, 1, 2)
    const corner = point([18, 0.45, s * 3.8], bill, 0.5, 0, 2)
    const bottom = point([21, 0.92, s * 2.94], bill, 1, -1, 2)
    indices.push(cheek, top, corner, cheek, corner, bottom)
    if (s === 1) quad(corner - 4, corner, cheek, cheek - 4)
  }
  for (const [x, y, w, h] of [
    [15, 0, 2.6, 1.3],
    [21, 0.92, 1.9, 1.1],
    [27, 1.48, 0.12, 0.28],
  ]) {
    const left = point([x, y, -w], bill, 0, -1, 3)
    point([x, y + h, 0], bill, 1, -1, 3)
    point([x, y, w], bill, 0, -1, 3)
    if (x > 15) {
      quad(left - 3, left - 2, left + 1, left)
      quad(left - 2, left - 1, left + 2, left + 1)
    }
  }
  for (const s of [-1, 1]) {
    loft(
      [
        [-3, 0, 0, 0.1, 0.1],
        [-2, 0, 0, 2.4, 1.6],
        [0, 0, 0, 3, 2],
        [2, 0, 0, 2.4, 1.6],
        [3, 0, 0, 0.1, 0.1],
      ],
      eye,
      detail ? 9 : 5,
      s,
    )
    loft(
      [
        [-0.7, 0, 0, 0.1, 0.1],
        [0, 0, 0, 0.68, 0.38],
        [0.7, 0, 0, 0.1, 0.1],
      ],
      glint,
      4,
      s,
    )
  }
  function vane(part, s, n, shade, surface) {
    for (let i = 0; i <= n; i++) {
      const t = sin((PI * 0.5 * i) / n)
      for (let j = -1; j <= 1; j++) {
        const width = j * Math.sqrt(1 - 0.88 * t ** 8)
        const [p, to] = surface(t, width)
        const idx = point(p, part, shade * (j === 0 ? 1 : 0.85), s, t, to)
        if (i && j > -1) quad(idx, idx - 1, idx - 4, idx - 3)
      }
    }
  }
  for (let j = -3; j <= 3; j++)
    vane(tail, j, 4, 0.67 + 0.07 * cos(j * 5), (t, w) => [
      [
        -26 - t * (65 - Math.abs(j) * 2.3),
        2 + 2 * t + 0.8 * cos(j) + 0.65 * (1 - w * w),
        j * (1.5 + 1.4 * t) + 3.45 * w,
      ],
    ])
  for (const s of [-1, 1]) {
    // Scapulars and coverts form a convex mantle curving over the shoulder.
    // Its inner face nests in the thorax while the outer face wraps the primaries.
    loft(
      [
        [-68, 1, s * 6, 0.3, 0.3],
        [-60, 1.7, s * 7, 3.2, 1.7],
        [-48, 2.6, s * 10, 7, 3.8],
        [-36, 3.7, s * 13, 10.4, 5.2],
        [-24, 4, s * 16.1, 14, 6.7],
        [-12, 4.6, s * 18.5, 16.5, 7],
        [0, 4, s * 20, 17, 7],
        [9, 4.5, s * 19, 14.7, 6.6],
        [15, 4, s * 16, 10, 5.9],
        [20, 5, s * 12, 3, 2],
      ],
      mantle,
      detail ? 16 : 7,
      s,
    )
    // Overlapping vanes sit just above the folded wing. Individual tips
    // flex in the breeze and tuck back into the mantle during extension.
    if (detail)
      for (let i = 0; i < 7; i++) {
        const lateral = i / 3 - 1
        vane(covert, s, 5, 0.9 + 0.05 * cos(i * 5), (t, w) => {
          const x = -4 - t * (48 - 10 * lateral)
          const length = -x
          const y0 = 4.8 - 0.055 * length
          const arc = lateral * 0.79 + w * 0.204
          const y = y0 + arc * (18 - 0.226 * length)
          const z = 21.5 - 0.247 * length + (7.7 - 0.074 * length) * Math.sqrt(1 - arc * arc)
          return [[x, y, s * (z + 1.1 * t - 0.55 * w * w)]]
        })
      }
    // The rachis curves over the breast at rest. The longest primaries
    // project beyond the rump. Smaller coverts overlap the roots.
    const rows = detail ? [10, 10, 10, 9] : [6, 5, 5]
    rows.forEach((count, row) => {
      for (let i = 0; i < count; i++) {
        const f = i / (count - 1)
        const shade = [0.53, 0.68, 0.92, 1.03][row] + 0.05 * sin(i * 9)
        vane(wing, s, detail ? 5 : 3, shade, (t, w) => {
          const root = 18 - row * 1.7 - 12 * f
          const tip = [-66 + 19 * f, -49 + 23 * f, -32 + 13 * f, -18 + 9 * f][row]
          const x = root + (tip - root) * t
          const curve = Math.sqrt(Math.max(0.03, 1 - ((x + 1) / 49) ** 2))
          const y = (11 - 19 * f) * curve + 3 + 2.9 * w - 2 * t
          const z =
            4 +
            (11 + row * 1.4) * curve * Math.sqrt(Math.max(0.05, 1 - ((y - 1) / 26) ** 2)) +
            0.9 * (1 - w * w)
          let a, b
          if (row === 0) {
            a = 11 - 9 * f - t * (10 + 42 * f)
            b = 34 + 7 * f + t * (65 - 27 * f * f + 4 * sin(f * PI))
          } else if (row === 1) {
            a = 13 - t * (49 + 8 * f)
            b = 5 + 38 * f + t * (5 + 25 * f)
          } else {
            a = 18 - 5 * f * f - t * (34 - 12 * (row - 2))
            b = 3 + 49 * f + t * (6 + 19 * f)
          }
          const width = row === 0 ? 7.4 : 6.5
          const k = row === 0 ? 0.3 + 0.9 * f : 1.4
          return [
            [x, y, z * s],
            [
              a + w * width * cos(k),
              1 + row * 1.6 + sin(t * PI) * 2 - w * w,
              s * (b + w * width * sin(k)),
            ],
          ]
        })
      }
    })
  }
  function tube(path, part, s) {
    const n = detail ? 6 : 4
    for (let i = 0; i < path.length; i++) {
      const [x, y, z, r] = path[i]
      const before = path[Math.max(0, i - 1)],
        after = path[Math.min(i + 1, path.length - 1)]
      const a = Math.atan2(after[2] - before[2], after[1] - before[1])
      for (let j = 0; j < n; j++) {
        const u = (2 * PI * j) / n
        const p = point(
          [x + r * cos(u), y - sin(a) * r * sin(u), z + cos(a) * r * sin(u)],
          part,
          1,
          s,
          i / (path.length - 1),
        )
        const prev = j ? p - 1 : p + n - 1
        if (i) quad(p, prev, prev - n, p - n)
      }
    }
  }
  for (const s of [-1, 1]) {
    tube(
      [
        [s * 7, 3, 0, 0.87],
        [s * 7, 12, -4, 1.03],
        [s * 7, 19, 1, 1.6],
        [s * 7, 28, 2, 2.2],
      ],
      leg,
      s,
    )
    for (const j of [-1, 0, 1]) {
      const sign = j === 0 ? -1 : 1
      tube(
        [
          [s * 7, 3.45, 0, 0.86],
          [s * 7 + j * 1.5, 2.8, sign * 2.6, 0.88],
          [s * 7 + j * 3, 0.4, sign * 3.6, 0.74],
          [s * 7 + j * 3.5, -2, sign * 3, 0.5],
          [s * 7 + j * 3.5, -3.9, sign * 0.8, 0.08],
        ],
        claw,
        s,
      )
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  g.setAttribute('extended', new THREE.Float32BufferAttribute(expanded, 3))
  g.setAttribute('joint', new THREE.Float32BufferAttribute(kinds, 4))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

const vertexShader = `
uniform float clock, wind;
attribute vec3 extended;
attribute float gape;
attribute vec4 joint,look,flight,pose,detail;
varying vec3 localP,worldP,worldN;
varying vec4 plumage;
varying vec2 grain;
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
  float id=joint.x, side=joint.z, t=joint.w;
  float spread=flight.x, beat=flight.y, tuck=flight.z, power=flight.w;
  vec3 p=position,n=normal;
  localP=p;
  if(id==0.){
    p.yz*=1.+look.w*.024;
  }else if(id<=4.){
    if(id==2.){
      // Both mandibles rotate with the head. Most movement is in the lower one.
      if(t==3.)p.y-=joint.y*(1.-smoothstep(.0,.23,gape))*1.5;
      mat2 jaw=turn(gape*(.5*side-.38));
      p.xy=jaw*(p.xy-vec2(12.,0.))+vec2(12.,0.);
      n.xy=jaw*n.xy;
    }else if(id==1.){
      p.y-=gape*2.1*smoothstep(1.,13.,p.x)*smoothstep(0.,8.,-p.y);
    }else if(id>=3.){
      if(id==4.)p+=vec3(.8,1.1,side*1.89);
      p.y*=1.-look.z*.98;
      p+=vec3(6.,2.2,side*14.15);
    }
    p.xy=turn(look.y)*p.xy;
    p.xz=turn(-look.x)*p.xz;
    p.xy=turn(-pose.x)*p.xy;
    n.xy=turn(look.y)*n.xy;
    n.xz=turn(-look.x)*n.xz;
    n.xy=turn(-pose.x)*n.xy;
    p+=vec3(31.+3.*tuck,8.-3.*tuck,0.);
  }else if(id==5.){
    p.z+=detail.x*t*side*5.;
    p.xy=turn(detail.y)*(p.xy-vec2(-26.,2.))+vec2(-26.,2.);
  }else if(id==6.){
    float arm=min(abs(extended.z),43.), wrist=max(abs(extended.z)-43.,0.);
    float a=power*(.24+.97*sin(beat)), b=power*(.14+1.10*sin(beat-.73));
    float fold=max(0.,cos(beat))*power;
    vec3 q=vec3(extended.x-wrist*fold*.53,
      extended.y+arm*sin(a)+wrist*sin(b),
      side*(arm*cos(a)+wrist*cos(b)*(1.-.33*fold)));
    p=mix(p,q,spread);
    p.z+=side*spread*(1.-spread)*28.*t;
    if(spread<.005)p=vec3(0.);
  }else if(id==10.){
    float pressure=wind*instanceMatrix[0].x;
    float lag=clock*3.8-2.7*t+.32*position.y+instanceMatrix[3].x*.02;
    float flutter=t*t*(abs(wind)*(.88+.85*sin(lag))+max(0.,pressure)*1.55);
    p.z+=side*flutter;
    p.y+=flutter*.59;
    n.y+=flutter*.22;
    p*=1.-smoothstep(.01,.24,spread);
  }else if(id==9.){
    p=mix(p,vec3(13.+p.x*.47,5.+p.z*side*.12,side*(17.-p.x*.25+p.y*.6)),spread);
  }
  vec4 v=instanceMatrix*vec4(p,1.);
  // Feather roots stay attached. Air pressure bends the exposed tips and
  // the wave travels from the windward side to the sheltered side.
  if(id==5.||id==9.||id==6.||id==10.){
    vec3 shaft=normalize(instanceMatrix[0].xyz);
    float tail=float(id==5.);
    float along=id==6.?t:clamp((12.-position.x)/82.,0.,1.);
    float angleOfAttack=dot(shaft,vec3(wind,0.,0.));
    float phase=clock*3.1-v.x*.038*sign(wind)+v.y*.023-2.*along;
    float ripple=.65*sin(phase)+.35*sin(phase*1.78+side*.72);
    float freeEnd=along*along*pose.w;
    float pressure=(.76+.34*ripple)*(1.-.55*tuck);
    float lift=abs(wind)*(.7+.48*ripple)+.56*angleOfAttack;
    v.x+=wind*freeEnd*(3.6+tail*4.)*pressure;
    v.y+=lift*freeEnd*(3.6+tail*2.);
    v.z+=freeEnd*wind*side*.52*ripple;
    n.y+=.13*freeEnd*ripple*abs(wind);
  }
  if(id==7.||id==8.){
    // Legs orient under the chest, claws stay in the perch frame.
    vec3 legPoint=position;
    if(id==7.){
      float k=smoothstep(0.,1.,t);
      legPoint.xz=mix(legPoint.xz,turn(-pose.y)*vec2(-5.+position.z,side*8.),k);
      legPoint.y+=k*(pose.z-40.);
    }
    vec3 curled=vec3(-33.+position.y*.83,-12.+position.z,position.x);
    v.xyz=mix(instanceMatrix[3].xyz+pose.w*(legPoint-vec3(0.,pose.z,0.)),
      (instanceMatrix*vec4(curled,1.)).xyz,tuck);
  }
  worldN=mat3(instanceMatrix)*n;
  worldP=v.xyz;
  plumage=vec4(id,joint.y,detail.z,detail.w);
  grain=vec2(t,spread);
  gl_Position=projectionMatrix*modelViewMatrix*v;
}`
const fragmentShader = `
uniform sampler2D atlas;
varying vec3 localP,worldP,worldN;
varying vec4 plumage;
varying vec2 grain;
vec3 sampleAt(vec2 pixel){
  return texture2D(atlas,pixel/vec2(1448.,1086.)).rgb;
}
void main(){
  float id=floor(plumage.x+.5), male=step(.5,plumage.z);
  vec3 n=normalize(worldN);
  vec3 viewDir=normalize(vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z));
  if(id>=5.&&id<9.)n=normalize(cross(dFdx(worldP),dFdy(worldP)));
  if(dot(n,viewDir)<0.)n=-n;
  float light=.83+.30*dot(n,normalize(vec3(-.42,.84,.45)));
  float rim=pow(1.-clamp(dot(n,viewDir),0.,1.),3.)*smoothstep(-.45,.8,n.y);
  vec3 rgb;
  if(id<1.5){
    vec2 uv=vec2(541.-localP.z*2.64,927.-localP.x*2.37+localP.y*.48);
    if(id==1.)uv=vec2(532.-localP.z*1.68,822.-localP.y*1.35-localP.x*.15);
    uv.y-=male*727.;
    if(male>.5)uv.x+=11.;
    rgb=sampleAt(uv);
    if(id==0.)rgb=mix(rgb,sampleAt(vec2(144.-localP.x*1.09,136.+(1.-male)*694.+localP.z*1.67)),.6*smoothstep(5.,24.,localP.y));
    if(id==0.)rgb*=1.-.28*smoothstep(10.,31.,localP.x)*smoothstep(-18.,8.,localP.y);
  }else if(id==2.){
    float upper=step(0.,plumage.y);
    vec2 naris=(localP.xy-vec2(19.7,1.85))*vec2(.68,1.85);
    rgb=vec3(.077,.071,.085)+.08*upper+.044*max(0.,n.y);
    rgb*=1.-.7*upper*(1.-smoothstep(.48,1.,length(naris)));
    if(grain.x>.5){
      rgb=vec3(.29,.10,.075)*(1.-.76*smoothstep(20.,34.,localP.x));
      if(grain.x>1.5)rgb=mix(vec3(.19,.053,.051),vec3(.60,.31,.16),plumage.y);
      if(grain.x>2.5)rgb=mix(vec3(.36,.1,.08),vec3(.70,.33,.25),plumage.y);
      rim*=.1;
    }
  }else if(id<=4.){
    rgb=id==4.?vec3(.99):vec3(.032,.027,.035)+vec3(.10,.075,.041)*smoothstep(1.75,2.6,length(localP.xy));
  }else if(id>=9.){
    float u=clamp((16.-localP.x)/84.,0.,1.);
    vec2 uv=vec2(141.+u*154.-localP.y*.44,512.+92.*u-localP.y*1.84);
    uv+=vec2(714.-u*12.,0.)*(1.-male);
    rgb=sampleAt(uv);
    if(id==10.)rgb*=.4+.62*plumage.y;
    rgb*=.94+.05*cos(localP.y*1.63-localP.x*.22);
  }else if(id<=6.){
    vec2 uv=vec2(187.-localP.x*1.78,175.-localP.y*1.35-localP.x*1.05);
    if(male<.5)uv+=vec2(-10.,691.);
    vec3 c=sampleAt(uv);
    vec3 base=mix(vec3(.305,.26,.235),vec3(.11,.18,.44),male);
    rgb=mix(base,c,.63)*plumage.y;
    if(id==5.)rgb=mix(rgb,vec3(.068,.071,.1),.58);
    if(male<.5&&id==6.&&plumage.y>.67)rgb+=vec3(.38,.37,.34)*smoothstep(.92,.98,grain.x);
    light=mix(light,.81,.84);
  }else rgb=vec3(.135,.106,.091);
  if(id<=1.||id==9.){
    // Fine barb contrast follows the local plumage instead of the camera.
    vec2 featherUV=vec2(localP.z+.5*localP.y,localP.x-.3*localP.y);
    vec2 offset=fract(featherUV/10.);
    vec3 fiber=sampleAt(vec2(492.,171.)+offset*vec2(96.,58.));
    rgb*=1.+(fiber.b-.38)*.79;
  }
  float noise=fract(sin(dot(floor(worldP*2.),vec3(21.34,34.31,55.12)))*4527.);
  rgb*=light*plumage.w;
  rgb+=vec3(.23,.255,.29)*rim+vec3((noise-.5)*.063);
  gl_FragColor=vec4(rgb,gl_FragCoord.z);
}`

export function birds(atlas, small, clock, wind) {
  const material = new THREE.ShaderMaterial({
    uniforms: { clock, wind, atlas: { value: atlas } },
    side: THREE.DoubleSide,
    vertexShader,
    fragmentShader,
  })
  const model = new THREE.Object3D()
  const group = new THREE.Group()
  const batches = [false, true].map((fine) => {
    const list = flock.filter((b) => b.depth <= (small ? 0 : 1) === fine)
    const g = anatomy(fine)
    const mesh = new THREE.InstancedMesh(g, material, list.length)
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    group.add(mesh)
    const attributes = ['look', 'flight', 'pose', 'detail', 'gape'].map((name) => {
      const size = name === 'gape' ? 1 : 4
      const a = new THREE.InstancedBufferAttribute(new Float32Array(size * list.length), size)
      g.setAttribute(name, a.setUsage(THREE.DynamicDrawUsage))
      return a
    })
    return { mesh, list, attributes }
  })
  function update(now, inspect, cold) {
    let active = 0
    for (const { mesh, list, attributes } of batches) {
      const [look, flight, pose, detail, gape] = attributes
      list.forEach((b, i) => {
        const m = poseAt(b, now, inspect, wind.value, cold)
        gape.setX(i, m.gape)
        if (m.airborne) active++
        model.position.copy(m.position)
        model.rotation.set(m.bank, m.yaw, m.pitch, 'YZX')
        model.scale.setScalar(b.scale)
        model.updateMatrix()
        mesh.setMatrixAt(i, model.matrix)
        look.setXYZW(i, m.turn, m.nod, m.blink, m.breath)
        flight.setXYZW(i, m.open, m.beat, m.tuck, m.power)
        pose.setXYZW(i, m.pitch, m.yaw, (m.position.y - m.foot.y) / b.scale, b.scale)
        detail.setXYZW(i, m.fan, m.tail, b.male ? 1 : 0, 0.98 + 0.095 * cos(b.phase * 5))
      })
      mesh.instanceMatrix.needsUpdate = true
      for (const a of attributes) a.needsUpdate = true
    }
    return active
  }
  return { group, update }
}
