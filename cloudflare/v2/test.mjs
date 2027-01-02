import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
const source=readFileSync(new URL('./worker.mjs',import.meta.url),'utf8').replace(/^import (\w+) from '(.*html)'/gm,(_,id,file)=>'const '+id+'='+JSON.stringify(readFileSync(new URL(file,import.meta.url),'utf8')))
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
const db=new DatabaseSync(':memory:');
const env={ADMIN_CODE:crypto.randomUUID(),DB:{batch(stmts){return Promise.resolve(stmts.map(s=>s.run()))},prepare(s){const stmt=db.prepare(s);let a=[];return {bind(...v){a=v;return this},first(){return stmt.get(...a)},all(){return {results:stmt.all(...a)}},run(){return {meta:stmt.run(...a)}}}}}}
const ident={'Cf-Access-Authenticated-User-Email':'sample@example.invalid'}
let cookie=''
async function call(op,b={},status=200){
const r=await worker.fetch(new Request('https://localhost/api/'+op,{method:'POST',headers:{...ident,Origin:'https://localhost','Content-Type':'application/json',cookie},body:JSON.stringify(b)}),env)
const j=await r.json();if(r.status!==status)throw Error(op+JSON.stringify(j))
if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
return j
}
import assert from 'node:assert/strict'
async function get(path){return (await worker.fetch(new Request('https://localhost'+path,{headers:{...ident,cookie}}),env)).text()}
const code=env.ADMIN_CODE
const page=async (path,headers={})=>worker.fetch(new Request('https://localhost'+path,{headers}),env)
assert.equal((await page('/admin')).status,403)
assert.equal((await page('/')).status,403)
assert.match(await get('/'),/<h1>TezWallet/)
assert.match(await get('/admin'),/const setup=false/)
await call('admin',{code:crypto.randomUUID()},403)
await call('admin',{code,setup:true},403)
await call('admin',{code});const owner=cookie;cookie=''
const forbidden=await worker.fetch(new Request('https://localhost/api/overview',{method:'POST',headers:{Origin:'https://localhost','Content-Type':'application/json',cookie:owner},body:'{}'}),env)
assert.equal(forbidden.status,403)


await call('register',{name:'sample@example.invalid',password:crypto.randomUUID(),display:'Example'})
const client=cookie
globalThis.fetch=async url=>Response.json(url.includes('gold-api')?{symbol:'XAU',price:4000,updatedAt:new Date().toISOString()}:{result:{XXBTZUSD:{c:['80000'],o:'81000'}}})
const m=await call('market')
const buy={symbol:'XAUUSD',side:'buy',amount:1000000,rev:0,nonce:crypto.randomUUID(),quote:m.id}
const withdraw=()=>({kind:'withdraw',unit:'UZS',amount:'1000000',rev:0,uid:1,nonce:crypto.randomUUID()})
await call('trade',buy,409)
cookie=owner;
await call('adjust',{...withdraw(),kind:'deposit'})
cookie=client
await call('trade',buy)
assert.equal((await call('state')).me.held,1000000)
await call('send',withdraw(),409)
async function review(status='approved'){
 cookie=owner;
 const id=(await call('overview')).items[0].id
 await call('review',{id,uid:1,status})
 await call('review',{id,uid:1,status},409)
 cookie=client
}
await review()
const pos=async()=> (await call('market')).positions[0].available
assert.equal(await pos(),2000000)
const sell=()=>({...buy,side:'sell',units:2000000,nonce:crypto.randomUUID()})
await call('trade',sell())
await call('trade',sell(),409)
assert.equal(await pos(),0)
await review('rejected')
assert.equal(await pos(),2000000)
await call('trade',sell())
await review()
assert.equal(await pos(),0)
assert.equal((await call('state')).me.balance,1000000)
await call('send',withdraw())
assert.equal((await call('state')).me.held,1000000)
await review()
assert.equal((await call('state')).me.balance,0)
const pool='A'.repeat(40), coin='dex:solana:'+pool
const mockFetch=globalThis.fetch
globalThis.fetch=async url=>{
 if(url.includes('dexscreener'))return Response.json({pairs:[{chainId:'base',pairAddress:'0x'+'1'.repeat(40),baseToken:{symbol:'DOG'},priceUsd:'0.1',priceChange:{h24:150}}]})
 if(!url.includes('geckoterminal'))return mockFetch(url)
 if(url.includes('ohlcv'))return Response.json({data:{attributes:{ohlcv_list:[[Math.floor(Date.now()/60000)*60-72*3600,0,0,0,0.25,500]]}}})
 return Response.json({data:[{id:'solana_'+pool,attributes:{name:'MEME / SOL',address:pool,base_token_price_usd:'1',price_change_percentage:{h24:300},reserve_in_usd:'70000',pool_created_at:new Date(Date.now()-96*3600000).toISOString(),volume_usd:{h24:30000}}}]})
}
const dex=await call('dex')
assert.equal(dex.quotes['dex:base:0x'+'1'.repeat(40)].change,150)
assert.equal(dex.quotes[coin].change,300)
assert.equal((await call('market')).quotes[coin],undefined)
const dexOrder={...buy,symbol:coin,quote:dex.id,nonce:crypto.randomUUID()}
assert.equal((await call('trade',dexOrder,409)).error,'Hisob mavjud emas')
cookie=owner
await call('adjust',{...withdraw(),kind:'deposit'})
cookie=client
await call('trade',dexOrder)
assert.equal((await call('state')).me.held,1000000)
await call('trade',{...buy,nonce:crypto.randomUUID()},409)
await review('rejected')
assert.equal((await call('state')).me.held,0)
await call('trade',{...dexOrder,nonce:crypto.randomUUID()})
await review()
const position=async()=> (await call('market')).positions.find(x=>x.symbol===coin)
assert.equal((await position()).available,8000000000)
const sale={...dexOrder,side:'sell',units:8000000000,nonce:crypto.randomUUID()}
await call('trade',{...sale,nonce:crypto.randomUUID(),sellBy:'UZS',amount:1000001},409)
await call('trade',{...sale,nonce:crypto.randomUUID(),sellBy:'UZS',amount:250000})
assert.equal((await position()).available,6000000000)
await review('rejected')
await call('trade',sale)
assert.equal((await position()).available,0)
await review()
assert.equal((await position()).total,0)
assert.equal((await call('state')).me.balance,1000000)
cookie=owner
await call('adjust',withdraw())
cookie=client
console.log('PASS DEX 24h, reserve, reject, approve, sell')

console.log('PASS')
await call('send',{...withdraw(),kind:'payment',rail:'virtual'})
assert.equal((await call('state')).items[0].status,'pending')
await review()
assert.equal((await call('state')).me.balance,1000000)
console.log('CARDLESS PASS')
const config=async(cards,rev,status=200)=>{
cookie=owner;
const {cfg}=await call('overview')
await call('config',{rev,cfg:{...cfg,cards}},status)
cookie=client
}
const startCards=(await call('state')).cfg.cards
assert.equal(startCards[0].length,2)
assert.equal(startCards.length,2)
assert.equal(startCards[0][1],'0000000000010014')
const request={...withdraw(),kind:'deposit',rail:'card',choice:1}
await call('send',request)
await review()
await config([['Uzcard','0000123456789012','Ali']],0)
const state=await call('state')
assert.equal(state.cfg.cards[0].length,2)
assert.equal(state.cfg.cards[0][1],'0000123456789012')
assert.match(state.items[0].method,/VISA/)
await call('send',{...request,choice:0,nonce:crypto.randomUUID()},409)
await call('send',{...withdraw(),rev:1,rail:'card',brand:'HUMO',last4:'1122'})
await review()
assert.match((await call('state')).items[0].method,/1122/)
await config([['Uzcard','1234567890123456']],1,400)
await config([],1)
assert.equal((await call('state')).cfg.cards.length,0)
await call('send',{...withdraw(),rev:2,kind:'deposit',rail:'TRC20'})
await review()
console.log('PASS CARDS')
cookie=owner
const pref=(await call('overview')).cfg
await call('config',{rev:2,cfg:{...pref,trc:false}})
cookie=client
await call('send',{...withdraw(),rev:3,kind:'deposit',rail:'TRC20'},409)
cookie=owner
await call('config',{rev:3,cfg:{...pref,trc:true}})
const sent=(await call('ownerChat',{uid:1,action:'post',text:'salom'})).rows[0]
cookie=client
assert.equal((await call('chat',{action:'read'})).rows[0].body,'salom')
await call('chat',{action:'edit',id:sent.id,text:'fake'},404)
const answer=(await call('chat',{action:'post',text:'hello'})).rows[1]
await call('chat',{action:'edit',id:answer.id,text:'hello!'})
cookie=owner
assert.equal((await call('ownerChat',{action:'read',uid:1})).rows[1].body,'hello!')
await call('ownerChat',{action:'remove',uid:1,id:sent.id})

