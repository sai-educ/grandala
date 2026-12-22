// WebGL cannot show values above SDR white. WebGPU can, in current Chrome,
// Edge and Safari, so on an HDR screen the finished WebGL frame is copied on
// the GPU to a WebGPU canvas laid over it. The frame is stored divided by PEAK
// because Safari only offers WebGL canvases with 8 bits per channel.

// Brightest encoded value. The sRGB curve continues past 1, so this is close
// to three times the luminance of SDR white.
export const PEAK = 1.65
const MAX_ATTEMPTS = 3
// About ten seconds of animation. After that a lost device is a fresh problem.
export const STABLE_FRAMES = 600

const shader = `
@group(0) @binding(0) var frame: texture_2d<f32>;
@vertex fn cover(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4. - 1., f32(i >> 1u) * 4. - 1., 0., 1.);
}
fn toLinear(c: vec3f) -> vec3f {
  return select(pow((c + .055) / 1.055, vec3f(2.4)), c / 12.92, c <= vec3f(.04045));
}
fn toEncoded(c: vec3f) -> vec3f {
  return select(1.055 * pow(c, vec3f(1. / 2.4)) - .055, c * 12.92, c <= vec3f(.0031308));
}
// Linear sRGB to Display P3, as columns.
const wide = mat3x3f(.8225, .0332, .0171, .1775, .9668, .0724, 0., 0., .9105);
@fragment fn expand(@builtin(position) p: vec4f) -> @location(0) vec4f {
  let c = wide * toLinear(textureLoad(frame, vec2i(p.xy), 0).rgb * ${PEAK});
  // P3 and sRGB share one blue primary, so cobalt gains nothing from the wider
  // gamut by itself. Move strong blues away from grey at the same luminance.
  // This clears stray red and lets azure highlights pass the edge of sRGB.
  let most = max(c.b, 1e-4);
  let purity = smoothstep(.25, .9, (c.b - max(c.r, c.g)) / most);
  let grey = dot(c, vec3f(.2290, .6917, .0793));
  return vec4f(toEncoded(max(c + .24 * purity * (c - grey), vec3f(0.))), 1.);
}`
const format = 'rgba16float'
const colorSpace = 'display-p3'
// GPUTextureUsage flags: COPY_DST, TEXTURE_BINDING and RENDER_ATTACHMENT.
const frameUsage = 0x02 | 0x04 | 0x10

async function connect(gpu, overlay) {
  const adapter = await gpu.requestAdapter()
  if (!adapter) return null
  const device = await adapter.requestDevice()
  const context = overlay.getContext('webgpu')
  context.configure({
    device,
    format,
    colorSpace,
    alphaMode: 'opaque',
    toneMapping: { mode: 'extended' },
  })
  // Browsers that ignore the option would clip the highlights.
  if (context.getConfiguration?.()?.toneMapping?.mode !== 'extended') {
    device.destroy()
    return null
  }
  const module = device.createShaderModule({ code: shader })
  const pipeline = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module, entryPoint: 'cover' },
    fragment: { module, entryPoint: 'expand', targets: [{ format }] },
  })
  return { device, context, pipeline, frame: null, bindings: null, shown: 0 }
}

/**
 * @param {HTMLCanvasElement} canvas the WebGL canvas, which keeps all input
 * @param {() => void} onChange called when the output switches, to redraw a paused scene
 */
export function hdrOutput(canvas, onChange, env = {}) {
  const {
    gpu = globalThis.navigator?.gpu,
    display = matchMedia('(dynamic-range: high)'),
    createCanvas = () => document.createElement('canvas'),
  } = env
  // Shared with the shaders. Highlights only extend when they can be shown.
  const glow = { value: 0 }
  let overlay = null
  let output = null
  let isConnecting = false
  let attempts = 0

  function show(isActive) {
    if (Boolean(glow.value) === isActive) return
    glow.value = Number(isActive)
    if (isActive) canvas.after(overlay)
    else overlay.remove()
    onChange()
  }
  function drop(reason) {
    if (!output) return
    console.warn('HDR output stopped. Continuing in SDR.', reason)
    const { device, shown } = output
    if (shown >= STABLE_FRAMES) attempts = 0
    output = null
    device.destroy()
    show(false)
    sync()
  }
  async function sync() {
    if (!display.matches) return show(false)
    if (output) return show(true)
    if (!gpu || isConnecting || attempts >= MAX_ATTEMPTS) return
    isConnecting = true
    attempts++
    try {
      if (!overlay) {
        overlay = createCanvas()
        overlay.className = 'hdr'
        overlay.setAttribute('aria-hidden', 'true')
      }
      const connected = await connect(gpu, overlay)
      if (!connected) attempts = MAX_ATTEMPTS
      else {
        output = connected
        const { device } = connected
        const stop = (reason) => output?.device === device && drop(reason)
        device.lost.then(({ message }) => stop(message))
        device.addEventListener('uncapturederror', ({ error }) => stop(error.message))
      }
    } catch (error) {
      console.warn('HDR output is unavailable. Continuing in SDR.', error)
    } finally {
      isConnecting = false
    }
    // The window may have moved to another screen in the meantime.
    if (output) show(display.matches)
  }
  function resize() {
    const { device, pipeline, frame } = output
    const size = [canvas.width, canvas.height]
    if (frame && overlay.width === size[0] && overlay.height === size[1]) return
    frame?.destroy()
    overlay.width = size[0]
    overlay.height = size[1]
    output.frame = device.createTexture({ size, format: 'rgba8unorm', usage: frameUsage })
    output.bindings = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: output.frame.createView() }],
    })
  }
  // Call straight after the WebGL draw, before the browser clears its buffer.
  function present() {
    if (!glow.value || !canvas.width || !canvas.height) return
    try {
      resize()
      const { device, context, pipeline, frame, bindings } = output
      device.queue.copyExternalImageToTexture({ source: canvas }, { texture: frame }, [
        canvas.width,
        canvas.height,
      ])
      const encoder = device.createCommandEncoder()
      const pass = encoder.beginRenderPass({
        colorAttachments: [
          { view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store' },
        ],
      })
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, bindings)
      pass.draw(3)
      pass.end()
      device.queue.submit([encoder.finish()])
      output.shown++
    } catch (error) {
      drop(error)
    }
  }
  display.addEventListener('change', sync)
  sync()
  return {
    glow,
    present,
    get active() {
      return glow.value > 0
    },
  }
}
