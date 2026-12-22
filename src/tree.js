import * as THREE from 'three'
import { W, H, flock, windGLSL } from './roost.js'

// Trunks and lateral shoots in the reference camera frame. An integer
// inserts the actual grip segment of that bird, including its depth.
const limbs = [
  [
    14,
    [850, 1040],
    [666, 920],
    [555, 827],
    [411, 648],
    [345, 537],
    [244, 371],
    [213, 296],
    [115, 126],
    [39, -32],
  ],
  [
    10,
    [966, 1010],
    [977, 868],
    [1018, 730],
    [1060, 614],
    [1105, 432],
    [1153, 317],
    [1176, 73],
    [1162, -60],
  ],
  [7, [1067, 1010], [932, 838], [862, 707], [791, 548], [761, 374], [762, 255], [790, 157], [820, -26]],
  [6, [991, 1040], [984, 827], [990, 643], [978, 398], [959, 164], [954, -51]],
  [6, [1060, 614], [1160, 528], [1250, 446], [1374, 290], [1471, 153], [1589, -58]],
  [5, [411, 648], [267, 609], [167, 477], [144, 334], [119, 249]],
  [5, [666, 920], [609, 676], [596, 548], [593, 363], [604, 308]],
  [5, [932, 838], [790, 775], [609, 676], [498, 628], [405, 587]],
  [4, [977, 868], [1105, 735], [1188, 590], [1250, 446], [1289, 271], [1232, 166]],
  [4, [1471, 153], [1454, 75], [1433, 52]],
  [6, [1480, 1006], [1502, 844], [1518, 696], [1561, 503], [1622, 340], [1647, 166], [1629, -37]],
  [5, [1561, 503], [1477, 364], [1380, 276], [1289, 146], [1240, -22]],
  [4, [345, 537], [226, 291], [110, 150], [19, 91], [-43, 40]],
  [4, [345, 537], [211, 296], [274, 224], [347, 116], [330, -23]],
  [6, [555, 827], [382, 763], [248, 676], [155, 603], [55, 553], [-55, 482]],
  [5, [666, 920], [543, 906], [424, 850], [332, 774], [282, 709]],
  [4, [1105, 735], [1133, 811], [1106, 932], [1076, 998]],
  [4, [1518, 696], [1402, 669], [1360, 603], [1300, 535]],
  [4, [1561, 503], [1642, 552], [1710, 551]],
  [4, [1622, 340], [1506, 306], [1446, 262], [1398, 204]],
  [4, [609, 676], [725, 704], [832, 708], [932, 662], [1060, 614]],
]
const shoots = [
  [[115, 126], 3, [12, 85], [-65, 42]],
  [[115, 126], 2, 1, [-17, 32]],
  [[213, 296], 10, [325, 273], [363, 236]],
  [[244, 371], 13, 15, 16, [-61, 330]],
  [
    [244, 371],
    [311, 379],
    [368, 337],
  ],
  [[244, 371], 14, [172, 459]],
  [[790, 157], 23, [880, 172], [959, 164]],
  [[790, 157], 21, [618, 120], [554, 59]],
  [[1176, 73], 30, [1026, 139], [959, 164]],
  [[1176, 73], 31, [1275, 83]],
  [[1374, 290], 33, [1213, 326], [1153, 317]],
  [[1471, 153], [1490, 229], 34, [1609, 252], [1668, 203]],
  [[1477, 364], 38, [1611, 456], [1710, 442]],
  [
    [1471, 153],
    [1555, 185],
    [1647, 166],
  ],
  [[761, 374], 41, [978, 422], [1050, 419], [1105, 381]],
  [[1153, 317], [1085, 333], 40, [972, 280]],
  [[762, 255], [754, 312], 27, 26, [557, 348]],
  [[167, 477], 49, [56, 501], [34, 472]],
  [[267, 609], [183, 620], 50, [61, 573], [-17, 543]],
  [[609, 676], 60, [457, 662], [404, 605]],
  [[555, 827], 61, [421, 737], [354, 691]],
  [[666, 920], 68, [484, 878]],
  [[791, 548], 72, [596, 548], [535, 508]],
  [
    [791, 548],
    [722, 600],
    [652, 589],
    [596, 548],
  ],
  [[862, 707], 74, [926, 686]],
  [[1060, 614], 77, [945, 670], [889, 703]],
  [[977, 868], 79, [1126, 801], [1223, 806]],
  [[977, 868], [921, 871], 82, 81, [676, 837], [663, 792]],
  [[1106, 932], 85, [1291, 901]],
  [[1518, 696], 92, [1705, 672]],
  [[1502, 844], 103, [1405, 876], [1311, 891], [1250, 882]],
  [[1250, 446], 45, [1186, 471], [1110, 446]],
  [[1502, 844], 102, [1670, 723]],
  [[347, 116], 7, [486, -19]],
  [[274, 224], 9, [400, 167], [454, 85]],
  [[790, 157], 19, [631, 65]],
  [[790, 157], 20, [893, 60], [936, 10]],
  [[791, 548], 73, [739, 543], [724, 512]],
  [[345, 537], 53, [244, 523]],
  [[345, 537], 57, [462, 540], [503, 483]],
  [[411, 648], 55, [301, 583]],
  [[332, 774], 52, [171, 697]],
  [[424, 850], 63, [315, 807]],
  [[424, 850], 64, [545, 796]],
  [[543, 906], 69, [623, 985]],
  [[424, 850], 67, [273, 900], [193, 881]],
  [[666, 920], 83, 84, [947, 907], [977, 868]],
]
// The softer canopy behind the focal plane.
const back = [
  [
    [540, 1060],
    [444, 674],
    [416, 461],
    [383, 224],
    [346, -63],
  ],
  [
    [78, 1021],
    [145, 650],
    [157, 451],
    [113, 139],
    [19, -47],
  ],
  [
    [945, 1034],
    [910, 695],
    [907, 403],
    [863, 167],
    [771, -42],
  ],
  [
    [1581, 1055],
    [1440, 764],
    [1284, 603],
    [1092, 449],
    [841, 262],
    [650, 86],
    [528, -69],
  ],
  [
    [1216, 1030],
    [1287, 681],
    [1374, 478],
    [1536, 200],
    [1690, 42],
  ],
  [
    [463, 1034],
    [533, 694],
    [577, 432],
    [547, 212],
    [443, -20],
  ],
  [
    [1505, 977],
    [1523, 757],
    [1562, 499],
    [1612, 211],
    [1582, -35],
  ],
  [[383, 224], 6, [291, 9]],
  [[416, 461], 11, [254, 270]],
  [[547, 212], 17, 18, 22, [859, 245]],
  [[863, 167], 29, [1121, 98]],
  [[1092, 449], 42, [1263, 370]],
  [[1092, 449], 43, 46, [1212, 545]],
  [[444, 674], 54, [259, 571]],
  [[533, 694], 59, [424, 551]],
  [[1287, 681], 109, [1449, 889]],
  [[113, 139], 4, [-56, 191]],
  [[383, 224], 5, [208, 147]],
  [[383, 224], 8, [551, 88]],
  [[416, 461], 12, [222, 312]],
  [[577, 432], 24, 25, [429, 349]],
  [[863, 167], 28, [1092, 162]],
  [[1612, 211], 32, [1483, 102]],
  [[1562, 499], 35, 37, 36, [1374, 310]],
  [[907, 403], 39, [1031, 334]],
  [[1092, 449], 44, [934, 470]],
  [[1374, 478], 47, [1235, 397]],
  [[157, 451], 48, [-68, 433]],
  [[145, 650], 51, 56, [375, 684]],
  [[533, 694], 58, [411, 515]],
  [[444, 674], 62, [298, 757]],
  [[145, 650], 65, [275, 852]],
  [[78, 1021], 66, [2, 891]],
  [[463, 1034], 70, 71, [616, 924]],
  [[910, 695], 75, 76, [1001, 580]],
  [[910, 695], 78, 80, [1151, 847]],
  [[1374, 478], 89, 91, [1614, 523]],
  [[1284, 603], 93, 94, 95, [1463, 585]],
  [[1440, 764], 96, [1277, 645]],
  [[1440, 764], 97, 98, [1537, 643]],
  [[1523, 757], 101, 100, [1332, 702]],
  [[1523, 757], 104, [1658, 802]],
  [[1287, 681], 106, 107, 108, [1421, 816]],
  [[1216, 1030], 110, [1327, 904]],
  [[1505, 977], 112, [1357, 926]],
  [[1374, 478], 86, 87, 88, [1537, 480]],
  [[1440, 764], 90, 99, [1717, 633]],
  [[1287, 681], 105, [1440, 764]],
  [[1216, 1030], 111, [1374, 897]],
]

