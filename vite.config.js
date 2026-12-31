import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({mode}) => {
  const sites = mode === 'sites'
  const env = loadEnv(mode, process.cwd())
  return {
    plugins:[vue(), ...(sites ? [viteSingleFile()] : [])],
    base: sites ? '/' : env.VITE_BASE_PATH || '/',
    build: {outDir: sites ? 'site-html' : 'dist', assetsInlineLimit: sites ? 4000000 : 4096},
    server: {proxy:{'/api':'http://127.0.0.1:8000'}}
  }
})
