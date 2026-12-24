// Service Worker لسعراتي: يخلي التطبيق يفتح من غير نت بعد أول زيارة.
// الصفحة نفسها: الشبكة الأول (عشان التحديثات توصل)، ولو مفيش نت من الكاش.
// قاعدة الأصناف data/foods.json: الشبكة الأول عشان التحديثات، ولو مفيش نت من الكاش.
// الأيقونات والخطوط: من الكاش الأول.
const V='soraaty-v12';
const SHELL=['./','./index.html','./manifest.webmanifest','./data/foods.json','./privacy.html','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url),page=r.mode==='navigate'||(u.origin===location.origin&&/\/(index\.html)?$/.test(u.pathname));
  if(page){e.respondWith(fetch(r).then(res=>{const c=res.clone();caches.open(V).then(x=>x.put('./index.html',c));return res}).catch(()=>caches.match('./index.html')));return}
  if(u.origin===location.origin&&/\/data\/[^/]+\.json$/.test(u.pathname)){e.respondWith(fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(V).then(x=>x.put(r,c))}return res}).catch(()=>caches.match(r,{ignoreSearch:true})));return}
  if(u.origin===location.origin||/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){
    e.respondWith(caches.match(r).then(hit=>{const net=fetch(r).then(res=>{if(res.ok||res.type==='opaque'){const c=res.clone();caches.open(V).then(x=>x.put(r,c))}return res}).catch(()=>hit);return hit||net}));
  }
});
