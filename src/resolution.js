// Use the device's pixels when the GPU can keep up. Step down after
// sustained slow frames and require a longer stable stretch to recover.
export function mobileResolution() {
  let ceiling = 3
  let elapsed = 0
  let frames = 0
  let stable = 0
  return {
    get ceiling() {
      return ceiling
    },
    reset() {
      elapsed = frames = stable = 0
    },
    sample(dt) {
      if (dt <= 0 || dt > 0.2) return false
      elapsed += dt
      frames++
      if (elapsed < 1.5) return false
      const fps = frames / elapsed
      const previous = ceiling
      stable = fps > 55 ? stable + 1 : 0
      if (fps < 44) ceiling = Math.max(1.5, ceiling - 0.5)
      else if (stable >= 6) ceiling = Math.min(3, ceiling + 0.5)
      if (previous !== ceiling) stable = 0
      elapsed = frames = 0
      return previous !== ceiling
    },
  }
}

export function bufferWidth(width, dpr, ceiling, mobile) {
  const ratio = Math.min(Math.max(1.35, dpr), mobile ? ceiling : 2)
  return Math.min(mobile ? 2304 : 2560, Math.round(width * ratio))
}
