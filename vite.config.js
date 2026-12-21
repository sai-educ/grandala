import { existsSync } from 'node:fs'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  define: {
    __LOCAL_PHOTO__: JSON.stringify(existsSync('reference/IMG_9615.jpg')),
  },
})