const V = THREE.Vector3
const { sin, cos, PI } = Math
export function woodGeometry(small = false) {
  let seed = 99
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const pos = [],
    normal = [],
    indices = [],
    flex = [],
    bark = []
  const contacts = new Map()
  // Route nearby twigs behind a resting bird's breast and crown. Use a
  // continuous field so a bud and the parent branch move together.
  const envelopes = flock.map((b) => {
    const centre = b.home.clone()
    centre.y += b.height * b.scale
    const crown = centre
      .clone()
      .add(new V(31, 8, 0).applyEuler(new THREE.Euler(0, b.yaw, b.pitch, 'YZX')).multiplyScalar(b.scale))
    return { centre, crown, s: b.scale }
  })
  function route(p) {
    let z = p.z
    for (const { centre, crown, s } of envelopes) {
      if (
        Math.abs(centre.x - p.x) > 80 ||
        Math.abs(centre.y - p.y) > 100 ||
        Math.abs(centre.z - p.z) > 110
      )
        continue
      const radial = Math.hypot(p.x - centre.x, p.y - centre.y)
      const top = Math.hypot(p.x - crown.x, p.y - crown.y)
      const falloff = THREE.MathUtils.smoothstep
      const pull = Math.max(1 - falloff(radial / s, 16, 39), 1 - falloff(top / s, 11, 33))
      const behind = Math.min(centre.z - 32 * s, crown.z - 24 * s)
      z = Math.min(z, THREE.MathUtils.lerp(p.z, behind, pull * (1 - falloff(p.z - centre.z, 32, 84))))
    }
    return z
  }
  function tube(points, sides, type = 0) {
    let up = new V(0, 0, 1),
      length = 0
    points.forEach(({ p, r, anchor }, i) => {
      let support = anchor,
        influence = anchor ? 1 : 0
      if (!anchor) {
        for (const ring of points) {
          if (!ring.anchor) continue
          const force = 1 - THREE.MathUtils.smoothstep(p.distanceTo(ring.p), 0, 42)
          if (force > influence) {
            influence = force
            support = ring.anchor
          }
        }
      }
      const offset = anchor ? 0 : route(p) - p.z
      const tangent = points[Math.min(i + 1, points.length - 1)].p
        .clone()
        .sub(points[Math.max(i - 1, 0)].p)
        .normalize()
      if (anchor) tangent.set(Math.sign(tangent.x) || 1, 0, 0)
      if (Math.abs(tangent.dot(up)) > 0.99) up.set(0, 1, 0)
      const right = new V().crossVectors(tangent, up).normalize()
      up.crossVectors(right, tangent).normalize()
      if (i) length += p.distanceTo(points[i - 1].p)
      for (let j = 0; j < sides; j++) {
        const a = (2 * PI * j) / sides
        const n = up.clone().multiplyScalar(cos(a)).addScaledVector(right, sin(a))
        const v = p.clone().addScaledVector(n, r * (anchor ? 1 : 0.94 + random() * 0.12))
        v.z += offset
        const id = pos.length / 3
        pos.push(...v.toArray())
        normal.push(...n.toArray())
        flex.push(support ? support.i + 1 : 0, influence)
        bark.push(length, r, type, anchor ? anchor.i + 1 : 0)
        const prev = j ? id - 1 : id + sides - 1
        if (i) indices.push(id, prev, prev - sides, id, prev - sides, id - sides)
      }
    })
  }
  function bud(p, d, r) {
    const q = p.clone().addScaledVector(d, r * 1.8)
    tube(
      [
        { p, r: r * 0.59 },
        { p: q, r },
        { p: p.clone().addScaledVector(d, r * 4.6), r: 0.09 },
      ],
      5,
      1,
    )
  }
  function sprout(p, dir, scale) {
    const a = new V(dir * (0.25 + random() * 0.6), 0.5 + random(), random() - 0.5).normalize()
    const q = p.clone().addScaledVector(a, scale)
    tube(
      [
        { p, r: 1.55 },
        { p: q, r: 0.87 },
      ],
      5,
    )
    bud(q, a, 1.18 + random() * 0.85)
    if (scale > 17) bud(p.clone().lerp(q, 0.64), new V(-dir * 0.6, 1, 0.1), 1.36)
  }
  function grow(data, radius, z, fine) {
    const at = ([x, y]) => new V(x - W / 2, H / 2 - y, z + 18 * sin(0.008 * x + 0.005 * y))
    const path = []
    data.forEach((point, i) => {
      if (typeof point === 'number') {
        const b = flock[point - 1],
          prev = path.at(-1).p
        const dir = Math.sign(b.home.x - prev.x) || 1
        const left = b.home.clone(),
          right = b.home.clone()
        left.x -= dir * 13 * b.scale
        right.x += dir * 13 * b.scale
        contacts.set(b.i, { left, right, r: b.grip })
        for (const p of [left, b.home, right]) path.push({ p, r: b.grip, anchor: b })
      } else path.push({ p: at(point), r: radius * (1 - (0.68 * i) / (data.length - 1)) })
    })
    // End shoots narrow into terminal buds.
    if (radius < 4 && !path.at(-1).anchor) {
      path.at(-1).r = 0.35
      const tip = path.at(-1).p
      bud(tip, tip.clone().sub(path.at(-2).p).normalize(), 1.18)
    }
    const rings = [path[0]]
    for (let j = 1; j < path.length; j++) {
      const a = path[j - 1],
        b = path[j]
      if (!a.anchor || a.anchor !== b.anchor) {
        const len = a.p.distanceTo(b.p)
        const count = Math.ceil(len / (fine ? 9 : 16))
        const sag = (random() - 0.23) * Math.min(28, len * 0.14)
        for (let k = 1; k < count; k++) {
          const t = k / count,
            p = a.p.clone().lerp(b.p, t)
          const r = THREE.MathUtils.lerp(a.r, b.r, t) * (0.89 + 0.19 * random())
          p.y -= sag * sin(PI * t) + (random() - 0.5) * 1.8
          p.x += sin(PI * t) * ((random() - 0.5) * 2 + 3 * sin(j))
          p.z += 4 * sin(PI * t)
          rings.push({ p, r })
          if (fine && random() < 0.3) {
            const dir = random() > 0.5 ? 1 : -1
            if (random() < 0.36) sprout(p, dir, 6 + random() * 23)
            else bud(p, new V(dir * 0.61, 0.87, 0.25), 0.79 + random() * 0.91)
          }
        }
      }
      rings.push(b)
    }
    // Soften long joints while leaving the toe spans exactly cylindrical.
    for (let k = 0; k < 2; k++) {
      const original = rings.map((r) => r.p.clone())
      for (let i = 1; i < rings.length - 1; i++) {
        if (!rings[i].anchor) rings[i].p.lerp(original[i - 1].lerp(original[i + 1], 0.5), 0.46)
      }
    }
    tube(rings, fine ? (small ? 5 : 9) : 5)
  }
  for (const [r, ...points] of limbs) grow(points, r, -49, true)
  for (const points of shoots) grow(points, 3.35, -49, true)
  for (const [i, points] of back.entries()) grow(points, i < 7 ? 9 : 3.7, -298, false)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  g.setAttribute('bark', new THREE.Float32BufferAttribute(bark, 4))
  g.setAttribute('flex', new THREE.Float32BufferAttribute(flex, 2))
  g.setIndex(indices)
  return { g, contacts }
}

