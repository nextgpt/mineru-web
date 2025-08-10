import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'url'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, '/api')
      },
      '/ragflow-api': {
        target: 'http://192.168.30.220',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/ragflow-api/, '/api'),
        configure: (proxy, options) => {
          proxy.on('proxyReq', (proxyReq, req, res) => {
            // 添加认证头
            proxyReq.setHeader('Authorization', 'Bearer ragflow-FmYTZmNmYyMDNmYzExZjA4OGFjZGU3Nm')
          })
        }
      }
    }
  }
})
