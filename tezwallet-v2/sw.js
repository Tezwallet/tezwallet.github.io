const cacheName='tw-device-01'
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(u.origin!==location.origin||!['/','/tezwallet-v2/','/tezwallet-v2/app.webmanifest','/tezwallet-v2/icon192.png','/tezwallet-v2/icon512.png'].includes(u.pathname)||e.request.method!=='GET')return
 e.respondWith((async()=>{
  const cache=await caches.open(cacheName)
  try{
   const res=await fetch(e.request,{cache:'no-cache'})
   if(res.ok&&!res.redirected)await cache.put(u.pathname,res.clone()).catch(()=>{})
   return res
  }catch{return await cache.match(u.pathname)||new Response('Internetga qayta ulaning.',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}})}
 })())
})
