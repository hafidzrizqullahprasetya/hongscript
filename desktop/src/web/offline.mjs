import {readFileSync,writeFileSync,readdirSync,copyFileSync} from 'node:fs'
const assets=readdirSync('dist/assets').map(f=>'./assets/'+f)
const version=assets.join('-').replace(/[^a-zA-Z0-9_-]/g,'')
const files=['./','./index.html','./app.webmanifest','./icon.png',...assets]
copyFileSync('../assets/app-icon.png','dist/icon.png')
writeFileSync('dist/app.webmanifest',JSON.stringify({name:'HongScript',short_name:'HongScript',display:'standalone',start_url:'./',scope:'./',background_color:'#ffffff',theme_color:'#14151b',icons:[{src:'./icon.png',sizes:'1024x1024',type:'image/png'}]}))
const html=readFileSync('dist/index.html','utf8').replace('<head>','<head><base href="/">')
writeFileSync('dist/index.html',html.replace('</head>','<link rel="manifest" href="./app.webmanifest"><link rel="apple-touch-icon" href="./icon.png"><link rel="icon" href="./icon.png"></head>'))
writeFileSync('dist/offline.js',`
const cache='hongscript-'+${JSON.stringify(version)}
const files=${JSON.stringify(files)}
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(files))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('hongscript-')&&k!==cache).map(k=>caches.delete(k))))))
self.addEventListener('fetch',event=>{
 const req=event.request
 const url=new URL(req.url)
 if(req.mode==='navigate' && req.url.startsWith(self.registration.scope) && !url.pathname.includes('/api/')){
   event.respondWith(fetch(req).catch(()=>caches.open(cache).then(c=>c.match('./index.html'))))
   return
 }
 if(req.method!=='GET'||!files.some(path=>new URL(path,self.registration.scope).href===req.url))return
 event.respondWith(fetch(req).catch(()=>caches.open(cache).then(c=>c.match(req))))
})
`)
