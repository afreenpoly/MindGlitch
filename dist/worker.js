// Only this app's static assets are cached. Online fetches always take priority.
const version='mg-offline-5';
const assets=['./','index.html','style.css','engine.js','art.js','cards.js','challenge.js','results.js','app.js','install.js','logo.svg','apple.png','icon-192.png','icon-512.png','manifest.webmanifest','fonts/DMSans_400Regular.woff','fonts/DMSans_700Bold.woff'];
const paths=new Set(assets.map(a=>new URL(a,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(cache=>cache.addAll(assets))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('mg-offline-') && key!==version)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!paths.has(e.request.url))return;
  e.respondWith((async()=>{
    const cache=await caches.open(version);
    try {
      const fresh=await fetch(e.request);
      if(fresh.ok&&!fresh.redirected)await cache.put(e.request,fresh.clone()).catch(()=>{});
      return fresh;
    } catch {return (await cache.match(e.request))||Response.error();}
  })());
});
