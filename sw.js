"use strict";

const PREFIX="birthday-party:";
const SCOPE=self.registration.scope;
const SCOPE_PREFIX=PREFIX+SCOPE+":";
const VERSION=SCOPE_PREFIX+"c45769b774a6bc71";
const assets=["index.html","offline-head.txt","offline-tail.txt","manifest.webmanifest","icon-192.png","icon-512.png"];
const url=path=>new URL(path,SCOPE).href;
const shell=url("index.html");
const audioPaths=["music/2628735283.mp3","music/2601613351.mp3","music/2608793924.mp3","music/2615475594.mp3","music/2628735284.mp3","music/2628734521.mp3","music/2628735285.mp3","music/2628735286.mp3","music/2628735287.mp3","music/2628734522.mp3","music/2628735288.mp3","music/2082326623.mp3","music/2055825166.mp3","music/2082329069.mp3","music/3358718400.mp3","music/3365242577.mp3","music/2055830879.mp3","music/2055830793.mp3","music/1982706733.mp3","music/1442312981.mp3","music/1374061043.mp3","music/2747836950.mp3","music/1463165983.mp3","music/2055887708.mp3","music/2064033095.mp3","music/1486513704.mp3","music/birthday-song.mp3","music/stars-chorus.mp3"];
const music=new Set(audioPaths.map(url));
const content=new Set([...assets.map(url),...music]);

// Safari requests byte ranges for native audio, even for a track saved offline.
async function audioRange(response,range){
  const bytes=await response.arrayBuffer(),size=bytes.byteLength;
  const match=/^bytes=(\d*)-(\d*)$/i.exec(range);
  if(!match||(!match[1]&&!match[2]))
    return new Response(null,{status:416,headers:{"Content-Range":"bytes */"+size}});
  const first=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
  const last=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
  if(first>last||first>=size)
    return new Response(null,{status:416,headers:{"Content-Range":"bytes */"+size}});
  return new Response(bytes.slice(first,last+1),{status:206,headers:{
    "Content-Type":"audio/mpeg","Accept-Ranges":"bytes",
    "Content-Range":`bytes ${first}-${last}/${size}`,"Content-Length":String(last-first+1)
  }});
}

self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(VERSION);
    // A failed asset keeps the current release intact in the browser.
    try { await cache.addAll([...content].map(path=>new Request(path,{cache:"reload"}))); }
    catch(error) { await caches.delete(VERSION); throw error; }
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    const versions=await caches.keys();
    await Promise.all(versions.filter(key=>key.startsWith(SCOPE_PREFIX)&&key!==VERSION)
      .map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch",event=>{
  const request=event.request;
  if (request.method!=="GET") return;
  const path=new URL(request.url);
  if (!path.href.startsWith(SCOPE)) return;
  const normalized=path.origin+path.pathname;
  const forNavigation=request.mode==="navigate"&&(normalized===SCOPE||normalized===shell);
  if (!forNavigation&&!content.has(normalized)) return;
  const lookup=forNavigation?shell:normalized;
  event.respondWith((async()=>{
    const cache=await caches.open(VERSION);
    const response=await cache.match(lookup);
    const range=music.has(lookup)&&request.headers.get("Range");
    if(response)return range?audioRange(response,range):response;
    const fetched=await fetch(request);
    if(fetched.status===200)await cache.put(lookup,fetched.clone());
    return fetched;
  })());
});
