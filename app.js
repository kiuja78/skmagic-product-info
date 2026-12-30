const ARCHIVE=window.SK_MONTH_ARCHIVE||{};
const DEFAULT_MONTH=window.SK_DEFAULT_MONTH||Object.keys(ARCHIVE).sort().reverse()[0];
const CART_KEY='sk_v611_cart';
let products=[];
let promos=[];
let priceDB={};
let finalRates={};
let referencePolicy={};

const $=s=>document.querySelector(s);
const fmt=n=>Number(n||0).toLocaleString('ko-KR')+'원';
const unique=arr=>[...new Set((arr||[]).filter(v=>v!==undefined&&v!==null&&v!==''))];

const state={
  month:localStorage.getItem('sk_selected_month')||DEFAULT_MONTH,
  category:'전체',sub:'전체',search:'',product:null,
  sel:{}, customerType:null, rateCustomer:null, promoId:null, promoOptOut:null, commissionType:null,
  cart:JSON.parse(localStorage.getItem(CART_KEY)||'[]'),
  frameProductId:null, frameEnabled:false, frameHalfOptOut:false,
  photo:{product:null,images:[],index:0}
};
const cats=['전체','프로모션','12월 변경','정수기','공기청정기','비데','매트리스','나무엑스'];

function monthText(){
  const [y,m]=(state.month||'').split('-');
  return y&&m?`${y}.${m}`:state.month;
}
function promoMonthText(){
  const m=Number((state.month||'').split('-')[1]||0);
  return m?`${m}월`:'';
}
function loadMonth(month){
  const snap=ARCHIVE[month]||ARCHIVE[DEFAULT_MONTH];
  if(!snap)return;
  state.month=month in ARCHIVE?month:DEFAULT_MONTH;
  products=snap.products||[];
  promos=(snap.promotions||{}).entries||[];
  priceDB=(snap.contractPrices||{}).products||{};
  finalRates=snap.finalRates||{};
  referencePolicy=snap.referencePolicy||{};
  localStorage.setItem('sk_selected_month',state.month);
}
function subtype(p){
  const t=`${p.title||''} ${p.spec||''} ${p.features||''}`;
  if(p.category==='정수기'){if(t.includes('얼음물')||t.includes('얼음정수기')||p.model==='WPU-IC110F')return'얼음';if(t.includes('초소형'))return'초소형';if(t.includes('직수'))return'직수형';if(t.includes('스탠드')||t.includes('그랜드'))return'스탠드형';return'일반형'}
  if(p.category==='공기청정기'){if(t.includes('올클린 디 아트'))return'올클린 디 아트';if(t.includes('올클린'))return'올클린';if(t.includes('코어'))return'코어';if(t.includes('슈퍼'))return'슈퍼';return'기타'}
  if(p.category==='비데'){if(p.model==='BID-060N')return'풀스텐 베이직';if(t.includes('올클린'))return'올클린 케어';if(t.includes('풀스텐 케어'))return'풀스텐 케어';if(t.includes('스파'))return'스파';if(t.includes('파워업'))return'파워업';return'기타'}
  if(p.category==='매트리스')return p.title.includes('매트리스')?'매트리스':'프레임';
  return'';
}
function quickFeatures(p){
  if(Array.isArray(p.quickFeatures))return p.quickFeatures.slice(0,5);
  if(p.model==='WPU-IAC606')return['냉수','온수','정수','얼음','미네랄'];
  const s=`${p.spec||''} ${p.features||''}`;
  const out=[];
  ['냉수','온수','정수','얼음','미네랄','직수','UV','살균','AI','저소음'].forEach(k=>{if(s.includes(k)&&!out.includes(k))out.push(k)});
  return out.slice(0,5);
}
function productPromos(p){return promos.filter(x=>(x.apiIds||[]).includes(p.apiId));}
function tariffRows(p){return finalRates[String(p.apiId)]||[];}
function promoDisplayLabel(pr){
  if(pr.group==='반값' && pr.discountMonths) return `${pr.discountMonths}개월 반값`;
  if(pr.customerType==='크로스/재구독') return '크로스/재구독';
  if(pr.customerType==='타사보상') return '타사보상';
  return pr.group||'프로모션';
}
function renderPromoSummary(p){
  // 매트리스·프레임은 사이즈 및 계약기간별로 요금이 달라서,
  // 카드에 무작위 첫 번째 프로모션 금액을 노출하면 SS/Q/K 가격으로 오해할 수 있습니다.
  if(state.month>='2026-11' && p.category==='매트리스' && productPromos(p).length){
    return '<div class="mattress-card-price-notice">6개월 반값 대상 · 사이즈·약정·유형 선택 후 정확한 금액 확인</div>';
  }
  const ps=productPromos(p);
  if(!ps.length) return '';
  if(state.month>='2026-12'){
    const groups=new Map();
    for(const pr of ps){
      const key=JSON.stringify([pr.customerType,promoDisplayLabel(pr)]);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(pr);
    }
    return `<div class="promo-mini-list">${[...groups.values()].map(group=>{
      const first=group[0], years=unique(group.map(pr=>Number(pr.contractYears)).filter(Boolean)).sort((x,y)=>x-y);
      const amounts=group.map(pr=>Number(pr.promoPrice)).filter(n=>n>0);
      const low=Math.min(...amounts),high=Math.max(...amounts);
      return `<div class="promo-mini dec-promo-mini"><span>${first.customerType||''}${years.length?' · '+years.join('·')+'년':''} · ${promoDisplayLabel(first)}</span><strong>${amounts.length?(low===high?fmt(low):fmt(low)+'~'+fmt(high)):'조건 확인'}</strong></div>`;
    }).join('')}</div>`;
  }
  const seen=new Set();
  const rows=ps.filter(pr=>{
    const key=`${pr.customerType||''}|${promoDisplayLabel(pr)}|${pr.promoPrice}`;
    if(seen.has(key)) return false;
    seen.add(key); return true;
  }).slice(0,4);
  return `<div class="promo-mini-list">${rows.map(pr=>`
    <div class="promo-mini">
      <span>${pr.customerType?pr.customerType+' · ':''}${promoDisplayLabel(pr)}</span>
      <strong>${fmt(pr.promoPrice)}</strong>
    </div>`).join('')}</div>`;
}
function entry(p){return priceDB[String(p.apiId)]||{rows:[],memberships:[]};}
function availableYears(p){return unique([...(state.month>='2026-12'?[]:entry(p).rows.map(r=>r.contractYears)),...tariffRows(p).map(r=>r.contractYears)]).sort((a,b)=>a-b);}
function priceRange(p){
  const a=tariffRows(p).flatMap(r=>Object.values(r.pricesByCustomer||{})).filter(Boolean);
  if(!a.length)return '첨부 최종가격표 미확인';
  return Math.min(...a)===Math.max(...a)?fmt(a[0]):`${fmt(Math.min(...a))} ~ ${fmt(Math.max(...a))}`;
}
function subFilters(c){
  if(c==='12월 변경')return ['전체','정수기','공기청정기','비데','매트리스','나무엑스'];
  if(c==='프로모션')return['전체','정수기','공기청정기','비데','매트리스'];
  if(c==='정수기')return['전체','직수형','초소형','얼음','스탠드형','일반형'];
  if(c==='공기청정기')return['전체','올클린 디 아트','올클린','코어','슈퍼','기타'];
  if(c==='비데')return['전체','올클린 케어','풀스텐 케어',...(products.some(p=>p.model==='BID-060N')?['풀스텐 베이직']:[]),'스파','파워업','기타'];
  return[];
}
function mattressSizes(p){return unique([...entry(p).rows.map(r=>r.size),...tariffRows(p).map(r=>r.size)]);}
function sizeLabel(s){return s==='SS'?'슈퍼싱글(SS)':s==='Q'?'퀸(Q)':s==='K'?'킹(K)':s;}
function photoImages(p){return unique([...(p.galleryImages||[]),p.cover].filter(Boolean));}
function handleProductPhotoError(img){
  const p=products.find(x=>String(x.apiId)===String(img.dataset.photoApi))||state.photo?.product||state.product;
  if(!p){img.style.display='none';return;}
  const alternatives=photoImages(p);
  const tried=(img.dataset.triedSources||'').split('|').filter(Boolean);
  const active=img.getAttribute('src')||'';
  if(active&&!tried.includes(active))tried.push(active);
  img.dataset.triedSources=tried.join('|');
  const next=alternatives.find(u=>!tried.includes(u));
  if(next){img.src=next;return;}
  img.style.display='none';
  img.closest('.photo')?.classList.add('photo-unavailable');
}


function renderCats(){
  $('#categoryChips').innerHTML=cats.filter(c=>c!=='12월 변경'||state.month==='2026-12').map(c=>{
    const label=c==='프로모션'?`🔥 ${promoMonthText()} 프로모션`:c;
    return `<button class="chip ${c==='프로모션'?'promo':''} ${state.category===c?'active':''}" data-cat="${c}">${label}</button>`;
  }).join('');
  document.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{
    state.category=b.dataset.cat; state.sub='전체';
    $('#listTitle').textContent=state.category==='전체'?'전체 제품':state.category==='프로모션'?`${promoMonthText()} 프로모션`:state.category;
    renderCats();renderSub();renderProducts();
  });
}
function renderSub(){
  const a=subFilters(state.category),w=$('#subFilter');
  if(!a.length){state.sub='전체';w.classList.add('hidden');return}
  w.classList.remove('hidden');
  $('#subTitle').textContent=state.category==='프로모션'?'프로모션 제품군':'세부구분';
  $('#subHelp').textContent=state.category==='프로모션'?'제품군별로 보기':'';
  $('#subChips').innerHTML=a.map(x=>`<button class="sub-chip ${state.sub===x?'active':''}" data-sub="${x}">${x}</button>`).join('');
  document.querySelectorAll('[data-sub]').forEach(b=>b.onclick=()=>{state.sub=b.dataset.sub;renderSub();renderProducts()});
}
function filtered(){
  const q=state.search.trim().toLowerCase();
  return products.filter(p=>{
    if(state.category==='프로모션'){
      if(!productPromos(p).length)return false;
      if(state.sub!=='전체'&&p.category!==state.sub)return false;
    }else{
      if(state.category!=='전체'&&p.category!==state.category)return false;
      if(state.sub!=='전체'){
        if(subtype(p)!==state.sub)return false;
      }
    }
    return !q||`${p.title} ${p.model} ${p.spec||''} ${p.features||''}`.toLowerCase().includes(q);
  });
}

let decemberChangeType='전체';
function renderDecemberChanges(){
  const all=ARCHIVE['2026-12']?.decemberChanges||[], q=state.search.trim().toLowerCase();
  const scoped=all.filter(x=>(state.sub==='전체'||x.category===state.sub)&&(!q||`${x.model} ${x.title} ${x.condition} ${x.field}`.toLowerCase().includes(q)));
  const types=['전체','신제품','프로모션','구독료','타사보상','수수료','계약조건','표기정정'];
  const rows=scoped.filter(x=>decemberChangeType==='전체'||x.type===decemberChangeType);
  const groups=new Map();for(const x of rows){if(!groups.has(x.apiId))groups.set(x.apiId,[]);groups.get(x.apiId).push(x);}
  $('#count').textContent=`${groups.size}개 제품 · ${rows.length}개 변경`;
  const grid=$('#productGrid');grid.classList.add('changes-grid');
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  grid.innerHTML=`<section class="change-intro"><small>MONTHLY UPDATE · 2026.11 → 2026.12</small><h3>12월 달라진 내용만 모아보기</h3><p>동일 모델·고객유형·계약조건끼리 비교했습니다. 변경 없는 조건은 표시하지 않습니다.</p><div class="change-tabs">${types.map(t=>`<button data-change-type="${t}" class="${t===decemberChangeType?'active':''}">${t} <span>${t==='전체'?scoped.length:scoped.filter(x=>x.type===t).length}</span></button>`).join('')}</div></section>`+
  (groups.size?[...groups.values()].map(group=>{const first=group[0];return `<article class="change-card"><div class="change-card-head"><div><small>${esc(first.category)} · ${esc(first.model)}</small><h3>${esc(first.title)}</h3></div><button data-change-open="${first.apiId}">12월 상세 ›</button></div><div class="change-head"><span>변경 항목</span><span>11월</span><span>12월</span></div>${group.map(x=>`<div class="change-line"><div><b>${esc(x.field)}</b><small>${esc(x.condition)}</small><em>${esc(x.type)}${x.source?' · '+esc(x.source):''}</em></div><span class="change-before">${esc(x.before)}</span><strong class="change-after">${esc(x.after)}</strong></div>`).join('')}</article>`;}).join(''):'<div class="cart-empty">해당 조건에서 변경된 내용이 없습니다.</div>')+
  `<details class="change-notes"><summary>원본 확인 필요 사항</summary>${(ARCHIVE['2026-12']?.decemberSourceNotes||[]).map(x=>`<p>${esc(x)}</p>`).join('')}</details>`;
  grid.querySelectorAll('[data-change-type]').forEach(b=>b.onclick=()=>{decemberChangeType=b.dataset.changeType;renderDecemberChanges();});
  grid.querySelectorAll('[data-change-open]').forEach(b=>b.onclick=()=>openSheet(Number(b.dataset.changeOpen)));
}