export function tree(clock, small, wind) {
  const { g } = woodGeometry(small)
  const weights = new Float32Array((flock.length + 1) * 2)
  const material = new THREE.ShaderMaterial({
    uniforms: { clock, wind, load: { value: weights } },
    side: THREE.DoubleSide,
    vertexShader: `
      ${windGLSL}
      uniform float clock;
      uniform vec2 load[${weights.length / 2}];
      attribute vec2 flex;
      attribute vec4 bark;
      varying vec3 vN,vP;
      varying vec4 wood;
      void main(){
        vP=position;
        vN=normal;
        wood=vec4(bark.xyz,load[int(bark.w)].x);
        vec3 point=sway(position,clock);
        point.y+=load[int(flex.x)].y*flex.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
      }`,
    fragmentShader: `
      varying vec3 vN,vP;
      varying vec4 wood;
      float hash(vec3 p){
        p=fract(p*.1031);
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float mottling(vec3 p){
        vec3 cell=floor(p),f=smoothstep(vec3(0.),vec3(1.),fract(p));
        vec3 x=vec3(1.,0.,0.),y=x.yxz,z=x.yzx;
        return mix(mix(mix(hash(cell),hash(cell+x),f.x),mix(hash(cell+y),hash(cell+x+y),f.x),f.y),
                   mix(mix(hash(cell+z),hash(cell+x+z),f.x),mix(hash(cell+y+z),hash(cell+x+y+z),f.x),f.y),f.z);
      }
      void main(){
        vec3 n=normalize(vN);
        float sky=smoothstep(-.55,.87,dot(n,normalize(vec3(-.68,.92,.18))));
        float pores=mottling(vP*1.35);
        float spot=mottling(vP*.36);
        float flake=smoothstep(.6,.9,spot+.25*pores)*.28;
        float grain=hash(floor(vP*1.85))-.5;
        float line=smoothstep(.75,1.,sin(wood.x*1.8+3.*pores+n.z))*smoothstep(.25,.65,spot);
        vec3 bark=mix(vec3(.18,.117,.079),vec3(.47,.396,.34),clamp(wood.y*.075+.26*spot,0.,1.));
        bark=mix(bark,vec3(.37,.18,.073),wood.z);
        vec3 c=mix(bark*.48,vec3(.93,.89,.83),pow(sky,1.5)*.88);
        c+=flake*(.27+sky*.6)+.145*grain+.18*pores-.165*line-.068;
        c*=1.-wood.w*.46;
        gl_FragColor=vec4(clamp(c,0.,1.),gl_FragCoord.z);
      }`,
  })
  return { mesh: new THREE.Mesh(g, material), weights }
}
