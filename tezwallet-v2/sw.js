const name='tw-open-3',urls=['./','./old.html','./app.webmanifest','./icon192.png','./icon512.png','./icon180.png'].map(x=>new URL(x,self.location).href)
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(urls))))
self.addEventListener('fetch',e=>{
 if(e.request.method==='GET'&&urls.includes(e.request.url))e.respondWith(fetch(e.request).catch(()=>caches.open(name).then(c=>c.match(e.request))))
})
