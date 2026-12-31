self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await caches.delete('tw-open-3')
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 if(e.request.mode==='navigate' && new URL(e.request.url).pathname==='/tezwallet-v2/')e.respondWith(fetch(e.request,{cache:'no-store'}))
})
