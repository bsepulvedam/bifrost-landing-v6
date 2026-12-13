// Extrae sólo los cuatro stills V4 desde derivados V3 existentes, sin modificar videos o masters.
import {readFileSync,writeFileSync,mkdirSync,existsSync,statSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {manifest,v4,isApproved} from './public-files.mjs';
const ffmpeg=process.env.BIFROST_FFMPEG??resolve('.local-v3/node_modules/ffmpeg-static/ffmpeg.exe');
const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
const results=[];
for(const still of v4.stills) {
  const item=manifest.items.find(item=>item.id===still.projectId);
  if(!item) throw new Error('Obra del still inexistente');
  const source=item.sources.find(source=>source.type==='video/mp4');
  const path='media-delivery-v3/'+(isApproved(item)?'aptos':'bloqueados')+'/'+source.path;
  const before=hash(path);
  if(before!==source.metrics.sha256) throw new Error('Derivado V3 alterado: '+path);
  if(still.timeSeconds<0 || still.timeSeconds>=item.original.duration) throw new Error('Fotograma fuera del clip');
  mkdirSync(dirname(still.path),{recursive:true});
  if(!existsSync(still.path)) execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-nostdin','-ss',String(still.timeSeconds),
    '-i',path,'-frames:v','1','-vf','scale=960:540:flags=lanczos','-c:v','libwebp','-quality','82','-compression_level','6','-n',still.path],{stdio:'pipe'});
  if(hash(path)!==before) throw new Error('Se alteró el video fuente');
  results.push({...still,source:path,sourceSha256:before,width:960,height:540,bytes:statSync(still.path).size,sha256:hash(still.path),permission:item.permission});
}
mkdirSync('.local-v3/v4-editorial-2026-12-12',{recursive:true});
writeFileSync('.local-v3/v4-editorial-2026-12-12/stills-provenance.json',JSON.stringify(results,null,2)+'\n');
console.log('Cuatro stills 960×540 reutilizados; derivados V3 intactos. Procedencia y autorización V4 registradas.');
