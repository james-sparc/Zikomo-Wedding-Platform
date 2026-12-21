import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'

const root=path.resolve('dist')
async function files(dir) {
  const entries=await readdir(dir,{withFileTypes:true})
  const nested=await Promise.all(entries.map(e=>e.isDirectory()?files(path.join(dir,e.name)):[path.join(dir,e.name)]))
  return nested.flat()
}
const assets=(await files(root)).filter(f=>!f.endsWith('sw.js')&&!f.endsWith('metadata.json'))
const hash=createHash('sha256')
for(const file of assets)hash.update(await readFile(file))
const version=hash.digest('hex').slice(0,16)
const urls=assets.map(f=>'/'+path.relative(root,f).split(path.sep).join('/'))
const worker=`
const CACHE = 'zikomo-${version}';
const ASSETS = ${JSON.stringify(urls)};
self.addEventListener('install', event => { event.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS))); });
self.addEventListener('activate', event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('zikomo-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', event => {
  const req=event.request, url=new URL(req.url);
  if(req.method !== 'GET' || url.origin !== self.location.origin) return;
  if(req.mode === 'navigate') { event.respondWith(fetch(req).catch(() => caches.match('/index.html'))); return; }
  if(ASSETS.includes(url.pathname)) event.respondWith(caches.match(req).then(cached => cached || fetch(req)));
});
`
await writeFile(path.join(root,'sw.js'),worker)
await writeFile(path.join(root,'healthz.json'), JSON.stringify({ status: 'ok', service: 'gather' }))
