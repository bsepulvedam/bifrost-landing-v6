// Integridad V4: reutiliza los derivados V3 y verifica separación de publicación, sin recodificar.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,readdirSync,mkdirSync,statSync,copyFileSync} from 'node:fs';
import {resolve,join,dirname,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {publicFiles,mediaFiles,manifest,isApproved,stripReview,v4} from './public-files.mjs';
const input=resolve(process.argv[2]??'../v3_para_Bruno');
const output='.local-v3/v4-editorial-2026-12-12';
const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
const probe=path=>JSON.parse(execFileSync(process.env.BIFROST_FFPROBE??resolve('.local-v3/node_modules/ffprobe-static/bin/win32/x64/ffprobe.exe'),
  ['-v','error','-show_streams','-show_format','-of','json',path],{encoding:'utf8'}));
const walk=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(join(dir,entry.name)):[join(dir,entry.name)]);
const approved=manifest.items.filter(isApproved);
assert.equal(approved.length,15);assert.ok(approved.every(item=>item.approval?.date==='2026-12-12' && item.permissionHistory.length));
assert.equal(mediaFiles.length,24);
const sums=manifest.items.flatMap(item=>item.sources.map(source=>source.metrics.sha256+'  aptos/'+source.path)).concat(manifest.qeb.filter(item=>item.metrics).map(item=>item.metrics.sha256+'  aptos/'+item.path)).sort();
assert.deepEqual(readFileSync('media-delivery-v3/SHA256SUMS.txt','utf8').trim().split(/\r?\n/).sort(),sums,'SHA256SUMS desactualizado');
assert.deepEqual(walk('media-delivery-v3/aptos').map(path=>relative('media-delivery-v3/aptos',path).replaceAll('\\','/')).sort(),[...mediaFiles].sort());
let sourceCount=0;
for(const item of manifest.items) {
  assert.equal(hash(join(input,item.source)),item.original.sha256,'Master alterado: '+item.id);
  for(const source of item.sources) {
    const path='media-delivery-v3/'+(isApproved(item)?'aptos':'bloqueados')+'/'+source.path;
    assert.equal(hash(path),source.metrics.sha256);
    assert.equal(statSync(path).size,source.metrics.bytes);
    const data=probe(path),video=data.streams[0];
    assert.equal(data.streams.length,1);
    assert.equal(video.codec_name,source.type==='video/mp4'?'h264':'vp9');
    assert.equal(video.width,1280);assert.equal(video.height,720);assert.equal(video.pix_fmt,'yuv420p');
    sourceCount++;
  }
  const poster=probe(item.poster).streams[0];assert.equal(poster.width,1280);assert.equal(poster.height,720);
}
for(const photo of manifest.photos) {
  assert.equal(hash(join(input,photo.source)),photo.original.sha256);
  assert.equal(hash(photo.path),photo.optimized.sha256);
}
for(const item of manifest.qeb) {
  const path=item.metrics?'media-delivery-v3/aptos/'+item.path:item.path;
  assert.equal(hash(path),hash(join(input,item.source)));
  if(item.metrics)assert.equal(hash(path),item.metrics.sha256);
}
const provenance=JSON.parse(readFileSync(output+'/stills-provenance.json','utf8'));
assert.equal(provenance.length,v4.stills.length);
const stillHashes=new Set();
for(const still of v4.stills) {
  const record=provenance.find(record=>record.path===still.path),item=manifest.items.find(item=>item.id===still.projectId);
  assert.ok(record);assert.equal(record.projectId,still.projectId);assert.equal(record.timeSeconds,still.timeSeconds);
  assert.equal(hash(record.source),record.sourceSha256);assert.equal(hash(still.path),record.sha256);
  assert.notEqual(hash(still.path),hash(item.poster),'No reutilizar el poster como still');
  const video=probe(still.path).streams[0];assert.equal(video.width,960);assert.equal(video.height,540);
  assert.ok(record.bytes<100000);assert.ok(isApproved(item));assert.ok(publicFiles.includes(still.path));
  stillHashes.add(record.sha256);
}
assert.equal(stillHashes.size,v4.stills.length,'Stills duplicados');
const artifact=output+'/public-artifact';
const inventory=[];
for(const path of publicFiles) {
  assert.doesNotMatch(path,/qeb-(03|04|06|07)-|visualizers\/revision|\.(mp4|webm)$/);
  const dest=artifact+'/'+path;mkdirSync(dirname(dest),{recursive:true});
  if(path.endsWith('.html')) {
    const html=stripReview(readFileSync(path,'utf8'));
    assert.doesNotMatch(html,/visualizers\/revision|<!-- \/?review-local -->/);
    for(const item of manifest.items.filter(item=>!isApproved(item))) for(const source of item.sources)assert.ok(!html.includes(source.path));
    writeFileSync(dest,html);
  }else copyFileSync(path,dest);
  inventory.push({path,bytes:statSync(dest).size,sha256:hash(dest)});
}
assert.equal(walk(artifact).length,publicFiles.length);
const result={approved:approved.map(item=>item.id),sourceCount,stills:provenance,mediaFiles,publicFiles:inventory,
  totalPublicBytes:inventory.reduce((sum,item)=>sum+item.bytes,0)};
writeFileSync(output+'/inventory-results.json',JSON.stringify(result,null,2)+'\n');
console.log('15 masters y 3 fotos intactos; '+sourceCount+' derivados V3, 15 posters, recursos QEB y 4 stills distintos: OK.');
assert.ok(walk('media-delivery-v3/bloqueados').every(path=>path.includes('legacy')),'Derivados contradictorios entre aptos y bloqueados');
const legacy=JSON.parse(readFileSync('.local-v3/revision-2026-12-12/legacy-moved.json','utf8'));
assert.equal(legacy.length,5);for(const file of legacy)assert.equal(hash(file.to),file.sha256,'Legacy alterado');
console.log('Lote apto: 24 videos. Artefacto de inspección: '+inventory.length+' archivos, '+result.totalPublicBytes+' bytes; sin legacy ni creatividades retiradas. Nginx pendiente.');
