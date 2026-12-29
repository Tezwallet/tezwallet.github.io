import classic from './worker.mjs'
import next from './v2/worker.mjs'

// Use a separate namespace in the existing Access-protected D1 binding.
// Rewrite only the static SQL templates. Bound customer values never pass through here.
const names=/\b(owner_key|member_cards|locked_users|profiles|tickets|prefs|attempts|requests|applied_changes|market_snap|holdings|accounts|messages|messages_uid|by_uid)\b/g
function isolated(db){
 return {prepare(sql){return db.prepare(sql.replace(names,'tw2_$1'))},batch(items){return db.batch(items)}}
}
let initialized
export default {async fetch(req,env,ctx){
 const url=new URL(req.url)
 if(url.pathname==='/v2')return Response.redirect(url.origin+'/v2/',302)
 if(!url.pathname.startsWith('/v2/'))return classic.fetch(req,env,ctx)
 if(!req.headers.get('Cf-Access-Authenticated-User-Email'))return new Response('Cloudflare Access orqali kiring.',{status:403})
 if(!env.DB)return new Response('D1 unavailable',{status:503})
 if(!initialized)initialized=(async()=>{
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS tw2_owner_key(id INTEGER PRIMARY KEY, hash TEXT NOT NULL,salt TEXT NOT NULL)').run()
  if(await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='owner_key'").first())
   await env.DB.prepare('INSERT OR IGNORE INTO tw2_owner_key(id,hash,salt) SELECT id,hash,salt FROM owner_key WHERE id=1').run()
 })().catch(err=>{initialized=null;throw err})
 await initialized
 url.pathname=url.pathname.slice(3)
 return next.fetch(new Request(url.toString(),req),{DB:isolated(env.DB),ADMIN_CODE:env.ADMIN_CODE},ctx)
}}