function renderProducts(){
  if(state.category==='12월 변경'){renderDecemberChanges();return;}
  $('#productGrid').classList.remove('changes-grid');
  const list=filtered();
  $('#count').textContent=`${list.length}개`;
  $('#productGrid').innerHTML=list.length?list.map(p=>{
    const years=availableYears(p); const prom=productPromos(p).length; const special=entry(p).rows.some(r=>r.pricingType==='사용연차');
    return `<article class="card">
      <div class="card-main">
        <button class="photo" data-photo="${p.apiId}" type="button">
          <img src="${p.cover||''}" data-photo-api="${p.apiId}" alt="${p.title}" referrerpolicy="no-referrer" onerror="handleProductPhotoError(this)">
          <span class="zoom-badge">확대</span>
        </button>
        <div>
          <div class="badges"><i>${p.category}</i><i>${subtype(p)}</i>${prom?`<i class="hot">🔥 ${promoMonthText()} 혜택</i>`:''}</div>
          <h3>${p.title}</h3><div class="model">${p.model}</div>
          <div class="feature-row">${quickFeatures(p).map(x=>`<span class="feature">${x}</span>`).join('')}</div>
          <div class="contract-summary">
            <b>${special?'사용연차별 가격':years.length?`의무사용 ${years.join('·')}년`:'계약가격'}</b>
            <p>${special?'연차별 가격 별도 확인':`${promoMonthText()} 요금표 ${priceRange(p)} · 고객유형·약정별 선택`}</p>
          </div>
          ${renderPromoSummary(p)}
        </div>
      </div>
      <div class="card-actions"><button data-official="${p.apiId}" type="button" ${officialDetailUrl(p)?'':'disabled title="제품별 공식 상세 웹기술서 링크가 확인되지 않았습니다"'}>${officialButtonText(p)}</button><button class="calc" data-calc="${p.apiId}" type="button">가격 · 수수료</button><button class="review-entry" data-product-review="${p.apiId}" type="button">사용 후기</button></div>
    </article>`;
  }).join(''):'<div class="cart-empty" style="grid-column:1/-1">조건에 맞는 제품이 없습니다.</div>';
  document.querySelectorAll('[data-photo]').forEach(b=>b.onclick=()=>openPhotoViewer(Number(b.dataset.photo)));
  document.querySelectorAll('[data-official]').forEach(b=>b.onclick=()=>openOfficial(Number(b.dataset.official)));
  document.querySelectorAll('[data-calc]').forEach(b=>b.onclick=()=>openSheet(Number(b.dataset.calc)));
  document.querySelectorAll('[data-product-review]').forEach(b=>b.onclick=()=>openProductReviews(products.find(p=>p.apiId===Number(b.dataset.productReview))));
}
// 제품 상세는 공식몰 전체 화면보다 별도의 SK매직 e-카탈로그 웹기술서를 우선합니다.
// 11월 추가 모델 중 같은 공식 문서에 모델명이 명시된 제품은 해당 문서를 공유합니다.
// 임의의 상세 URL은 만들지 않으며, 확인되지 않은 모델은 버튼을 비활성화합니다.
const SHARED_OFFICIAL_DETAILS={
  'WPU-TDC104':'WPU-TDC114',  // 문서명: TDC114,104,10R
  'WPU-TDC10R':'WPU-TDC114',  // 문서명: TDC114,104,10R
  'WPU-TDF104':'WPU-TDF114',  // 문서명: TDF104,114
  'WPU-B710F':'WPU-B700F (NANO)', // 문서명: WPUB700FRENW,WPUB710FRENW
  'ACL-22C1ASKOB':'ACL-22C1A' // 디 아트 ACL-22C 제품군 공용 문서
};
const NAMUHX_A1_DETAIL='https://www.namuhx.com/a1';
function officialDetailUrl(p){
  if(!p)return '';
  if(p.model==='WRB-NAMUX')return NAMUHX_A1_DETAIL;
  const shared=SHARED_OFFICIAL_DETAILS[p.model];
  const sharedProduct=shared?products.find(x=>x.model===shared):null;
  const url=p.officialDetailUrl||sharedProduct?.officialDetailUrl||'';
  // 일반 제품은 공식 SK매직 웹기술서 또는 검증된 내부 상세만 허용합니다.
  if(p.model==='BID-060N' && p.localDetailUrl==='?productDetail=BID-060N') return p.localDetailUrl;
  return /^https:\/\/ebookimage\.skmagic\.com\/images\/.+\.html(?:[?#].*)?$/i.test(url)?url:'';
}
function officialButtonText(p,long=false){
  if(p?.model==='BID-060N' && p.localDetailUrl)return long?'제품 상세 안내 ↗':'제품 상세';
  return officialDetailUrl(p)?(p?.model==='WRB-NAMUX'?(long?'나무엑스 공식 제품상세':'공식 상세'):(long?'SK매직 공식 제품상세 ↗':'공식 상세')):'상세자료 미등록';
}
function setOfficialButton(btn,p,long=false){
  const url=officialDetailUrl(p);
  btn.disabled=!url;
  btn.textContent=officialButtonText(p,long);
  btn.title=url?(p?.model==='WRB-NAMUX'?'나무엑스 제품 상세·리뷰·영상 보기':p?.model==='BID-060N'?'제품 상세 안내 열기 (공식 웹기술서 미확인)':'공식몰 메뉴 없이 제품별 상세 웹기술서 열기'):'제품별 공식 웹기술서 링크가 확인되지 않았습니다';
}
function openOfficial(id){
  const p=products.find(x=>x.apiId===id);
  if(p?.model==='WRB-NAMUX'){openProductReviews(p,'details');return;}
  const url=officialDetailUrl(p);
  if(url) window.open(url,'_blank','noopener,noreferrer');
  else toast('이 모델의 공식 상세 웹기술서는 아직 등록되지 않았습니다.');
}
function closeSheet(){$('#sheet').classList.add('hidden');$('#backdrop').classList.add('hidden');document.body.style.overflow='';}
$('#closeSheet').onclick=closeSheet; $('#backdrop').onclick=closeSheet; $('#officialBtn').onclick=()=>state.product&&openOfficial(state.product.apiId); $('#officialImageBtn').onclick=()=>state.product&&openPhotoViewer(state.product.apiId,true);

function openPhotoViewer(id){
  const p=products.find(x=>x.apiId===id)||state.product;
  if(!p) return;
  state.photo={product:p,images:photoImages(p),index:0};
  const viewer=$('#photoViewer');
  $('#photoViewerTitle').textContent=p.title||'';
  $('#photoViewerModel').textContent=p.model||'';
  renderPhotoViewer();
  viewer.classList.remove('hidden');
  document.body.style.overflow='hidden';
}
function renderPhotoViewer(){
  const {product,images,index}=state.photo;
  const url=images[index]||product?.cover||'';
  $('#photoViewerImage').src=url;
  $('#photoViewerImage').alt=product?.title||'제품 사진';
  $('#photoViewerImage').dataset.photoApi=String(product?.apiId||'');$('#photoViewerImage').dataset.triedSources='';$('#photoViewerImage').style.display='';$('#photoViewerImage').onerror=()=>handleProductPhotoError($('#photoViewerImage'));
  $('#photoViewerThumbs').innerHTML=images.map((src,i)=>`<button type="button" class="${i===index?'active':''}" data-photo-index="${i}"><img src="${src}" alt="썸네일 ${i+1}" referrerpolicy="no-referrer" onerror="this.parentElement.remove()"></button>`).join('');
  document.querySelectorAll('[data-photo-index]').forEach(b=>b.onclick=()=>{state.photo.index=Number(b.dataset.photoIndex); renderPhotoViewer();});
  setOfficialButton($('#photoViewerOfficial'),product,true);
  $('#photoViewerOfficial').onclick=()=>product&&openOfficial(product.apiId);
}
function closePhotoViewer(){ $('#photoViewer').classList.add('hidden'); if($('#sheet').classList.contains('hidden')) document.body.style.overflow=''; }
$('#photoViewerClose').onclick=closePhotoViewer; $('#photoViewerCloseBg').onclick=closePhotoViewer;

const dimensions=[['variant','제품/필터'],['size','사이즈'],['management','관리방식'],['plan','케어/요금제'],['visitCycleMonths','관리주기'],['contractYears','의무사용기간']];
function labelVal(k,v){ if(k==='size')return sizeLabel(v); if(k==='visitCycleMonths')return Number(v)===0?'무방문':`${v}개월`; if(k==='contractYears')return `${v}년`; if(k==='plan')return String(v).toUpperCase(); return v; }
// The 10월 final-price photos define customer-specific tariff conditions.
// Keep e-book contractual conditions only when they do not duplicate a photo condition.
function standardRows(){
  // The October reference-site tariff defines which contract conditions can be selected.
  // Mixing unrelated e-book summary rows into that selector silently hid Lite packages.
  const sheet=tariffRows(state.product);
  if(sheet.length)return sheet.map(r=>({...r,price:0}));
  if(state.month>='2026-11')return []; // 11월 미등록 제품에 10월 계약조건을 보여주지 않습니다.
  return entry(state.product).rows.filter(r=>!r.pricingType).map(r=>({...r,sourceType:'ebook-only-unmatched'}));
}
function rowConditionsMatch(rate,row){
  if(!rate||!row)return false;
  const same=(k)=>rate[k]==null||row[k]==null||String(rate[k])===String(row[k]);
  if(!['size','management','contractYears','variant','plan'].every(same))return false;
  if(rate.visitCycleMonths!=null&&row.visitCycleMonths!=null&&Number(rate.visitCycleMonths)!==Number(row.visitCycleMonths))return false;
  return true;
}
function chosenFinalRate(row){
  if(!row)return null;
  const all=tariffRows(state.product);
  const match=all.filter(r=>rowConditionsMatch(r,row));
  const exact=match.find(r=>r.visitCycleMonths===row.visitCycleMonths&&r.size===row.size&&r.management===row.management&&r.plan===row.plan&&r.variant===row.variant);
  return exact||match[0]||null;
}
const rateGroups={
  '신규':['신규단품','신규'],
  '크로스':['크로스','크로스/재구독/우대','재구독/우대'],
  '패키지':['패키지','크로스/재구독/우대','재구독/우대'],
  '재구독':['재구독단품','재구독/우대','크로스/재구독/우대'],
  '재구독패키지':['재구독패키지','재구독패키지/우대패키지'],
  '우대':['재구독단품','재구독/우대','크로스/재구독/우대'],
  '우대패키지':['재구독패키지','재구독패키지/우대패키지'],
  '타사보상':['타사보상'],
  '기본최종':['기본최종','기본 최종구독료']
};
const refTypeOrder=['신규','크로스','패키지','재구독','재구독패키지','우대','우대패키지','타사보상','기본최종'];
const typeLabels={'신규':'신규 단품','재구독':'재구독 단품','기본최종':'단일 구독료'};
function customerPrice(rate,type){
  if(!rate)return null;
  const obj=rate.pricesByCustomer||{};
  for(const k of [...(rateGroups[type]||[]),type]){
    const val=obj[k];if(val!==undefined&&val!==null&&Number(val)>0)return Number(val);
  }
  return null;
}
function eligibleRateTypes(rate){
  if(!rate)return [];
  return refTypeOrder.filter(t=>{
    // 11월 원본에는 우대/우대패키지 별도 열이 없습니다.
    // 지난달 관행으로 재구독 가격을 복제하지 않습니다.
    if(state.month>='2026-11' && (t==='우대'||t==='우대패키지')){
      return Object.prototype.hasOwnProperty.call(rate.pricesByCustomer||{},t);
    }
    return customerPrice(rate,t)!=null;
  });
}
function chooseRateCustomer(rate){
  const types=eligibleRateTypes(rate);
  if(!types.includes(state.rateCustomer))state.rateCustomer=types.includes('신규')?'신규':types[0]||null;
}
function saleTypeForCustomer(t){
  return ({'신규':'신규','타사보상':'타사보상','크로스':'크로스','패키지':'패키지','재구독':'교체','재구독패키지':'교체','우대':'교체','우대패키지':'패키지'})[t]||'신규';
}
function mallBase(row){
  if(!row||!state.product)return 0;
  const v=state.product.prices||{};
  if(row.management==='방문형')return Number(v.beforePriceVisit||v.beforePrice||0);
  if(row.management==='셀프형')return Number(v.beforePriceSelf||v.beforePrice||0);
  return Number(v.beforePrice||0);
}
const tariffGroupSections=[
  {title:'신규 · 크로스 · 패키지',css:'rate-group-primary',types:['신규','크로스','패키지']},
  {title:'재구독',css:'rate-group-pair',types:['재구독','재구독패키지']},
  {title:'우대',css:'rate-group-pair',types:['우대','우대패키지']},
  {title:'타사보상',css:'rate-group-single',types:['타사보상']},
  {title:'구독료',css:'rate-group-single',types:['기본최종']}
];
// Mattress and frame are independent rental lines. Matching uses mattress size
// and obligation years only: care visit frequency belongs to the mattress.
function isMattressCore(p){
  return p?.category==='매트리스' && /^MAT-SM(430|230|730)$/.test(String(p.model||''));
}
function frameProducts(){
  const order=['MAT-SF520','MAT-SF530','MAT-SH520','MAT-SH530','MAT-SH510'];
  return order.map(m=>products.find(p=>p.model===m)).filter(Boolean);
}
function frameRateFor(p,row){
  if(!p||!row||!row.size||!row.contractYears) return null;
  return tariffRows(p).find(x=>x.size===row.size && Number(x.contractYears)===Number(row.contractYears))||null;
}
function frameCustomerPrice(frameRow){
  if(!frameRow)return null;
  const exact=customerPrice(frameRow,state.rateCustomer);
  // 11월에는 고객유형별 별도 가격을 임의로 대체하면 안 됩니다.
  return exact??(state.month>='2026-11'?null:customerPrice(frameRow,'기본최종'));
}
function selectedFrameData(row){
  if(!isMattressCore(state.product)||!state.frameEnabled||!state.frameProductId)return null;
  const p=frameProducts().find(x=>x.apiId===state.frameProductId);
  if(!p)return null;
  const frameRow=frameRateFor(p,row);
  const amount=frameCustomerPrice(frameRow);
  return frameRow&&amount!=null?{product:p, row:frameRow, monthly:amount}:null;
}
// 11월 프레임 역시 원본 표에 '신규/재구독 6개월 반값' 별도 가격이 존재합니다.
function frameHalfOffer(frame){
  if(state.month<'2026-11'||!frame||!['신규','재구독'].includes(state.rateCustomer))return null;
  return productPromos(frame.product).find(pr=>
    pr.customerType===state.rateCustomer && pr.promoSize===frame.row.size &&
    Number(pr.contractYears)===Number(frame.row.contractYears) &&
    Number(pr.discountMonths)===6 && Number(pr.basePriceInPromo)===Number(frame.monthly))||null;
}
function bundleMonthData(row){
  const frame=selectedFrameData(row), promo=selectedPromo();
  const tariff=customerPrice(chosenFinalRate(row),state.rateCustomer);
  if(tariff==null)return {frame,tariff:null};
  const mattressAfter=promo
    ? Number(promo.discountMonths?(promo.priceAfterDiscount||promo.basePriceInPromo||tariff):promo.promoPrice||tariff)
    : Number(tariff);
  const mattressIntro=promo?.discountMonths?Number(promo.promoPrice):mattressAfter;
  const frameOffer=frame&&!state.frameHalfOptOut?frameHalfOffer(frame):null;
  const frameAfter=frame?.monthly||0, frameIntro=frameOffer?Number(frameOffer.promoPrice):frameAfter;
  const promoMonths=Math.max(Number(promo?.discountMonths||0),Number(frameOffer?.discountMonths||0));
  return {frame,promo,frameOffer,tariff,mattressAfter,mattressIntro,frameAfter,frameIntro,
    before:Number(tariff)+frameAfter, first:mattressIntro+frameIntro,
    after:mattressAfter+frameAfter, promoMonths};
}
// V6.11.10: 매트리스 할인 전 정상가와 실제 고객유형별 계약 월 구독료를 명확하게 구분합니다.
// 화면의 연도별 가격은 JSON에 저장된 동일 행의 pricesByCustomer만 사용합니다.
function renderMattressPriceComparison(row){
  const box=$('#mattressPriceCompare'), status=$('#mattressConditionStatus');
  const enabled=state.month>='2026-11'&&isMattressCore(state.product)&&!!row;
  box.classList.toggle('hidden',!enabled);
  status.classList.toggle('hidden',!enabled);
  $('.official-price').classList.toggle('mattress-normal',enabled);
  if(!enabled){box.innerHTML='';status.innerHTML='';return;}
  const rates=tariffRows(state.product), t=state.rateCustomer;
  const sameCondition=(r)=>r.size===row.size&&r.management===row.management&&
    Number(r.visitCycleMonths)===Number(row.visitCycleMonths) && r.plan===row.plan;
  const matching=rates.filter(sameCondition);
  const contractYears=[...new Set(matching.map(r=>Number(r.contractYears)))].sort((x,y)=>x-y);
  const management=Number(row.visitCycleMonths)===0?'무방문':`${row.visitCycleMonths}개월 방문`;
  const label=typeLabels[t]||t||'고객유형 미선택';
  const selectedMonthly=customerPrice(chosenFinalRate(row),t);
  status.innerHTML=`<div class="mattress-status-top"><b>현재 선택된 계약조건</b><small>${promoMonthText()} 원본 요금표 기준 · 프레임 별도</small></div>
    <strong>${sizeLabel(row.size)} · ${management} · 의무 ${row.contractYears}년</strong>
    <div class="mattress-status-bottom"><span>${label} 월 구독료 (반값 전)</span><b>${selectedMonthly!=null?fmt(selectedMonthly):'금액 미확인'}</b></div>`;
  const cells=contractYears.map(year=>{
    const rate=matching.find(r=>Number(r.contractYears)===year);
    const actual=customerPrice(rate,t);
    const normal=Number(rate?.sheetNormalPrice||0);
    const selected=Number(row.contractYears)===year;
    return `<button type="button" class="mattress-year-cell ${selected?'selected':''}" data-mattress-year="${year}" aria-pressed="${selected}" aria-label="${label} ${year}년 ${actual!=null?fmt(actual):'금액 미확인'} 선택">
      <span class="mattress-year-name">${year}년${selected?' · 선택':''}</span>
      <strong>${actual!=null?fmt(actual):'금액 미확인'}</strong>
      ${normal>0?`<small>정상가 <s>${fmt(normal)}</s></small>`:''}
    </button>`;
  });
  box.innerHTML=`<div class="mattress-compare-title"><b>${label} 월 구독료 (반값 전)</b><small>${sizeLabel(row.size)} · ${management} · 프레임 제외</small></div>
    <div class="mattress-year-grid">${cells.join('')}</div>
    <p>연도를 누르면 해당 약정으로 변경됩니다. 굵은 금액은 현재 고객유형별 월 구독료이며, 취소선은 정상가입니다. 6개월 반값 등 프로모션은 아래에서 별도 확인하세요.</p>`;
  document.querySelectorAll('[data-mattress-year]').forEach(b=>b.onclick=()=>{
    state.sel.contractYears=Number(b.dataset.mattressYear);
    state.promoId=null; state.promoOptOut=null; state.customerType=state.month>='2026-12'?null:'전체'; state.commissionType=null;
    renderCalc();
  });
}
function combinedMattressRate(row){
  const data=bundleMonthData(row);
  return {mattress:data.tariff,frame:data.frame,total:data.before};
}
function renderFrameAddon(row){
  const el=$('#frameAddon');
  if(!isMattressCore(state.product)){
    el.classList.add('hidden');state.frameEnabled=false;state.frameProductId=null;return;
  }
  el.classList.remove('hidden');
  const valid=frameProducts().filter(p=>frameCustomerPrice(frameRateFor(p,row))!=null);
  if(state.frameEnabled && state.frameProductId && !valid.some(p=>p.apiId===state.frameProductId)){
    state.frameProductId=null;
  }
  $('#frameToggle').innerHTML=[
    `<button type="button" class="${!state.frameEnabled?'active':''}" data-frame-enabled="false" aria-pressed="${!state.frameEnabled}">선택 안함</button>`,
    `<button type="button" class="${state.frameEnabled?'active':''}" data-frame-enabled="true" aria-pressed="${state.frameEnabled}">프레임 선택</button>`
  ].join('');
  $('#frameContext').textContent=row?.size&&row?.contractYears ?
    `${sizeLabel(row.size)} · 의무 ${row.contractYears}년 기준으로 선택 가능한 프레임만 표시합니다.` :
    '매트리스 사이즈와 의무사용기간을 먼저 선택하세요.';
  const options=$('#frameChoices');
  options.classList.toggle('hidden',!state.frameEnabled);
  if(state.frameEnabled){
    options.innerHTML=frameProducts().map(p=>{
      const matching=frameRateFor(p,row);
      const amount=frameCustomerPrice(matching);
      const unavailable=amount==null;
      return `<button type="button" class="frame-choice ${state.frameProductId===p.apiId?'active':''}" data-frame-id="${p.apiId}" aria-pressed="${state.frameProductId===p.apiId}" ${unavailable?'disabled':''}>
        <span class="frame-choice-label">${p.title}</span><small>${p.model.replace('MAT-','')}</small>
        <strong>${unavailable?'선택 불가':fmt(amount)}</strong>
        ${!unavailable&&matching?.sheetCommissionByCustomer?.[state.rateCustomer]!=null?`<small class="frame-fee-preview">원본 수수료 ${fmt(matching.sheetCommissionByCustomer[state.rateCustomer])}</small>`:''}
      </button>`;
    }).join('');
  }else{options.innerHTML='';}
  document.querySelectorAll('[data-frame-enabled]').forEach(b=>b.onclick=()=>{
    state.frameEnabled=b.dataset.frameEnabled==='true';
    if(!state.frameEnabled)state.frameProductId=null;
    else if(state.frameProductId==null && valid.length===1)state.frameProductId=valid[0].apiId;
    renderFrameAddon(selectedRow()); updatePrice();
  });
  document.querySelectorAll('[data-frame-id]').forEach(b=>b.onclick=()=>{
    const p=frameProducts().find(x=>x.apiId===Number(b.dataset.frameId));
    if(!p||!frameRateFor(p,selectedRow()))return;
    if(state.frameProductId!==p.apiId)state.frameHalfOptOut=false;
    state.frameProductId=p.apiId;state.frameEnabled=true;
    renderFrameAddon(selectedRow()); updatePrice();
  });
  // 프레임 반값을 별도 선택/해제할 수 있으며, 추가 할인이 가능한 고객유형만 표시됩니다.
  const halfFrame=selectedFrameData(row), halfOffer=frameHalfOffer(halfFrame);
  const halfBox=$('#frameHalfOption');
  halfBox.classList.toggle('hidden',!halfOffer);
  halfBox.innerHTML=halfOffer?`<div class="frame-half-title">프레임 6개월 반값할인 · ${state.rateCustomer}</div>
    <div class="frame-half-desc">원본 프레임 ${fmt(halfFrame.monthly)} → 첫 6개월 ${fmt(halfOffer.promoPrice)}</div>
    <div class="frame-half-buttons" role="group" aria-label="프레임 반값 적용 여부">
      <button type="button" class="${!state.frameHalfOptOut?'active':''}" data-frame-half="true">반값 적용</button>
      <button type="button" class="${state.frameHalfOptOut?'active':''}" data-frame-half="false">미적용</button>
    </div><small>프레임 자체의 반값 조건입니다. 매트리스와 동시 할인 가능 여부는 계약 시 확인하세요.</small>`:'';
  document.querySelectorAll('[data-frame-half]').forEach(b=>b.onclick=()=>{
    state.frameHalfOptOut=b.dataset.frameHalf==='false';
    renderFrameAddon(selectedRow());updatePrice();
  });
  refreshFrameBundle(row);
}
function refreshFrameBundle(row){
  if(!isMattressCore(state.product))return;
  const result=bundleMonthData(row),box=$('#frameBundleTotal');
  if(result.tariff==null){
    box.innerHTML='<div class="frame-bundle-missing">매트리스 구독료가 확인되면 합산 금액이 표시됩니다.</div>';
    return;
  }
  const desc=result.frame ? result.frame.product.title : '프레임 없음';
  const status=state.frameEnabled&&!result.frame?'프레임 종류를 선택하면 합산됩니다.':'';
  const promoLine=result.promoMonths?`<div class="frame-bundle-sum frame-bundle-intro"><span>첫 ${result.promoMonths}개월 월 구독료</span><strong>${fmt(result.first)}</strong></div>
    <div class="frame-bundle-hint">할인 종료 후 월 ${fmt(result.after)} · 매트리스 ${fmt(result.mattressAfter)} + 프레임 ${fmt(result.frameAfter)}</div>`:'';
  box.innerHTML=`<div class="frame-bundle-parts">
      <span>매트리스 <b>${fmt(result.tariff)}</b></span>
      <span>${desc} <b>${fmt(result.frameAfter)}</b></span>
    </div>
    <div class="frame-bundle-sum"><span>${result.promoMonths?'선택조건 기준 월 합계':'월 합산 구독료'}</span><strong>${fmt(result.after)}</strong></div>
    ${promoLine}
    ${result.frameOffer?`<div class="frame-bundle-hint">프레임 첫 6개월 반값 ${fmt(result.frameIntro)} 적용 · 수수료 기준은 할인 전 금액</div>`:''}
    ${status?`<div class="frame-bundle-hint">${status}</div>`:''}
    ${result.frame?'<div class="frame-bundle-disclaimer">판매수수료는 매트리스 + 프레임을 각각 원본 금액으로 계산해 합산합니다.</div>':''}`;
}
function renderFinalRates(row){
  const box=$('#finalRateBlock'), rate=chosenFinalRate(row);
  const types=eligibleRateTypes(rate);
  chooseRateCustomer(rate);
  box.classList.remove('hidden');
  const groups=tariffGroupSections.map(g=>{
    const visible=g.types.filter(t=>types.includes(t));
    if(!visible.length)return '';
    const groupTitle=(state.month>='2026-11' && g.types.includes('타사보상'))?'타사보상 · 신규·단품 전용':g.title;
    return `<div class="rate-group ${g.css}">
      <div class="rate-group-title">${groupTitle}</div>
      <div class="rate-group-grid">${visible.map(t=>{
        const amount=customerPrice(rate,t);
        const effType=saleTypeForCustomer(t);
        const ratio=rate?.sheetPayoutRates?.[t]??(referencePolicy.rateByType||{})[effType];
        const percent=ratio==null?'':'지급 '+Math.round(ratio*100)+'%';
        const crossHalf=t==='타사보상'&&state.month>='2026-11'&&Number(row?.contractYears)>=5&&
          matchingPromos(row).find(pr=>pr.customerType==='타사보상'&&Number(pr.discountMonths)===5&&Number(pr.basePriceInPromo)===amount);
        const half=crossHalf||decemberHalfPromo(row,t);
        const crossHalfHint=half?`<small class="cross-half-hint">첫 ${half.discountMonths}개월 ${fmt(half.promoPrice)}</small>`:'';
        return `<button type="button" aria-pressed="${t===state.rateCustomer}" class="rate-option ${t===state.rateCustomer?'active':''}" data-rate-customer="${t}">
          <span class="rate-option-title">${typeLabels[t]||t}</span><strong>${fmt(amount)}</strong>${crossHalfHint}${percent?`<small>${percent}</small>`:''}</button>`;
      }).join('')}</div>
    </div>`;
  }).filter(Boolean);
  $('#finalCustomerTypes').innerHTML=groups.length?groups.join(''):
    '<div class="no-promo">이 계약조건에 등록된 구독료가 없습니다. 관리방식 또는 약정을 변경하세요.</div>';
  document.querySelectorAll('[data-rate-customer]').forEach(b=>b.onclick=()=>{
    state.rateCustomer=b.dataset.rateCustomer;
    state.commissionType=null;
    state.promoId=null;state.promoOptOut=null;
    const applicable=unique(matchingPromos(selectedRow()).map(x=>x.customerType));
    state.customerType=applicable.includes(state.rateCustomer)?state.rateCustomer:'전체';
    renderFinalRates(selectedRow());renderPromos(selectedRow());renderFrameAddon(selectedRow());updatePrice();
  });
  $('#finalRatePrice').textContent=rate&&state.rateCustomer?fmt(customerPrice(rate,state.rateCustomer)):'-';
}

function preferredValue(key, vals){
  const orders={ management:['셀프형','방문형','라이트형'], contractYears:[6,5,7,3,4], visitCycleMonths:[12,6,4,2,0] };
  // 기존 요금행의 배열 순서가 Q/K부터 시작해도 매트리스 상세 기본 사이즈는 SS로 통일합니다.
  // 선택 이후 사용자가 지정한 사이즈·기간은 변경하지 않습니다.
  if(key==='size' && state.product?.category==='매트리스'){
    const ss=vals.find(v=>v==='SS');if(ss!==undefined)return ss;
  }
  const pref=orders[key]||[];
  for(const x of pref){ if(vals.some(v=>String(v)===String(x))) return vals.find(v=>String(v)===String(x)); }
  return vals[0];
}
function normalizeSelections(){
  const rows=standardRows(); let prior={};
  dimensions.forEach(([key])=>{
    const possible=unique(rows.filter(r=>Object.entries(prior).every(([k,v])=>r[k]===v)).map(r=>r[key]));
    if(!possible.length){ delete state.sel[key]; return; }
    if(!possible.some(v=>v===state.sel[key])) state.sel[key]=preferredValue(key, possible);
    prior[key]=state.sel[key];
  });
}
function renderSelectors(){
  const rows=standardRows(), box=$('#selectors'), special=$('#specialPricing');
  const ent=entry(state.product); const warn=$('#dataWarning');
  if(state.month==='2026-12'&&state.product.model==='BID-060N'){warn.textContent='원본 확인 필요: 라이트 프로모션표와 일반 라이트표 가격이 다릅니다. QR 전단은 5년 재구독 단품·패키지 12,900원으로 안내하지만 엑셀 패키지와 차이가 있어 각 원본을 구분 표시합니다. 계약배수는 엑셀 원본값입니다.';warn.classList.remove('hidden');}
  else if(ent.dataCompleteness==='summary-only'){ warn.textContent=ent.note||'이 제품은 상세 계약기간별 가격표가 아직 수집되지 않아 e-book 요약 가격을 표시합니다.'; warn.classList.remove('hidden'); }
  else if(ent.dataCompleteness==='partial-official'){ warn.textContent=ent.note||'현재 확보된 공식 상세가격 범위만 표시합니다.'; warn.classList.remove('hidden'); }
  else { warn.classList.add('hidden'); }
  if(!rows.length){
    box.innerHTML='<div class="no-promo">선택 월의 계약별 구독료가 등록되지 않았습니다. 금액을 임의로 표시하지 않습니다.</div>';
    special.classList.add('hidden'); return;
  }
  special.classList.add('hidden'); normalizeSelections();
  let prior={};
  const selectorHtml={};
  dimensions.forEach(([key,title])=>{
    const vals=unique(rows.filter(r=>Object.entries(prior).every(([k,v])=>r[k]===v)).map(r=>r[key]));
    if(vals.length){
      selectorHtml[key]=`<div class="selector-group selector-${key}"><label>${title}</label><div class="seg">${vals.map(v=>`<button type="button" data-dim="${key}" data-val="${encodeURIComponent(String(v))}" class="${state.sel[key]===v?'active':''}">${labelVal(key,v)}</button>`).join('')}</div></div>`;
      prior[key]=state.sel[key];
    }
  });
  // Keep care mode and its service interval side by side even when a plan selector exists.
  const pair=[selectorHtml.management,selectorHtml.visitCycleMonths].filter(Boolean);
  box.innerHTML=[
    selectorHtml.variant,
    selectorHtml.size,
    pair.length?`<div class="selector-care-row">${pair.join('')}</div>`:'',
    selectorHtml.plan,
    selectorHtml.contractYears
  ].filter(Boolean).join('');
  document.querySelectorAll('[data-dim]').forEach(b=>b.onclick=()=>{
    const key=b.dataset.dim; const raw=decodeURIComponent(b.dataset.val); const sample=rows.find(r=>String(r[key])===raw)?.[key];
    state.sel[key]=sample; const idx=dimensions.findIndex(x=>x[0]===key); dimensions.slice(idx+1).forEach(([k])=>delete state.sel[k]);
    state.promoId=null; state.promoOptOut=null; state.customerType=state.month>='2026-12'?null:'전체';state.commissionType=null; renderCalc();
  });
}
function selectedRow(){
  const rows=standardRows();
  if(!rows.length) return null;
  return rows.find(r=>Object.entries(state.sel).every(([k,v])=>v===undefined||r[k]===v))||null;
}
function rowSummary(r){ if(!r) return ''; const a=[]; if(r.variant)a.push(r.variant); if(r.size)a.push(sizeLabel(r.size)); if(r.management)a.push(r.management); if(r.plan)a.push(String(r.plan).toUpperCase()); if(r.visitCycleMonths===0 && state.product?.category==='매트리스')a.push('무방문');else if(r.visitCycleMonths)a.push(`${r.visitCycleMonths}개월 주기`); if(r.contractYears)a.push(`의무 ${r.contractYears}년`); if(r.ownershipYears)a.push(`소유 ${r.ownershipYears}년`);if(state.month==='2027-01'&&r.contractMonths&&r.contractMonths!==r.contractYears*12)a.push(`계약 ${r.contractMonths}개월`); return a.join(' · '); }
function renderMembership(){
  const m=entry(state.product).memberships||[],w=$('#membershipBlock');
  if(!m.length){w.classList.add('hidden'); return;}
  w.classList.remove('hidden');
  const selSize=state.sel.size;
  const shown=state.month>='2026-11'&&selSize?m.filter(x=>!x.size||x.size===selSize):m;
  $('#membershipList').innerHTML=shown.map(x=>`<div class="membership-item"><span>${[x.size?sizeLabel(x.size):null,x.management,x.visitCycleMonths?x.visitCycleMonths+'개월':''].filter(Boolean).join(' · ')}</span><strong>${fmt(x.price)}</strong></div>`).join('');
}
// Only promotions for the contract row can be shown or applied.
// The e-book price matrix and the promotional policy are deliberately kept separate.
function promoMatchesRow(p,row){
  if(!row) return false;
  if(p.promoSize && String(row.size)!==String(p.promoSize))return false;
  if(p.promoVariant && String(row.variant||'')!==String(p.promoVariant))return false;
  if(p.promoPlan && String(row.plan||'')!==String(p.promoPlan))return false;
  if(p.contractYears!=null){
    if(row.contractYears==null || Number(p.contractYears)!==Number(row.contractYears)) return false;
  }
  const m=String(p.managementType||'');
  if(m.includes('무방문')){
    if(row.management && row.management!=='셀프형') return false;
    // 무방문 프로모션은 계약의 관리주기 0개월에만 허용합니다.
    if(row.visitCycleMonths!=null && Number(row.visitCycleMonths)!==0) return false;
  }else if(m.includes('Lite')){
    // Lite is a separate service plan, not a synonym for either visit or self.
    if(row.plan && String(row.plan).toLowerCase()!=='lite') return false;
    if(!row.plan && row.management) return false;
  }else if(m.includes('셀프')){
    if(row.management && row.management!=='셀프형') return false;
  }else if(m.includes('방문')){
    if(row.management && row.management!=='방문형') return false;
  }
  const mm=m.match(/(\d+)개월/);
  if(mm && row.visitCycleMonths!=null && Number(mm[1])!==Number(row.visitCycleMonths)) return false;
  if(/슈퍼싱글|\bSS\b/.test(String(p.note||'')) && row.size && row.size!=='SS') return false;
  return true;
}
function promoKey(p){return state.month==='2027-01'?p.promoSourceId:[p.page,p.sourceModel,p.customerType,p.managementType,p.contractYears,p.discountMonths,p.promoPrice].join('|');}
function matchingPromos(row){
  return state.product ? productPromos(state.product).filter(p=>promoMatchesRow(p,row)):[];
}
function selectedPromo(){
  if(!state.product||!state.promoId) return null;
  return matchingPromos(selectedRow()).find(p=>promoKey(p)===state.promoId)||null;
}
// 11월 타사보상 5개월 반값은 고객유형·관리방식·약정이 정확히 일치할 때 자동 적용합니다.
// 3년 약정은 사용자 제공 정책상 제외됩니다. 수수료 기준은 할인 전 타사보상가입니다.
function automaticCrossHalfPromo(row){
  if(state.month<'2026-11'||state.rateCustomer!=='타사보상'||!row||Number(row.contractYears)<5) return null;
  const base=customerPrice(chosenFinalRate(row),'타사보상');
  if(!base)return null;
  return matchingPromos(row).find(pr=>pr.customerType==='타사보상'&&
    Number(pr.discountMonths)===5&&Number(pr.basePriceInPromo)===base&&
    pr.promoSourceId?.startsWith(state.month==='2027-01'?'january_cross_half/':state.month==='2026-12'?'december_cross_half/':'user_2026-11-02_cross_half/'))||null;
}
function promoCardMarkup(p,active){
  const mainPrice=p.basePriceInPromo||p.promoPrice;
  const halfLabel=p.discountMonths&&p.basePriceInPromo?`(${p.discountMonths}개월 반값할인 ${fmt(p.promoPrice)})`:'';
  const afterInfo=p.discountMonths&&p.priceAfterDiscount&&(state.month>='2026-12'||Number(p.priceAfterDiscount)!==Number(mainPrice))?`할인 종료 후 ${fmt(p.priceAfterDiscount)}`:'';
  return `<button class="promo-card ${active?'active':''}" data-promo="${encodeURIComponent(promoKey(p))}" type="button"
    aria-pressed="${active}">
      <h4>${p.promoName}${state.month>='2026-12'&&active?(p.customerType==='타사보상'||state.month==='2027-01'?' · 자동 적용':' · 적용 중 (다시 누르면 해제)'):''}</h4>
      <div class="condition">${[p.customerType,p.managementType||'',p.contractYears?`의무 ${p.contractYears}년`:'' ].filter(Boolean).join(' · ')}</div>
      <div class="promo-main-row"><strong>${fmt(mainPrice)}</strong>${halfLabel?`<span>${halfLabel}</span>`:''}</div>
      <p>${[afterInfo,p.note||''].filter(Boolean).join(' · ') || '프로모션 적용 조건을 확인하세요.'}</p>
    </button>`;
}
// 12월 원본에 등록된 정확한 계약조건의 단품 반값만 자동 적용합니다.
function decemberHalfPromo(row,type=state.rateCustomer){
  if(state.month<'2026-12'||!row||!(state.month==='2027-01'?['신규','재구독','패키지','재구독패키지']:['신규','재구독']).includes(type))return null;
  const base=customerPrice(chosenFinalRate(row),type);
  if(!base)return null;
  const matches=matchingPromos(row).filter(pr=>pr.customerType===type&&
    Number(pr.discountMonths)>0&&Number(pr.basePriceInPromo)===base&&
    Number(pr.promoPrice)*2===base&&Number(pr.priceAfterDiscount)===base&&
    pr.promoSourceId?.startsWith(state.month==='2027-01'?'january_half/':'프로모션(26년12월)/'));
  return matches.length===1?matches[0]:null;
}
function renderPromos(row){
  const all=productPromos(state.product), block=$('#promoBlock');
  $('#promoBlockTitle').textContent=`🔥 ${promoMonthText()} 프로모션`;
  const eligible=all.length?matchingPromos(row):[];
  if(!eligible.length){ block.classList.add('hidden'); state.promoId=null; return; }
  block.classList.remove('hidden');
  const rawTypes=unique(eligible.map(x=>x.customerType));
  const types=['전체',...rawTypes];
  if(!types.includes(state.customerType)) state.customerType=types.includes(state.rateCustomer)?state.rateCustomer:'전체';
  if(state.promoId&&!eligible.some(x=>promoKey(x)===state.promoId)) state.promoId=null;
  const crossHalf=automaticCrossHalfPromo(row);
  if(crossHalf){
    state.promoId=promoKey(crossHalf);
    state.customerType='타사보상';
  }else if(state.month>='2026-12'){
    const auto=decemberHalfPromo(row);
    if(auto&&(state.month==='2027-01'||state.promoOptOut!==promoKey(auto))){
      state.promoId=promoKey(auto);
      if(state.customerType!=='전체')state.customerType=auto.customerType;
    }
  }
  $('#customerTypes').innerHTML=types.map(t=>{
    const forType=eligible.filter(x=>x.customerType===t);
    const price=t==='전체'||!forType.length?null:Math.min(...forType.map(x=>Number(x.promoPrice||0)).filter(Boolean));
    return `<button class="${state.customerType===t?'active':''}" data-customer="${t}" type="button">${t}${price?` <small>${fmt(price)}</small>`:''}</button>`;
  }).join('');
  document.querySelectorAll('[data-customer]').forEach(b=>b.onclick=()=>{
    state.customerType=b.dataset.customer;
    if(state.month<'2026-12'||state.customerType!=='전체'){
      state.promoId=null;state.promoOptOut=null;state.commissionType=null;
    }
    const linked={'신규':'신규','재구독':'재구독','패키지':'패키지','재구독패키지':'재구독패키지','크로스':'크로스','타사보상':'타사보상','크로스/재구독':'재구독'}[state.customerType];
    if(linked&&eligibleRateTypes(chosenFinalRate(selectedRow())).includes(linked))state.rateCustomer=linked;
    renderFinalRates(selectedRow());renderPromos(selectedRow());renderFrameAddon(selectedRow());updatePrice();
  });
  const matched=eligible.filter(p=>state.customerType==='전체'||p.customerType===state.customerType);
  const summary=rowSummary(row);
  $('#promoList').innerHTML=matched.length?
    matched.map(p=>promoCardMarkup(p,state.promoId===promoKey(p))).join(''):
    `<div class="no-promo">현재 선택한 <b>${summary||'계약조건'}</b>에는 적용 가능한 ${promoMonthText()} 프로모션이 없습니다.<br>다른 관리방식이나 의무사용기간을 선택하면 해당 혜택만 나타납니다.</div>`;
  document.querySelectorAll('[data-promo]').forEach(b=>b.onclick=()=>{
    const k=decodeURIComponent(b.dataset.promo);
    if(!matched.some(x=>promoKey(x)===k)) return; // never apply an incompatible offer
    // 타사보상 5개월 혜택은 필수 자동 적용: 카드 재클릭으로 누락되지 않게 보호.
    const fixed=automaticCrossHalfPromo(selectedRow());
    const wasActive=state.promoId===k;
    state.promoId=(state.month==='2027-01'||(fixed&&promoKey(fixed)===k))?k:(wasActive?null:k);
    state.promoOptOut=state.month>='2026-12'&&wasActive&&!state.promoId?k:null;
    state.commissionType=null;
    const selectedOffer=matched.find(x=>promoKey(x)===state.promoId);
    if(selectedOffer){
      const linked={'신규':'신규','재구독':'재구독','패키지':'패키지','재구독패키지':'재구독패키지','크로스':'크로스','타사보상':'타사보상'}[selectedOffer.customerType];
      if(linked&&eligibleRateTypes(chosenFinalRate(selectedRow())).includes(linked))state.rateCustomer=linked;
    }
    renderFinalRates(selectedRow());renderPromos(selectedRow());renderFrameAddon(selectedRow());updatePrice();
  });
}

function renderProductInfo(p){
  const box=$('#productInfo');
  box.replaceChildren();
  box.classList.toggle('hidden',!p.productInfo?.length);
  if(!p.productInfo?.length)return;
  const heading=document.createElement('summary');heading.textContent='제품 특징 · 관리 서비스';box.append(heading);
  const dl=document.createElement('dl');
  for(const [label,value] of p.productInfo){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;dl.append(dt,dd);}
  box.append(dl);
  const note=document.createElement('p');note.textContent=p.productInfoNote||'';box.append(note);
  for(const source of p.productInfoSources||[]){const a=document.createElement('a');a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=source.label;box.append(a);}
}
function renderCalc(){
  const p=state.product;
  $('#selCategory').textContent=p.category; $('#selSubtype').textContent=subtype(p); $('#selTitle').textContent=p.title; $('#selModel').textContent=p.model; $('#selImage').dataset.photoApi=String(p.apiId);$('#selImage').dataset.triedSources='';$('#selImage').style.display='';$('#selImage').onerror=()=>handleProductPhotoError($('#selImage'));$('#selImage').src=p.cover||'';
  setOfficialButton($('#officialBtn'),p,true);
  const reviewButton=$('#sheetReviewBtn');if(reviewButton)reviewButton.onclick=()=>openProductReviews(p);
  $('#quickFeatures').innerHTML=quickFeatures(p).map(x=>`<span class="feature">${x}</span>`).join('');
  renderProductInfo(p);
  renderSelectors(); const r=selectedRow(); renderFinalRates(r); renderPromos(r); renderMembership(); renderFrameAddon(r); updatePrice();
}
function updatePrice(){
  const r=selectedRow(), special=entry(state.product).rows.filter(x=>x.pricingType);
  const extraPolicy=$('#decemberPolicyNote');if(extraPolicy){const notes=[];if(state.month>='2026-12'){if(r?.equipmentChangeHalfNote)notes.push(r.equipmentChangeHalfNote);if((state.month==='2027-01'?/^ACL-22C/:/^ACL-(22C|20C)/).test(state.product.model))notes.push('원코크+/초소형/MEGA ICE/투워터와 패키지 시 정수기와 동일한 반값 기간 적용 (MC 전단 2쪽 · 해당 패키지 조건 별도 확인)');}if(state.month==='2027-01'&&r?.tarCompSource&&state.rateCustomer==='타사보상'){const confirmed=r.contractYears===5&&r.management==='방문형'&&[8029,8038,7893,7902,7675,7674,3451,7616,7856].includes(state.product.apiId);if(!confirmed)notes.push('타사보상: 제공받은 1월 엑셀 시트 기준 (표제 26.11월, 최종 전단 해당 조건 별도 미확인)');}extraPolicy.textContent=notes.join(' · ');extraPolicy.classList.toggle('hidden',!notes.length);}
  const mall=mallBase(r);
  const sheetBase=state.month>='2026-11'?chosenFinalRate(r)?.sheetBasePrice:0;
  // 11월 매트리스/프레임의 '정상 구독료'는 첨부 엑셀 G열의 계약조건별 정상가입니다.
  // 제품 단위 공식몰 대표가로 덮어쓰면 사이즈/약정/방문주기마다 오표시됩니다.
  renderMattressPriceComparison(r);
  const exactMattressNormal=state.month>='2026-11' && state.product?.category==='매트리스'
    ? Number(chosenFinalRate(r)?.sheetNormalPrice||0):0;
  const isNovSlim=state.month>='2026-11' && ['WPU-TDC104','WPU-TDF104','WPU-TDC114','WPU-TDF114'].includes(state.product?.model);
  const mainBase=state.month>='2026-12'?(exactMattressNormal||sheetBase||0):isNovSlim?Number(sheetBase||0):(exactMattressNormal||mall||sheetBase||0);
  $('#officialPriceLabel').textContent=isNovSlim?`${promoMonthText()} 계약별 기준구독료 · 원본`:exactMattressNormal?`${promoMonthText()} 정상 구독료 · 매트리스 원본`:state.month>='2026-12'&&sheetBase?`${promoMonthText()} 기준구독료 · 원본 요금표`:mall&&state.month<'2026-12'?'기본구독료 · SK매직몰 참고':sheetBase?`${promoMonthText()} 기준구독료 · 원본 요금표`:'기본구독료 · SK매직몰 미확인';
  $('#officialPrice').textContent=mainBase?fmt(mainBase):'-';
  $('#officialPrice').classList.toggle('base-price-strike',!!mainBase);
  $('#officialSummary').textContent=exactMattressNormal&&sheetBase?`기준구독료 ${fmt(sheetBase)} · 고객유형별 금액은 아래에서 선택`:'';
  $('#ebookContractMeta').textContent=mainBase?'':special.length?'연차별 구독료 확인':'기본구독료 미확인';
  const p=selectedPromo(), rate=chosenFinalRate(r), finalAmount=customerPrice(rate,state.rateCustomer);
  // Critical: never use a generic e-book contract or mall representative as a final customer rate.
  // Promo commission uses before-half base; non-half promo uses stated monthly rate.
  const apply=p?(Number((p.discountMonths&&p.basePriceInPromo)?p.basePriceInPromo:p.promoPrice)||0):Number(finalAmount||0);
  $('#applyPrice').textContent=apply?fmt(apply):'-';
  const isDecemberHalf=state.month>='2026-12'&&p?.discountMonths>0&&p.promoPrice>0;
  $('#finalRateLabel').textContent=isDecemberHalf?`첫 ${p.discountMonths}개월 월 구독료`:'선택 구독료';
  $('#finalRatePrice').textContent=isDecemberHalf?fmt(p.promoPrice):(finalAmount?fmt(finalAmount):'-');
  $('#finalRateAfter').classList.toggle('hidden',!isDecemberHalf);
  $('#finalRateAfterPrice').textContent=isDecemberHalf?fmt(p.priceAfterDiscount||p.basePriceInPromo):'-';
  if(p){
    const parts=[`${promoMonthText()} 프로모션 · ${p.promoName}`];
    if(p.discountMonths){
      if(p.basePriceInPromo)parts.push(`수수료 기준 ${fmt(p.basePriceInPromo)} (반값 전)`);
      parts.push(`${p.discountMonths}개월 반값 ${fmt(p.promoPrice)}`);
    }else{parts.push(`프로모션가 ${fmt(p.promoPrice)}`);}
    $('#applyMeta').textContent=parts.join(' · ');
  }else{
    const crossLabel=state.month>='2026-11'&&state.rateCustomer==='타사보상';
    $('#applyMeta').textContent=apply?(crossLabel?`${promoMonthText()} 타사보상 · 신규·단품 전용 · 할인 전 월요금 기준`:`${promoMonthText()} 구독료표 · ${state.rateCustomer||'기본'} 가격 기준`):'선택 월 구독료표에 해당 조건 금액이 없습니다';
  }
  refreshFrameBundle(r);
  syncCommissionDefaults(r);
  renderCommissionTypes();
  updateCommission();
}

function suggestedProfitMultiplier(p){
  const m=String(p?.model||'').replace(/[^A-Z0-9]/gi,'').toUpperCase();
  if(p?.category==='매트리스')return {value:.8,reason:'매트리스 이익배수 ×0.8'};
  if(/^ACL(15C|20C|25C)/.test(m))return {value:.8,reason:'ACL15/20/25C 품목군 · 코드별 확인 필요'};
  if(/^BID(F17|S17)/.test(m))return {value:.8,reason:'F17/S17 코드별 이익배수 · 제품코드 확인 필요'};
  if(/^(WPUB(600|610|700|710)|WPUIC110F|WPUJCC104|WPUTD[C|F](104|114)|WPUB400)/.test(m))return {value:.8,reason:'참고 사이트 제품코드 표 기준 ×0.8'};
  return {value:1,reason:'기본 이익배수 ×1.0 · 세부 제품코드 확인 필요'};
}
function commissionTypeDefault(){
  const pp=selectedPromo();
  if(pp){
    const type=String(pp.customerType||'');
    if(type.includes('타사'))return '타사보상';
    if(type.includes('크로스')&&!type.includes('재구독'))return '크로스';
    if(type.includes('재구독'))return '교체';
    if(type.includes('신규'))return '신규';
  }
  return saleTypeForCustomer(state.rateCustomer);
}
function syncCommissionDefaults(r){
  const policy=referencePolicy||{}, years=r?.contractYears;
  const contract=r?.sheetContractMultipliersByCustomer?.[state.rateCustomer]??r?.sheetContractMultiplier??policy.termMultiplier?.[String(years)];
  const profit=suggestedProfitMultiplier(state.product);
  const profitValue=r?.sheetProfitMultipliersByCustomer?.[state.rateCustomer]??r?.sheetProfitMultiplier??(state.month>='2026-12'&&r?.sheetCommissionByCustomer?.[state.rateCustomer]===0?0:profit.value);
  if(!state.commissionType)state.commissionType=commissionTypeDefault();
  const sheetType=state.rateCustomer;
  const payout=(r?.sheetPayoutRates && r.sheetPayoutRates[sheetType]!=null)?r.sheetPayoutRates[sheetType] : policy.rateByType?.[state.commissionType];
  $('#contractMultiplier').value=contract??'';
  $('#profitMultiplier').value=profitValue;
  $('#payoutRate').value=payout===undefined?'':Math.round(payout*100);
  state.commissionSourceBaseline={monthly:customerPrice(chosenFinalRate(r),state.rateCustomer),contract:Number(contract),profit:Number(profitValue),payout:Number(payout),fee:chosenFinalRate(r)?.sheetCommissionByCustomer?.[state.rateCustomer]};
  const sourceNotice=state.month>='2026-11'&&r?.sheetContractMultiplier!=null?`${promoMonthText()} 원본 계약배수·이익배수 적용`:profit.reason;
  $('#commissionPolicyNote').textContent=`SK매직 지급정책 · ${sourceNotice} · 정산 전 예상액${selectedFrameData(r)?' · 프레임 수수료 별도 계산 후 합산':''}`;
}
function renderCommissionTypes(){
  const box=$('#commissionTypeOptions'), ratio=referencePolicy.rateByType||{};
  const types=['신규','크로스','패키지','교체','기기변경','기변패키지 순증','기변패키지 순증X','타사보상'];
  box.innerHTML=types.map(t=>`<button type="button" data-pay-type="${t}" class="${state.commissionType===t?'active':''}">${t} <small>${Math.round(100*(ratio[t]||0))}%</small></button>`).join('');
  document.querySelectorAll('[data-pay-type]').forEach(b=>b.onclick=()=>{
    state.commissionType=b.dataset.payType;
    $('#payoutRate').value=Math.round(100*(ratio[state.commissionType]||0));
    renderCommissionTypes();updateCommission();
  });
}
// 월 구독료를 합산하더라도 프레임 수수료는 별도의 원본 요금행에서 계산합니다.
// 원본 지급액과 지급률이 일치하면 엑셀 원본 수수료를 그대로 사용합니다.
function frameCommissionFor(frame, chosenPayout){
  if(!frame)return null;
  const r=frame.row, t=state.rateCustomer;
  const term=Number(r.sheetContractMultipliersByCustomer?.[t]??r.sheetContractMultiplier??referencePolicy.termMultiplier?.[String(r.contractYears)]);
  const profit=Number(r.sheetProfitMultiplier??suggestedProfitMultiplier(frame.product).value);
  const originalPayout=r.sheetPayoutRates?.[t]??referencePolicy.rateByType?.[saleTypeForCustomer(t)];
  const payout=Number.isFinite(chosenPayout)?chosenPayout:Number(originalPayout);
  const sourceFee=r.sheetCommissionByCustomer?.[t];
  if(!Number.isFinite(term)||term<=0||!Number.isFinite(profit)||profit<=0||!Number.isFinite(payout))return null;
  const fromSource=sourceFee!=null && Number.isFinite(Number(sourceFee)) &&
    originalPayout!=null && Math.abs(payout-Number(originalPayout))<1e-10;
  const fee=fromSource?Number(sourceFee):Math.round(frame.monthly*term*profit*payout/10)*10;
  return {fee,term,profit,payout,fromSource,
    provenance:fromSource?`${promoMonthText()} 원본 엑셀 수수료`:r.sourceSheet?'프레임 고유 배수 재계산':'참고 정책식 추정 · 원본 수수료 미확인'};
}
function updateCommission(){
  const amount=Number($('#applyPrice').textContent.replace(/[^\d]/g,''))||0;
  const c=Number($('#contractMultiplier').value), pm=Number($('#profitMultiplier').value);
  const rr=$('#payoutRate').value, rate=rr===''?NaN:Number(rr)/100;
  const extra=Number($('#extraCommission').value||0);
  const breakdown=$('#mattressCommissionDetails'), r=selectedRow();
  const isMattress=isMattressCore(state.product), frame=selectedFrameData(r);
  breakdown.classList.toggle('hidden',!isMattress||!frame);
  if(amount&&c>0&&pm>=0&&Number.isFinite(rate)){
    const base=state.commissionSourceBaseline;
    // 추가수수료 입력 여부와 관계없이 기본 수수료는 원본 값을 먼저 적용합니다.
    const sourceMatch=base && amount===base.monthly && c===base.contract &&
      pm===base.profit && Math.abs(rate-base.payout)<1e-10 && Number.isFinite(base.fee);
    const mattressFee=sourceMatch?Number(base.fee):Math.round(amount*c*pm*rate/10)*10;
    const frameInfo=frame?frameCommissionFor(frame,rate):null;
    if(frame&&!frameInfo){
      $('#commissionResult').textContent='프레임 수수료 확인 필요';
      $('#commissionResult').dataset.value='';
      $('#commissionResult').dataset.frame='';
      $('#mattressCommissionValue').textContent=fmt(mattressFee);
      $('#frameCommissionValue').textContent='계산 불가';
      $('#frameCommissionBasis').textContent='프레임 원본 수수료 기준 확인이 필요합니다.';
      return;
    }
    const frameFee=frameInfo?.fee||0;
    const total=mattressFee+frameFee+extra;
    $('#commissionResult').textContent=fmt(total);
    $('#commissionResult').dataset.value=total;
    $('#commissionResult').dataset.mattress=mattressFee;
    $('#commissionResult').dataset.frame=frameFee;
    $('#commissionResult').dataset.frameProvenance=frameInfo?.provenance||'';
    if(frame){
      $('#mattressCommissionValue').textContent=fmt(mattressFee);
      $('#frameCommissionValue').textContent=fmt(frameFee);
      $('#frameCommissionLabel').textContent=`${frame.product.title} 수수료`;
      $('#frameCommissionExtraRow').classList.toggle('hidden',!extra);
      $('#frameCommissionExtraValue').textContent=fmt(extra);
      $('#frameCommissionCombined').textContent=fmt(total);
      $('#frameCommissionBasis').textContent=`프레임 ${frameInfo.provenance} · 의무배수 ${frameInfo.term} · 이익배수 ${frameInfo.profit} · 지급률 ${Math.round(frameInfo.payout*1000)/10}% · 산정식 직접 조정은 매트리스에만 적용 (지급률은 양쪽 공통)`;
    }
  }else{
    $('#commissionResult').textContent='정책값 입력 필요';
    $('#commissionResult').dataset.value='';
    $('#commissionResult').dataset.mattress='';
    $('#commissionResult').dataset.frame='';
  }
}
['contractMultiplier','profitMultiplier','payoutRate','extraCommission'].forEach(id=>$('#'+id).addEventListener('input',updateCommission));

function openSheet(id){
  state.product=products.find(p=>p.apiId===id);
  state.sel={management:'셀프형',contractYears:6};
  state.customerType=state.month>='2026-12'?null:'전체'; state.rateCustomer=null; state.promoId=null;state.promoOptOut=null;state.commissionType=null;state.frameProductId=null;state.frameEnabled=false;state.frameHalfOptOut=false;
  renderCalc(); $('#sheet').classList.remove('hidden'); $('#backdrop').classList.remove('hidden'); document.body.style.overflow='hidden';
}
function toast(m){const t=$('#toast'); t.textContent=m; t.classList.add('show'); clearTimeout(toast.tm); toast.tm=setTimeout(()=>t.classList.remove('show'),1300);}
$('#addBtn').onclick=()=>{
  const r=selectedRow(), p=selectedPromo(); const apply=Number($('#applyPrice').textContent.replace(/[^\d]/g,''))||0;
  if(!apply){toast('선택 조건의 최종가격이 없습니다. 가격표를 확인해 주세요.');return;}
  if($('#commissionResult').dataset.value===''){toast('계약기간과 수수료 정책을 확인해 주세요.');return;}
  const selectedFrame=selectedFrameData(r);
  if(isMattressCore(state.product)&&state.frameEnabled&&!selectedFrame){toast('프레임 종류와 사이즈·의무기간을 확인하세요.');return;}
  const commission=Number($('#commissionResult').dataset.value||0);
  const mattressCommission=Number($('#commissionResult').dataset.mattress||commission);
  const frameCommission=Number($('#commissionResult').dataset.frame||0);
  const frameCommissionProvenance=$('#commissionResult').dataset.frameProvenance||'';
  const isHalfPromo=!!(p&&p.discountMonths&&p.promoPrice);
  const afterBase=isHalfPromo?Number(p.priceAfterDiscount||p.basePriceInPromo||apply):apply;
  const bundle=isMattressCore(state.product)?bundleMonthData(r):null;
  // 화면과 계산내역은 같은 원본 기반 합산 함수를 공유합니다.
  const monthly=bundle?bundle.first:(isHalfPromo?Number(p.promoPrice):apply);
  const afterMonthly=bundle?bundle.after:afterBase;
  const bundlePromoMonths=bundle?bundle.promoMonths:(isHalfPromo?Number(p.discountMonths):0);
  state.cart.unshift({id:Date.now(),month:state.month,title:state.product.title,model:state.product.model,condition:r?rowSummary(r):'사용연차별',promo:p?p.promoName:'',monthly,afterMonthly,
    promoMonths:bundlePromoMonths,baseMonthly:apply,frameHalfApplied:!!bundle?.frameOffer,
    frameModel:selectedFrame?.product.model||null, frameTitle:selectedFrame?.product.title||null, frameMonthly:selectedFrame?.monthly||0,
    mattressCommission,frameCommission,frameCommissionProvenance,
    customer:state.rateCustomer,commissionType:state.commissionType,commission});
  localStorage.setItem(CART_KEY,JSON.stringify(state.cart)); renderCart(); toast('계산내역에 추가했습니다'); closeSheet();
};
function renderCart(){
  const current=state.cart.filter(x=>x.month===state.month);
  const other=state.cart.filter(x=>x.month!==state.month);
  const isLegacyFrame=x=>!!x.frameModel&&!Object.prototype.hasOwnProperty.call(x,'frameCommission');
  const validated=current.filter(x=>!isLegacyFrame(x));
  const itemMarkup=(x,excluded=false)=>{
    const oldFrame=isLegacyFrame(x);
    const priceText=x.promoMonths?`처음 ${x.promoMonths}개월 월 ${fmt(x.monthly)} · 이후 월 ${fmt(x.afterMonthly)}`:`월 ${fmt(x.monthly)}`;
    return `<div class="cart-item"><div><b>${x.title}</b><small>${x.month||'기준월 미확인'} · ${x.model} · ${x.condition} · ${x.customer||'가격유형'} / ${x.commissionType||'정책확인'}${x.promo?' · '+x.promo:''}${x.frameModel?' · '+x.frameTitle+' ('+x.frameModel+') '+fmt(x.frameMonthly):''} · ${priceText}${x.frameModel?(oldFrame?' · ⚠️ 이전 프레임 수수료 누락 기록: 삭제 후 재계산 필요':` · 수수료: 매트리스 ${fmt(x.mattressCommission)} + 프레임 ${fmt(x.frameCommission)}${x.frameCommissionProvenance?.includes('추정')?' (프레임 추정)':''}`):''}${excluded||oldFrame?' · 합계 제외':''}</small></div><div><strong>${oldFrame?'재계산 필요':x.commission?fmt(x.commission):'정책값 미입력'}</strong><button data-remove="${x.id}" type="button">삭제</button></div></div>`;
  };
  $('#cartList').innerHTML=(current.length?current.map(x=>itemMarkup(x)).join(''):'<div class="cart-empty">현재 기준월 계산내역이 없습니다.</div>')+
    (other.length?`<div class="cart-empty" style="font-weight:700">다른 기준월 / 기준월 미확인 계산내역 ${other.length}건 (현재 합계에서 제외)</div>`+other.map(x=>itemMarkup(x,true)).join(''):'');
  document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{state.cart=state.cart.filter(x=>String(x.id)!==b.dataset.remove); localStorage.setItem(CART_KEY,JSON.stringify(state.cart)); renderCart();});
  const sale=validated.reduce((s,x)=>s+Number(x.commission||0),0);
  const bracket=(referencePolicy.brackets||[]).find(b=>validated.length>=b.min&&(b.max===null||validated.length<=b.max));
  const incentive=Math.round(sale*(bracket?.rate||0));
  $('#saleCommissionTotal').textContent=fmt(sale);
  $('#incentiveRate').textContent=`${state.month.replace('-','.')} · ${validated.length}건${validated.length!==current.length?` (이전 프레임 미검증 ${current.length-validated.length}건 제외)`:''} · ${Math.round((bracket?.rate||0)*100)}%`;
  $('#incentiveTotal').textContent=fmt(incentive);
  $('#totalCommission').textContent=fmt(sale+incentive);
}
$('#clearCart').onclick=()=>{ if(state.cart.length&&confirm('계산내역을 모두 삭제할까요?')){ state.cart=[]; localStorage.setItem(CART_KEY,'[]'); renderCart(); } };
$('#searchInput').addEventListener('input',e=>{state.search=e.target.value; renderProducts();});
$('#clearSearch').onclick=()=>{$('#searchInput').value=''; state.search=''; renderProducts();};
function renderMonthSelect(){
  const months=Object.keys(ARCHIVE).sort().reverse();
  $('#monthSelect').innerHTML=months.map(m=>`<option value="${m}" ${m===state.month?'selected':''}>${ARCHIVE[m]?.label||m.replace('-','.')}</option>`).join('');
  $('#monthCurrent').textContent=monthText();
  $('#monthSelect').onchange=e=>{ closeSheet(); loadMonth(e.target.value); $('#monthCurrent').textContent=monthText(); state.category='전체'; state.sub='전체'; state.search=''; $('#searchInput').value=''; $('#listTitle').textContent='전체 제품'; renderCats(); renderSub(); renderProducts(); renderCart(); toast(`${monthText()} 기준 가격으로 변경했습니다`); };
}

$('#brandReload').addEventListener('click', () => window.location.reload());

if(localStorage.getItem('sk_release_month_migrated')!=='2026-12'){
  state.month='2026-12';
  localStorage.setItem('sk_selected_month','2026-12');
  localStorage.setItem('sk_release_month_migrated','2026-12');
}
if(DEFAULT_MONTH==='2027-01'&&localStorage.getItem('sk_release_2027_01_migrated')!=='yes'){
  if(state.month==='2026-12'||!localStorage.getItem('sk_selected_month'))state.month='2027-01';
  localStorage.setItem('sk_release_2027_01_migrated','yes');
}
loadMonth(state.month);
renderMonthSelect();
renderCats(); renderSub(); renderProducts(); renderCart();

// BID-060N product-only guide on the existing index, without extra deployment files.
if(new URLSearchParams(location.search).get('productDetail')==='BID-060N'){
  const p=ARCHIVE['2026-12'].products.find(x=>x.model==='BID-060N');
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  document.title='풀스텐 베이직 비데 | SK Magic 제품정보';
  document.body.innerHTML=`<main class="bid-detail"><a class="bid-back" href="./">‹ 제품정보 목록</a><header><small>SK MAGIC · PRODUCT GUIDE</small><h1>${esc(p.title)}</h1><p>${esc(p.model)} · ${esc(p.subModel)}</p></header><section class="bid-hero"><img src="${p.cover}" alt="풀스텐 베이직 비데 원본 제품 사진"><small>제품 사진: 2026년 12월 MC QR 프로모션 자료</small></section><section><h2>제품 주요 특징</h2><div class="bid-features">${p.quickFeatures.map(x=>`<span>${esc(x)}</span>`).join('')}</div></section><section><h2>기능 및 관리 서비스</h2>${p.productInfo.map(([k,v])=>`<article><h3>${esc(k)}</h3><p>${esc(v)}</p></article>`).join('')}</section><section><h2>원본 자료</h2><a class="bid-link" href="${esc(p.productCardNewsUrl)}" target="_blank" rel="noopener noreferrer">신제품 카드뉴스 ↗</a><a class="bid-link secondary" href="${esc(p.officialMallUrl)}" target="_blank" rel="noopener noreferrer">SK매직 공식몰 ↗</a><p class="bid-note">이 페이지는 제품정보 시스템의 자체 요약이며, 공식 e-카탈로그 웹기술서는 아직 확인되지 않았습니다. ${esc(p.productInfoNote)}</p>${p.productInfoSources.map(x=>`<a class="bid-source" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.label)} ↗</a>`).join('')}</section></main>`;
}


