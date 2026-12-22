import * as THREE from 'three'
import { W, H, flock } from './roost.js'
import { tree } from './tree.js'
import { flyFlock, launch } from './flight.js'
import { birds } from './birds.js'
import { soundscape } from './sound.js'
import { lens } from './lens.js'
import { mobileResolution, bufferWidth } from './resolution.js'
import { atmosphere } from './weather.js'
import { hdrOutput } from './hdr.js'

const $ = (selector) => document.querySelector(selector)
const canvas = $('canvas'),
  viewer = $('#viewer'),
  status = $('#status')
const hint = $('#hint'),
  labels = $('#labels'),
  reference = $('#reference'),
  print = $('#print')
const pointer = { value: new THREE.Vector2() },
  target = new THREE.Vector2()
const clock = { value: 0 }
const touch = matchMedia('(pointer: coarse)')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const air = atmosphere()
const inspectZoom = 3.6
let magnification = 1
let paused = reducedMotion.matches
let hovering = null,
  dragging = false,
  timer,
  selected = null
let focus = null,
  orbitStart = null,
  changed = true
const aim = new THREE.Vector3(),
  offset = new THREE.Vector3(),
  projected = new THREE.Vector3()
const orbit = new THREE.Vector2(),
  angles = new THREE.Vector2()
const sound = soundscape()
const scene = new THREE.Scene()
const camera = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 1, 2200)
camera.position.z = 1000

function showControls() {
  viewer.classList.remove('quiet')
  clearTimeout(timer)
  if (reference.hidden && labels.hidden && !paused && $('#mixer').hidden && $('#conditions').hidden)
    timer = setTimeout(
      () => {
        viewer.classList.add('quiet')
        hint.textContent = ''
      },
      touch.matches ? 2600 : 3300,
    )
}

function markBirds() {
  for (const el of document.querySelectorAll('.marker')) el.remove()
  if (labels.hidden) {
    selected = null
    return
  }
  const comparing = !reference.hidden
  for (const b of flock) {
    const el = document.createElement('span')
    el.className = 'marker' + (b.uncertain ? ' uncertain' : '')
    el.textContent = b.i + 1
    el.classList.toggle('selected', selected === b.i)
    el.onclick = () => {
      selected = selected === b.i ? null : b.i
      markBirds()
    }
    el.style.left = 100 * (comparing ? b.sx / 1500 : b.cx / W) + '%'
    el.style.top = 100 * (comparing ? b.sy / 1125 : b.cy / H) + '%'
    ;(comparing ? print : labels).append(el)
  }
}

function sync() {
  const comparing = !reference.hidden
  const inspecting = comparing || !labels.hidden
  if (inspecting) focus = null
  changed = true
  $('#focus').setAttribute('aria-pressed', !!focus)
  $('#focus').disabled = inspecting
  $('#focus').title = focus ? 'Return to flock (Z)' : 'Inspect in 3D (Z)'
  $('#pause').classList.toggle('active', paused)
  $('#pause').ariaLabel = paused ? 'Play' : 'Pause'
  $('#pause').title = paused ? 'Play (Space)' : 'Pause (Space)'
  $('#pause').disabled = $('#fly').disabled = inspecting
  $('#count').setAttribute('aria-pressed', !labels.hidden)
  $('#compare').setAttribute('aria-pressed', comparing)
  $('#compare').title = comparing ? 'Return to simulation (C)' : 'Compare photograph (C)'
  $('#compare').ariaLabel = comparing ? 'Return to simulation' : 'View photograph'
  if (inspecting) {
    hint.textContent =
      (comparing ? 'Original photo' : 'Perch map') +
      (labels.hidden ? ' · Tap # to see the count' : ' · Gold marks uncertain birds')
  } else if (focus) {
    hint.textContent = touch.matches
      ? 'Pinch to zoom · Drag to orbit · Tap another bird'
      : 'Scroll to zoom · Drag to orbit · Click another bird · Z to return'
  } else hint.textContent = ''
  markBirds()
  showControls()
}

function closeWeather() {
  $('#conditions').hidden = true
  $('#wind').setAttribute('aria-expanded', 'false')
}

