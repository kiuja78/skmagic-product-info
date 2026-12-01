(()=>{'use strict';
const $=id=>document.getElementById(id);
const dialog=$('skInstallDialog'),entry=$('skInstallEntry'),action=$('skInstallAction'),guide=$('skInstallGuide'),device=$('skInstallDevice');
if(!dialog||!entry||!action)return;
const ua=navigator.userAgent||'';
const ios=/iPhone|iPad|iPod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const android=/Android/i.test(ua);
const mobile=ios||android;
const explicitInstall=new URLSearchParams(location.search).get('install')==='1';
const kakao=/KAKAOTALK|KAKAOSTORY/i.test(ua);
const embedded=kakao||/Instagram|FBAN|FBAV|Line\//i.test(ua)||(android&&/; wv\)/i.test(ua));
const safari=ios&&/Safari/i.test(ua)&&!/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)&&!embedded;
const media=matchMedia('(display-mode: standalone)');
const installed=()=>media.matches||matchMedia('(display-mode: fullscreen)').matches||navigator.standalone===true||document.referrer.startsWith('android-app://');
let deferred=null,installedHere=false,opening=false;
const seenKey='skCalcInstallIntroSeen_v1';
const storeSeen=()=>{try{localStorage.setItem(seenKey,'1')}catch(e){}};
const hasSeen=()=>{try{return localStorage.getItem(seenKey)==='1'}catch(e){return false}};
function close(){if(dialog.open)dialog.close()}
function hideInstalled(){entry.hidden=true;close()}
function addText(tag,text,parent=guide){const node=document.createElement(tag);node.textContent=text;parent.append(node);return node}
function steps(items){const ol=document.createElement('ol');for(const item of items)addText('li',item,ol);guide.append(ol)}
function sync(){
  if(installed()||installedHere){hideInstalled();return}
  entry.hidden=false;
  guide.replaceChildren();action.hidden=true;
  device.textContent=ios?'아이폰 · 아이패드':android?(/SAMSUNG|SM-|SamsungBrowser/i.test(ua)?'갤럭시 · 안드로이드':'안드로이드'):'PC · Chrome / Edge';
  if(embedded){
    device.textContent+=' · '+(kakao?'카카오톡 내부 브라우저':'앱 내부 브라우저');
    addText('p','현재 브라우저에서는 앱 설치가 제한될 수 있습니다.');
    steps([kakao?'카카오톡 화면의 메뉴(⋯ 또는 공유)를 누르세요.':'현재 화면의 메뉴 또는 공유 버튼을 누르세요.',ios?'Safari로 열기 또는 외부 브라우저로 열기를 선택하세요.':'Chrome 또는 삼성 인터넷으로 열기를 선택하세요.',ios?'Safari에서 공유 → 홈 화면에 추가 → 추가를 누르세요.':'외부 브라우저에서 앱 설치 또는 홈 화면에 추가를 선택하세요.']);
    addText('p','외부 브라우저 메뉴가 없다면 아래 버튼으로 주소를 복사한 뒤 '+(ios?'Safari':'Chrome')+' 주소창에 붙여넣으세요.');
    action.hidden=false;action.textContent='프로그램 주소 복사';
  }else if(deferred){
    addText('p','아래 설치 버튼을 누르고 휴대폰에 표시되는 설치 확인 창에서 설치를 선택하세요.');
    action.hidden=false;action.textContent='홈 화면에 앱 설치하기';
  }else if(ios){
    addText('p',safari?'Safari에서 다음 순서로 추가하세요.':'Safari에서 이 주소를 열면 가장 쉽게 설치할 수 있습니다.');
    steps([safari?'Safari의 공유 버튼(□↑)을 누르세요.':'Safari로 이 페이지를 열고 공유 버튼(□↑)을 누르세요.','홈 화면에 추가를 선택하세요.','웹 앱으로 열기 옵션이 있으면 켠 상태로 추가를 누르세요.']);
    if(!safari){action.hidden=false;action.textContent='프로그램 주소 복사'}
  }else if(android){
    addText('p','브라우저 메뉴에서 직접 추가할 수 있습니다.');
    steps(['Chrome 또는 삼성 인터넷의 메뉴(⋮ 또는 ☰)를 누르세요.','앱 설치 또는 홈 화면에 추가를 선택하세요.','설치 또는 추가를 확인하세요.']);
    addText('p','설치 버튼을 지원하는 브라우저에서는 이 화면에도 설치 버튼이 자동으로 나타납니다.');
  }else{
    addText('p','PC에서도 웹사이트를 별도 프로그램처럼 설치해 바탕화면이나 시작 메뉴에서 실행할 수 있습니다.');
    steps(['Chrome 또는 Edge에서 주소창 오른쪽의 앱 설치 아이콘을 누르세요.','설치 또는 바로가기 만들기를 선택하고 확인하세요.','설치 후 바탕화면이나 시작 메뉴의 아이콘으로 실행하세요.']);
    addText('p','브라우저가 직접 설치를 지원하면 위에 설치 버튼이 자동으로 나타납니다.');
  }
}
function open(){
  if(installed()||installedHere||dialog.open)return;
  storeSeen();sync();if(typeof dialog.showModal==='function')dialog.showModal();
}
$('skInstallOpen').onclick=open;
$('skInstallClose').onclick=close;$('skInstallLater').onclick=close;
dialog.addEventListener('click',e=>{if(e.target===dialog)close()});
action.onclick=async()=>{
  if(deferred&&!embedded){
    const prompt=deferred;deferred=null;action.disabled=true;
    try{await prompt.prompt();const result=await prompt.userChoice;if(result?.outcome==='accepted'){installedHere=true;hideInstalled()}else sync()}
    catch(e){sync()}finally{action.disabled=false}
    return;
  }
  const address=new URL('./',location.href).href;
  try{await navigator.clipboard.writeText(address);action.textContent='주소 복사 완료'}catch(e){const input=document.createElement('input');input.type='text';input.value=address;input.readOnly=true;guide.append(input);input.select();try{if(document.execCommand('copy'))action.textContent='주소 복사 완료';else action.textContent='위 주소를 직접 복사하세요'}catch(e){action.textContent='위 주소를 직접 복사하세요'}}
};
window.addEventListener('beforeinstallprompt',e=>{if(embedded||installed())return;e.preventDefault();deferred=e;sync()});
window.addEventListener('appinstalled',()=>{installedHere=true;deferred=null;storeSeen();hideInstalled()});
if(media.addEventListener)media.addEventListener('change',sync);else if(media.addListener)media.addListener(sync);
window.addEventListener('pageshow',sync);
sync();
if(!installed()&&(explicitInstall||!hasSeen())){
  setTimeout(()=>{if((explicitInstall||!hasSeen())&&!installed()&&!installedHere&&!document.querySelector('dialog[open]')&&document.getElementById('sheet')?.classList.contains('hidden'))open()},explicitInstall?300:1100);
}
// Online-first: updates never delete calculation history or require reinstall.
const updateEntry=$('skUpdateEntry'),updateBtn=$('skUpdateReload');
if('serviceWorker' in navigator&&window.isSecureContext){
  let registration,hasController=!!navigator.serviceWorker.controller,reloadRequested=false;
  const showUpdate=()=>{if(updateEntry)updateEntry.hidden=false};
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(reloadRequested){location.reload();return}if(hasController)showUpdate();hasController=true});
  updateBtn.onclick=()=>{if(registration?.waiting){reloadRequested=true;registration.waiting.postMessage({type:'SK_ACTIVATE_UPDATE'})}else location.reload()};
  navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(reg=>{
    registration=reg;
    if(reg.waiting&&hasController)showUpdate();
    reg.addEventListener('updatefound',()=>{const worker=reg.installing;if(worker)worker.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)showUpdate()})});
    const check=()=>{if(document.visibilityState==='visible'&&navigator.onLine!==false)reg.update().catch(()=>{})};
    window.addEventListener('pageshow',check);document.addEventListener('visibilitychange',check);setInterval(check,15*60*1000);check();
  }).catch(()=>{});
}
})();