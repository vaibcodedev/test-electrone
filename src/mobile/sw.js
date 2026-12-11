// The app's shell for offline use. The build fills in VERSION and FILES (vite.config.mts). Requests to /api are
// never touched: the encrypted copy is kept by the app itself in IndexedDB.
const VERSION = '__VERSION__'
const FILES = ['__FILES__']
const CACHE = `vault-shell-${VERSION}`

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return
  const key = request.mode === 'navigate' ? '/' : request
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(key)
      if (hit) return hit
      const res = await fetch(request)
      // A rare font subset (not precached, vite.config.mts): kept after its first use, for offline starts.
      if (res.ok && url.pathname.startsWith('/assets/') && url.pathname.endsWith('.woff2'))
        await cache.put(request, res.clone())
      return res
    })
  )
})