function controls() {
  const portrait = matchMedia('(pointer: coarse) and (orientation: portrait) and (max-width: 640px)')
  const prompt = $('#rotate')
  if (portrait.matches) {
    const dismiss = () => {
      prompt.hidden = true
      portrait.removeEventListener('change', dismiss)
      viewer.removeEventListener('pointerdown', onTouch)
    }
    function onTouch(e) {
      if (!prompt.contains(e.target)) dismiss()
    }
    $('#portrait').onclick = dismiss
    viewer.addEventListener('pointerdown', onTouch)
    portrait.addEventListener('change', dismiss)
  } else prompt.hidden = true

  $('#wind').onclick = () => {
    if ($('#conditions').hidden) {
      sound.close()
      $('#conditions').hidden = false
      $('#wind').setAttribute('aria-expanded', 'true')
    } else closeWeather()
    showControls()
  }
  const adjust = () => {
    air.strength = (Number($('#direction').value) * Number($('#strength').value)) / 100
    $('#speed').textContent = $('#strength').value + '%'
    air.mode = $('#weather').value
    changed = true
  }
  $('#strength').oninput = $('#direction').onchange = $('#weather').onchange = adjust
  adjust()
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('#conditions,#wind') && !$('#conditions').hidden) {
      closeWeather()
      showControls()
    }
  })
  // Touch browsers may grant audio activation only on release.
  viewer.addEventListener('pointerdown', sound.unlock)
  viewer.addEventListener('pointerup', sound.unlock)

  $('#focus').onclick = () => {
    focus = focus ? null : flock[71]
    magnification = 1
    orbit.set(0, 0)
    sync()
  }
  sound.controls(() => {
    if (!$('#mixer').hidden) closeWeather()
    showControls()
  })
  $('#count span').textContent = flock.length
  $('#count').onclick = () => {
    labels.hidden = !labels.hidden
    sync()
  }
  // Keep the phone photo (including the area around the print) local to development.
  if (import.meta.env.DEV && __LOCAL_PHOTO__) {
    $('#compare').hidden = false
    $('#compare').onclick = () => {
      if (!print.querySelector('img').src) print.querySelector('img').src = '/reference/IMG_9615.jpg'
      reference.hidden = !reference.hidden
      sync()
    }
  }
  $('#screen').hidden = !document.fullscreenEnabled
  $('#screen').onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : viewer.requestFullscreen()
  document.addEventListener('fullscreenchange', () => {
    $('#screen').classList.toggle('active', !!document.fullscreenElement)
    $('#screen').ariaLabel = document.fullscreenElement ? 'Exit full screen' : 'Full screen'
  })
  $('#pause').onclick = () => {
    paused = !paused
    sync()
  }
  $('#fly').onclick = () => {
    paused = false
    focus = null
    flyFlock(clock.value)
    sync()
  }
  // Only magnify the inspection camera. The wide composition stays fixed.
  function zoomBy(factor) {
    magnification = THREE.MathUtils.clamp(magnification * factor, 1, 2)
    changed = true
  }
  canvas.addEventListener(
    'wheel',
    (event) => {
      if (!focus || event.ctrlKey || event.metaKey) return
      event.preventDefault()
      const pixels =
        event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1)
      zoomBy(Math.exp(-pixels * 0.0018))
    },
    { passive: false },
  )
  let pinchDistance = 0
  function pinch(event) {
    const [a, b] = event.touches
    if (!focus || event.touches.length !== 2) {
      pinchDistance = 0
      return
    }
    orbitStart = null
    const distance = Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY))
    if (pinchDistance) zoomBy(distance / pinchDistance)
    pinchDistance = distance
  }
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'])
    canvas.addEventListener(type, pinch, { passive: true })
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return
    if (
      (e.target.closest('input,select') && e.code !== 'Escape') ||
      (e.code === 'Space' && e.target.closest('button') && e.target.matches(':focus-visible'))
    )
      return
    if (focus && ['+', '=', '-'].includes(e.key)) {
      zoomBy(e.key === '-' ? 0.8 : 1.25)
      return
    }
    const control = {
      Space: '#pause',
      KeyF: '#fly',
      KeyN: '#count',
      KeyC: '#compare',
      KeyZ: '#focus',
      KeyM: '#sound',
      KeyW: '#wind',
    }[e.code]
    if (control && !$(control).hidden) {
      e.preventDefault()
      sound.unlock()
      $(control).click()
    } else if (e.code === 'Escape') {
      if (!$('#conditions').hidden || !$('#mixer').hidden) {
        closeWeather()
        sound.close()
        showControls()
        return
      }
      reference.hidden = labels.hidden = true
      focus = null
      sound.close()
      sync()
    }
  })
  viewer.addEventListener('pointermove', showControls)
  viewer.addEventListener('focusin', showControls)
  viewer.addEventListener('pointerdown', showControls)
  function point(event) {
    const rect = canvas.getBoundingClientRect()
    const x = ((event.clientX - rect.left) / rect.width) * W
    const y = ((event.clientY - rect.top) / rect.height) * H
    if (focus && orbitStart) {
      const dx = event.clientX - orbitStart.x,
        dy = event.clientY - orbitStart.y
      orbit.x = orbitStart.az - (dx * 5) / rect.width
      orbit.y = THREE.MathUtils.clamp(orbitStart.el + (dy * 2) / rect.height, -0.85, 0.85)
      orbitStart.moved ||= Math.hypot(dx, dy) > 4
      changed = true
      return
    }
    target.set((x / W) * 2 - 1, 1 - (y / H) * 2)
    let best = 1
    hovering = null
    for (const b of flock) {
      if (!b.motion || (!focus && b.motion.airborne)) continue
      projected.copy(b.motion.position).project(camera)
      if (projected.z > 1 || projected.z < -1) continue
      const px = ((projected.x + 1) * W) / 2,
        py = ((1 - projected.y) * H) / 2
      const distance =
        Math.hypot(x - px, y - py) / Math.max(b.size * 0.55 * camera.zoom, (14 * W) / rect.width)
      if (distance < best) {
        best = distance
        hovering = b
      }
    }
    canvas.style.cursor = hovering ? 'pointer' : focus ? 'grab' : 'default'
    if (!focus && dragging && labels.hidden && hovering) {
      if (paused) {
        paused = false
        sync()
      }
      launch(hovering, clock.value)
      hovering = null
    }
  }
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary) return
    canvas.setPointerCapture(e.pointerId)
    dragging = true
    point(e)
    if (focus) orbitStart = { x: e.clientX, y: e.clientY, az: orbit.x, el: orbit.y }
  }
  canvas.onpointerup = (e) => {
    if (!e.isPrimary) return
    if (focus && orbitStart && !orbitStart.moved && hovering) {
      focus = hovering
      changed = true
    }
    orbitStart = null
  }
  canvas.onpointermove = (e) => {
    if (e.isPrimary && !pinchDistance) point(e)
  }
  function cancelDrag() {
    pinchDistance = 0
    dragging = false
    orbitStart = hovering = null
    target.set(0, 0)
  }
  canvas.onpointercancel = canvas.onlostpointercapture = cancelDrag
  window.addEventListener('blur', cancelDrag)
  window.addEventListener('resize', cancelDrag)
  canvas.onpointerleave = () => {
    hovering = null
    target.set(0, 0)
  }
  sync()
  hint.textContent = 'Tap a bird or sweep through the branches'
}

