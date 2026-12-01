/* 简历分身 Service Worker
 * 策略：应用外壳预缓存 + 其余同源资源 cache-first（资源名带 hash，可安全长期缓存）。
 * 所有请求都限定同源；跨域请求一律放行、不缓存。
 */
const CACHE = 'resume-variants-v2'
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png']

/**
 * 预缓存：除了固定的外壳，还要把 index.html 里引用的、带 hash 的 JS/CSS 一起缓存，
 * 否则首次访问后断网仍然打不开（那些资源是在 SW 接管之前加载的）。
 */
async function precache() {
  const cache = await caches.open(CACHE)
  await cache.addAll(SHELL).catch(() => {})
  try {
    const res = await fetch('./index.html', { cache: 'reload' })
    const html = await res.text()
    const urls = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
      .map((m) => m[1])
      .filter((u) => u && !u.startsWith('#') && !u.startsWith('data:') && !u.startsWith('http'))
      .map((u) => new URL(u, self.registration.scope).href)
    const unique = [...new Set(urls)].filter((u) => new URL(u).origin === self.location.origin)
    await Promise.all(unique.map((u) => cache.add(u).catch(() => {})))
  } catch {
    /* 离线安装时忽略 */
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // 导航请求：网络优先，失败回退到缓存的外壳
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => {})
          return res
        })
        .catch(() => caches.match('./index.html').then((hit) => hit || Response.error())),
    )
    return
  }

  event.respondWith(
    caches.match(request).then(
      (hit) =>
        hit ||
        fetch(request).then((res) => {
          if (res.ok && res.type === 'basic') {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {})
          }
          return res
        }),
    ),
  )
})