cookie=''
const password=crypto.randomUUID()
await call('register',{name:'other@example.invalid',password,display:'Other'})
assert.equal((await call('state')).items.length,0)
assert.equal((await call('chat',{action:'read',uid:1})).rows.length,0)
await call('ownerChat',{uid:1,action:'read'},403)
await call('overview',{},403)
await call('review',{id:1,uid:1,status:'approved'},403)
cookie=owner
await call('ownerChat',{action:'clear',uid:1,last:answer.id})
assert.equal((await call('ownerChat',{action:'read',uid:1})).rows.length,0)
console.log('PASS chat isolation, editing, deletion and network toggles')
await call('profile',{uid:2,action:'lock'})
cookie=''
await call('login',{name:'2',password},403)
cookie=owner
await call('profile',{uid:2,action:'unlock'})
const pin=crypto.randomUUID()
await call('ownerChange',{old:code,pin})
cookie=''
await call('admin',{code},403)
await call('admin',{code:pin})
await call('ownerLogout')
cookie=''
await call('login',{name:'2',password})
assert.equal((await call('state')).me.uid,2)
console.log('PASS user isolation, lock, admin code change and ID login')

cookie=''
await call('admin',{code:pin})
const settings=await call('overview')
const longText='sinov matni. '.repeat(250).trim()
const storeNote=(text,status)=>call('config',{rev:settings.rev,cfg:{...settings.cfg,cards:[['HUMO','0000000012345678',text]]}},status)
await storeNote(longText+' ortiqcha',400)
await storeNote(longText,200)
assert.equal((await call('overview')).cfg.cards[0][2],longText)
cookie=client
assert.equal((await call('state')).cfg.cards[0].length,2)
assert.equal((await call('market')).cfg.cards[0].length,2)
assert.equal(JSON.parse(await get('/manifest.webmanifest')).start_url,'/v2/')
assert.match(await get('/sw.js'),/v2/)
console.log('PASS 500 words, admin-only, manifest and service worker')
cookie=''
assert.doesNotMatch(await get('/admin/'),/adminSnapshot/)
await call('admin',{code:pin})
const dashboard=await get('/admin/')
assert.deepEqual(JSON.parse(dashboard.match(/id="adminSnapshot">([^<]+)</)[1]),await call('overview'))
for(const script of dashboard.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(script[1])
await call('ownerLogout')
assert.doesNotMatch(await get('/admin/'),/adminSnapshot/)
console.log('PASS signed-in initial admin data, logout and panel syntax')
const panelCode=dashboard.slice(dashboard.indexOf('async function api(action'),dashboard.indexOf('const pinField'))
let attempts=0
const retry=new Function('fetch','setTimeout',panelCode+';return api')(async()=>{
 if(++attempts===1)throw TypeError('Failed to fetch')
 return Response.json({ok:true})
},fn=>fn())
assert.equal((await retry('overview')).ok,true)
assert.equal(attempts,2)
attempts=0
await assert.rejects(retry('review'),/Natija olinmadi/)
assert.equal(attempts,1)
console.log('PASS network interruption, no repeat for mutations')
assert.equal(JSON.parse(await get('/admin.webmanifest')).start_url,'/v2/admin/')
const routerSource=readFileSync(new URL('../router.mjs',import.meta.url),'utf8').replace(/^import .*$/gm,'').replace('export default','return')
const router=new Function('next','classic',routerSource)((await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64')+'#router')).default,{fetch(){throw Error('wrong route')}})
const sendRoute=(path,headers={},data)=>router.fetch(new Request('https://localhost/v2/'+path,{method:data?'POST':'GET',headers:{Origin:'https://localhost','Content-Type':'application/json',...headers},body:data?JSON.stringify(data):undefined}),env)
db.exec("CREATE TABLE tw2_profiles(uid INTEGER PRIMARY KEY,display TEXT); INSERT INTO tw2_profiles VALUES(1,'Archive'); CREATE TABLE tw2_tickets(id TEXT PRIMARY KEY,name TEXT,expires INTEGER);")
const guestView=await (await sendRoute('app/')).text()
assert.match(guestView,/\/v2\/app\/api\//)
for(const script of guestView.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(script[1])
assert.equal((await (await sendRoute('app/manifest.webmanifest')).json()).start_url,'/v2/app/')
assert.equal((await sendRoute('app/admin/')).status,404)
assert.equal((await sendRoute('admin/')).status,403)
const testPage=crypto.randomUUID()
const callRoute=async (op,body={},cookie='',staff=false)=>{
 const res=await sendRoute((staff?'':'app/')+'api/'+op,{cookie,...(staff?ident:{})},{pageKey:testPage,...body})
 assert.equal(res.status,200,op)
 return {ticket:res.headers.get('set-cookie')?.split(';')[0],data:await res.json()}
}
const account=(display,name)=>callRoute('register',{display,name,password:crypto.randomUUID()})
{
 const previous=new Function('next','classic',routerSource.replaceAll('tw2_reset_20270102_a_','tw2_reset_20270101_a_'))((await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64')+'#previous')).default,{})
 const existing={name:'alfa@example.invalid',password:crypto.randomUUID(),display:'Old'}
 const old=await previous.fetch(new Request('https://localhost/v2/app/api/register',{method:'POST',headers:{Origin:'https://localhost','Content-Type':'application/json'},body:JSON.stringify({...existing,pageKey:testPage})}),env)
 assert.equal(old.status,200)
 db.prepare("INSERT INTO tw2_reset_20270101_a_tickets VALUES('device:test','@device',?)").run(Date.now()+60000)
 const oldTicket=old.headers.get('set-cookie').split(';')[0]
 assert.equal((await callRoute('state',{},oldTicket)).data.me,null)
 assert.deepEqual(db.prepare('SELECT name FROM tw2_reset_20270102_a_tickets').all().map(row=>row.name),['@device'])
 db.exec("DELETE FROM tw2_reset_20270102_a_tickets WHERE name='@device'")
 const restart=new Function('next','classic',routerSource)({fetch:()=>new Response('ok')},{})
 await restart.fetch(new Request('https://localhost/v2/admin/',{headers:ident}),env)
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM tw2_reset_20270102_a_tickets').get().n,0)
 assert.equal((await sendRoute('app/api/login',{}, {...existing,pageKey:testPage})).status,401)
 const ownerSession=await callRoute('admin',{code:pin},'',true)
 const overview=(await callRoute('overview',{},ownerSession.ticket,true)).data
 assert.deepEqual(overview.users,[])
 assert.deepEqual(overview.items,[])
 assert.equal(db.prepare('SELECT count(*) n FROM tw2_reset_20270101_a_profiles').get().n,1)
 console.log('PASS reset invalidates prior session and login, preserves admin and isolates previous account data')
}
const A=await account('Alfa','alfa@example.invalid')
assert.equal((await callRoute('state')).data.me,null)
assert.equal((await callRoute('state',{},A.ticket)).data.me.uid,1)
assert.equal((await callRoute('state',{},A.ticket)).data.me.balance,0)
console.log('PASS device trust preserved once, revoked trust stays revoked, re-registration starts at zero')
assert.equal(db.prepare('SELECT display FROM tw2_profiles WHERE uid=1').get().display,'Archive')
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM tw2_tickets').get().n,0)
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM tw2_reset_20270102_a_requests').get().n,0)
console.log('PASS clean V2 accounts from ID 1, isolated previous profiles, sessions and requests')
const B=await account('Beta','beta@example.invalid')
assert.notEqual(A.ticket,B.ticket)
for(const [session,name] of [[A,'Alfa'],[B,'Beta']]){
 const s=(await callRoute('state',{},session.ticket)).data
 assert.equal(s.me.display,name)
 assert.equal(s.me.balance,0)
}
const O=await callRoute('admin',{code:pin},'',true)
assert.equal((await sendRoute('app/api/overview',{cookie:O.ticket},{})).status,404)
assert.deepEqual((await callRoute('overview',{},O.ticket,true)).data.users.map(u=>u.display),['Beta','Alfa'])
assert.equal((await callRoute('state',{},O.ticket)).data.me,null)
await callRoute('logout',{},A.ticket)
assert.equal((await callRoute('state',{},A.ticket)).data.me,null)
assert.equal((await callRoute('state',{},B.ticket)).data.me.display,'Beta')
console.log('PASS two separate client devices and restricted admin list on same database')
const summaryAccounts=(await callRoute('overview',{},O.ticket,true)).data.users
assert.equal(summaryAccounts.length,2)
assert.ok(summaryAccounts.every(u=>u.signedIn>0&&u.lastSeen>=u.signedIn))
assert.equal(summaryAccounts.some(u=>'hash' in u||'salt' in u||'password' in u),false)
assert.equal((await callRoute('state',{},B.ticket)).data.me.lastSeen,undefined)
assert.equal(db.prepare('SELECT count(*) n FROM tw2_reset_20270102_a_login_activity').get().n,2)
console.log('PASS activity limited to administrator, two logged-in profiles')
const {default:clientService}=await import('../../customer/index.mjs')
const serviceEnv={WALLET:{fetch:req=>router.fetch(req,env)}}
const gammaPage=crypto.randomUUID()
const remote=(path,body,session='',origin='https://tw.example')=>clientService.fetch(new Request('https://tw.example/v2/app/'+path,{method:body?'POST':'GET',headers:{Origin:origin,cookie:session,'content-type':'application/json','CF-Connecting-IP':'192.0.2.1'},body:body?JSON.stringify({pageKey:gammaPage,...body}):undefined}),serviceEnv)
for(const name of ['admin/','api/admin','api/overview','api/ownerChat','api/adjust','api/config'])assert.equal((await remote(name,{},O.ticket)).status,404)
assert.equal((await remote('api/register',{},'','https://other.example')).status,403)
const newUser=await remote('api/register',{name:'gamma@example.invalid',password:crypto.randomUUID(),display:'Gamma'})
assert.equal(newUser.status,200)
const tokenUser=newUser.headers.get('set-cookie').split(';')[0]
assert.equal((await (await remote('api/state',{},tokenUser)).json()).me.display,'Gamma')
assert.equal((await (await remote('api/state',{})).json()).me,null)
assert.equal((await callRoute('overview',{},O.ticket,true)).data.users[0].display,'Gamma')
console.log('PASS client worker to central account list and private admin isolation')
const proof=await (await remote('api/state',{},tokenUser)).json()
const dep={kind:'deposit',unit:'UZS',amount:'150000',nonce:crypto.randomUUID(),rail:'card',choice:0,rev:proof.rev}
assert.equal((await remote('api/send',dep,tokenUser)).status,200)
const entry=(await callRoute('overview',{},O.ticket,true)).data.items[0]
assert.equal(entry.uid,proof.me.uid)
assert.equal(entry.kind,'deposit')
assert.equal(entry.status,'pending')
assert.equal(entry.delta,150000)
assert.equal((await callRoute('state',{},B.ticket)).data.items.length,0)
await callRoute('review',{uid:entry.uid,id:entry.id,status:'approved'},O.ticket,true)
assert.equal((await (await remote('api/state',{},tokenUser)).json()).me.balance,150000)
console.log('PASS client virtual deposit visible to admin, isolated, approved and credited')
assert.match(guestView,/location.hash==='#register'/)
assert.equal((await remote('api/send',{...dep,nonce:crypto.randomUUID(),kind:'withdraw',brand:'HUMO',last4:'1122',amount:'50000'},tokenUser)).status,200)
const audit=(await callRoute('overview',{},O.ticket,true)).data
const w=audit.items[0]
assert.equal(w.uid,proof.me.uid)
assert.equal(audit.users.find(x=>x.uid===w.uid).display,'Gamma')
assert.equal(w.kind,'withdraw')
assert.equal(w.status,'pending')
assert.equal(w.delta,-50000)
assert.equal(audit.items.find(x=>x.id===entry.id).status,'approved')
assert.equal((await callRoute('state',{},B.ticket)).data.items.length,0)
console.log('PASS linked name, account ID, withdrawal pending and deposit approved')

const newPage=crypto.randomUUID()
assert.equal((await (await remote('api/state',{pageKey:newPage},tokenUser)).json()).me,null)
assert.equal((await remote('api/state',{pageKey:null},tokenUser)).status,401)
assert.notEqual((await remote('api/send',{...dep,nonce:crypto.randomUUID(),pageKey:newPage},tokenUser)).status,200)
const more=await remote('api/register',{pageKey:newPage,name:'delta@example.invalid',password:crypto.randomUUID(),display:'Delta'},tokenUser)
assert.equal(more.status,200)
const moreCookie=more.headers.get('set-cookie').split(';')[0]
assert.equal((await (await remote('api/state',{},moreCookie)).json()).me,null)
const own=(await (await remote('api/state',{pageKey:newPage},moreCookie)).json())
assert.equal(own.me.display,'Delta')
assert.equal(own.me.balance,0)
assert.equal(own.items.length,0)
assert.equal((await callRoute('overview',{},O.ticket,true)).data.users.length,4)
console.log('PASS shared browser, new page isolated, old tab cannot use replacement cookie, new account starts empty')
const news=async (ticket,pageKey)=> (await remote('api/state',{noticeOnly:true,pageKey},ticket)).json()
const publish=(text,version)=>callRoute('publishNotice',{text,version},O.ticket,true)
assert.equal((await news(tokenUser,gammaPage)).body,'')
assert.equal((await remote('api/publishNotice',{text:'x',version:0},tokenUser)).status,404)
assert.equal((await sendRoute('api/publishNotice',ident,{text:'x',version:0})).status,403)
const example='Virtual so‘rovlar ko‘rib chiqilmoqda.'
await publish(example,0)
assert.equal((await news(tokenUser,gammaPage)).body,example)
assert.equal((await news(moreCookie,newPage)).body,example)
assert.equal((await callRoute('overview',{},O.ticket,true)).data.notice.body,example)
assert.equal((await sendRoute('api/publishNotice',{...ident,cookie:O.ticket},{version:0,text:'eski'})).status,409)
await publish('Yangilandi',1)
assert.equal((await news(tokenUser,gammaPage)).body,'Yangilandi')
await publish('',2)
assert.equal((await news(moreCookie,newPage)).body,'')
assert.match(guestView,/watchNotice\(node,kind\)/)
assert.match(dashboard,/Depozit · Admin xabari/)
console.log('PASS admin-only broadcast, two recipients, edits, conflict handling and removal')
assert.match(guestView,/id="payCrypto".*id="depositNotice".*id="payDetails"/)
assert.equal(guestView.match(/id="depositNotice"/g).length,1)
assert.doesNotMatch(guestView,/Virtual kartalar · Simulyator/)
const formCode=guestView.slice(guestView.indexOf('function openModal(type)'),guestView.indexOf('function bindCurrencyConversion()'))
const elMap={},el=id=>elMap[id]??={classList:{add(){},remove(){}}}
const watched=[];let activeNotices=0;el('depositNotice').parentElement={}
const form=new Function('$','state','lang','watchNotice','virtualCards','bindCurrencyConversion','esc','fmt','getRate','return '+formCode)(el,{cfg:{cards:[1],trc:true,support:'TezWallet'}},'uz',(node,kind)=>{assert.equal(node,el('depositNotice'));watched.push(kind);activeNotices++;return ()=>{activeNotices--}},()=>[{brand:'HUMO',num:'0000000000000001'}],()=>{},String,String,()=>12500)
form('deposit')
assert.match(el('payDetails').innerHTML,/HUMO/)
el('payCrypto').onclick()
assert.match(el('payDetails').innerHTML,/TRC20/)
el('payCard').onclick()
assert.match(el('payDetails').innerHTML,/HUMO/)
assert.deepEqual(watched,['deposit','crypto','deposit']);assert.equal(activeNotices,1)
console.log('PASS separate deposit notices and one subscription across card and crypto tabs')
const wnews=async(ticket,pageKey)=>(await remote('api/state',{noticeOnly:true,pageKey,kind:'withdraw'},ticket)).json()
const sayW=(text,version)=>callRoute('publishNotice',{kind:'withdraw',text,version},O.ticket,true)
await publish('Depozit sinovi',3)
await sayW('Yechish sinovi',0)
for(const [t,k] of [[tokenUser,gammaPage],[moreCookie,newPage]]){
 assert.equal((await news(t,k)).body,'Depozit sinovi')
 assert.equal((await wnews(t,k)).body,'Yechish sinovi')
}
await sayW('',1)
assert.equal((await wnews(tokenUser,gammaPage)).body,'')
assert.equal((await news(tokenUser,gammaPage)).body,'Depozit sinovi')
assert.equal((await sendRoute('api/publishNotice',{...ident,cookie:O.ticket},{kind:'withdraw',version:2,text:'1111*222233334444'})).status,400)
assert.doesNotMatch(formCode,/copyPay|raqamini nusxalash/)
assert.match(guestView,/id="withdrawNotice"/)
assert.match(dashboard,/Yechish · Admin xabari/)
console.log('PASS separate notices for two users and removal of copy controls')
const checkContact=()=>assert.equal(el('modalBody').innerHTML.split('href="https://t.me/TezWallet"').length,2)
checkContact()
el('payCrypto').onclick()
checkContact()
assert.match(el('modalBody').innerHTML,/id="payDetails"><\/div><a .*Admin bilan bog‘lanish · Telegram/)
await publish('01.01.2027 soat 12:45',4)
await sayW('15 daqiqa. 100 000 so‘m.',2)
for(const [t,k] of [[tokenUser,gammaPage],[moreCookie,newPage]]){
 assert.equal((await news(t,k)).body,'01.01.2027 soat 12:45')
 assert.equal((await wnews(t,k)).body,'15 daqiqa. 100 000 so‘m.')
}
for(const text of ['1234 5678 9012 3456','1234567890123','https://example.com']){
 assert.equal((await sendRoute('api/publishNotice',{...ident,cookie:O.ticket},{kind:'withdraw',version:3,text})).status,400)
}
console.log('PASS deposit Telegram contact on both tabs, numeric notices and validation')
const schedule='01.01.2027 soat 09:00 dan 18:00 gacha. 100 000 so‘m. 15 daqiqa.'
const limits=Array(50).fill('100 000 UZS.').join('')
assert.equal(limits.length,600)
await publish(schedule,5)
await sayW(limits,3)
for(const [t,k] of [[tokenUser,gammaPage],[moreCookie,newPage]]){
 assert.equal((await news(t,k)).body,schedule)
 assert.equal((await wnews(t,k)).body,limits)
}
for(const text of [limits+'a','1111-2222-3333-4444','1111 2222\n3333 4444']){
 assert.equal((await sendRoute('api/publishNotice',{...ident,cookie:O.ticket},{kind:'deposit',version:6,text})).status,400)
}
assert.doesNotMatch(dashboard,/12 tagacha/)
console.log('PASS multiple numbers up to the text limit on both notice channels')
const depositText='01/01/2027 soat 12:30. Virtual summa 1\u202f500\u00a0000 so‘m.'
const withdrawText='So‘rov №125. Virtual summa $100.50. 15 daqiqa. 10%.'
await publish(depositText,6)
await sayW(withdrawText,4)
for(const [t,k] of [[tokenUser,gammaPage],[moreCookie,newPage]]){
 assert.equal((await news(t,k)).body,'01/01/2027 soat 12:30. Virtual summa 1 500 000 so‘m.')
 assert.equal((await wnews(t,k)).body,withdrawText)
 assert.equal((await remote('api/publishNotice',{kind:'withdraw',text:'test',version:5,pageKey:k},t)).status,404)
}
assert.equal((await callRoute('overview',{},O.ticket,true)).data.withdrawNotice.body,withdrawText)
console.log('PASS admin numeric messages with pasted currency, dates, percentages and read-only customers')
const cryptoNews=async(ticket,pageKey)=>(await remote('api/state',{noticeOnly:true,pageKey,kind:'crypto'},ticket)).json()
const setCryptoNotice=(text,version)=>callRoute('publishNotice',{kind:'crypto',text,version},O.ticket,true)
assert.match(dashboard,/Kripto hamyon · Admin xabari/)
await setCryptoNotice('TRC20 va BEP20',0)
await setCryptoNotice('Virtual USDT 12:30',1)
for(const [t,k] of [[tokenUser,gammaPage],[moreCookie,newPage]]){
 assert.equal((await cryptoNews(t,k)).body,'Virtual USDT 12:30')
 assert.equal((await remote('api/publishNotice',{kind:'crypto',text:'test',version:2,pageKey:k},t)).status,404)
}
await setCryptoNotice('',2)
assert.equal((await cryptoNews(tokenUser,gammaPage)).body,'')
assert.equal((await news(tokenUser,gammaPage)).body,'01/01/2027 soat 12:30. Virtual summa 1 500 000 so‘m.')
assert.equal((await wnews(tokenUser,gammaPage)).body,withdrawText)
console.log('PASS crypto notice create, edit, read, delete and isolation')

const localeScript=readFileSync(new URL('./i18n.html',import.meta.url),'utf8').split('<script>')[1].split('</script>')[0]
const langs=['uz','ru','kk','tg','ky']
const pick={value:'uz',options:langs.map(value=>({value}))}
let notify,saved='tg'
const baseNode={nodeType:1,closest:()=>null,matches:()=>false,hasAttribute:()=>false,childNodes:[]}
const body={...baseNode,childNodes:[]}
function sampleText(data,parentElement=body){
 const node={nodeType:3,parentElement,data,isConnected:true}
 body.childNodes.push(node)
 return node
}
const authLabel=sampleText('Ro‘yxatdan o‘tish'),welcomeLabel=sampleText('Xush kelibsiz, Admin',{...baseNode,id:'welcome'})
const customText=sampleText('Kirish',{...baseNode,closest:()=>true})
const browser={alert(){},prompt(){},confirm(){}}
const doc={body,getElementById:()=>pick,documentElement:{},querySelector:()=>null,addEventListener(){}}
const storage={getItem:()=>saved,setItem:(key,value)=>saved=value}
new Function('window','document','MutationObserver','localStorage',localeScript)(browser,doc,class{constructor(cb){notify=cb}observe(){}},storage)
assert.equal(authLabel.data,'Сабти ном')
for(const i of [1,2,3,4,0,4,1]){
 pick.value=langs[i];pick.onchange()
 assert.equal(saved,langs[i]);assert.equal(doc.documentElement.lang,saved)
 assert.equal(authLabel.data,['Ro‘yxatdan o‘tish','Регистрация','Тіркелу','Сабти ном','Катталуу'][i])
 assert.equal(customText.data,'Kirish');assert.ok(welcomeLabel.data.endsWith(', Admin'))
 const newNode=sampleText('Virtual depozit · Yechish · 500 so‘m')
 notify([{type:'childList',addedNodes:[newNode]}])
 if(i){
 assert.doesNotMatch(newNode.data,/depozit|Yechish|so‘m/)
 for(const [,message] of source.slice(source.indexOf('function noticeError')).matchAll(/fail\(['"]([^'"]+)['"]/g))assert.notEqual(browser.twTranslate(message),message)
 }
}
console.log('PASS 4 locales, repeated switching, persisted choice, live labels, preserved names and message text, server errors')

let modelCalls=0
env.AI={async run(model,{messages}){
 modelCalls++
 const input=messages[1].content
 assert.ok(!input.includes('15000'))
 const output=input==='Salom'?'Сәлем':input==='Сәлем'?'Salom':input==='Xato'?'500':input.replace('Soat','Сағат').replace('kuting','күтіңіз')
 return {choices:[{message:{content:output},finish_reason:'stop'}]}
}}
const chatOp=(action,more={})=>callRoute('ownerChat',{uid:proof.me.uid,action,...more},O.ticket,true).then(x=>x.data)
const readTranslation=async(row,token=tokenUser,pageKey=gammaPage)=>(await remote('api/chat',{pageKey,action:'translate',id:row.id,version:row.edited??row.created,translateTo:'kk'},token)).json()
const firstMT=(await chatOp('post',{text:'Salom'})).rows.at(-1)
assert.equal((await readTranslation(firstMT,moreCookie,newPage)).translation,'')
assert.equal((await readTranslation(firstMT)).translation,'Сәлем')
assert.equal((await readTranslation(firstMT)).translation,'Сәлем')
assert.equal(modelCalls,1)
const nextMT=(await chatOp('edit',{id:firstMT.id,text:'Soat 12:30 kuting'})).rows.at(-1)
assert.equal((await readTranslation(firstMT)).translation,'')
assert.equal((await readTranslation(nextMT)).translation,'Сағат 12:30 күтіңіз')
await chatOp('remove',{id:firstMT.id})
assert.equal((await readTranslation(nextMT)).translation,'')
assert.equal(db.prepare("SELECT count(*) n FROM tw2_reset_20270102_a_tw2_mt WHERE scope='chat'").get().n,0)
console.log('PASS chat translation permissions, cache, edit and delete')
const incoming=(await (await remote('api/chat',{action:'post',text:'Сәлем'},tokenUser)).json()).rows.at(-1)
assert.equal((await chatOp('translate',{id:incoming.id,version:incoming.created,translateTo:'uz'})).translation,'Salom')
const badMT=(await chatOp('post',{text:'Xato'})).rows.at(-1)
assert.equal((await readTranslation(badMT)).translation,'')
await chatOp('clear',{last:badMT.id})
assert.equal(db.prepare("SELECT count(*) n FROM tw2_reset_20270102_a_tw2_mt WHERE scope='chat'").get().n,0)
console.log('PASS reverse translation, refusal of altered numbers and thread cleanup')
for(const kind of ['deposit','crypto','withdraw']){
 const getNote=async extra=>(await remote('api/state',{noticeOnly:true,kind,...extra},tokenUser)).json()
 const version=(await getNote({})).version+1
 await callRoute('publishNotice',{kind,text:'Soat 12:30 kuting 15000',version:version-1},O.ticket,true)
 const tr=await getNote({version,translateTo:'kk'})
 assert.equal(tr.translation,'Сағат 12:30 күтіңіз 15000')
 assert.equal((await getNote({})).body,'Soat 12:30 kuting 15000')
 assert.equal((await getNote({version,translateTo:'bad'})).translation,'')
 await callRoute('publishNotice',{kind,text:'',version},O.ticket,true)
 assert.equal((await getNote({version,translateTo:'kk'})).translation,'')
}
console.log('PASS card, crypto and withdrawal messages keep their own originals, times and amounts')
const makeTextNode=()=>({isConnected:true,style:{},closest:()=>null,setAttribute(){},replaceChildren(...list){this.children=list}})
doc.createElement=makeTextNode
const shown=makeTextNode()
pick.value='kk';pick.onchange()
browser.twMessage(shown,'Salom',1,async code=>({translation:code==='kk'?'Сәлем':'Привет'}))
await Promise.resolve()
assert.equal(shown.children[0].textContent,'Сәлем')
shown.children[1].onclick()
assert.equal(shown.children[0].textContent,'Salom')
pick.value='ru';pick.onchange()
await Promise.resolve()
assert.equal(shown.children[0].textContent,'Привет')
browser.twMessage(shown,'Old',2,async()=>({translation:'Старое'}))
browser.twMessage(shown,'New',3,async()=>({translation:'Новое'}))
await Promise.resolve()
assert.equal(shown.children[0].textContent,'Новое')
console.log('PASS original toggle, language switch and stale translation race')

// Exercise the same two controllers used on the live site, backed by isolated D1.
async function chatDevice(staffSide,code){
 const file=staffSide?'panel.html':'client.html'
 const raw=readFileSync(new URL(file,import.meta.url),'utf8')
 const controller=raw.slice(raw.indexOf('let chatSeq'),raw.indexOf('},2500)')+9)
 let poll
 const node=()=>({...baseNode,...makeTextNode(),classList:{add(){}},dataset:{},children:[],append(...kids){
  this.children.push(...kids)
  for(const kid of kids){
   kid.replaceWith=next=>{this.children[this.children.indexOf(kid)]=next}
   kid.remove=()=>{this.children.splice(this.children.indexOf(kid),1)}
  }
 },showModal(){this.open=true},replaceChildren(...kids){this.children=kids}})
 const elements={lang:{...pick,value:code}}
 const $=id=>elements[id]??=node()
 const screen={...doc,body:node(),createElement:node,getElementById:$}
 const win={alert(){},prompt(){},confirm(){}}
 new Function('window','document','MutationObserver','localStorage',localeScript)(win,screen,class{observe(){}},{getItem:()=>code,setItem(){}})
 const sendAPI=async(op,b)=>staffSide?chatOp(b.action,b):(await remote('api/chat',b,tokenUser)).json()
 const talkFn=new Function('window','document','$','sessionStorage','api','setInterval',controller+'\nreturn talk')(win,screen,$,{setItem(){}},sendAPI,fn=>{poll=fn})
 await talkFn(proof.me.uid,staffSide)
 return {poll,send:async text=>{$('draft').value=text;await $('chatSend').onclick()},
 language:value=>{$('lang').value=value;$('lang').onchange()},
 lines:()=> {if($('chatError').textContent)throw Error($('chatError').textContent);return $('conversation').children.map(div=>div.children[1])}}
}
const sender=await chatDevice(true,'uz')
const reader=await chatDevice(false,'kk')
await sender.send('Salom!')
assert.equal(sender.lines().length,1)
await reader.poll()
const firstLine=reader.lines()[0]
assert.equal(firstLine.children[0].textContent,'Сәлем!')
await reader.send('Маған көмек керек.')
await sender.poll()
assert.equal(sender.lines()[1].children[0].textContent,'Menga yordam kerak.')
assert.equal(reader.lines()[0],firstLine)
reader.language('ru')
assert.equal(firstLine.children[0].textContent,'Привет!')
assert.equal(reader.lines()[1].textContent,'Маған көмек керек.')
console.log('PASS two live chat controllers, replies, retention, switching and sender originals')
const syncWords=['Salom','Привет','Сәлем','Салом','Салам','Hello']
const codes=['uz','ru','kk','tg','ky','en']
for(let from=0;from<6;from++){
 await sender.send(syncWords[from])
 await reader.poll()
 for(let to=0;to<6;to++){
  if(from===to)continue
  reader.language(codes[to])
  assert.equal(reader.lines().at(-1).children[0].textContent,syncWords[to])
 }
}
console.log('PASS six languages, all 30 greeting directions with no model calls')
const modelTargets=new Set()
env.AI={async run(model,{messages}){
 const requested=messages[0].content.split('into ')[1].split('.')[0]
 modelTargets.add(requested)
 assert.equal(messages[1].content,'Bugun soat ⟦1⟧ gaplashamiz')
 return {choices:[{message:{content:[{type:'text',text:'Бүгін сағат ⟦1⟧ сөйлесеміз'}]}}]}
}}
reader.language('kk')
await sender.send('Bugun soat 17:35 gaplashamiz')
await reader.poll()
const rendered=reader.lines().at(-1)
for(let n=0;!rendered.children.length&&n<30;n++)await new Promise(resolve=>setImmediate(resolve))
assert.equal(rendered.children[0].textContent,'Бүгін сағат 17:35 сөйлесеміз')
assert.ok(modelTargets.has('Kazakh (Cyrillic script)'))
assert.equal(sender.lines().at(-1).textContent,'Bugun soat 17:35 gaplashamiz')
console.log('PASS free-form message through both controllers, isolated DB and simulated model with protected timestamp')

{
 const publicGet=path=>router.fetch(new Request('https://localhost/v2/app/'+path),{})
 const home=await publicGet('')
 assert.equal(home.status,200)
 const html=await home.text()
 assert.ok(html.indexOf('↓ Ilovani yuklash')>0&&html.indexOf('↓ Ilovani yuklash')<html.indexOf('id="registerTab"'))
 assert.match(html,/href="\/v2\/app\/manifest.webmanifest"/)
 const manifest=await (await publicGet('manifest.webmanifest')).json()
 assert.equal(manifest.scope,'/v2/app/')
 assert.equal(manifest.start_url,manifest.scope)
 assert.equal(manifest.display,'standalone')
 for(const icon of manifest.icons){
  const img=Buffer.from(await (await publicGet(icon.src.slice(manifest.scope.length))).arrayBuffer())
  assert.equal(img.readUInt32BE(16)+'x'+img.readUInt32BE(20),icon.sizes)
 }
 const sw=await (await publicGet('sw.js')).text()
 new Function(sw)
 assert.match(sw,/\/v2\/app\//)
 assert.equal((await publicGet('admin/')).status,404)
 console.log('PASS public app and install assets without D1, exact icon sizes and protected admin')
 const parts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1])
 const setupInstall=parts.filter(x=>x.includes('let promptInstall')||x.includes('const installCopy')).join('\n')
 const button={nextElementSibling:{hidden:true},setAttribute(){}}
 const events={},locale={value:'uz',addEventListener(type,f){events[type]=f}}
 const install=new Function('window','navigator','document','$',setupInstall+';return installApp')({matchMedia:()=>({matches:false}),addEventListener(type,f){events[type]=f}},{userAgent:'Android'},{readyState:'complete',querySelectorAll:()=>[button]},()=>locale)
 assert.equal(button.hidden,false)
 await install(button)
 assert.equal(button.nextElementSibling.hidden,false)
 let n=0
 events.beforeinstallprompt({preventDefault(){},prompt(){n++;return Promise.resolve({outcome:'accepted'})}})
 assert.equal(n,0)
 assert.equal(button.nextElementSibling.hidden,true)
 await install(button)
 assert.equal(n,1)
 assert.equal(button.hidden,true)
 console.log('PASS install prompt on user tap, fallback and installed state')
 const quotesJs=html.slice(html.indexOf('let marketFlight'),html.indexOf("$('reload').onclick="))
 const reloadButton={}
 let count=0
 const load=new Function('api','$','document','drawMarket','let serial=0,state={me:{}},marketData,dexData;'+quotesJs+';return loadMarket')(async()=>{count++;return {quotes:{},positions:[]}},()=>reloadButton,{hidden:false},()=>{})
 await Promise.all([load(),load(),load()])
 assert.equal(count,2)
 assert.equal(reloadButton.disabled,false)
 console.log('PASS repeated taps share a single pair of market requests')
}
{
 const apiSource=guestView.slice(guestView.indexOf('async function api(op,body'),guestView.indexOf('let loadingState=0'))
 let attempts=0
 const apiTimeout=new Function('fetch','setTimeout','clearTimeout','pageKey',apiSource+';return api')(async(url,opts)=>{attempts++;opts.signal.throwIfAborted()},f=>f(),()=>{},testPage)
 await assert.rejects(apiTimeout('send'),/Natija olinmadi/)
 assert.equal(attempts,1)
 console.log('PASS slow network timeout releases request without duplicating submissions')
}
{
 const saved=globalThis.fetch
 const at=Math.floor(Date.now()/1000)-3600
 const candles=[[at+900,45,46,41,43],[at,40,44,39,42],[at,0,0,0,42],[at+450,1,2,3,-1]]
 let calls=0
 globalThis.fetch=async url=>{
  calls++
  if(url.includes('OHLC'))return Response.json({result:{XXBTZUSD:candles,last:at}})
  if(url.includes('xaus.com'))return Response.json({points:[{t:at,p:3801},{t:at+300,p:3802}]})
  if(url.includes('ohlcv'))return Response.json({data:{attributes:{ohlcv_list:candles}}})
  return saved(url)
 }
 const history=async symbol=>(await remote('api/market',{chart:true,symbol},tokenUser)).json()
 await remote('api/market',{},tokenUser)
 await remote('api/dex',{},tokenUser)
 const btcGraph=await history('BTC'),before=calls
 assert.deepEqual(btcGraph.points.slice(0,2),[[at*1000,42],[(at+900)*1000,43]])
 assert.equal(btcGraph.source,'Kraken');assert.deepEqual(btcGraph.candles,[[at*1000,40,44,39,42],[(at+900)*1000,45,46,41,43]])
 await history('BTC')
 assert.equal(calls,before)
 assert.equal((await history('XAUUSD')).points[0][1],3801)
 assert.equal((await history(coin)).source,'GeckoTerminal')
 assert.equal((await remote('api/market',{chart:true,symbol:'../anything'},tokenUser)).status,400)
 assert.notEqual((await remote('api/market',{chart:true,symbol:'BTC'})).status,200)
 globalThis.fetch=async()=>{throw Error('offline')}
 const noFeed=await history('ETH')
 assert.ok(noFeed.points.length<=1)
 globalThis.fetch=saved
 console.log('PASS authenticated chart route, crypto, gold, DEX, invalid prices, cache and unavailable feed')
 const chartScripts=guestView.slice(guestView.indexOf('function candlePlot'),guestView.indexOf('function order(side,key)'))
 const element=()=>({style:{},isConnected:true,children:[],append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},insertBefore(){}})
 const holder=element(),modal={classList:{contains:()=>false}},queue={}
 const line=new Function('document','$','state','api','fresh','graphTime','usd','setTimeout',chartScripts+';return {candlePlot,followChart}')({createElement:element},id=>id==='miniGraph'?holder:modal,{me:{}},(op,b)=>new Promise(resolve=>queue[b.symbol]=resolve),()=>true,String,String,()=>{})
 assert.doesNotMatch(line.candlePlot([[1,3,3,3,3]]).svg,/NaN|Infinity/)
 const selector={value:'BTC'},qs={BTC:{p:2,at:Date.now()},XAUUSD:{p:5,at:Date.now()}}
 line.followChart(selector,qs,{},()=>{})
 selector.value='XAUUSD'
 line.followChart(selector,qs,{},()=>{})
 queue.XAUUSD({source:'XAUS.com',candles:[[1,3,5,2,4]]})
 await Promise.resolve()
 queue.BTC({source:'Kraken',points:[[1,1],[2,2]]})
 await Promise.resolve()
 assert.equal(holder.children[0].children[0].textContent,'XAUS.com')
 assert.match(holder.children[1].innerHTML,/<rect/);assert.match(holder.children[1].innerHTML,/height="60"/)
 assert.match(guestView,/button.disabled=placing\|\|!fresh\(x\)\|\|buy&&max<=0/)
 console.log('PASS fixed size SVG, flat prices, rapid symbol switching and zero-balance purchase guard')
}
{
 const script=readFileSync(new URL('./client.html',import.meta.url),'utf8')
 const body=script.slice(script.indexOf('function candlePlot'),script.indexOf('let chartSeq'))
 const dom={},wait={}
 const element=()=>({style:{},append(){},insertBefore(){},replaceChildren(caption){this.caption=caption},scrollIntoView(){}})
 const get=id=>dom[id]??=element()
 const q={BTC:{p:1,at:1},ETH:{p:2,at:2},XAUUSD:{p:3,at:3},'dex:base:abcd':{p:4,at:4,name:'Coin',net:'base',addr:'abcd'}}
 const events=[]
 const start=new Function('$','quotes','api','document','esc','fresh','usd','graphTime','events',
 "const page='market',state={me:{}};"+body+";paintGraph=(n,h)=>events.push(h.source);return showBoard")(get,()=>q,(_,b)=>new Promise(resolve=>wait[b.symbol]=resolve),{createElement:element},String,()=>true,String,String,events)
 start()
 assert.equal(get('chartPick').value,'BTC')
 for(const value of ['ETH','XAUUSD','dex:base:abcd'])get('chartPick').onchange({target:{value}})
 for(const symbol of ['dex:base:abcd','BTC','ETH','XAUUSD'])wait[symbol]({source:symbol})
 await Promise.resolve()
 assert.equal(events.at(-1),'dex:base:abcd')
 assert.equal(get('boardPrice').textContent,'4')
 console.log('PASS BTC board default and late crypto, gold and DEX responses')
 const convert=new Function(source.slice(source.indexOf('function bars('),source.indexOf('async function chartHistory'))+';return {sampled,exchangeBars}')()
 assert.deepEqual(convert.exchangeBars('Coinbase',[[1000,2,8,3,7,100]],1010000).candles,[[1000000,3,8,2,7]])
 assert.deepEqual(convert.sampled([[100,2],[200,8],[300,1],[400,4],[900000,3]]),[[0,2,8,1,4],[900000,3,3,3,3]])
 console.log('PASS Coinbase OHLC order and 15 minute sampled gold candles')
}
{
 const html=readFileSync(new URL('./client.html',import.meta.url),'utf8')
 const card=html.slice(html.indexOf('id="chartCard"'),html.indexOf('id="assets"'))
 assert.match(card,/id="boardGraph"[\s\S]*id="buy"[\s\S]*id="sell"/)
 const ui={},get=id=>ui[id]??={classList:{contains:()=>true}}
 const start=html.slice(html.indexOf("$('buy').onclick="),html.indexOf('const graphTime='))
 const orderStart=html.slice(html.indexOf('function order(side,key)'),html.indexOf(' const ids=',html.indexOf('function order(side,key)')))
 const run=new Function('$','quotes','held','selectedCoin','events',start+orderStart+'events.push([side,key])}')
 const events=[]
 for(const k of ['BTC','ETH','dex:base:abcdef','XAUUSD']){
  run(get,()=>({BTC:{},ETH:{},'dex:base:abcdef':{},XAUUSD:{}}),x=>x==='BTC'?0:3,k,events)
  get('buy').onclick()
  assert.deepEqual(events.at(-1),['buy',k])
  get('sell').onclick()
  assert.deepEqual(events.at(-1),[k==='BTC'?'buy':'sell',k])
 }
 assert.equal(events.length,7)
 assert.match(html,/toSell'\).onclick=\(\)=>order\('sell',pick.value\)/)
 console.log('PASS chart-specific buy and sell, no fallback sale of a different holding')
 const cache=html.slice(html.indexOf('const chartCache='),html.indexOf('let selectedCoin='))
 let calls=0
 const read=new Function('api',cache+';return requestGraph')(async(_,b)=>{calls++;return {source:b.symbol,candles:[[1,1,2,1,2]]}})
 assert.equal(read('BTC'),read('BTC'))
 await read('BTC')
 assert.equal((await read('ETH')).source,'ETH')
 assert.equal((await read('BTC')).source,'BTC')
 assert.equal(calls,2)
 console.log('PASS chart and order share cached candles and in-flight calls by asset')
}
{
 const html=readFileSync(new URL('./client.html',import.meta.url),'utf8')
 const src=html.slice(html.indexOf('function portfolioRows'),html.indexOf("$('lang').addEventListener('change',()=>queueMicrotask(paintPortfolio))"))
 const dom={homePortfolio:{},marketPortfolio:{},lang:{value:'uz'}}
 const state={me:{},items:[]}
 const portfolio=new Function('state','$','quotes','units','esc','displaySum','fresh','getRate',src+';return {portfolioRows,paintPortfolio}')(state,id=>dom[id],()=>({XAUUSD:{p:4200}}),n=>n/1e8,String,String,Boolean,()=>12500)
 const buy={id:1,kind:'buy',trade:{symbol:'XAUUSD',qty:4000000},delta:-2000000,status:'pending',finished:1}
 const sell={id:2,kind:'sell',trade:{symbol:'XAUUSD',qty:1000000},delta:525000,status:'pending',finished:2}
 state.items=[buy]
 portfolio.paintPortfolio()
 assert.match(dom.homePortfolio.innerHTML,/XAUUSD.*Tekshiruvda.*2000000/)
 assert.equal(dom.homePortfolio.innerHTML,dom.marketPortfolio.innerHTML)
 buy.status='approved'
 state.items.unshift(sell)
 portfolio.paintPortfolio()
 assert.match(dom.marketPortfolio.innerHTML,/Sotish uchun so‘rov.*525000.*Sotib olindi.*2000000.*2100000.*0.03/)
 dom.lang.value='ru';portfolio.paintPortfolio()
 assert.match(dom.homePortfolio.innerHTML,/Заявка на продажу/)
 sell.status='rejected'
 assert.equal(portfolio.portfolioRows(state.items)[0].reserved,0)
 sell.status='approved'
 assert.equal(portfolio.portfolioRows(state.items)[0].cost,1500000)
 sell.trade.qty=4000000
 portfolio.paintPortfolio()
 assert.ok(dom.homePortfolio.hidden&&dom.marketPortfolio.hidden)
 console.log('PASS XAUUSD home and chart, pending purchase, sale reservation, translation, rejection, partial and complete sale')
}
{
 const html=readFileSync(new URL('./panel.html',import.meta.url),'utf8')
 const src=html.slice(html.indexOf('function portfolioRows'),html.indexOf('function rows(){'))
 const {accountPortfolios,accountAssets}=new Function('document','esc','uz',src+';return {accountPortfolios,accountAssets}')({documentElement:{lang:'uz'}},String,String)
 const trade=(uid,kind,status,symbol,qty,delta)=>({uid,kind,status,trade:{symbol,qty},delta})
 const map=accountPortfolios([trade(1,'buy','approved','XAUUSD',4000000,-2000000),trade(1,'sell','pending','XAUUSD',1000000,500000),trade(2,'buy','pending','BTC',1000,-12345),trade(2,'buy','rejected','ETH',3000,-3000)])
 const first=accountAssets(map.get(1)),second=accountAssets(map.get(2))
 assert.match(first,/Sotish uchun so‘rov.*Sotib olindi.*2000000.*0.03/)
 assert.doesNotMatch(first,/BTC/)
 assert.match(second,/BTC.*Tekshiruvda.*12345/)
 assert.doesNotMatch(second,/XAUUSD|ETH/)
 assert.equal(accountAssets(map.get(3)),'')
 assert.ok(html.includes('accountAssets(grouped.get(x.uid),x)'))
 console.log('PASS admin holdings and pending trades grouped by account without cross-user mixing')
}
{
 const adminCall=async(op,data={})=>(await callRoute(op,data,O.ticket,true)).data
 const fromApp=async(op,data={})=>{
  const r=await remote('api/'+op,data,tokenUser),j=await r.json()
  assert.equal(r.status,200,op+JSON.stringify(j).slice(0,90))
  return j
 }
 const uid=proof.me.uid
 let {cfg,rev}=await adminCall('overview')
 const extra={name:'ERC20',note:'memo '.repeat(500),enabled:true}
 await adminCall('config',{rev,cfg:{...cfg,nets:[...cfg.nets,extra]}})
 const view=await fromApp('state')
 assert.deepEqual(view.cfg.nets.at(-1),{name:'ERC20',enabled:true})
 await fromApp('send',{...dep,rev:view.rev,rail:'ERC20',nonce:crypto.randomUUID()})
 const pending=(await adminCall('overview')).items.find(x=>x.uid===uid&&x.method.includes('ERC20'))
 assert.ok(pending)
 await adminCall('review',{id:pending.id,uid,status:'rejected'})
 await adminCall('config',{rev:view.rev,cfg:{...cfg,nets:[...cfg.nets,{...extra,name:'SOLANA',enabled:false}]}})
 const edited=await fromApp('state')
 assert.equal(edited.cfg.nets.at(-1).name,'SOLANA')
 assert.equal((await remote('api/send',{...dep,rev:edited.rev,rail:'SOLANA',nonce:crypto.randomUUID()},tokenUser)).status,409)
 await adminCall('config',{rev:edited.rev,cfg})
 assert.equal((await fromApp('state')).cfg.nets.length,cfg.nets.length)
 console.log('PASS private 500-word note, virtual network add, edit, disable, request, remove')
 const symbol='XAUUSD'
 const st=await fromApp('state'),market=await fromApp('market')
 await fromApp('trade',{symbol,side:'buy',quote:market.id,amount:50000,rev:st.rev,nonce:crypto.randomUUID()})
 const entry=(await adminCall('overview')).items.find(x=>x.uid===uid&&x.trade?.symbol===symbol&&x.status==='pending')
 await adminCall('review',{id:entry.id,uid,status:'approved'})
 const before=await fromApp('state')
 const price=await adminCall('assetQuote',{symbol,uid})
 const payload={...price,uid,symbol,amount:2500000,nonce:crypto.randomUUID()}
 assert.equal((await remote('api/assetGrant',payload,tokenUser)).status,404)
 const added=await adminCall('assetGrant',payload)
 assert.equal(added.qty,Math.floor(payload.amount*1e8/(price.usd*price.rate)))
 const after=await fromApp('state')
 assert.equal(after.me.balance,before.me.balance)
 assert.equal(after.items.filter(x=>x.trade?.grant).length,1)
 assert.equal((await sendRoute('api/assetGrant',{cookie:O.ticket,...ident},payload)).status,409)
 assert.equal((await callRoute('state',{},B.ticket)).data.items.filter(x=>x.trade?.grant).length,0)
 const latest=await fromApp('market')
 assert.equal(latest.positions.find(x=>x.symbol===symbol).available,price.total+added.qty)
 await fromApp('trade',{symbol,side:'sell',quote:latest.id,units:added.qty,rev:after.rev,nonce:crypto.randomUUID()})
 assert.equal((await fromApp('market')).positions.find(x=>x.symbol===symbol).available,price.total)
 console.log('PASS admin XAUUSD grant at server rate, balance preserved, duplicate, sale, isolation')
 const fresh=await account('Fresh','fresh@example.invalid')
 const client=async(op,data={})=>(await callRoute(op,data,fresh.ticket)).data
 const who=(await client('state')).me.uid
 const list=await adminCall('assetQuote',{uid:who})
 assert.ok(list.assets.some(a=>a.key==='BTC'),JSON.stringify(list).slice(0,250))
 const init=await adminCall('assetQuote',{uid:who,symbol:'BTC'})
 assert.equal(init.total,0)
 const first={...init,uid:who,symbol:'BTC',units:123456,nonce:crypto.randomUUID()}
 assert.equal((await adminCall('assetGrant',first)).qty,123456)
 assert.equal((await sendRoute('api/assetGrant',{cookie:O.ticket,...ident},{...first,nonce:crypto.randomUUID()})).status,409)
 assert.equal((await client('state')).me.balance,0)
 const book=await client('market')
 assert.equal(book.positions.find(x=>x.symbol==='BTC').available,123456)
 await client('trade',{symbol:'BTC',side:'sell',units:123456,quote:book.id,nonce:crypto.randomUUID(),rev:init.rev})
 const sale=(await adminCall('overview')).items.find(x=>x.uid===who&&x.kind==='sell')
 assert.equal(sale.status,'pending')
 assert.equal((await client('state')).me.balance,0)
 await adminCall('review',{id:sale.id,uid:who,status:'approved'})
 assert.ok(sale.delta>0)
 assert.equal((await client('state')).me.balance,sale.delta)
 const gold=await adminCall('assetQuote',{uid:who,symbol:'XAUUSD'})
 assert.equal(gold.total,0)
 assert.ok((await adminCall('assetGrant',{...gold,uid:who,symbol:'XAUUSD',amount:2500000,nonce:crypto.randomUUID()})).qty>0)
 assert.equal((await client('state')).me.balance,sale.delta)
 console.log('PASS first BTC grant without purchase, stale submission, full sale and first XAUUSD by UZS')
}
{
 const html=readFileSync(new URL('panel.html',import.meta.url),'utf8')
 const controls={},get=id=>controls[id]??={selectedIndex:0,value:'',isConnected:true,replaceChildren(){this.value=''},add(o){this.value=o.value;this.selectedOptions=[o]}}
 let sent,save
 const mock=async(op,d)=>{
  if(op==='assetGrant'){sent=d;return {qty:d.units}}
  return d.symbol?{quote:'a',usd:100,rate:12500,total:0,rev:1}:{assets:[{key:d.dex?'dex:base:abc123':'BTC',name:'BTC'}]}
 }
 const run=Function('$','box','api','Option','crypto',`const document={documentElement:{lang:'uz'}},users=[{uid:7,display:'Test'}],esc=String,uz=String;let flash;`+html.slice(html.indexOf('async function addVirtualAsset'),html.indexOf('function accountAssets'))+';return addVirtualAsset')(get,(_,h,f)=>save=f,mock,class{constructor(textContent,value){Object.assign(this,{textContent,value})}},crypto)
 await run(7,null)
 get('grantGroup').selectedIndex=1
 await get('grantGroup').onchange()
 await new Promise(r=>setImmediate(r))
 assert.equal(get('grantSymbol').value,'dex:base:abc123')
 get('grantGroup').selectedIndex=0
 get('grantGroup').onchange()
 await new Promise(r=>setImmediate(r))
 get('grantMode').selectedIndex=1
 get('grantAmount').value='0,25'
 await save()
 assert.equal(sent.symbol,'BTC')
 assert.equal(sent.units,25000000)
 assert.equal(sent.uid,7)
 console.log('PASS admin symbol selector, DEX switching, decimal quantity and target user')
}
{
 const C=await account('Cash','cash@example.invalid')
 const state=async()=>(await callRoute('state',{},C.ticket)).data
 const start=await state()
 assert.equal(start.items.length,0)
 const uid=start.me.uid
 const action=(kind,amount)=>({uid,kind,amount,rev:start.rev,nonce:crypto.randomUUID(),unit:'UZS',note:'Virtual test'})
 const adjust=b=>sendRoute('api/adjust',{...ident,cookie:O.ticket},b)
 const plus=action('deposit',2500000)
 assert.equal((await sendRoute('app/api/adjust',{cookie:C.ticket},{pageKey:testPage,...plus})).status,404)
 assert.equal((await adjust(plus)).status,200)
 assert.equal((await adjust(plus)).status,409)
 const minus=action('withdraw',500000)
 assert.equal((await adjust(minus)).status,200)
 assert.equal((await adjust(minus)).status,409)
 const result=await state()
 assert.equal(result.me.balance,2000000)
 assert.equal(result.items.length,2)
 assert.ok(result.items.every(x=>x.status==='approved'&&x.method.startsWith('Admin')))
 assert.equal((await adjust(action('withdraw',2000001))).status,409)
 assert.equal((await adjust(action('withdraw',2000000))).status,200)
 assert.equal((await state()).me.balance,0)
 console.log('PASS admin credits and debits without customer deposit, history, replay and overdraft')
}
{
 const html=readFileSync(new URL('panel.html',import.meta.url),'utf8')
 const get=Function('document',html.slice(html.indexOf('function cashLabel'),html.indexOf('function rows(){'))+';return cashActions')({documentElement:{lang:'uz'}})
 assert.match(get({uid:27}),/adjust\(27,false\).*Pul qo‘shish.*adjust\(27,true\).*Pul yechish/)
 assert.equal(get({uid:27,blocked:true}),'')
 assert.ok(html.includes('+cashActions(x)+'))
 console.log('PASS direct credit and debit buttons on unblocked accounts')
}
{
 const base='https://tezwallet-app.tezwallet-uz.workers.dev'
 const phone=(path,body,cookie='',origin=base)=>clientService.fetch(new Request(base+'/v2/'+path,{method:body?'POST':'GET',headers:{Origin:origin,cookie,'content-type':'application/json','CF-Connecting-IP':'192.0.2.151'},body:body?JSON.stringify(body):undefined}),serviceEnv)
 const landing=await (await phone('admin/')).text()
 assert.match(landing,/href="https:\/\/tezwallet-github-io.tezwallet-uz.workers.dev\/v2\/admin\/"/)
 assert.match(landing,/if\('true'==='true'\)/)
 assert.doesNotMatch(landing,/adminSnapshot/)
 assert.equal((await phone('api/admin',{code:pin})).status,403)
 assert.equal((await phone('api/overview',{},O.ticket)).status,403)
 assert.equal((await phone('api/deviceIssue',{},O.ticket)).status,404)
 assert.equal((await sendRoute('api/deviceIssue',ident,{})).status,403)
 const {pair}=(await callRoute('deviceIssue',{},O.ticket,true)).data
 assert.ok(pair)
 assert.equal((await phone('api/deviceEnroll',{pair},'','https://example.com')).status,403)
 const res=await phone('api/deviceEnroll',{pair})
 assert.equal(res.status,200)
 assert.equal((await phone('api/deviceEnroll',{pair})).status,403)
 const device=res.headers.get('set-cookie').split(';')[0]
 assert.match(device,/^__Host-tw2device=/)
 assert.match(await (await phone('admin/',null,device)).text(),/if\('false'==='true'\)/)
 assert.notEqual((await phone('api/overview',{},device)).status,200)
 const login=await phone('api/admin',{code:pin},device)
 assert.equal(login.status,200)
 const session=device+'; '+login.headers.get('set-cookie').split(';')[0]
 assert.equal((await phone('api/overview',{},session)).status,200)
 assert.match(await (await phone('admin/',null,session)).text(),/adminSnapshot/)
 await callRoute('deviceRevoke',{},O.ticket,true)
 assert.equal((await phone('api/overview',{},session)).status,403)
 console.log('PASS owner pairing, origin checks, single use, direct login and revocation')
}
{
 const report=(report,index=0,offset=0)=>callRoute('overview',{report,index,offset},O.ticket,true).then(x=>x.data)
 const sets=await report('sources')
 assert.ok(sets.available.some(x=>x.index===1))
 assert.equal((await sendRoute('api/overview',ident,{report:'accounts',index:0})).status,403)
 assert.equal((await sendRoute('api/overview',{...ident,cookie:O.ticket},{report:'accounts',index:-1})).status,400)
 assert.equal((await remote('api/overview',{report:'sources'},tokenUser)).status,404)
 assert.equal((await report('accounts',1)).rows[0].display,'Old')
 const current=await report('accounts')
 assert.equal(current.rows[0].display,'Alfa')
 assert.deepEqual(Object.keys(current.rows[0]).sort(),['balance','display','lastLogin','uid'])
 const log=await report('activity')
 assert.ok(log.rows.some(x=>x.kind==='grant'&&x.quantity>0))
 assert.ok(log.rows.some(x=>x.kind==='withdraw'&&x.manual))
 assert.ok(!JSON.stringify(log).includes('@example.invalid'))
 const ui=await router.fetch(new Request('https://localhost/v2/admin/',{headers:{...ident,cookie:O.ticket}}),env)
 const html=await ui.text()
 assert.match(html,/id="ledger"/)
 assert.match(html,/onclick="openReports\(\)"/)
 for(const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(script[1])
 console.log('PASS owner-only archive, reused IDs separated, minimal fields and trade details')
 const reports=readFileSync(new URL('./reports.html',import.meta.url),'utf8')
 const {summary,bounds,excelBook}=new Function(reports.slice(reports.indexOf('const dateTZ'),reports.indexOf('const el=id'))+';return {summary,bounds,excelBook}')()
 const options={date:'2027-01-02',period:'day',source:'Joriy'}
 const [start,end]=bounds(options.date,'day')
 assert.equal(start,Date.parse('2027-01-01T19:00:00Z'))
 assert.equal(bounds(options.date,'week')[0],Date.parse('2026-12-27T19:00:00Z'))
 assert.equal(bounds(options.date,'month')[1],Date.parse('2027-01-31T19:00:00Z'))
 const row={uid:1,display:'=1+1',kind:'deposit',delta:1000,status:'approved',created:start-100,finished:start}
 const dataset=[row,{...row,finished:end},{...row,kind:'withdraw',delta:-200},{...row,status:'pending',created:end-1,finished:null},{...row,status:'rejected'},{...row,kind:'buy',delta:-150},{...row,kind:'sell',delta:300},{...row,kind:'grant',delta:0,amount:1000}]
 const res=summary(dataset,options)
 assert.deepEqual(res.stats.map(x=>x[1]),[1000,200,800,7,150,300,950,1])
 assert.equal(summary(dataset,{...options,status:'pending'}).values.length,1)
 assert.equal(summary(dataset,{...options,uid:'3'}).values.length,0)
 assert.match(await excelBook(res).text(),/t="inlineStr"><is><t xml:space="preserve">=1\+1/)
 console.log('PASS Tashkent day, week, month, status and ID filters, cash versus trade and Excel safe text')
}
