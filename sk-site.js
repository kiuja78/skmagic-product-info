(function(){
'use strict';
const C=window.SKCloud;if(!C)return;
const root=document.documentElement;
function apply(s){
 if(s.theme!=='default'||s.cardStyle!=='rounded'||s.fontScale!==1){
  root.dataset.skTheme='custom';root.dataset.skCard=s.cardStyle;
  for(const n of ['background','card','text','accent'])root.style.setProperty('--sk-'+n,s[n]);
  root.style.setProperty('--sk-font',s.fontScale);
 }
 const logo=document.querySelector('.brand img'),banner=document.getElementById('skAdminBanner');
 if(logo&&s.logoPath){const old=logo.src;logo.addEventListener('error',()=>{logo.src=old},{once:true});logo.src=C.media(s.logoPath);}
 if(banner&&s.bannerPath){banner.addEventListener('error',()=>{banner.hidden=true},{once:true});banner.src=C.media(s.bannerPath);banner.hidden=false;}
}
let visitor,session,queue=[],timer=0,lastEvent=0,sending=false;const uuid=()=>crypto.randomUUID?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('').replace(/^(........)(....)(....)(....)(............)$/,'$1-$2-$3-$4-$5');
const validId=x=>/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(x||'');
try{visitor=localStorage.getItem('skcalc_visitor');if(!validId(visitor)){visitor=uuid();localStorage.setItem('skcalc_visitor',visitor);}}
catch{visitor=uuid();}
function sessionId(){try{let x=JSON.parse(sessionStorage.getItem('skcalc_session')||'{}');if(!validId(x.id)||Date.now()-x.at>1800000)x.id=uuid();x.at=Date.now();sessionStorage.setItem('skcalc_session',JSON.stringify(x));return x.id;}catch{return session||uuid();}}
session=sessionId();
const device=()=>/iPad|Tablet/i.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1)?'tablet':/Android|iPhone|Mobile/i.test(navigator.userAgent)?'mobile':'desktop';
const clean=(x,max,rx)=>{x=String(x||'').trim();return x.length<=max&&rx.test(x)?x:''};
const modelRx=/^[A-Za-z0-9가-힣 _()./-]*$/,catRx=/^[A-Za-z0-9가-힣 _()-]*$/;
function product(id){try{return typeof products!=='undefined'?products.find(p=>String(p.apiId)===String(id)):null;}catch{return null;}}
function byModel(m){try{return typeof products!=='undefined'?products.find(p=>String(p.model)===m):null;}catch{return null;}}
function emit(event,p=null,value=''){
 if(!visitor||queue.length>=60)return;
 session=sessionId();queue.push({visitor,session_id:session,event,model:clean(p?.model,80,modelRx),category:clean(p?.category,40,catRx),value:clean(value,40,modelRx),device:device()});
 if(!timer)timer=setTimeout(flush,700);
}
function flush(){clearTimeout(timer);timer=0;if(sending||!queue.length)return;const batch=queue.splice(0,30);sending=true;C.request('/rest/v1/skcalc_events',{method:'POST',body:batch,headers:{Prefer:'return=minimal'},timeout:6000,keepalive:true}).catch(()=>{}).finally(()=>{sending=false;if(queue.length&&!timer)timer=setTimeout(flush,700);});}
document.addEventListener('sk:intro-activity',e=>{if(['intro_start','intro_complete','intro_skip','intro_error'].includes(e.detail))emit(e.detail);});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 const attrs=[['calc','product_price'],['official','product_detail'],['productReview','product_review'],['photo','product_photo']];
 for(const [k,event] of attrs)if(b.dataset[k]!==undefined){const p=product(b.dataset[k]);if(p)emit(event,p);return;}
 const p=byModel(document.getElementById('selModel')?.textContent.trim());
 if(['officialBtn','officialImageBtn','sheetReviewBtn','addBtn'].includes(b.id)&&p)emit(b.id==='sheetReviewBtn'?'product_review':b.id==='addBtn'?'cart_add':'product_detail',p);
 if(b.id==='photoViewerOfficial'){const q=byModel(document.getElementById('photoViewerModel')?.textContent.trim());if(q)emit('product_detail',q);}
 if(p&&b.dataset.dim==='contractYears'&&/^\d{1,2}$/.test(b.dataset.val))emit('term',p,b.dataset.val+'년');
 if(p&&b.dataset.rateCustomer)emit('customer',p,b.dataset.rateCustomer);
},true);
let searchTimer,lastSearchModel='';
document.getElementById('searchInput')?.addEventListener('input',e=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{const q=e.target.value.trim().toLowerCase();if(!q){lastSearchModel='';return;}try{let p=products.find(p=>String(p.model).toLowerCase()===q||String(p.title).toLowerCase()===q);if(p&&p.model!==lastSearchModel){lastSearchModel=p.model;emit('product_search',p);}}catch{}},700);});
emit('visit');
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush();});
window.addEventListener('pagehide',flush);
setInterval(()=>{if(document.visibilityState==='visible')emit('heartbeat');},60000);
C.getSettings().catch(()=>C.normalize({})).then(s=>{try{apply(s);}finally{window.SKStartIntro?.(s);}});
})();
