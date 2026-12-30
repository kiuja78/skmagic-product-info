(function(){
'use strict';
const URL='https://xwffvupvmqwxmccqtyse.supabase.co', KEY='sb_publishable_7-hSfLOpjccDfqKoeRD0EA_SX4Iw6hx';
const COLORS={default:['#f6fbff','#ffffff','#172033','#337cf0'],ocean:['#ecf6fb','#ffffff','#143d56','#147aa7'],warm:['#faf4eb','#fffdf8','#43372b','#a95c33'],forest:['#edf6ef','#ffffff','#193b32','#26795b'],monochrome:['#f0f1f3','#ffffff','#262e3a','#48556a']};
const DEFAULT={theme:'default',background:COLORS.default[0],card:COLORS.default[1],text:COLORS.default[2],accent:COLORS.default[3],cardStyle:'rounded',fontScale:1,logoPath:'',bannerPath:'',intro:{enabled:true,videoPath:'',autoPlay:true,startDate:'',endDate:''}};
const mediaOk=(p,kind)=>typeof p==='string'&&new RegExp('^'+kind+'/[A-Za-z0-9_-]+\\.'+(kind==='intro'?'(?:mp4|webm)':'(?:png|jpg|webp)')+'$').test(p);
const dateOk=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
function normalize(o){
 o=o&&typeof o==='object'?o:{};const i=o.intro&&typeof o.intro==='object'?o.intro:{};
 const x={...DEFAULT,theme:Object.prototype.hasOwnProperty.call(COLORS,o.theme)||o.theme==='custom'?o.theme:'default',cardStyle:['rounded','compact','square'].includes(o.cardStyle)?o.cardStyle:'rounded',fontScale:[1,1.05,1.1].includes(Number(o.fontScale))?Number(o.fontScale):1,logoPath:mediaOk(o.logoPath,'logo')?o.logoPath:'',bannerPath:mediaOk(o.bannerPath,'banner')?o.bannerPath:'',intro:{enabled:i.enabled!==false,videoPath:mediaOk(i.videoPath,'intro')?i.videoPath:'',autoPlay:i.autoPlay!==false,startDate:dateOk(i.startDate)?i.startDate:'',endDate:dateOk(i.endDate)?i.endDate:''}};
 for(const [idx,n] of ['background','card','text','accent'].entries())x[n]=/^#[0-9a-f]{6}$/i.test(o[n])?o[n]:(COLORS[x.theme]||COLORS.default)[idx];
 return x;
}
function media(path){return /^(intro|logo|banner)\/[A-Za-z0-9_-]+\.(mp4|webm|png|jpg|webp)$/.test(path||'')?URL+'/storage/v1/object/public/skcalc-media/'+path:''}
async function request(path,{method='GET',token,body,headers={},timeout=15000,keepalive=false}={}){
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeout);
 try{const response=await fetch(URL+path,{method,headers:{apikey:KEY,...(token?{Authorization:'Bearer '+token}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{}),...headers},body:body===undefined?undefined:(body instanceof Blob?body:JSON.stringify(body)),signal:controller.signal,cache:'no-store',keepalive});
 const raw=await response.text();let result=null;try{result=raw?JSON.parse(raw):null;}catch{}
 if(!response.ok){const err=new Error(result?.message||result?.msg||'요청 실패 ('+response.status+')');err.status=response.status;throw err;}return result;
 }finally{clearTimeout(timer);}
}
async function getSettings(timeout=1300){const r=await request('/rest/v1/skcalc_settings?id=eq.1&select=settings',{timeout});return normalize(r?.[0]?.settings);}
function kstDate(d=new Date()){return new Date(d.getTime()+9*3600000).toISOString().slice(0,10)}
window.SKCloud={COLORS,DEFAULT,normalize,media,request,getSettings,kstDate};
})();
