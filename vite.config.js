import { defineConfig } from 'vite'

export default defineConfig({
  // GitHub Pages 项目页路径；本地预览不受影响
  base: '/wooden-house-survival/',
  build: {
    outDir: 'dist3d',
    emptyOutDir: false
  }
})