/* V6.14.1 — model-specific review lookup and independent official/source fallbacks. */
const productReviewMap={"WPUIAC425":{"api":"WPU-IAC425","official":"https://www.skmagic.com/goods/indexGoodsDetail?goodsId=G000070085","saved":[]},"WPUJAC115":{"api":"WPU-JAC115","official":"https://www.skmagic.com/goods/indexGoodsDetail?goodsId=G000069985","saved":[]},"WPUJAC104":{"api":"WPU-JAC104","official":"https://www.skmagic.com/goods/indexGoodsDetail?goodsId=G000070005","saved":[]},"WPUJAC125":{"api":"WPU-JAC125","official":"https://www.skmagic.com/goods/indexGoodsDetail?goodsId=G000069526","saved":[]},"BIDS51D":{"api":"BID-S51D","official":"https://www.skmagic.com/goods/indexGoodsDetail?goodsId=G000069623","saved":[]},"ACL22P1C":{"api":"ACL-22P1C","official":"https://www.skmagic.com/goods/indexGoodsDetail?goodsId=G000067179","saved":[]},"WPUIAC506":{"api":"WPU-IAC506","official":"https://www.skmagic.com/goods/indexGoodsDetail?goodsId=G000069846","saved":[]},"WPUIAC606":{"api":"WPU-IAC606","official":"https://www.skmagic.com/goods/indexGoodsDetail?goodsId=G000069931","saved":[{"title":"얼음 크기 선택이 편리하다는 후기","author":"김*호","date":"2026.08.10","body":"기존 정수기를 메가 아이스 미니로 교체했고, 레귤러·라지 얼음 크기를 선택할 수 있는 점을 만족스럽게 평가했습니다.","source":"외부 판매처 공개 후기 (SK매직 공식몰 아님)","sourceUrl":"https://www.skmagic-shop.co.kr/user/product_detail?product_no=202605-1158","status":"실제 공개 후기 요약 · 원문과 다름"},{"title":"깔끔한 디자인과 설치 과정이 만족스럽다는 후기","author":"이*희","date":"2026.08.10","body":"제품 디자인이 깔끔해 마음에 들었으며, 설치 기사의 친절하고 꼼꼼한 안내를 좋게 평가했습니다. 작성 당시 사용 기간은 길지 않다고 밝혔습니다.","source":"외부 판매처 공개 후기 (SK매직 공식몰 아님)","sourceUrl":"https://www.skmagic-shop.co.kr/user/product_detail?product_no=202605-1158","status":"실제 공개 후기 요약 · 원문과 다름"},{"title":"차·얼음물·온수 활용에 관한 후기","author":"조*현","date":"2026.08.10","body":"여러 얼음정수기를 비교하다가 이 모델을 선택했고, 설치 후 차와 얼음물, 온수를 상황에 따라 사용하는 편리함을 긍정적으로 평가했습니다.","source":"외부 판매처 공개 후기 (SK매직 공식몰 아님)","sourceUrl":"https://www.skmagic-shop.co.kr/user/product_detail?product_no=202605-1158","status":"실제 공개 후기 요약 · 원문과 다름"}]},"WPUMAC306":{"api":"WPU-MAC306","official":"https://www.skmagic.com/goods/indexGoodsDetail?goodsId=G000069843","saved":[]}};
const productReviewEndpoint="https://script.google.com/macros/s/AKfycbyEX0QTR7u4qL2CjPDWY586A8F-72G8MMVsNpfOyFuYEHdFvj68wwIbZy93l9lDV7uE/exec";
let productReviewSeq=0, productReviewJsonpSeq=0, productReviewSession=null, productReviewPreviousFocus=null, productReviewPreviousOverflow='', productReviewViewer=null;
function reviewNode(tag,cls,txt){const el=document.createElement(tag);if(cls)el.className=cls;if(txt!=null)el.textContent=String(txt);return el;}
function reviewButton(label,fn,disabled=false){const b=reviewNode('button','',label);b.type='button';b.disabled=disabled;b.onclick=fn;return b;}
function reviewModelKey(value){return String(value||'').trim().toUpperCase().replace(/[\s-]/g,'');}
function reviewModelCode(value){return String(value||'').replace(/\s*\([^)]*\)\s*$/,'').trim();}
function reviewOfficialProduct(p){
  if(p?.model==='WRB-NAMUX')return NAMUHX_A1_DETAIL;
  const raw=p?.officialMallUrl||'';
  try{
    const u=new URL(raw);
    if(u.protocol==='https:'&&['www.skmagic.com','m.skmagic.com','skmagic.com'].includes(u.hostname)&&u.pathname==='/goods/indexGoodsDetail'&&/^G\d+$/.test(u.searchParams.get('goodsId')||''))return u.href;
  }catch(_){}
  // A recorded goods ID is allowed; never generate one from the product's internal API ID.
  if(/^G\d+$/.test(p?.officialMallGoodsId||''))return 'https://www.skmagic.com/goods/indexGoodsDetail?goodsId='+p.officialMallGoodsId;
  return '';
}
function reviewGoodsId(url){try{return new URL(url).searchParams.get('goodsId')||'';}catch(_){return '';}}
function findProductReview(p){
  if(!p)return null;
  if(p.model==='WRB-NAMUX')return {namuhx:true,api:'',model:p.model,official:NAMUHX_A1_DETAIL,officialProduct:NAMUHX_A1_DETAIL,query:'나무엑스 A1 사용 후기'};
  const model=reviewModelCode(p.model),key=reviewModelKey(model);
  const known=productReviewMap[key];
  // The standard 115SN is a 115-series variant. Keep related reviews explicitly labelled.
  const related=!known&&key==='WPUJAC115SN'?productReviewMap.WPUJAC115:null;
  const source=known||related;
  const officialProduct=reviewOfficialProduct(p);
  const official=source?.official||officialProduct;
  const goodsId=reviewGoodsId(officialProduct);
  const shared=key==='WPUIAC425';
  return {api:source?.api||model,official,officialProduct,goodsId,saved:source?.saved||[],
    confirmed:!!source,related:!!related,shared,model,
    query:[p.model==='WRB-NAMUX'?'나무엑스':'SK매직',model,p.title,'사용 후기'].filter(Boolean).join(' ')};
}
function reviewIdentityMatches(data,record){
  if(record.confirmed)return true;
  // Newly discovered models must be identified by the server; an unknown/default response
  // must never be shown as the selected model's official review.
  const returnedModel=reviewModelCode(data.model||data.modelCode||'');
  const returnedGoods=String(data.goodsId||'');
  if(returnedModel&&reviewModelKey(returnedModel)!==reviewModelKey(record.model))return false;
  if(returnedGoods&&record.goodsId&&returnedGoods!==record.goodsId)return false;
  return !!(returnedModel||(returnedGoods&&record.goodsId&&returnedGoods===record.goodsId));
}
function appendReviewAlternatives(box,record,includeReviewSource=false){
  const links=reviewNode('section','review-alternatives');
  links.append(reviewNode('strong','','후기 확인 경로'));
  if(includeReviewSource&&record.official&&record.confirmed)appendReviewSource(links,'실시간 후기 공식몰 원본 보기 ↗',record.official);
  if(record.officialProduct&&(!includeReviewSource||!record.confirmed||record.officialProduct!==record.official)){
    appendReviewSource(links,'선택 제품 공식몰 보기 (후기 탭 확인) ↗',record.officialProduct);
  }else if(record.official&&!includeReviewSource){
    appendReviewSource(links,record.related?'기본 모델 공식몰 보기 (관련 모델) ↗':'등록된 공식몰 원본 보기 ↗',record.official);
  }
  if(!record.officialProduct&&!record.official)links.append(reviewNode('small','','등록된 제품별 공식몰 주소가 없습니다.'));
  const naver=new URL('https://search.naver.com/search.naver');naver.searchParams.set('query',record.query);
  const google=new URL('https://www.google.com/search');google.searchParams.set('q',record.query);
  appendReviewSource(links,'네이버에서 이 모델 후기 검색 ↗',naver.href);
  appendReviewSource(links,'Google에서 이 모델 후기 검색 ↗',google.href);
  links.append(reviewNode('small','','외부 검색 결과는 공식몰 실시간 후기와 별개입니다. 모델명과 출처를 확인해 주세요.'));
  box.append(links);
}
function reviewScopeNote(record){
  if(record.related)return 'WPU-JAC115 기본 모델군 후기입니다. 선택된 SN 제품과 색상·구성이 다를 수 있습니다.';
  if(record.shared)return 'WPU-IAC425 모델군 공통 후기입니다. 일반형과 PSG 제품은 디자인·구성이 다를 수 있습니다.';
  return '';
}
function openProductReviews(p,initialMode='list'){
  if(!p)return;
  const dlg=document.getElementById('productReviewDialog');if(!dlg)return;
  if(!dlg.open){productReviewPreviousFocus=document.activeElement;productReviewPreviousOverflow=document.body.style.overflow;dlg.showModal();document.body.style.overflow='hidden';}
  const isNamuhx=p.model==='WRB-NAMUX';
  dlg.classList.toggle('namuhx-hub',isNamuhx);
  dlg.querySelector('.review-dialog-head small').textContent=isNamuhx?'NAMUHX · 제품 안내':'SK MAGIC · 사용 후기';
  productReviewSession={p,record:findProductReview(p),mode:isNamuhx?(initialMode==='details'?'details':'reviews'):'list',page:1};
  document.getElementById('productReviewHeading').textContent=p.title||p.model;
  document.getElementById('productReviewModel').textContent=p.model||'';
  renderProductReviews();document.getElementById('productReviewResults').scrollTop=0;
}
function closeProductReviews(){
  const dlg=document.getElementById('productReviewDialog');
  if(dlg?.open)dlg.close();
}
function finishProductReviews(){
  productReviewSeq++;productReviewSession=null;
  closeReviewPhoto(false);
  document.getElementById('productReviewDialog')?.classList.remove('namuhx-hub');
  document.getElementById('productReviewResults')?.querySelectorAll('video').forEach(v=>v.pause());
  document.getElementById('productReviewResults')?.replaceChildren();
  document.getElementById('productReviewModes')?.replaceChildren();
  document.body.style.overflow=productReviewPreviousOverflow;
  if(productReviewPreviousFocus?.isConnected)productReviewPreviousFocus.focus({preventScroll:true});
  productReviewPreviousFocus=null;
}
function requestProductReviews(record,page,mode){
  return new Promise((resolve,reject)=>{
    const cb='skCalcReview_'+Date.now()+'_'+(++productReviewJsonpSeq);
    const script=document.createElement('script');let timer,done=false;
    const finish=(error,data)=>{if(done)return;done=true;clearTimeout(timer);script.remove();delete window[cb];error?reject(error):resolve(data);};
    const url=new URL(productReviewEndpoint);url.searchParams.set('model',record.api);if(!record.confirmed&&record.goodsId)url.searchParams.set('goodsId',record.goodsId);url.searchParams.set('page',String(page));url.searchParams.set('mode',mode==='gallery'?'photo':mode);url.searchParams.set('callback',cb);url.searchParams.set('_',String(Date.now()));
    window[cb]=payload=>{
      if(payload?.ok!==true){finish(new Error(payload?.message||'공식몰 후기 응답을 확인하지 못했습니다.'));return;}
      if(!Array.isArray(payload.reviews)||!reviewIdentityMatches(payload,record)){finish(new Error('선택한 모델의 공식몰 후기 응답을 확인하지 못했습니다.'));return;}
      finish(null,payload);
    };
    script.onerror=()=>finish(new Error('후기 서버에 연결하지 못했습니다.'));
    timer=setTimeout(()=>finish(new Error('공식몰 응답 시간이 초과되었습니다.')),20000);
    script.async=true;script.src=url.href;document.head.append(script);
  });
}
function reviewImageURLs(r){return (Array.isArray(r.images)?r.images:[]).filter(x=>typeof x==='string'&&/^https:\/\/static\.skmagic\.com\/image\/goods_comment\//i.test(x));}
// The slideshow only uses actual photos returned for the current product and review mode.
function reviewPhotoPage(data,requestedPage){
  const rows=Array.isArray(data.reviews)?data.reviews:[];
  const page=Number(data.page)||requestedPage;
  return {page,urls:rows.flatMap(reviewImageURLs),totalPages:Number(data.totalPages)||0,
    rowCount:rows.length,pageSize:Number(data.pageSize)||5};
}
function reviewPhoto(url,context,index){
  const b=reviewButton('',()=>openReviewPhoto(context,index));b.className='review-photo-link';b.setAttribute('aria-label','고객 후기 사진 크게 보기');
  const img=reviewNode('img');img.src=url;img.alt='공식몰 고객 후기 사진';img.loading='lazy';b.append(img);return b;
}
function closeReviewPhoto(restoreFocus=true){
  if(productReviewViewer)productReviewViewer.close(restoreFocus);
}
function openReviewPhoto(context,index){
  const dlg=document.getElementById('productReviewDialog');
  if(!dlg?.open||context.session!==productReviewSession||!context.initial.urls[index])return;
  closeReviewPhoto(false);
  const previous=document.activeElement,inner=dlg.querySelector('.review-dialog-inner');
  const previousInert=inner?.inert||false;
  let current=context.initial,photoIndex=index,busy=false,closed=false,drag=null;
  const cache=new Map([[current.page,current]]),exhausted=new Set(),scanPositions=new Map();
  const viewer=reviewNode('div','review-photo-overlay');viewer.setAttribute('role','dialog');viewer.setAttribute('aria-modal','true');viewer.setAttribute('aria-label','후기 사진 슬라이드');
  const header=reviewNode('div','review-photo-header');
  const count=reviewNode('span','review-photo-count');count.setAttribute('aria-live','polite');
  const stage=reviewNode('div','review-photo-stage');
  const img=reviewNode('img','review-slide-image');img.alt='공식몰 고객 후기 사진';img.draggable=false;
  const error=reviewNode('p','review-photo-load-error','사진을 불러오지 못했습니다. 다른 사진으로 넘겨 보세요.');error.hidden=true;
  const status=reviewNode('div','review-photo-status');status.setAttribute('aria-live','polite');
  const alive=()=>!closed&&dlg.open&&context.session===productReviewSession&&productReviewViewer?.element===viewer;
  const crossPages=context.mode==='gallery';
  const edgeKey=direction=>current.page+':'+direction;
  const hasPage=(page,direction)=>direction<0?page.page>1:
    (page.totalPages>0?page.page<page.totalPages:page.rowCount>=page.pageSize);
  function canMove(direction){
    if(photoIndex+direction>=0&&photoIndex+direction<current.urls.length)return true;
    return crossPages&&!exhausted.has(edgeKey(direction))&&hasPage(current,direction);
  }
  function syncControls(){
    prevBtn.disabled=busy||!canMove(-1);nextBtn.disabled=busy||!canMove(1);
    const pageLabel=crossPages?' · 후기 '+current.page+(current.totalPages?' / '+current.totalPages:'')+'페이지':'';
    count.textContent='사진 '+(photoIndex+1)+' / '+current.urls.length+pageLabel;
  }
  function show(){
    error.hidden=true;img.hidden=false;img.alt='공식몰 고객 후기 사진 '+(photoIndex+1);
    img.src=current.urls[photoIndex];status.textContent='좌우 버튼 또는 손가락으로 사진을 넘기세요';syncControls();
  }
  function close(restoreFocus){
    if(closed)return;closed=true;viewer.remove();dlg.classList.remove('review-viewer-open');
    if(inner)inner.inert=previousInert;
    if(productReviewViewer?.element===viewer)productReviewViewer=null;
    if(restoreFocus&&previous?.isConnected&&dlg.open)previous.focus({preventScroll:true});
  }
  async function move(direction){
    if(!alive()||busy||!canMove(direction))return;
    const nextIndex=photoIndex+direction;
    if(nextIndex>=0&&nextIndex<current.urls.length){photoIndex=nextIndex;show();return;}
    // Keep the viewer open at page boundaries. Use the verified review API, never photos from another product.
    busy=true;syncControls();status.textContent='다른 페이지의 사진을 불러오는 중…';
    const key=edgeKey(direction);
    let from=scanPositions.get(key)||current;
    try{
      for(let attempts=0;attempts<6&&hasPage(from,direction);attempts++){
        const target=from.page+direction;
        let candidate=cache.get(target);
        if(!candidate){
          const data=await requestProductReviews(context.session.record,target,context.mode);
          if(!alive())return;
          candidate=reviewPhotoPage(data,target);
          if(candidate.page!==target)throw new Error('요청한 후기 페이지를 확인하지 못했습니다.');
          cache.set(target,candidate);
        }
        if(!alive())return;
        if(candidate.urls.length){
          current=candidate;photoIndex=direction>0?0:current.urls.length-1;
          scanPositions.delete(key);show();return;
        }
        from=candidate;scanPositions.set(key,from);
      }
      if(!hasPage(from,direction)){
        exhausted.add(key);scanPositions.delete(key);
        status.textContent=direction>0?'마지막 사진입니다.':'첫 번째 사진입니다.';
      }else{status.textContent='이전/다음 후기 페이지에 사진이 없습니다. 버튼을 다시 눌러 계속 확인하세요.';}
    }catch(_){
      if(alive())status.textContent='다른 페이지를 불러오지 못했습니다. 화살표를 다시 눌러 주세요.';
    }finally{
      if(alive()){busy=false;syncControls();}
    }
  }
  const closeBtn=reviewButton('닫기 ×',()=>close(true));closeBtn.className='review-photo-close';closeBtn.setAttribute('aria-label','확대 사진 닫기');
  const prevBtn=reviewButton('‹',()=>move(-1));prevBtn.className='review-photo-arrow review-photo-prev';prevBtn.setAttribute('aria-label','이전 사진');
  const nextBtn=reviewButton('›',()=>move(1));nextBtn.className='review-photo-arrow review-photo-next';nextBtn.setAttribute('aria-label','다음 사진');
  img.onerror=()=>{if(alive()){img.hidden=true;error.hidden=false;}};
  header.append(count,closeBtn);stage.append(img,error,prevBtn,nextBtn);viewer.append(header,stage,status);
  stage.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||e.target.closest('button'))return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    try{stage.setPointerCapture(e.pointerId);}catch(_){}
  });
  stage.addEventListener('pointerup',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag=null;
    if(Math.abs(dx)>=44&&Math.abs(dx)>1.35*Math.abs(dy))move(dx<0?1:-1);
  });
  stage.addEventListener('pointercancel',()=>{drag=null;});
  viewer.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);}
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();move(e.key==='ArrowLeft'?-1:1);}
  });
  productReviewViewer={element:viewer,close};
  if(inner)inner.inert=true;
  dlg.classList.add('review-viewer-open');dlg.append(viewer);show();closeBtn.focus({preventScroll:true});
}
function appendReviewSource(box,label,url){
  if(!/^https:\/\//i.test(url||''))return;
  const a=reviewNode('a','review-source-link',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';box.append(a);
}
// NAMUHX uses its own official website, not the SK Magic review API. Keep
// manufacturer-published customer stories and external video reviews separate.
const NAMUHX_REVIEW_SOURCES=[
  {title:'외출 중 집 안 확인·가족과 대화한 고객 사례',source:'나무엑스 공식 고객 후기 · 2026.10.14',body:'라이브뷰로 주방 상황을 확인하거나 떨어져 있는 가족과 대화하고, 부모님 안부를 살핀 고객들의 활용 사례를 브랜드가 정리했습니다.',label:'공식 고객 후기 원문 보기 ↗',url:'https://www.namuhx.com/robot-together/stories/15ab33c1-beff-4e17-80fd-7c8397dbbc82',backup:'https://www.namuhx.com/robot-together/stories'},
  {title:'집에서 직접 사용해 본 A1 에어솔루션',source:'서울리안 SEOULiAN · 2025.11.06 · 유료 광고 포함',body:'가정에서 사용하며 이동 공기청정과 AI 음성 기능을 시연하고, 활용 상황과 유의점을 설명하는 영상입니다.',label:'실사용 체험 영상 보기 ↗',url:'https://www.youtube.com/watch?v=Ebl5aPMtGoM'},
  {title:'나무엑스 A1 설치 및 기능 리뷰',source:'MR엠알 · 2025.11.12 · 외부 체험 영상',body:'A1 설치와 공기청정, 웰니스 기능을 소개하는 제품 리뷰 영상입니다. 영상 제작 지원 여부는 원문 표시를 확인해 주세요.',label:'설치·기능 리뷰 영상 보기 ↗',url:'https://www.youtube.com/watch?v=WAvbPMivg4M'}
];
function renderNamuhxReviews(result){
  result.append(reviewNode('p','review-message','나무엑스 A1 공식 고객 사례 및 외부 체험 후기입니다. 일반 SK매직몰 실시간 구매후기와는 별도입니다.'));
  for(const item of NAMUHX_REVIEW_SOURCES){
    const card=reviewNode('article','review-item');
    card.append(reviewNode('strong','',item.title),reviewNode('small','',item.source),reviewNode('p','',item.body));
    appendReviewSource(card,item.label,item.url);
    if(item.backup)appendReviewSource(card,'공식 후기 목록에서 확인 ↗',item.backup);
    result.append(card);
  }
  const links=reviewNode('section','review-alternatives');
  links.append(reviewNode('strong','','제품 상세·추가 후기'));
  appendReviewSource(links,'나무엑스 A1 공식 상세 보기 ↗',NAMUHX_A1_DETAIL);
  appendReviewSource(links,'공식 나무엑스 이야기 전체 보기 ↗','https://www.namuhx.com/robot-together/stories');
  const naver=new URL('https://search.naver.com/search.naver');naver.searchParams.set('query','나무엑스 A1 사용 후기');
  appendReviewSource(links,'네이버 사용 후기 검색 ↗',naver.href);
  result.append(links);
}

// Original media served by the official NAMUHX product detail, organized for consultation.
// Public review excerpts below are summaries of the 2026-12-21 visible official product reviews;
// they are not a live API feed. Media remains hosted by NAMUHX.
const NAMUHX_DETAIL_SECTIONS=[
 [
  "A1 핵심 소개",
  [
   "s01_01.06gnk88r3zyqi",
   "s01_02.0dozr_h02l4_q"
  ]
 ],
 [
  "에어솔루션",
  [
   "s02_01.1rya2dhqclk8g",
   "s02_02.0pvyzmxy9lgla",
   "s02_03.3-1y3z58utvug",
   "s02_04.2c5iasdp__id6",
   "s02_05.0g9p35cilmv1e",
   "s02_06.19r62v363-tdx",
   "s02_07.0t2-tje4dvlno",
   "s02_08.3-vhngjgsyziu",
   "s02_09.112nayt2ri_j2",
   "s02_10.3i1suecxwxp2k"
  ],
  [
   0,
   1
  ]
 ],
 [
  "세이프 케어",
  [
   "s03_01.0m0ry52fupva2",
   "s03_02.1mud54dqfz272",
   "s03_03.0f0-z7_ll859r"
  ],
  [
   2
  ]
 ],
 [
  "라이브 뷰",
  [
   "s04_01.0e3lf_aj1u2xb",
   "s04_02.2lmcy6i6sx35_",
   "s04_03.3t-nroye14c9q",
   "s04_04.2961l0ef4eeta"
  ],
  [
   3
  ]
 ],
 [
  "바이탈사인 체크",
  [
   "s05_01.1d1u0l-9b1_t4",
   "vital_slide_1.00jo_xt2sez53",
   "vital_slide_2.04ci8nq1_ipx7",
   "vital_slide_3.2j0_gxuq5r1ll",
   "vital_slide_4.33_vetlwjgvbe",
   "s05_02.0-t1karv7_mcr"
  ],
  [
   4
  ]
 ],
 [
  "마이 헬스케어",
  [
   "s06_01.05bwig8ittq-f",
   "s06_02.39kau5sdxxete",
   "s06_03.3_46041f7e4qp",
   "s06_04.0f-xuw9l986lz",
   "s06_05.2t-80hu8h6wrs"
  ]
 ],
 [
  "AI 음성 대화",
  [
   "s07_01.27umldleqlp1z",
   "s07_02.2m5j43jmdevno",
   "ai_voice_slide_1.2m0myuk20go_j",
   "ai_voice_slide_2.0p3q8fe23nthd",
   "ai_voice_slide_3.390qokbym3c49",
   "s07_03.07o03r0t08jg1",
   "s07_04.1wt-tiga4--__",
   "s07_05.3mv4oaa_jjxs7"
  ]
 ],
 [
  "팔로우미",
  [
   "s08_01.010jxxngcyg32",
   "s08_02.42hecxgcombp7",
   "s08_03.3reuphgkiba_d",
   "s08_04.0_kmnt441lxbr"
  ]
 ],
 [
  "AI 컴패니언",
  [
   "s09_01.073sy_i-9u-9v",
   "s09_02.3apv_ohusmkwa",
   "s09_03.40z0f5v3f0v3g"
  ]
 ],
 [
  "정보 보안",
  [
   "s10_01.0xwfdhxofw8bi",
   "security_01_open.3ge4t3q2dqg1d",
   "security_02_closed.0-fb2oepzcmr2",
   "security_03_closed.2olp9de20pjaf",
   "security_04_closed.1e60hm8sjwv5h",
   "security_05_closed.3elgne30kw56t",
   "s10_02.1l0rqazz8_38y"
  ]
 ],
 [
  "제품 규격",
  [
   "s11_01.2o7m9slfle90f",
   "s11_02.3dqq8b6_27zqx",
   "s11_03.1wiohwc0--o74"
  ]
 ]
];
const NAMUHX_OFFICIAL_VIDEOS=[["에어솔루션","4/pdp_a1_air_solution.mp4"],["고정형 대비 청정 속도 비교","3/pdp_a1_rapid_air_purification.mp4"],["세이프 케어","3/pdp_a1_safecare.mp4"],["라이브 뷰","3/pdp_a1_live_view.mp4"],["바이탈사인 체크","2/pdp_a1_vital_sign_check.mp4"]];
const NAMUHX_PRODUCT_REVIEWS=[["2026.12.20","이*완","냄새 제거 만족","냄새를 잘 잡고 작동 성능에 만족한다는 평가.",["2c6368b4-f8b6-43b1-b449-16b45b88b732/18451.jpg"]],["2026.12.18","배*정","여러 대 대신 한 대로 이동 청정","설치 전에는 걱정했으나 이동 청정이 편리했고, 기존 여러 대 대신 한 대로 관리하는 점과 설치 기사 설명이 만족스러웠다는 경험.",["e91aaf31-7737-42af-94d7-e6a36c23947e/4273.jpg"]],["2026.12.18","김*정","반려묘와 함께 사용","처음에는 고양이가 움직이는 로봇을 따라다녔으나 적응했으며, 몇 주 사용 후 만족한다는 평가.",["f5835d05-af24-4e3f-981f-a77868f47acd/20261218_171614.jpg"]],["2026.12.18","우*일","추천 후 설치 경험","추천을 받아 설치한 뒤 사용성과 재미에 만족했다는 후기.",["4bf11c47-f182-4d0f-a566-4dfcc19c21f4/IMG_3193.jpeg"]],["2026.12.17","이*희","공기 상태에 맞춘 이동 청정","공기 상태에 따라 이동하는 기능과 디자인이 마음에 들고, 크리스마스 스티커로 꾸몄다는 경험.",["eaa567b0-b54e-43db-b853-a37b2e257ba0/34619.jpg","488b7d74-5c62-4eb8-b8e7-17ccdb23b364/34607.jpg"]],["2026.12.17","김*정","1년 사용 경험","1년간 집 안 이동 청정과 라이브뷰 기능을 사용해 만족했다는 후기.",["29f41e7c-e188-4dff-b586-81ec1874d394/1797514432794938368990507820543.jpg","d32258f1-1dee-4c02-9bf5-64f4988c9900/1797514519575644215727981014628.jpg"]],["2026.12.17","박*규","이동 청정과 원격 확인","오염된 곳을 찾아 청정하는 기능과 라이브뷰를 통한 집 안 확인을 활용한다는 후기.",["b60943d3-9554-4ca7-8bdf-af1e17d696b9/IMG_9390.jpeg","0c192fd9-2090-44ba-b672-a20017afd392/IMG_9392.jpeg","bca8dab3-7c82-49d6-b3c4-84651c754b23/IMG_9391.jpeg"]],["2026.12.17","김*준","청정과 간단한 대화","공기 정화와 음성 대화를 통한 궁금증 해결이 편리했다는 후기.",["84659a49-b8a4-4b5e-b00a-98b42ae947f5/20261217_154032.jpg"]]];
const NAMUHX_DETAIL_MEDIA='https://www.namuhx.com/_next/static/media/';
const NAMUHX_DETAIL_DPL='?dpl=5c44b91e42883b5a5bd95bf2b5fbfd4bb04eb206';
const NAMUHX_VIDEO_MEDIA='https://asset-prd.namuhx.com/mg/pdp_a1/';
const NAMUHX_REVIEW_MEDIA='https://asset-prd.namuhx.com/public/';
function namuhxDetailImage(name,alt){
  const img=reviewNode('img','namuhx-detail-image');img.alt=alt;img.loading='lazy';img.decoding='async';
  img.src=NAMUHX_DETAIL_MEDIA+name+'.webp'+NAMUHX_DETAIL_DPL;
  img.onerror=()=>{const retry=reviewNode('p','namuhx-media-error','공식 이미지 연결이 원활하지 않습니다.');appendReviewSource(retry,'공식 상세 원문 보기 ↗',NAMUHX_A1_DETAIL);img.replaceWith(retry);};
  return img;
}
function namuhxSwitch(mode,videoIndex){
  if(!productReviewSession?.record?.namuhx)return;
  productReviewSession.mode=mode;
  if(videoIndex!=null)productReviewSession.videoIndex=videoIndex;
  renderProductReviews();document.getElementById('productReviewResults').scrollTop=0;
}
function renderNamuhxDetail(result){
  const intro=reviewNode('div','namuhx-intro');
  intro.append(reviewNode('p','','공식 제품 이미지 · NAMUHX'));
  appendReviewSource(intro,'공식 원문 ↗',NAMUHX_A1_DETAIL);result.append(intro);
  const jump=reviewNode('select','namuhx-section-select');
  jump.setAttribute('aria-label','제품 상세 기능 바로가기');
  const blank=reviewNode('option','','기능 바로가기');blank.value='';jump.append(blank);
  NAMUHX_DETAIL_SECTIONS.forEach(([title],i)=>{const option=reviewNode('option','',title);option.value=String(i);jump.append(option);});
  jump.onchange=()=>{if(jump.value!=='')document.getElementById('namuhx-section-'+jump.value)?.scrollIntoView({block:'start'});jump.value='';};
  result.append(jump);
  NAMUHX_DETAIL_SECTIONS.forEach(([title,images,videoIds],i)=>{
    const section=reviewNode('section','namuhx-detail-section');section.id='namuhx-section-'+i;
    section.append(reviewNode('h3','',title));
    if(videoIds?.length){const row=reviewNode('div','namuhx-section-video');videoIds.forEach(n=>row.append(reviewButton('▶ '+NAMUHX_OFFICIAL_VIDEOS[n][0]+' 영상',()=>namuhxSwitch('videos',n))));section.append(row);}
    images.forEach((name,n)=>section.append(namuhxDetailImage(name,title+' 공식 설명 '+(n+1))));
    result.append(section);
  });
  appendReviewSource(result,'공식 제품 원문 및 추가 인터랙션 ↗',NAMUHX_A1_DETAIL);
}
function renderNamuhxVideos(result){
  result.append(reviewNode('p','review-message','공식 제품 상세 페이지에 수록된 기능 소개 영상 5편입니다.'));
  const session=productReviewSession;
  const index=Math.max(0,Math.min(NAMUHX_OFFICIAL_VIDEOS.length-1,session.videoIndex||0));
  const playlist=reviewNode('div','namuhx-video-list');
  NAMUHX_OFFICIAL_VIDEOS.forEach(([name],i)=>{
    const b=reviewButton('▶ '+name,()=>namuhxSwitch('videos',i));b.setAttribute('aria-pressed',String(i===index));playlist.append(b);
  });
  result.append(playlist);
  const [title,src]=NAMUHX_OFFICIAL_VIDEOS[index];const url=NAMUHX_VIDEO_MEDIA+src;
  const card=reviewNode('section','namuhx-video-card');
  card.append(reviewNode('h3','',title));
  const v=reviewNode('video','namuhx-video');v.controls=true;v.playsInline=true;v.preload='metadata';v.src=url;v.setAttribute('aria-label',title+' 공식 제품 영상');
  const error=reviewNode('p','namuhx-media-error','영상 재생이 원활하지 않으면 아래 원본 영상 링크를 이용하세요.');error.hidden=true;v.onerror=()=>{error.hidden=false;};
  card.append(v,error);appendReviewSource(card,'공식 원본 영상 열기 ↗',url);result.append(card);
}
function renderNamuhxProductReviews(result){
  const session=productReviewSession;
  result.append(reviewNode('p','review-message','공식몰 제품리뷰 · 2026.12.21 확인 당시 전체 105건. 아래는 확인한 최신 후기 8건의 요약과 공식몰 고객 사진입니다. 실시간 전체 후기 연동은 아닙니다.'));
  const urls=NAMUHX_PRODUCT_REVIEWS.flatMap(r=>r[4].map(s=>NAMUHX_REVIEW_MEDIA+s));
  const ctx={session,mode:'namuhx-snapshot',initial:{page:1,urls,totalPages:1,rowCount:NAMUHX_PRODUCT_REVIEWS.length,pageSize:NAMUHX_PRODUCT_REVIEWS.length}};
  let idx=0;
  for(const [date,author,title,body,photos] of NAMUHX_PRODUCT_REVIEWS){
    const card=reviewNode('article','review-item');card.append(reviewNode('strong','',title),reviewNode('small','',author+' · ★★★★★ 5/5 · '+date),reviewNode('p','',body));
    const grid=reviewNode('div','review-photos');for(const src of photos)grid.append(reviewPhoto(NAMUHX_REVIEW_MEDIA+src,ctx,idx++));card.append(grid);
    result.append(card);
  }
  const all=reviewNode('section','review-alternatives');all.append(reviewNode('strong','','공식몰 전체 리뷰'),reviewNode('small','','원문 제품 페이지에서 제품리뷰 탭을 선택하면 최신·전체 후기 및 정렬 기능을 이용할 수 있습니다.'));appendReviewSource(all,'공식 제품리뷰 원문 ↗',NAMUHX_A1_DETAIL);result.append(all);
  const other=reviewNode('h3','namuhx-review-heading','추가 고객 사례 · 체험 후기');result.append(other);
  renderNamuhxReviews(result);
}
function renderNamuhxHub(result,modes){
  const session=productReviewSession;
  const choices=[['details','제품 상세'],['reviews','제품 리뷰'],['videos','제품 영상']];
  if(!choices.some(([mode])=>session.mode===mode))session.mode='reviews';
  for(const [mode,label] of choices){const b=reviewButton(label,()=>namuhxSwitch(mode));b.setAttribute('aria-pressed',String(session.mode===mode));modes.append(b);}
  if(session.mode==='details')renderNamuhxDetail(result);
  else if(session.mode==='videos')renderNamuhxVideos(result);
  else renderNamuhxProductReviews(result);
}

function renderProductReviews(){
  const session=productReviewSession;if(!session)return;
  closeReviewPhoto(false);
  const seq=++productReviewSeq;
  const result=document.getElementById('productReviewResults'),modes=document.getElementById('productReviewModes');
  const {record,page}=session;
  result.querySelectorAll('video').forEach(v=>v.pause());
  result.replaceChildren();modes.replaceChildren();
  if(!record)return;
  if(record.namuhx){renderNamuhxHub(result,modes);return;}
  if(!record.api){
    result.append(reviewNode('p','review-message','이 제품의 공식몰 실시간 후기는 아직 연동되지 않았습니다.'));
    appendReviewAlternatives(result,record);return;
  }
  const choices=record.api?[['list','전체 후기'],['photo','포토 후기'],['gallery','사진만 보기']]:[];
  if(record.saved?.length)choices.push(['saved','별도 등록 후기']);
  const mode=session.mode;
  for(const [value,label] of choices){const b=reviewButton(label,()=>{session.mode=value;session.page=1;renderProductReviews();});b.setAttribute('aria-pressed',String(session.mode===value));modes.append(b);}
  if(session.mode==='saved'){
    result.append(reviewNode('p','review-message','별도 등록 자료 · 공식몰 실시간 후기와 구분됩니다.'));
    for(const r of record.saved||[]){const card=reviewNode('article','review-item');card.append(reviewNode('strong','',r.title),reviewNode('small','', [r.author,r.date].filter(Boolean).join(' · ')),reviewNode('p','',r.body),reviewNode('small','',[r.source,r.status].filter(Boolean).join(' · ')));appendReviewSource(card,'출처 보기 ↗',r.sourceUrl);result.append(card);}appendReviewAlternatives(result,record);return;
  }
  const scopeNote=reviewScopeNote(record);
  if(scopeNote)result.append(reviewNode('p','review-message',scopeNote));
  result.append(reviewNode('p','review-message',record.confirmed?'공식몰 후기를 불러오는 중입니다…':'이 모델의 공식몰 실시간 후기 연결을 확인하는 중입니다…'));
  appendReviewAlternatives(result,record);
  requestProductReviews(record,page,mode).then(data=>{
    if(seq!==productReviewSeq||session!==productReviewSession)return;
    result.replaceChildren();
    if(scopeNote)result.append(reviewNode('p','review-message',scopeNote));
    const rows=data.reviews;
    const current=Number(data.page)||page,totalPages=Number(data.totalPages)||0,totalCount=Number(data.totalCount)||0,pageSize=Number(data.pageSize)||5;
    session.page=current;
    const photoContext={session,mode,initial:reviewPhotoPage(data,page)};
    let photoIndex=0;
    result.append(reviewNode('p','review-message',mode==='list'&&totalCount?'전체 '+totalCount.toLocaleString('ko-KR')+'건 · '+current+(totalPages?'/'+totalPages:'')+'페이지':current+'페이지 · '+rows.length+'건'));
    if(mode==='gallery'){
      const photos=reviewNode('div','review-photos');for(const r of rows)for(const url of reviewImageURLs(r))photos.append(reviewPhoto(url,photoContext,photoIndex++));
      if(photos.childElementCount)result.append(photos);else result.append(reviewNode('p','review-message','이 페이지에 고객 사진이 없습니다.'));
    }else{
      for(const r of rows){const card=reviewNode('article','review-item');const rating=r.rating==null?'':' · 평점 '+r.rating;card.append(reviewNode('strong','',(r.author||'작성자 미표기')+rating),reviewNode('small','',r.date||''),reviewNode('p','',r.content||r.title||''));if(r.tags)card.append(reviewNode('small','',r.tags));const photos=reviewNode('div','review-photos');for(const url of reviewImageURLs(r))photos.append(reviewPhoto(url,photoContext,photoIndex++));if(photos.childElementCount)card.append(photos);card.append(reviewNode('small','',scopeNote?'SK매직 공식몰 · 모델군 후기':'SK매직 공식몰 · 원문 후기'));result.append(card);}
      if(!rows.length)result.append(reviewNode('p','review-message','이 페이지에 표시할 후기가 없습니다.'));
    }
    const nav=reviewNode('div','review-pagination');
    const go=n=>{session.page=n;renderProductReviews();result.scrollTop=0;};
    nav.append(reviewButton('처음',()=>go(1),current<=1),reviewButton('이전',()=>go(current-1),current<=1),reviewNode('span','',current+(totalPages?' / '+totalPages:'')),reviewButton('다음',()=>go(current+1),totalPages?current>=totalPages:rows.length<pageSize));
    if(totalPages)nav.append(reviewButton('마지막',()=>go(totalPages),current>=totalPages));
    result.append(nav);appendReviewAlternatives(result,record,true);
  }).catch(error=>{
    if(seq!==productReviewSeq||session!==productReviewSession)return;
    result.replaceChildren(reviewNode('p','review-message',record.confirmed?'공식몰 후기를 불러오지 못했습니다. 연결 상태를 확인하거나 아래 경로를 이용해 주세요.':'이 모델의 실시간 공식몰 후기를 확인하지 못했습니다. 다른 모델의 후기를 대신 표시하지 않습니다.'),reviewButton('다시 시도',renderProductReviews));
    if(scopeNote)result.append(reviewNode('p','review-message',scopeNote));
    appendReviewAlternatives(result,record);
  });
}
const productReviewDialog=document.getElementById('productReviewDialog');
if(productReviewDialog){
  document.getElementById('productReviewClose').onclick=closeProductReviews;
  productReviewDialog.addEventListener('close',finishProductReviews);
  productReviewDialog.addEventListener('cancel',e=>{if(productReviewViewer){e.preventDefault();closeReviewPhoto();}});
  productReviewDialog.addEventListener('click',e=>{if(e.target===productReviewDialog)closeProductReviews();});
}
