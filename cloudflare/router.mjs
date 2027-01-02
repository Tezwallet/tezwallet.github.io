import classic from './worker.mjs'
import next from './v2/worker.mjs'

// Use a separate namespace in the existing Access-protected D1 binding.
// Rewrite only the static SQL templates. Bound customer values never pass through here.
const names=/\b(login_activity|owner_key|member_cards|locked_users|profiles|tickets|prefs|attempts|requests|applied_changes|market_snap|tw2_mt|tw2_asset_grants|tw2_portfolio|tw2_activity|holdings|accounts|messages|messages_uid|by_uid)\b/g
// One-time fresh V2 account set. Keep the previous tables offline and preserve
// owner credentials, settings, notices, rate limits and cached market data.
const accountTables=new Set(['login_activity','member_cards','locked_users','profiles','tickets','requests','applied_changes','tw2_mt','tw2_asset_grants','tw2_portfolio','tw2_activity','holdings','accounts','messages','messages_uid','by_uid'])
const tableName=name=>(accountTables.has(name)?'tw2_reset_20270102_a_':'tw2_')+name
function isolated(db){
 return {prepare(sql){return db.prepare(sql.replace(names,tableName))},batch(items){return db.batch(items)}}
}
const directPath=path=>/^\/v2\/(admin\/|admin\.webmanifest|sw\.js|icon(180|192|512)\.png|api\/(deviceEnroll|admin|overview|review|adjust|assetQuote|assetGrant|publishNotice|ownerChat|config|ownerChange|profile|ownerLogout))$/.test(path)
let initialized
export default {async fetch(req,env,ctx){
 const url=new URL(req.url)
 if(url.pathname==='/v2')return Response.redirect(url.origin+'/v2/',302)
 if(!url.pathname.startsWith('/v2/'))return classic.fetch(req,env,ctx)
 const clientOnly=url.pathname.startsWith('/v2/app/')
 if(clientOnly){
  const suffix=url.pathname.slice('/v2/app/'.length)
  const allowed=req.method==='POST'?/^api\/(register|login|logout|state|market|dex|trade|chat|send|change)$/:/^(|manifest\.webmanifest|sw\.js|icon(180|192|512)\.png)$/
  if(!allowed.test(suffix))return new Response('Topilmadi',{status:404})
  // Public UI, icons and install assets contain no account data.
  if(req.method==='GET'||req.method==='HEAD'){
   url.pathname='/'+suffix
   return next.fetch(new Request(url.toString(),req),{clientOnly:true},ctx)
  }
 }
 const direct=url.origin==='https://tezwallet-app.tezwallet-uz.workers.dev'&&directPath(url.pathname)
 if(!clientOnly&&!direct&&!req.headers.get('Cf-Access-Authenticated-User-Email'))return new Response('Cloudflare Access orqali kiring.',{status:403})
 if(!env.DB)return new Response('D1 unavailable',{status:503})
 if(!initialized)initialized=(async()=>{
  // Only preserve a previously approved device, never sessions or pending links.
  // The marker prevents a cold start from restoring a revoked device.
  const prior='tw2_reset_20270101_a_tickets'
  const current=tableName('tickets')
  if(current!==prior && await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").bind(prior).first()){
   await env.DB.prepare('CREATE TABLE IF NOT EXISTS tw2_migrations(key TEXT PRIMARY KEY)').run()
   if(!await env.DB.prepare('SELECT key FROM tw2_migrations WHERE key=?').bind(current).first()){
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS '+current+'(id TEXT PRIMARY KEY,name TEXT,expires INTEGER)').run()
    await env.DB.batch([
     env.DB.prepare(`INSERT OR IGNORE INTO ${current}(id,name,expires)
      SELECT id,name,expires FROM ${prior} WHERE name='@device' AND id LIKE 'device:%' AND expires>?
      AND NOT EXISTS(SELECT 1 FROM tw2_migrations WHERE key=?)`).bind(Date.now(),current),
     env.DB.prepare('INSERT OR IGNORE INTO tw2_migrations(key) VALUES(?)').bind(current)
    ])
   }
  }
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS tw2_owner_key(id INTEGER PRIMARY KEY, hash TEXT NOT NULL,salt TEXT NOT NULL)').run()
  if(await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='owner_key'").first())
   await env.DB.prepare('INSERT OR IGNORE INTO tw2_owner_key(id,hash,salt) SELECT id,hash,salt FROM owner_key WHERE id=1').run()
 })().catch(err=>{initialized=null;throw err})
 await initialized
 url.pathname=url.pathname.slice(clientOnly?7:3)
 return next.fetch(new Request(url.toString(),req),{AI:env.AI,reportDB:clientOnly?undefined:env.DB,DB:isolated(env.DB),direct,clientOnly,ADMIN_CODE:clientOnly?undefined:env.ADMIN_CODE},ctx)
}}
