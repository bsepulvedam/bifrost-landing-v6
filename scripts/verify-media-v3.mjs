import {readFileSync,writeFileSync,mkdirSync,statSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
const input=resolve(process.argv[2]??'../v3_para_Bruno');
const manifest=JSON.parse(readFileSync('data/visualizers.json','utf8'));
const ffmpeg=process.env.BIFROST_FFMPEG??resolve('.local-v3/node_modules/ffmpeg-static/ffmpeg.exe');
const probeBin=process.env.BIFROST_FFPROBE??resolve('.local-v3/node_modules/ffprobe-static/bin/win32/x64/ffprobe.exe');
const selectedId=process.argv.find(arg=>arg.startsWith('--id='))?.slice(5);
const results=selectedId && existsSync('.local-v3/media-verification.json') ? JSON.parse(readFileSync('.local-v3/media-verification.json','utf8')).filter(r=>r.id!==selectedId) : [];
mkdirSync('.local-v3/quality',{recursive:true});
function assert(value,message) {if(!value) throw new Error(message);}
function hash(path) {return createHash('sha256').update(readFileSync(path)).digest('hex');}
function faststart(path) {
  const buffer=readFileSync(path);const boxes=[];let p=0;
  while(p+8<=buffer.length) {const size=buffer.readUInt32BE(p);const name=buffer.toString('ascii',p+4,p+8);boxes.push(name);if(size<8)break;p+=size;}
  return boxes.includes('moov') && boxes.indexOf('moov')<boxes.indexOf('mdat');
}
function measureQuality(source,path,item,log) {
  // MP4 y WebM usan timebases distintas: alinear cuadros por índice/FPS, evitando desfase de 1 ms.
  execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-nostdin','-i',source,'-i',path,
    '-filter_complex',`[0:v]scale=1280:720:flags=lanczos,settb=AVTB,setpts=N/(${item.original.fps}*TB)[ref];[1:v]settb=AVTB,setpts=N/(${item.original.fps}*TB)[dist];[dist][ref]libvmaf=n_threads=4:log_fmt=json:log_path=${log}`,
    '-an','-f','null','-'],{stdio:'pipe',maxBuffer:4e6});
  return JSON.parse(readFileSync(log,'utf8')).pooled_metrics.vmaf;
}
for(const item of manifest.items.filter(item=>!selectedId || item.id===selectedId)) {
  const source=join(input,item.source);
  assert(hash(source)===item.original.sha256,'Master alterado: '+item.id);
  const folder='media-delivery-v3/'+(item.permission==='apto'?'aptos':'bloqueados')+'/';
  for(const entry of item.sources) {
    const path=folder+entry.path;
    assert(hash(path)===entry.metrics.sha256,'Derivado alterado: '+path);
    const probe=JSON.parse(execFileSync(probeBin,['-v','error','-show_streams','-show_format','-of','json',path],{encoding:'utf8'}));
    assert(probe.streams.length===1 && probe.streams[0].codec_type==='video','Pista inesperada: '+path);
    assert(Math.abs(Number(probe.format.duration)-item.original.duration)<.08,'Duración alterada: '+path);
    assert(statSync(path).size<=(item.type==='trabajo'?1.5e6:3e6),'Presupuesto: '+path);
    if(path.endsWith('.mp4')) assert(faststart(path),'moov después de mdat: '+path);
    execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-nostdin','-i',path,'-f','null','-'],{stdio:'pipe'});
  }
  const path=folder+item.sources.find(s=>s.type==='video/mp4').path;
  const log='.local-v3/quality/'+item.id+'.json';
  // Compara el derivado 720p con el master reescalado con Lanczos, sin alterar composición o montaje.
  const metrics=measureQuality(source,path,item,log);
  const result={id:item.id,originalUnchanged:true,allSourcesDecoded:true,faststart:true,durationPreserved:true,
    vmafMean:metrics.mean,vmafMin:metrics.min};
  const webm=item.sources.find(s=>s.type==='video/webm');
  if(webm) {
    const wm=measureQuality(source,folder+webm.path,item,'.local-v3/quality/'+item.id+'-webm.json');
    result.webmVmaf={mean:wm.mean,min:wm.min};
    assert(wm.mean>=metrics.mean-3,'WebM con pérdida de calidad excesiva: '+item.id);
  }
  results.push(result);
  writeFileSync('.local-v3/media-verification.json',JSON.stringify(results,null,2)+'\n');
  console.log(`${item.id}: VMAF ${metrics.mean.toFixed(2)} (mín ${metrics.min.toFixed(2)}), hashes/duración/faststart/decode OK`);
}
for(const photo of manifest.photos) assert(hash(join(input,photo.source))===photo.original.sha256,'Foto original alterada');
console.log((selectedId?'Pieza seleccionada':'15 masters')+' y tres fotos intactos. Variantes verificadas.');
