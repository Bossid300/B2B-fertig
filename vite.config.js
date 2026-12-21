import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    'global': 'window', // Behebt das Buffer-Problem im Browser
  },
  base: '/',
  server: {
    proxy: {
      '^/api/(?:generateBannerImage|saveEvent)\\.php(?:\\?|$)': {
        target: 'https://gigsda.com',
        changeOrigin: true,
        cookieDomainRewrite: '',
        configure(proxy) {
          proxy.on('proxyReq', (proxyReq, req) => {
            const host = req.headers.host
            if (
              typeof host === 'string' &&
              /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i.test(host) &&
              req.headers.origin === `http://${host}` &&
              req.headers['sec-fetch-site'] === 'same-origin'
            ) {
              proxyReq.setHeader('Origin', 'https://gigsda.com')
            }
          })
        }
      },
      '/api': {
        target: 'https://gigsda.com',
        changeOrigin: true,
        cookieDomainRewrite: ''
      }
    }
  }
})
