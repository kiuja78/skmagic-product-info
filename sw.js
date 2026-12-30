/* SK 스마트 계산기: online-first, no stale price or commission data */
'use strict';
const RELEASE='6.16.0';
self.addEventListener('install',()=>{ /* no cached business data */ });
self.addEventListener('activate',event=>{event.waitUntil(self.clients.claim())});
self.addEventListener('message',event=>{if(event.data?.type==='SK_ACTIVATE_UPDATE')self.skipWaiting()});
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
  // Revalidate HTML and code on every launch; never cache monthly prices, reviews, or commissions.
  if(req.mode==='navigate'||/\.(?:html|js|css|json|webmanifest)$/i.test(url.pathname)){
    event.respondWith(fetch(req,{cache:'no-cache'}).catch(error=>{
      if(req.mode==='navigate')return new Response('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SK 스마트 계산기</title><body style="font:16px system-ui;padding:24px"><h2>인터넷 연결을 확인해 주세요</h2><p>최신 구독료와 수수료를 정확히 확인하려면 인터넷 연결이 필요합니다.</p><button onclick="location.reload()">다시 연결</button></body></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}});
      throw error;
    }));
  }
});

