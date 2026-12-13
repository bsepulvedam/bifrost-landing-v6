// Lee originales; escribe únicamente derivados en el workspace. Sin red ni acceso remoto.
import { readFileSync, writeFileSync, mkdirSync, statSync, copyFileSync, existsSync, unlinkSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const input = resolve(process.argv[2] ?? '../v3_para_Bruno');
const ffmpeg = process.env.BIFROST_FFMPEG ?? resolve('.local-v3/node_modules/ffmpeg-static/ffmpeg.exe');
const ffprobe = process.env.BIFROST_FFPROBE ?? resolve('.local-v3/node_modules/ffprobe-static/bin/win32/x64/ffprobe.exe');
const output = resolve('media-delivery-v3');
if(existsSync('data/visualizers.json') && JSON.parse(readFileSync('data/visualizers.json','utf8')).version>=4) {
  console.log('Derivados V3 ya clasificados por V4. Reutilizarlos y ejecutar verify-media-v4.mjs; no se recomprime ni se restaura la clasificación histórica.');
  process.exit(0);
}
const approved = new Set(['vz-dai', 'vz-lola-bar', 'vz-cat-gastronomia']);
const names = ['vz-adidas-third-kit','vz-samsung-vision-ai','vz-tnt-senal-del-hincha','vz-salcobrand-euphoria',
  'vz-innmersive','vz-fly-with-us','vz-score-tnt','vz-philipai','vz-dai','vz-lola-bar',
  'vz-cat-comerciales','vz-cat-post-vfx','vz-cat-corporativo','vz-cat-redes','vz-cat-gastronomia'];
const dependencies = {
  'vz-cat-comerciales': ['vz-adidas-third-kit','vz-samsung-vision-ai','vz-tnt-senal-del-hincha','vz-salcobrand-euphoria','vz-score-tnt'],
  'vz-cat-post-vfx': ['vz-adidas-third-kit','vz-samsung-vision-ai','vz-score-tnt','vz-fly-with-us'],
  'vz-cat-corporativo': ['vz-innmersive','vz-fly-with-us'],
  'vz-cat-redes': ['vz-dai','vz-lola-bar','vz-philipai','vz-salcobrand-euphoria','vz-tnt-senal-del-hincha'],
  'vz-cat-gastronomia': ['vz-dai','vz-lola-bar'],
};
const categoryMap = { 'Comerciales':'comerciales', 'Postproducción / VFX':'postproduccion', 'Corporativo':'corporativo', 'Redes':'redes', 'Gastronomía':'gastronomia' };
const checksum = path => createHash('sha256').update(readFileSync(path)).digest('hex');
const probe = path => {
  const data = JSON.parse(execFileSync(ffprobe, ['-v','error','-show_streams','-show_format','-of','json',path], {encoding:'utf8'}));
  const video = data.streams.find(s => s.codec_type === 'video');
  return { codec:video.codec_name, width:video.width, height:video.height, pixelFormat:video.pix_fmt,
    fps:video.avg_frame_rate, duration:Number(data.format.duration), audioTracks:data.streams.filter(s => s.codec_type === 'audio').length,
    bytes:statSync(path).size, sha256:checksum(path) };
};
const run = args => execFileSync(ffmpeg, ['-hide_banner','-loglevel','error','-nostdin', ...args], {stdio:'pipe', maxBuffer:8e6});
const manifest = {version:3, referenceDate:'2026-12-11', publicMediaBase:'assets/clientes/videos/visualizers/',
  featuredProposal:names.slice(0,6), items:[]};
mkdirSync('data', {recursive:true});
for (const id of names) {
  const category = id.startsWith('vz-cat-');
  const sourceRelative = `01_Visualizers/${category ? '02_Categorias' : '01_Por_trabajo'}/${id}.mp4`;
  const originalPath = join(input,sourceRelative);
  const text = readFileSync(originalPath.replace(/\.mp4$/,'.txt'),'utf8');
  const field = label => text.split(/\r?\n/).find(line=>line.startsWith(label+':'))?.slice(label.length+1).trim() ?? '';
  const permission = approved.has(id) ? 'apto' : 'bloqueado';
  const folder = join(output,permission === 'apto' ? 'aptos' : 'bloqueados','assets/clientes/videos/visualizers');
  mkdirSync(folder,{recursive:true});
  const mp4 = join(folder,id+'.mp4');
  const webm = join(folder,id+'.webm');
  const posterRelative = `assets/visualizers/${permission === 'apto' ? 'posters' : 'revision'}/${id}.webp`;
  mkdirSync(resolve(posterRelative,'..'),{recursive:true});
  const original = probe(originalPath);
  if (!existsSync(mp4)) {
    if(id==='vz-tnt-senal-del-hincha') {
      const bps=Math.floor(1.38e6*8/original.duration);
      const common=['-i',originalPath,'-map','0:v:0','-an','-map_metadata','-1','-vf','scale=1280:720:flags=lanczos',
        '-c:v','libx264','-preset','slow','-b:v',String(bps),'-maxrate',String(Math.floor(bps*1.8)),
        '-bufsize',String(bps*3),'-threads','4','-pix_fmt','yuv420p','-passlogfile',resolve('.local-v3/tnt-pass')];
      run([...common,'-pass','1','-f','null','-']);
      run([...common,'-pass','2','-movflags','+faststart','-n',mp4]);
    } else run(['-i',originalPath,'-map','0:v:0','-an','-map_metadata','-1','-vf','scale=1280:720:flags=lanczos',
      '-c:v','libx264','-preset','slow','-crf','25','-maxrate',category?'1500k':'950k','-bufsize',category?'1500k':'950k',
      '-threads','4','-pix_fmt','yuv420p','-movflags','+faststart','-n',mp4]);
  }
  if (!existsSync(webm)) run(['-i',originalPath,'-map','0:v:0','-an','-map_metadata','-1','-vf','scale=1280:720:flags=lanczos',
    '-c:v','libvpx-vp9','-crf','34','-b:v','0','-row-mt','1','-cpu-used','4','-threads','4','-pix_fmt','yuv420p','-n',webm]);
  if (!existsSync(posterRelative)) run(['-ss','1.8','-i',originalPath,'-frames:v','1','-vf','scale=1280:720:flags=lanczos',
    '-c:v','libwebp','-quality','82','-compression_level','6','-n',resolve(posterRelative)]);
  const optimized = probe(mp4);
  const webmCandidate = probe(webm);
  const limit = category ? 3e6 : 1.5e6;
  const keepWebm = webmCandidate.bytes <= optimized.bytes * 0.9 && webmCandidate.bytes <= limit;
  if (optimized.bytes > limit || optimized.audioTracks || optimized.width !==1280 || optimized.height!==720 || optimized.pixelFormat!=='yuv420p') throw new Error(`Salida fuera de presupuesto o formato: ${id}`);
  if (checksum(originalPath) !== original.sha256) throw new Error(`Original alterado: ${id}`);
  run(['-i',mp4,'-f','null','-']);
  if (keepWebm) run(['-i',webm,'-f','null','-']);
  else unlinkSync(webm);
  const pending = (text.split('POR CONFIRMAR:')[1] ?? '').trim().split(/\r?\n/).map(s=>s.replace(/^-\s*/, '').trim()).filter(s=>s && s!=='Nada');
  const item = {id, type:category?'categoria':'trabajo', title:field('TÍTULO'), brand:field('MARCA / CLIENTE'),
    role:field('ROL DE BIFRÖST'), label:field('ETIQUETA PARA LA WEB'), year:Number(field('AÑO')),
    categories:field('CATEGORÍAS').split(';').map(s=>categoryMap[s.trim()]).filter(Boolean),
    description:(text.split('QUÉ SE HIZO:')[1] ?? '').split('QUÉ MUESTRA')[0].trim(),
    fullUrl:null, source:sourceRelative, poster:posterRelative, permission,
    reason:permission==='apto'?'Obra confirmada en brief v3; sin restricción pendiente sobre este montaje.':
      id==='vz-philipai'?'Autorización de imagen pendiente.':id==='vz-score-tnt'?'Marca pública y permiso de productora pendientes.':
      category?'Hereda permisos pendientes de sus obras.':'Permiso de exhibición de productora pendiente.',
    pending, dependencies:dependencies[id] ?? [], original, optimized,
    webmCandidate, webmDecision:keepWebm?'Conservado: al menos 10% menor que MP4 y dentro de presupuesto.':'Excluido: no ahorra 10% frente al MP4 o supera presupuesto.',
    sources:[...(keepWebm?[{path:`${manifest.publicMediaBase}${id}.webm`,type:'video/webm',metrics:webmCandidate}]:[]),
      {path:`${manifest.publicMediaBase}${id}.mp4`,type:'video/mp4',metrics:optimized}]};
  manifest.items.push(item);
  writeFileSync('data/visualizers.json',JSON.stringify(manifest,null,2)+'\n');
  console.log(`${id}: MP4 ${(optimized.bytes/1e6).toFixed(3)} MB; WebM ${keepWebm ? (webmCandidate.bytes/1e6).toFixed(3)+' MB' : 'omitido'}; ${permission}`);
}
for(const [originalName,slug] of [['ENZO.png','enzo'],['JAVIER.png','javier'],['SIMO.jpeg','simo']]) {
  mkdirSync('assets/equipo',{recursive:true});
  const src = join(input,originalName);
  const dest = `assets/equipo/${slug}.webp`;
  const before = checksum(src);
  if(!existsSync(dest)) run(['-i',src,'-vf','scale=640:-2:flags=lanczos','-frames:v','1','-c:v','libwebp','-quality','84','-compression_level','6','-n',resolve(dest)]);
  if(checksum(src)!==before) throw new Error('Foto original alterada');
  manifest.photos ??= [];
  manifest.photos.push({source:originalName,path:dest,original:probe(src),optimized:probe(dest)});
}
// Láminas 03/04/06/07 bloqueadas: no copiar imágenes incorrectas ni el loop 04 al sitio.
const qeb = join(input,'02_Seccion_Que_es_Bifrost/assets');
const qebFiles = ['qeb-01-portada-poster-1080.avif','qeb-01-portada-poster-1080.webp',
  'qeb-02-que-hacemos-1080.avif','qeb-02-que-hacemos-1080.webp',
  'qeb-05-como-trabajamos-1080.avif','qeb-05-como-trabajamos-1080.webp'];
mkdirSync('assets/que-es-bifrost',{recursive:true});
manifest.qeb = qebFiles.map(name=>{const dest=`assets/que-es-bifrost/${name}`;copyFileSync(join(qeb,name),dest);return {source:`02_Seccion_Que_es_Bifrost/assets/${name}`,path:dest,bytes:statSync(dest).size};});
const qebMediaFolder = join(output,'aptos/assets/clientes/videos/que-es-bifrost');
mkdirSync(qebMediaFolder,{recursive:true});
for (const ext of ['mp4','webm']) {
  const filename=`qeb-01-portada-loop.${ext}`;
  copyFileSync(join(qeb,filename),join(qebMediaFolder,filename));
  manifest.qeb.push({source:`02_Seccion_Que_es_Bifrost/assets/${filename}`,path:`assets/clientes/videos/que-es-bifrost/${filename}`,metrics:probe(join(qebMediaFolder,filename))});
}
writeFileSync('data/visualizers.json',JSON.stringify(manifest,null,2)+'\n');
writeFileSync(join(output,'SHA256SUMS.txt'),manifest.items.flatMap(item=>item.sources.map(s=>`${s.metrics.sha256}  ${item.permission==='apto'?'aptos':'bloqueados'}/${s.path}`)).concat(manifest.qeb.filter(x=>x.metrics).map(x=>`${x.metrics.sha256}  aptos/${x.path}`)).join('\n')+'\n');
console.log('15 clips, fotos y assets QEB preparados. Originales comprobados por SHA-256.');
