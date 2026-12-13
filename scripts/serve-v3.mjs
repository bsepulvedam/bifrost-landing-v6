// Servidor de revisión local con allowlist y HTTP Range. Nunca sirve el árbol completo.
import {createServer} from 'node:http';
import {readFileSync,existsSync} from 'node:fs';
import {extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {publicFiles,mediaFiles,manifest,stripReview,reviewAssets,reviewProjectIds} from './public-files.mjs';
export function serve({review=false,port=0,media=true}={}) {
  const allowed=new Set(publicFiles);
  if(review) for(const path of reviewAssets) allowed.add(path);
  const mediaPaths=new Map();
  if(media) {
    for(const item of manifest.items) for(const source of item.sources)
      if(mediaFiles.includes(source.path) || review && reviewProjectIds.includes(item.id))
        mediaPaths.set(source.path,'media-delivery-v3/'+(item.permission==='apto'?'aptos':'bloqueados')+'/'+source.path);
    for(const path of mediaFiles) if(!mediaPaths.has(path)) mediaPaths.set(path,'media-delivery-v3/aptos/'+path);
  }
  const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.png':'image/png',
    '.svg':'image/svg+xml','.webp':'image/webp','.avif':'image/avif','.woff2':'font/woff2','.mp4':'video/mp4','.webm':'video/webm','.xml':'application/xml','.txt':'text/plain'};
  const server=createServer((req,res)=>{
    res.setHeader('X-Robots-Tag','noindex, nofollow');
    res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
    res.setHeader('X-Content-Type-Options','nosniff');
    const url=new URL(req.url,'http://localhost');
    let path;try {path=decodeURIComponent(url.pathname).slice(1)||'index.html';} catch {res.writeHead(400).end();return;}
    if(req.method!=='GET' && req.method!=='HEAD') {res.writeHead(405).end();return;}
    if(path==='healthz') {res.writeHead(200,{'Content-Type':'text/plain'}).end('ok\n');return;}
    const actual=mediaPaths.get(path) ?? (allowed.has(path)?path:null);
    const missing=!actual || !existsSync(actual);
    let buffer=readFileSync(missing?'404.html':actual);
    const type=missing?'text/html; charset=utf-8':mime[extname(path)] ?? 'application/octet-stream';
    if(!review && !missing && path.endsWith('.html')) buffer=Buffer.from(stripReview(buffer.toString('utf8')));
    res.setHeader('Content-Type',type);
    res.setHeader('Cache-Control','no-cache');
    res.setHeader('Accept-Ranges','bytes');
    if(req.headers.range && !missing) {
      const match=req.headers.range.match(/^bytes=(\d+)-(\d*)$/);
      if(!match) {res.writeHead(416).end();return;}
      const start=Number(match[1]); const end=Math.min(Number(match[2]||buffer.length-1),buffer.length-1);
      if(start>end || start>=buffer.length) {res.writeHead(416,{'Content-Range':`bytes */${buffer.length}`}).end();return;}
      res.writeHead(206,{'Content-Range':`bytes ${start}-${end}/${buffer.length}`,'Content-Length':end-start+1});
      res.end(req.method==='HEAD'?undefined:buffer.subarray(start,end+1));return;
    }
    res.writeHead(missing?404:200,{'Content-Length':buffer.length});
    res.end(req.method==='HEAD'?undefined:buffer);
  });
  return new Promise(resolve=>server.listen(port,'127.0.0.1',()=>resolve(server)));
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const server=await serve({review:process.argv.includes('--review'),port:Number(process.env.BIFROST_PREVIEW_PORT??8088),media:!process.argv.includes('--no-media')});
  console.log(`Bifröst ${process.argv.includes('--review')?'revisión local V4 con piezas pendientes':'artefacto público depurado'}: http://127.0.0.1:${server.address().port}`);
}
