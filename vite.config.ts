import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

export default defineConfig({
  // Relative base so the built app can be served from any folder or sub-path.
  base: './',
  plugins: [svelte()],
  // The Typst WASM compiler must not be pre-bundled by Vite's dependency optimiser.
  optimizeDeps: { exclude: ['@myriaddreamin/typst.ts', '@myriaddreamin/typst-ts-web-compiler'] },
})