async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false })
  const mobile = touch.matches && matchMedia('(max-width: 1024px), (max-height: 500px)').matches
  const quality = mobileResolution()
  const hdr = hdrOutput(canvas, () => (changed = true))
  let cssWidth = canvas.getBoundingClientRect().width
  let pendingWidth = cssWidth
  let resizeAt = 0
  function resize() {
    const width = bufferWidth(cssWidth, devicePixelRatio, quality.ceiling, mobile)
    if (width === canvas.width) return
    renderer.setSize(width, Math.round((width * 9) / 16), false)
    changed = true
  }
  // CSS fits the scene immediately. Coalesce browser chrome changes so a
  // rotation only reallocates the depth and FXAA buffers once, before a draw.
  new ResizeObserver(([entry]) => {
    pendingWidth = entry.contentRect.width
    resizeAt = performance.now() + (mobile ? 100 : 0)
  }).observe(canvas)
  resize()
  const [plate, image, feathers] = await Promise.all([
    new THREE.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'branches.webp'),
    new THREE.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'poses.webp'),
    new THREE.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'feathers.webp'),
  ])
  feathers.flipY = false
  feathers.wrapS = feathers.wrapT = THREE.RepeatWrapping
  feathers.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
  image.flipY = false
  const small = mobile || matchMedia('(max-width: 900px)').matches
  const canopy = tree(clock, small, air.wind)
  const rig = birds(image, small, clock, air.wind, feathers, hdr.glow)
  const render = lens(renderer, plate, air, small, hdr)
  scene.add(canopy.mesh, rig.group, rig.plumes)
  controls()
  let last = performance.now()
  let frozen = false
  renderer.setAnimationLoop((now) => {
    const dt = (now - last) / 1000
    const step = Math.max(0, Math.min(0.1, dt))
    last = now
    if (!reference.hidden) {
      frozen = false
      return
    }
    const playing = !paused && labels.hidden
    if (pendingWidth > 0 && pendingWidth !== cssWidth && now >= resizeAt) {
      cssWidth = pendingWidth
      quality.reset()
      resize()
    } else if (mobile && playing && !document.hidden && quality.sample(dt)) {
      resize()
    }
    if (!playing && !changed && frozen === canvas.width + ':' + labels.hidden) return
    changed = false
    frozen = playing ? false : canvas.width + ':' + labels.hidden
    if (playing) {
      clock.value += step
      air.advance(clock.value, step)
      pointer.value.lerp(target, 1 - Math.exp(-step * 4))
    }
    for (const b of flock)
      b.interest = THREE.MathUtils.damp(b.interest, hovering === b && playing ? 1 : 0, 12, step)
    const active = rig.update(clock.value, !labels.hidden, air.wet.value.y + 0.72 * air.wet.value.x)
    for (const b of flock) {
      const index = (b.i + 1) * 2
      canopy.weights[index] = 1 - b.motion.tuck
      canopy.weights[index + 1] = b.motion.flex
    }
    const p = pointer.value
    sound.wind(air.wind.value)
    const smooth = playing ? 1 - Math.exp(-step * 7) : 1
    if (focus) {
      aim.lerp(focus.motion.position, smooth)
      angles.lerp(orbit, smooth)
    } else {
      aim.multiplyScalar(1 - smooth)
      const a = labels.hidden ? 0.038 : 0
      angles.x += (p.x * a - angles.x) * smooth
      angles.y += (p.y * a - angles.y) * smooth
    }
    const zoom = focus ? inspectZoom * magnification : 1
    camera.zoom += (zoom - camera.zoom) * smooth
    camera.updateProjectionMatrix()
    const az = angles.x,
      el = angles.y
    offset.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
    camera.position.copy(aim).addScaledVector(offset, 1000)
    camera.lookAt(aim)
    // A subtle lateral push during gusts. No drift in comparison mode.
    if (labels.hidden && !reducedMotion.matches) {
      const push = air.wind.value * (1.45 + 0.75 * Math.sin(clock.value * 1.48))
      camera.translateX(-push / camera.zoom)
    }
    rig.groom(camera)
    const wisps = render(scene, camera, clock.value, playing ? step : 0)
    status.hidden = true
    if (import.meta.env.DEV) {
      canvas.dataset.airborne = active
      canvas.dataset.range = hdr.active ? 'high' : 'standard'
      canvas.dataset.weather = JSON.stringify([air.wind.value, air.wet.value.x, air.wet.value.y, wisps])
      canvas.dataset.stats = JSON.stringify({ ...renderer.info.render, ...renderer.info.memory })
    }
  })
}
start().catch((error) => {
  status.textContent = 'Could not load the scene. Check that WebGL 2 is enabled and reload.'
  console.error(error)
})
