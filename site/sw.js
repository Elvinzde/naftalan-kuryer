const CACHE='naftalan-kuryer-v12';
const FILES=['/','/index.html','/kuryer','/kuryer/index.html','/styles.css','/app.js','/venues-data.js','/assets/icon.svg','/assets/naftalan-monument.jpg','/assets/food.png','/assets/market.png','/assets/pharmacy.png','/assets/parcel.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>Promise.allSettled(FILES.map(f=>cache.add(f)))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('naftalan-kuryer-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const url=new URL(event.request.url);
  if(event.request.mode==='navigate'||url.pathname.endsWith('.js')||url.pathname.endsWith('.css')){
   try{const fresh=await fetch(event.request);if(fresh.ok)await cache.put(event.request,fresh.clone());return fresh;}catch{return (await cache.match(event.request))||Response.error();}
  }
  const cached=await cache.match(event.request);if(cached)return cached;
  try{const resp=await fetch(event.request);if(resp.ok)await cache.put(event.request,resp.clone());return resp;}catch{return Response.error();}
 })());
});
