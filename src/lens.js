import * as THREE from 'three'
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js'
import { weatherLayer } from './weather.js'
import { PEAK } from './hdr.js'

// Alpha carries linear orthographic depth. The empty background has alpha 0.
// The old branch photo contributes only its out-of-focus colour palette.
export function lens(renderer, sky, air, small, hdr) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    samples: 0,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  })
  const weather = weatherLayer(air, target.texture, small, hdr.glow)
  // Resolve depth blur and transparent weather before evaluating FXAA edges.
  const composite = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const aa = new THREE.ShaderMaterial({
    ...FXAAShader,
    uniforms: { ...THREE.UniformsUtils.clone(FXAAShader.uniforms), peak: { value: 1 } },
    // An HDR frame leaves at a lower scale and is expanded again on the way out.
    fragmentShader:
      FXAAShader.fragmentShader.replace('void main()', 'void smoothEdges()') +
      'uniform float peak;void main(){smoothEdges();gl_FragColor.rgb/=peak;}',
    depthTest: false,
    depthWrite: false,
  })
  aa.uniforms.tDiffuse.value = composite.texture
  const output = new THREE.Scene()
  const plane = new THREE.PlaneGeometry(2, 2)
  output.add(new THREE.Mesh(plane, aa))
  const quad = new THREE.Scene()
  const screen = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  const material = new THREE.ShaderMaterial({
    uniforms: {
      frame: { value: target.texture },
      sky: { value: sky },
      radius: { value: 1 },
      wet: air.wet,
    },
    vertexShader: `varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D frame,sky;
      uniform float radius;
      uniform vec2 wet;
      float blur(float depth){
        if(depth<.005)return 1.;
        float z=depth*2199.+1.-1000.;
        return smoothstep(68.,405.,max(z,-.36*z));
      }
      void main(){
        vec3 bg=textureLod(sky,vUv,6.25).rgb;
        bg=mix(bg,vec3(.85,.89,.92),.25)+vec3(.061,.073,.065);
        vec4 centre=texture2D(frame,vUv);
        float blur0=blur(centre.a);
        vec3 col=centre.a<.005?bg:centre.rgb;
        if(blur0>.003){
          vec3 sum=col;
          float total=1.;
          float phi=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))*6.28; vec2 d=vec2(cos(phi),sin(phi));
          for(int i=0;i<16;i++){
            d=mat2(-.737,.675,-.675,-.737)*d;
            float r=sqrt((float(i)+.5)/16.);
            vec4 tap=texture2D(frame,vUv+d*r*vec2(.0049,.00871)*blur0*radius);
            float w=(1.-.7*r)*smoothstep(.0,max(.01,r*blur0),blur(tap.a));
            sum+=(tap.a<.005?bg:tap.rgb)*w;
            total+=w;
          }
          col=sum/total;
        }
        float cold=wet.y+.62*wet.x;
        col=mix(col,vec3(.73,.81,.9),.10*cold);
        col*=vec3(1.-cold*.055,1.-cold*.016,1.+cold*.035)*(1.-wet.x*.135);
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        gl_FragColor=vec4(col+(grain-.5)*.019,1.);
      }`,
  })
  quad.add(new THREE.Mesh(plane, material))
  renderer.setClearColor(0, 0)
  renderer.info.autoReset = false
  // Keep the lighter 8-bit buffers on SDR screens. Highlights need the headroom.
  function setRange(isHigh) {
    const type = isHigh ? THREE.HalfFloatType : THREE.UnsignedByteType
    aa.uniforms.peak.value = isHigh ? PEAK : 1
    if (target.texture.type === type) return
    for (const t of [target, composite]) {
      t.dispose()
      t.texture.type = type
    }
  }
  return (scene, camera, t, dt) => {
    renderer.info.reset()
    setRange(hdr.active)
    target.setSize(renderer.domElement.width, renderer.domElement.height)
    material.uniforms.radius.value = Math.sqrt(camera.zoom)
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    composite.setSize(target.width, target.height)
    aa.uniforms.resolution.value.set(1 / target.width, 1 / target.height)
    renderer.setRenderTarget(composite)
    renderer.render(quad, screen)
    const wisps = weather.update(t, dt, camera)
    renderer.autoClear = false
    renderer.render(weather.scene, camera)
    renderer.autoClear = true
    renderer.setRenderTarget(null)
    renderer.render(output, screen)
    hdr.present()
    return wisps
  }
}
