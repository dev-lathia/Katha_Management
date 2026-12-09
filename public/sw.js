const CACHE_NAME = 'katharooms-v21'
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/manifest.json?v=21',
  '/logo.png',
  '/icon-192.png?v=21',
  '/icon-512.png?v=21',
  '/icon-maskable-192.png?v=21',
  '/icon-maskable-512.png?v=21',
  '/apple-touch-icon.png?v=21',
  '/favicon.png?v=21',
  '/favicon.ico?v=21',
]

// Install event - cache core shell safely
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // Use allSettled so a single failed request never aborts SW installation
      return Promise.allSettled(
        ASSETS_TO_CACHE.map((url) =>
          cache.add(url).catch((err) => {
            console.warn('[SW] Cache prefetch skipped for:', url, err)
          })
        )
      )
    }).then(() => self.skipWaiting())
  )
})

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key)
          }
        })
      )
    }).then(() => self.clients.claim())
  )
})

// Fetch event - network first, fallback to cache
self.addEventListener('fetch', (event) => {
  // Only intercept GET requests
  if (event.request.method !== 'GET') return

  // Skip non-HTTP schemes (e.g. chrome-extension://)
  if (!event.request.url.startsWith('http')) return

  // Let Firebase Firestore & Auth handle live data directly
  if (
    event.request.url.includes('firestore.googleapis.com') ||
    event.request.url.includes('identitytoolkit.googleapis.com') ||
    event.request.url.includes('/version.json')
  ) {
    return
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Cache valid responses for static assets
        if (response && response.status === 200 && response.type === 'basic') {
          const responseToCache = response.clone()
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache)
          })
        }
        return response
      })
      .catch(async () => {
        const cachedResponse = await caches.match(event.request)
        if (cachedResponse) {
          return cachedResponse
        }
        // Fallback for navigation requests (SPA)
        if (event.request.mode === 'navigate') {
          const fallback = (await caches.match('/index.html')) || (await caches.match('/'))
          if (fallback) return fallback
        }
        return new Response('Network error occurred', {
          status: 408,
          headers: { 'Content-Type': 'text/plain' },
        })
      })
  )
})
