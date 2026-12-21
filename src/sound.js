// Bake a short equal-power overlap into the decoded buffer. Web Audio can
// then wrap sample-accurately, even when the page is in the background.
export function softenLoop(audio) {
  const span = Math.min(4 * audio.sampleRate, Math.floor(audio.length / 4))
  if (span < 2) return 0
  for (let c = 0; c < audio.numberOfChannels; c++) {
    const data = audio.getChannelData(c)
    for (let i = 0; i < span; i++) {
      const phase = ((i / (span - 1)) * Math.PI) / 2
      const end = audio.length - span + i
      data[end] = data[end] * Math.cos(phase) + data[i] * Math.sin(phase)
    }
  }
  return span / audio.sampleRate
}

export function soundscape() {
  const $ = (id) => document.getElementById(id)
  const defaultTitle = 'Himalayan Morning'
  let ctx,
    master,
    forest,
    source,
    enabled = false,
    request = 0
  const gain = (db) => 10 ** (db / 20)
  function bus(parent, db) {
    const node = ctx.createGain()
    node.gain.value = gain(db)
    node.connect(parent)
    return node
  }
  function start() {
    ctx = new AudioContext()
    master = bus(ctx.destination, -100)
    forest = bus(master, -9)
    const noise = ctx.createBuffer(2, ctx.sampleRate * 8, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const data = noise.getChannelData(c)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    function breeze(hz, db, period, speed) {
      const src = ctx.createBufferSource()
      src.buffer = noise
      src.loop = true
      src.playbackRate.value = speed
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = hz
      filter.Q.value = 0.85
      const amp = bus(forest, db)
      const lfo = ctx.createOscillator()
      lfo.frequency.value = 1 / period
      lfo.connect(bus(amp.gain, db - 5))
      lfo.start()
      src.connect(filter).connect(amp)
      src.start()
    }
    breeze(320, -3, 8.3, 0.78)
    breeze(1260, -16, 5.7, 1)
    breeze(5100, -24, 2.9, 0.87)
  }
  async function play(file) {
    const id = ++request
    $('track').textContent = 'Opening audio…'
    try {
      const input = file ?? (await fetch(import.meta.env.BASE_URL + 'himalayan-morning.mp3'))
      if (input.ok === false) throw new Error('Audio unavailable')
      const audio = await ctx.decodeAudioData(await input.arrayBuffer())
      if (id !== request) return
      const next = ctx.createBufferSource()
      next.loopStart = softenLoop(audio)
      next.loopEnd = audio.duration
      next.loop = true
      next.buffer = audio
      const fade = bus(master, -100)
      next.connect(fade)
      fade.gain.linearRampToValueAtTime(gain(file ? -7 : -1), ctx.currentTime + 1.8)
      next.start()
      if (source) {
        source.fade.gain.setTargetAtTime(0, ctx.currentTime, 0.12)
        source.node.stop(ctx.currentTime + 0.85)
      }
      source = { node: next, fade }
      $('track').textContent = file?.name ?? defaultTitle
      $('restore').hidden = !file
    } catch {
      if (id !== request) return
      $('track').textContent = 'Audio unavailable. Try another file.'
      $('restore').hidden = false
    }
  }
  function volume() {
    if (!ctx) return
    const db = -4 - (100 - Number($('volume').value)) * 0.19
    master.gain.setTargetAtTime(
      enabled && !document.hidden && Number($('volume').value) ? gain(db) : 0,
      ctx.currentTime,
      0.09,
    )
  }
  function enable(value) {
    const first = !ctx
    if (first) start()
    enabled = value
    if (enabled) ctx.resume()
    $('enabled').checked = enabled
    $('sound').classList.toggle('active', enabled)
    volume()
    if (first) play()
  }
  function unlock() {
    if (!ctx) enable(true)
    else if (enabled && ctx.state !== 'running') ctx.resume()
  }
  function close() {
    $('mixer').hidden = true
    $('sound').setAttribute('aria-expanded', 'false')
  }
  function controls(show) {
    $('sound').onclick = () => {
      if (!$('mixer').hidden) close()
      else {
        $('mixer').hidden = false
        $('sound').setAttribute('aria-expanded', 'true')
        unlock()
      }
      show()
    }
    $('enabled').onchange = (e) => enable(e.target.checked)
    $('volume').oninput = volume
    $('choose').onclick = () => $('audioFile').click()
    $('audioFile').onchange = (e) => {
      const file = e.target.files[0]
      if (file) {
        enable(true)
        play(file)
      }
      e.target.value = ''
    }
    $('restore').onclick = () => play()
    document.addEventListener('visibilitychange', volume)
    document.addEventListener('pointerdown', (e) => {
      if (!e.target.closest('#sound,#mixer') && !$('mixer').hidden) {
        close()
        show()
      }
    })
  }
  function wind(strength) {
    if (ctx) forest.gain.setTargetAtTime(Math.min(0.55, 0.55 * Math.abs(strength)), ctx.currentTime, 0.5)
  }
  return { controls, close, unlock, wind }
}
