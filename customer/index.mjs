const directPath=path=>/^\/v2\/(admin\/|admin\.webmanifest|sw\.js|icon(180|192|512)\.png|api\/(deviceEnroll|admin|overview|review|adjust|assetQuote|assetGrant|publishNotice|ownerChat|config|ownerChange|profile|ownerLogout))$/.test(path)

const pages=new Set(['','manifest.webmanifest','sw.js','icon180.png','icon192.png','icon512.png'])
const calls=new Set(['register','login','state','logout','chat','trade','market','dex','change','send'].map(name=>'api/'+name))
export default {async fetch(request,env){
 const url=new URL(request.url)
 const direct=url.origin==='https://tezwallet-app.tezwallet-uz.workers.dev'&&directPath(url.pathname)
 const prefix='/v2/app/'
 const post=request.method==='POST'
 if(!post&&['/','/v2/app'].includes(url.pathname))return Response.redirect(url.origin+prefix,302)
 const path=url.pathname.slice(prefix.length)
 if(!direct&&(!url.pathname.startsWith(prefix)||!(post?calls.has(path):['GET','HEAD'].includes(request.method)&&pages.has(path))))return new Response('Topilmadi',{status:404})
 if(post&&request.headers.get('Origin')!==url.origin)return new Response('Ruxsat yo‘q',{status:403})
 const headers=new Headers()
 for(const key of ['origin','content-type','cf-connecting-ip'])if(request.headers.has(key))headers.set(key,request.headers.get(key))
 const ticket=request.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>/^__Host-tw2app=[a-f0-9-]{36}$/.test(x))
 if(direct){
  const cookies=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>/^__Host-tw2(device|owner)=[a-f0-9-]{36}$/.test(x))
  if(cookies.length)headers.set('cookie',cookies.join('; '))
 }else if(ticket)headers.set('cookie',ticket)
 try {
 const response=await env.WALLET.fetch(new Request(url.origin+url.pathname,{method:request.method,headers,body:post?request.body:null,redirect:'manual',duplex:'half'}))
 const out=new Response(response.body,response)
 out.headers.set('Cache-Control','private, no-store')
 out.headers.set('X-Content-Type-Options','nosniff')
 out.headers.set('X-Frame-Options','DENY')
 out.headers.set('Referrer-Policy','no-referrer')
 if(!(direct?/^__Host-tw2(device|owner)=/:/^__Host-tw2app=/).test(out.headers.get('Set-Cookie')||''))out.headers.delete('Set-Cookie')
 return out
 }catch{return Response.json({error:'Ulanish vaqtincha uzildi. Sahifani yangilang.'},{status:503})}
}}
