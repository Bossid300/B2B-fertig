import { createServer as createHttpServer } from 'node:http'
import { once } from 'node:events'
import { test } from 'node:test'
import { strictEqual } from 'node:assert'
import { createServer as createViteServer } from 'vite'
import config from './vite.config.js'

test('only rewrites same-origin local AI and event-save requests in the development proxy', async (t) => {
  const upstream = createHttpServer((req, res) => {
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ origin: req.headers.origin }))
  })
  upstream.listen(0, '127.0.0.1')
  await once(upstream, 'listening')
  t.after(() => new Promise((resolve) => upstream.close(resolve)))

  const target = `http://127.0.0.1:${upstream.address().port}`
  const protectedPattern = '^/api/(?:generateBannerImage|saveEvent)\\.php(?:\\?|$)'
  const vite = await createViteServer({
    configFile: false,
    logLevel: 'silent',
    server: {
      host: '127.0.0.1',
      port: 0,
      strictPort: true,
      hmr: false,
      proxy: {
        [protectedPattern]: { ...config.server.proxy[protectedPattern], target },
        '/api': { target, changeOrigin: true }
      }
    }
  })
  await vite.listen()
  t.after(() => vite.close())

  const localOrigin = `http://127.0.0.1:${vite.httpServer.address().port}`
  async function send(path, origin, fetchSite) {
    const headers = { origin }
    if (fetchSite) headers['sec-fetch-site'] = fetchSite
    const response = await fetch(`${localOrigin}${path}`, { method: 'POST', headers })
    strictEqual(response.status, 200)
    return (await response.json()).origin
  }

  strictEqual(await send('/api/generateBannerImage.php', localOrigin, 'same-origin'), 'https://gigsda.com')
  strictEqual(await send('/api/generateBannerImage.php?test=1', localOrigin, 'same-origin'), 'https://gigsda.com')
  strictEqual(await send('/api/generateBannerImage.php', 'https://example.com', 'cross-site'), 'https://example.com')
  strictEqual(await send('/api/generateBannerImage.php', localOrigin, 'cross-site'), localOrigin)
  strictEqual(await send('/api/generateBannerImage.php', localOrigin), localOrigin)
  strictEqual(await send('/api/saveEvent.php', localOrigin, 'same-origin'), 'https://gigsda.com')
  strictEqual(await send('/api/saveEvent.php?test=1', localOrigin, 'same-origin'), 'https://gigsda.com')
  strictEqual(await send('/api/saveEvent.php', 'https://example.com', 'cross-site'), 'https://example.com')
  strictEqual(await send('/api/saveEvent.php', localOrigin, 'cross-site'), localOrigin)
  strictEqual(await send('/api/saveEvent.php', localOrigin), localOrigin)
  strictEqual(await send('/api/media.php', localOrigin, 'same-origin'), localOrigin)
  strictEqual(await send('/api/saveEvent.php-other', localOrigin, 'same-origin'), localOrigin)
  strictEqual(await send('/api/generateBannerImage.php-other', localOrigin, 'same-origin'), localOrigin)
})
