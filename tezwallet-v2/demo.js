let promptEvent
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e})
field('install').onclick=async()=>{
 if(!promptEvent){field('guide').hidden=false;return}
 const e=promptEvent;promptEvent=null;await e.prompt()
}
if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)field('install').hidden=true
window.addEventListener('appinstalled',()=>field('install').hidden=true)
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
const key='tw-public-exercise-v2',fmt=n=>n.toLocaleString('ru-RU')+' so‘m'
let data={cash:0,log:[]}
try{const d=JSON.parse(localStorage.getItem(key));if(d&&Number.isSafeInteger(d.cash)&&Array.isArray(d.log))data=d}catch{}
function draw(){
 field('cash').value=fmt(data.cash)+' · '+(field('rate').valueAsNumber>=1?'$'+(data.cash/field('rate').valueAsNumber).toFixed(2):'Kursni tekshiring')
 field('log').replaceChildren(...data.log.map(msg=>{const li=document.createElement('li');li.textContent=msg;return li}))
}
function apply(sign){
 const n=field('amount').valueAsNumber,s=field('status')
 if(!Number.isSafeInteger(n)||n<1||!Number.isSafeInteger(data.cash+n*sign)){s.textContent='Musbat butun summani kiriting';return}
 if(data.cash+n*sign<0){s.textContent='Virtual mablag‘ yetarli emas';return}
 data.cash+=sign*n
 data.log=[new Date().toLocaleString('ru-RU')+(sign>0?'  +':'  −')+fmt(n),...data.log].slice(0,20)
 s.textContent='Virtual amal bajarildi'
 try{localStorage.setItem(key,JSON.stringify(data))}catch{s.textContent='Amal faqat shu oynada saqlanadi'}
 draw()
}
field('plus').onclick=()=>apply(1)
field('minus').onclick=()=>apply(-1)
field('rate').oninput=draw
draw()
