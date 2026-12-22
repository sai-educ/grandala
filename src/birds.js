import * as THREE from 'three'
import { flock, skull, billLength, W, H } from './roost.js'
import { plumageGLSL } from './plumage.js'
import { profile, skinPoint } from './skin.js'
import { contourFeathers, ruffleGLSL, vaneGLSL } from './ruffle.js'
import { poseAt } from './flight.js'

const { sin, cos, PI } = Math
// Part numbers are also the joint IDs in the vertex shader.
const torso = 0,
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
    widths = [],
    expanded = [],
    indices = []
  function point(p, part, shade = 1, s = 0, t = 0, other = p, width = 0) {
    widths.push(width)
    vertices.push(...p)
    expanded.push(...other)
    kinds.push(part, shade, s, t)
    return vertices.length / 3 - 1
  }
  function quad(a, b, c, d) {
    indices.push(a, b, c, a, c, d)
  }
  function loft(rings, part, n, side = 0) {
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
  const sides = detail ? 24 : 12
  const samples = detail ? 2 : 1
  for (let i = 0; i <= (profile.length - 1) * samples; i++) {
    for (let j = 0; j < sides; j++) {
      const { p, center, skin } = skinPoint(i / samples, (2 * PI * j) / sides)
      const id = point(p, torso, 1, center, skin)
      const prev = j ? id - 1 : id + sides - 1
      if (i) quad(id, prev, prev - sides, id - sides)
    }
  }
  // Sparse feather tips break up the breast and nape silhouette. Anchor
  // them to edges of the loft so each follows its own patch of skin.
  if (detail) {
    for (let row = 4; row < 22; row++) {
      for (let j = 0; j < sides; j++) {
        const a = row * sides + j
        const b = row * sides + ((j + 1) % sides)
        const y = vertices[3 * a + 1]
        if (y > -6 && (y < 12 || row < 13)) continue
        const r = 0.5 + 0.5 * sin(a * 133.73)
        const u = 0.18 + 0.57 * r
        const blend = (array, i, stride) => array[stride * a + i] * (1 - u) + array[stride * b + i] * u
        const x = blend(vertices, 0, 3),
          z = blend(vertices, 2, 3)
        const w = blend(kinds, 3, 4)
        const lift = (0.3 + 0.58 * r) * (y > 0 ? 0.59 : 1)
        const tip = point(
          [x - 1.2 - 1.4 * r, blend(vertices, 1, 3) + lift * Math.sign(y), z * 1.03],
          torso,
          1,
          blend(kinds, 2, 4),
          w,
        )
        indices.push(b, a, tip)
      }
    }
  }
  // Beak sections from hinge to tip: seam, half-width and the heights
  // of the rounded upper and shallower lower shells. Duplicate the rims
  // so the inner palate has a sharp edge and separate normals.
  const sections = [
    [11, -0.65, 5, 3.8, 3],
    [16, 0.1, 4.55, 3.35, 2.45],
    [21, 0.92, 3.18, 2.54, 1.76],
    [27, 1.67, 1.55, 1.35, 0.95],
    [12 + billLength, 1.6, 0.06, 0.08, 0.06],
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
    // Keep the eye and catchlight rounded at maximum inspection zoom.
    function oval(part, rx, ry, rz, steps, sides) {
      const rings = Array.from({ length: steps + 1 }, (_, i) => {
        const a = (PI * i) / steps
        return [-rx * cos(a), 0, 0, ry * sin(a), rz * sin(a)]
      })
      loft(rings, part, sides, s)
    }
    oval(eye, 3, 2.65, 1.85, detail ? 9 : 5, detail ? 12 : 6)
    oval(glint, 0.4, 0.34, 0.21, detail ? 4 : 2, detail ? 7 : 4)
  }
  function vane(part, s, n, shade, surface) {
    for (let i = 0; i <= n; i++) {
      const t = sin((PI * 0.5 * i) / n)
      for (let j = -1; j <= 1; j++) {
        const width = j * Math.sqrt(1 - (part === tail ? 0.38 : 0.88) * t ** 8)
        const [p, to] = surface(t, width)
        const idx = point(p, part, shade * (j === 0 ? 1 : 0.85), s, t, to, j)
        if (i && j > -1) quad(idx, idx - 1, idx - 4, idx - 3)
      }
    }
  }
  for (let j = -3; j <= 3; j++)
    vane(tail, j, 4, 0.67 + 0.07 * cos(j * 5), (t, w) => [
      [
        -26 - t * (56 + 0.6 * j * j) + 1.45 * w * w,
        1.4 - t * 2.4 + 0.26 * j * j + 1.37 * (1 - w * w),
        j * (1.5 + 1.5 * t) + 4.37 * w,
      ],
    ])
  for (const s of [-1, 1]) {
    // Scapulars and coverts form a convex mantle curving over the shoulder.
    // Its inner face nests in the thorax while the outer face wraps the primaries.
    loft(
      [
        [-78, 2, s * 6, 0.25, 0.25],
        [-65, 3.7, s * 7.8, 3.4, 1.4],
        [-48, 5.4, s * 10, 6.1, 2.7],
        [-36, 6.8, s * 12.8, 8.2, 4.3],
        [-24, 7.3, s * 15, 10.1, 5.3],
        [-12, 7.2, s * 17, 11.1, 5.8],
        [0, 6.1, s * 18, 11.5, 5.6],
        [8, 5.6, s * 17.1, 9.2, 5.1],
        [13, 5.1, s * 15.3, 6.5, 4],
        [16, 5.2, s * 13, 2.2, 1.9],
      ],
      mantle,
      detail ? 16 : 8,
      s,
    )
    // Long, stepped primary tips close along the sides of the tail. Each
    // vane hugs the narrowing folded wing before clearing its trailing edge.
    const foldedCount = detail ? 9 : 6
    for (let i = 0; i < foldedCount; i++) {
      const f = i / (foldedCount - 1)
      vane(covert, s, detail ? 6 : 4, 0.84 + 0.09 * cos(i * 3), (t, w) => {
        const x = 5 - (83 - 36 * f) * t
        const a = (f - 0.5) * 1.64 + w * (1.4 / (foldedCount - 1))
        const r = Math.max(0.02, 1 - ((x + 9) / 70) ** 2)
        const y = 2 + 4.5 * r + a * (0.4 + 9.2 * r) * (1 - 0.28 * (1 - t) ** 3)
        const z =
          6.2 +
          16.4 * (1 - t * (1 - 0.38 * f)) +
          3.55 * sin(t * PI) -
          a * a * (0.48 + 2.5 * r) -
          0.27 * w * w
        return [[x, y, s * z]]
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
            a = 11 - 9 * f - t * (21 + 31 * f)
            b = 34 + 7 * f + t * (78 - 39 * f * f + 4 * sin(f * PI))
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
  g.setAttribute('widthAcross', new THREE.Float32BufferAttribute(widths, 1))
  g.setAttribute('extended', new THREE.Float32BufferAttribute(expanded, 3))
  g.setAttribute('joint', new THREE.Float32BufferAttribute(kinds, 4))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

const vertexShader = `
uniform float clock, wind;
attribute vec3 extended;
attribute float gape,widthAcross;
varying float vaneWidth;
varying vec3 shaft;
attribute vec4 joint,look,flight,pose,detail;
varying vec3 localP,worldP,worldN;
varying vec4 plumage;
varying vec2 grain;
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
#ifdef PLUME
${ruffleGLSL}
#endif
void main(){
  float id=joint.x, side=joint.z, t=joint.w;
  float spread=flight.x, beat=flight.y, tuck=flight.z, power=flight.w;
  vec3 p=position,n=normal;
  localP=p;
  vec3 axis=vec3(1.,0.,0.);
  if(id<=4.){
    vec3 centre=vec3(${skull.x}.+${skull.dx}.*tuck,${skull.y}.-${skull.dy}.*tuck,0.);
    vec3 rest=p;
    // Contour feathers (1) ride on the skin (0) through every pose.
    float skin=id<=1.?t:1.;
    if(id<=1.){
      rest.yz*=1.+look.w*.024+.48*(detail.w-.98)*smoothstep(1.,19.,-p.y);
      p-=vec3(${skull.x}.,${skull.y}.,0.);
      p.y-=gape*1.7*smoothstep(0.,14.,p.x)*smoothstep(0.,8.,-p.y);
    }else if(id==2.){
      // The tongue rests inside the lower shell until the bill parts.
      if(t==3.){
        p.y-=joint.y*(1.-smoothstep(.0,.18,gape))*.91;
        p=mix(vec3(15.,0.,0.),p,smoothstep(.01,.09,gape));
      }
      mat2 jaw=turn(gape*(.5*side-.38));
      p.xy=jaw*(p.xy-vec2(12.,0.))+vec2(12.,0.);
      n.xy=jaw*n.xy;
    }else{
      if(id==4.)p+=vec3(.66,.91,side*1.72);
      p.y*=1.-look.z*.98;
      p+=vec3(5.4,1.65,side*11.95);
    }
    p.xy=turn(look.y)*p.xy;
    p.xz=turn(-look.x)*p.xz;
    p.xy=turn(-pose.x)*p.xy;
    n.xy=turn(look.y*skin)*n.xy;
    n.xz=turn(-look.x*skin)*n.xz;
    n.xy=turn(-pose.x*skin)*n.xy;
    axis.xy=turn(look.y*skin)*axis.xy;
    axis.xz=turn(-look.x*skin)*axis.xz;
    axis.xy=turn(-pose.x*skin)*axis.xy;
    p=mix(rest,centre+p,skin);
    // As the bird sits up the throat feathers bridge the angle between
    // the breast and the lower jaw. Leave the bill and the crown rigid.
    if(id<=1.){
      float throat=smoothstep(12.,35.,localP.x)*(1.-smoothstep(35.,51.,localP.x))
        *smoothstep(0.,12.,5.-localP.y);
      float chin=throat*(1.-tuck);
      p.xy+=turn(-pose.x)*vec2(3.35+5.15*pose.x,-2.6)*chin;
    }
    #ifdef PLUME
    ruffle(p,n,axis,tuck);
    #endif
  }else if(id==5.){
    p.z+=detail.x*t*side*3.7;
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
    // Draw the folded cover into the shoulder as the flight feathers take over.
    p=mix(p,vec3(1.,4.,side*10.),smoothstep(.0,.64,spread));
  }
  shaft=normalize(mat3(instanceMatrix)*axis);
  vec4 v=instanceMatrix*vec4(p,1.);
  // Feather roots stay attached. Air pressure bends the exposed tips and
  // the wave travels from the windward side to the sheltered side.
  if(id==5.||id==9.||id==6.||id==10.){
    float tail=float(id==5.);
    float along=id==6.?t:clamp((12.-position.x)/82.,0.,1.);
    if(id>=9.)along*=1.-spread;
    float angleOfAttack=shaft.x*wind;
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
  grain=vec2(t,side);
  vaneWidth=widthAcross;
  gl_Position=projectionMatrix*modelViewMatrix*v;
}`
const fragmentShader = `
uniform sampler2D atlas;
varying vec3 localP,worldP,worldN;
varying vec4 plumage;
varying vec2 grain;
${plumageGLSL}
uniform float glow;
#ifdef PLUME
uniform float groomed;
${vaneGLSL}
#endif
vec3 sampleAt(vec2 pixel){
  return texture2D(atlas,pixel/vec2(1448.,1086.)).rgb;
}
void main(){
  #ifdef PLUME
  // Dissolve the feathers in as the camera closes. Alpha already holds depth.
  // Discard last. The texture reads below need whole blocks of pixels.
  vec4 vane=vaneField(vaneWidth);
  bool isGap=vane.w<0.||groomed<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  #endif
  float id=floor(plumage.x+.5), male=step(.5,plumage.z);
  vec3 n=normalize(worldN);
  vec3 viewDir=normalize(vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z));
  if(id>=5.&&id<9.)n=normalize(cross(dFdx(worldP),dFdy(worldP)));
  if(dot(n,viewDir)<0.)n=-n;
  float light=.83+.30*dot(n,skyLight);
  float rim=pow(1.-clamp(dot(n,viewDir),0.,1.),3.)*smoothstep(-.45,.8,n.y);
  vec3 rgb;
  float blue=0.;
  if(id<=1.){
    vec2 uv=vec2(541.-localP.z*2.64,927.-localP.x*2.37+localP.y*.48);
    vec3 face=localP-vec3(${skull.x}.,${skull.y}.,0.);
    vec2 headUV=vec2(131.-face.x*1.3+.71*abs(face.z),812.-face.y*1.39);
    uv.y-=male*727.;
    headUV.y-=male*697.;
    if(male>.5)uv.x+=11.;
    else uv=vec2(541.-localP.z*3.12,918.-localP.x*2.15+localP.y*.44);
    rgb=sampleAt(uv);
    rgb=mix(rgb,sampleAt(vec2(144.-localP.x*1.09,136.+(1.-male)*694.+localP.z*1.67)),.6*smoothstep(5.,24.,localP.y));
    rgb=mix(rgb,sampleAt(headUV),grain.x);
    // Fade the vent into the tail before the body UV reaches the feet.
    rgb=mix(rgb,mix(vec3(.29,.24,.21),vec3(.036,.061,.19),male),1.-smoothstep(-34.,-14.,localP.x));
    // A dark, narrow line of feathers runs from each eye to the bill.
    float lore=(1.-smoothstep(0.25,2.7,abs(face.y-1.6+.09*(face.x-5.))))*smoothstep(-1.,7.,face.x);
    rgb=mix(rgb,vec3(.026,.03,.061),lore*(.38+.52*male)*smoothstep(2.,9.,abs(face.z)));
    blue=male*(1.-lore);
    rim*=1.-lore;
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
    float radius=length(localP.xy*vec2(.91,1.));
    vec3 iris=vec3(.13,.081,.045)*smoothstep(1.55,2.36,radius);
    vec3 sky=vec3(.054,.074,.115)*smoothstep(.1,1.6,localP.y);
    rgb=id==4.?vec3(.99+.68*glow):vec3(.024,.021,.03)+iris+sky;
    rim*=.32;
  }else if(id>=9.){
    float u=clamp((16.-localP.x)/94.,0.,1.);
    vec2 uv=vec2(141.+u*154.-localP.y*.44,512.+92.*u-localP.y*1.84);
    uv+=vec2(714.-u*12.,0.)*(1.-male);
    rgb=sampleAt(uv);
    if(male<.5)rgb=min(rgb,vec3(.43,.40,.39));
    // Blend the leading shoulder feathers into the body plumage.
    float shoulder=smoothstep(1.,14.,localP.x+.85*sin(localP.y*2.));
    vec2 scapula=vec2(541.-sign(localP.z)*44.+11.*male,927.-male*727.-localP.x*2.37+localP.y*.48);
    rgb=mix(rgb,sampleAt(scapula),.68*shoulder);
    vec3 flightColour=mix(vec3(.177,.145,.137),vec3(.055,.066,.115),male);
    float primaries=smoothstep(.15,.48,u+.01*(6.-localP.y));
    rgb=mix(rgb,flightColour,primaries*.74);

    float vane=cos(localP.y*2.12-localP.x*.21);
    blue=male*(1.-primaries);
    if(id==10.)rgb*=.82+.32*plumage.y;
    if(male<.5){
      float bar=localP.x+1.1*vane;
      vec2 mark=vec2((bar+22.)*.25,(localP.y-4.-.26*(bar+22.))*.42);
      vec2 mark2=vec2((bar+32.)*.21,(localP.y-8.-.2*(bar+32.))*.58);
      rgb=mix(rgb,vec3(.87,.84,.81),.81*(1.-smoothstep(.47,1.1,min(length(mark),length(mark2)))));
    }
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
  if(id<=1.||id>=9.){
    #ifdef PLUME
    vec3 field=vane.rgb;
    rim*=.3;
    #else
    vec3 field=contours(id,localP,grain.y,plumage.w);
    #endif
    float coverage=id<=1.?1.:1.-smoothstep(16.,45.,-localP.x);
    float shade=max(-.74,(field.g-.60)*(id<=1.?1.78:1.94));
    rgb*=1.+shade*coverage;
    if(male<.5&&id<=1.){
      float breast=1.-smoothstep(-8.,8.,localP.y);
      rgb=mix(rgb,vec3(.86,.80,.71),field.b*breast*.81);
    }
    rgb+=blue*structuralBlue(n,viewDir,field,glow);
  }
  if(id==5.||id==6.||id==10.){
    float relief=vaneDetail(grain.x,vaneWidth);
    rgb*=relief;
    // A soft glint along the raised shaft of each dark primary.
    float glint=max(0.,relief-1.)*max(0.,dot(n,skyLight));
    rgb+=vec3(.07,.083,.105)*glint*(1.+1.6*glow);
  }
  rgb*=light*plumage.w;
  // Spend the headroom on the plumage and leave the sky at paper white. A
  // brighter sky would only make the eye adapt and dull the blue. Lit vanes
  // open up while the gaps between them deepen. Most of the gain goes to the
  // blue channel, or the brightest feathers would drift from cobalt to cyan.
  vec3 vivid=mix(vec3(.80),vec3(1.06,1.09,1.46),smoothstep(.16,.95,rgb.b));
  rgb*=mix(vec3(1.),vivid,blue*glow);
  rgb+=vec3(.19,.215,.26)*rim*(1.+.8*glow);
  #ifdef PLUME
  if(isGap)discard;
  #endif
  gl_FragColor=vec4(rgb,gl_FragCoord.z);
}`

const perBird = { look: 4, flight: 4, pose: 4, detail: 4, gape: 1 }

function instanced(geometry, material, capacity) {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const attributes = Object.entries(perBird).map(([name, size]) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(size * capacity), size)
    geometry.setAttribute(name, a.setUsage(THREE.DynamicDrawUsage))
    return a
  })
  return { mesh, attributes }
}

export function birds(atlas, small, clock, wind, feathers, glow = { value: 0 }) {
  const uniforms = { clock, wind, glow, atlas: { value: atlas }, feathers: { value: feathers } }
  const shaders = { side: THREE.DoubleSide, vertexShader, fragmentShader }
  const material = new THREE.ShaderMaterial({ ...shaders, uniforms })
  const model = new THREE.Object3D()
  const group = new THREE.Group()
  const batches = [false, true].map((fine) => {
    const list = flock.filter((b) => b.depth <= (small ? 0 : 1) === fine)
    const batch = instanced(anatomy(fine), material, list.length)
    group.add(batch.mesh)
    return { ...batch, list }
  })
  // Individual contour feathers cost too much for the whole flock and would
  // be smaller than a pixel. Only the birds under inspection wear them.
  const groomed = { value: 0 }
  const plumes = instanced(
    contourFeathers(!small),
    new THREE.ShaderMaterial({ ...shaders, uniforms: { ...uniforms, groomed }, defines: { PLUME: 1 } }),
    flock.length,
  )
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
  // Run after the camera moves so that the right birds are dressed even on
  // the single frame drawn while paused.
  function groom(camera) {
    groomed.value = THREE.MathUtils.smoothstep(camera.zoom, 1.5, 2.6)
    let count = 0
    if (groomed.value > 0) {
      camera.updateMatrixWorld()
      for (const { mesh, list, attributes } of batches)
        list.forEach((b, i) => {
          if (!isInspected(b, camera)) return
          mesh.getMatrixAt(i, model.matrix)
          plumes.mesh.setMatrixAt(count, model.matrix)
          attributes.forEach((from, k) => plumes.attributes[k].copyAt(count, from, i))
          count++
        })
      plumes.mesh.instanceMatrix.needsUpdate = true
      for (const a of plumes.attributes) a.needsUpdate = true
    }
    // An empty batch still compiles its shader at load, not on the first zoom.
    plumes.mesh.count = count
  }
  return { group, plumes: plumes.mesh, update, groom }
}

// In frame, and close enough to the focal plane for the lens to resolve a vane.
const inView = new THREE.Vector3()
const bodyRadius = 62
const focalLength = 1000
// The lens blurs the background sooner than the foreground.
const farthest = 240
const nearest = 640
function isInspected(b, camera) {
  inView.copy(b.motion.position).applyMatrix4(camera.matrixWorldInverse)
  const margin = bodyRadius * b.scale
  const depth = inView.z + focalLength
  return (
    Math.abs(inView.x) < W / 2 / camera.zoom + margin &&
    Math.abs(inView.y) < H / 2 / camera.zoom + margin &&
    depth > -farthest &&
    depth < nearest
  )
}
