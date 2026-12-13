// Promoción local explícita del inventario V3 identificado en el brief V4; sin recodificar ni publicar.
import {readFileSync,writeFileSync,existsSync,renameSync,mkdirSync} from 'node:fs';
import {resolve,dirname,sep} from 'node:path';
import {createHash} from 'node:crypto';
const root=process.cwd();
const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
const manifest=JSON.parse(readFileSync('data/visualizers.json','utf8'));
const config=JSON.parse(readFileSync('data/frontend-v4.json','utf8'));
const source='../Cambios web Bifröst – v4.md';
const approval={date:'2026-12-12',source:'Cambios web Bifröst – v4.md',section:'Revisión de diseño v4 (12 dic)',
  sourceSha256:hash(source),scope:'Exhibición de las piezas identificadas del portafolio y sus montajes entregados; no acredita créditos desconocidos ni videos finales ausentes.'};
const ids=['vz-adidas-third-kit','vz-samsung-vision-ai','vz-tnt-senal-del-hincha','vz-salcobrand-euphoria','vz-innmersive','vz-fly-with-us','vz-score-tnt','vz-philipai','vz-dai','vz-lola-bar','vz-cat-comerciales','vz-cat-post-vfx','vz-cat-corporativo','vz-cat-redes','vz-cat-gastronomia'];
if(manifest.items.length!==ids.length || ids.some(id=>!manifest.items.some(item=>item.id===id)))throw Error('Inventario inesperado');
const moves=[];
function move(from,to,expected) {
  for(const path of [from,to])if(!resolve(path).startsWith(root+sep))throw Error('Ruta fuera del workspace');
  if(from===to)return;
  if(!existsSync(from)) {if(!existsSync(to) || expected && hash(to)!==expected)throw Error('Recurso ausente: '+from);return;}
  if(existsSync(to))throw Error('Destino ya existente: '+to);
  const before=hash(from);if(expected && before!==expected)throw Error('Hash inesperado: '+from);
  mkdirSync(dirname(to),{recursive:true});renameSync(from,to);
  if(hash(to)!==before)throw Error('Integridad al trasladar');moves.push({from,to,sha256:before});
}
for(const item of manifest.items) {
  if(!item.approval) {
    item.permissionHistory=[...(item.permissionHistory??[]),{date:manifest.referenceDate,permission:item.permission,reason:item.reason,poster:item.poster}];
  }
  if(item.permissionHistory[0] && !item.permissionHistory[0].pending)item.permissionHistory[0].pending=[...item.pending];
  const resolved=item.pending.filter(text=>item.id==='vz-philipai'&&text.includes('autorización de imagen') || item.id==='vz-tnt-senal-del-hincha'&&text.includes('nombrar HBO Max'));
  if(resolved.length){item.resolvedPending=[...(item.resolvedPending??[]),...resolved.map(text=>({text,date:approval.date,source:approval.source,reason:'Actualización explícita de exhibición/nombres en revisión de diseño V4.'}))];item.pending=item.pending.filter(text=>!resolved.includes(text));}
  for(const media of item.sources)move('media-delivery-v3/'+(item.permission==='apto'?'aptos':'bloqueados')+'/'+media.path,'media-delivery-v3/aptos/'+media.path,media.metrics.sha256);
  const dest='assets/visualizers/posters/'+item.id+'.webp';move(item.poster,dest);item.poster=dest;
  item.permission='apto';item.approval=approval;item.reason='Exhibición confirmada por Enzo en la revisión de diseño V4 del 12/12/2026. Datos pendientes conservados por separado.';
  if(['vz-adidas-third-kit','vz-tnt-senal-del-hincha'].includes(item.id)) {
    if(!item.categories.includes('ia'))item.categories.push('ia');
    item.aiUse={scope:'Intervenciones de IA; no es una pieza completamente generada con IA.',source:approval.source,date:approval.date};
    item.role=item.id==='vz-adidas-third-kit'?'VFX con intervenciones de IA':'Postproducción con intervenciones de IA';
    item.label=item.label.split(' · ')[0]+' · '+item.role+' · '+item.year;
  }
}
for(const still of config.stills) {
  const dest=still.path.replace('/revision/','/stills/');move(still.path,dest);still.path=dest;still.approval=approval;
}
config.serviceRelated['videos-con-ia']=['vz-adidas-third-kit','vz-tnt-senal-del-hincha'];
config.qebAssociated={'01':['vz-cat-comerciales'],'02':['vz-cat-redes'],'03':['vz-cat-corporativo'],'04':['vz-cat-gastronomia'],
  '05':['vz-cat-post-vfx'],'06':['vz-innmersive'],'07':['vz-lola-bar']};
config.approval=approval;
config.pendingProjects=[{id:'caja-los-andes',title:'Caja Los Andes',label:'Caja Los Andes · Video con IA',categories:['ia'],
  description:'Pieza realizada completamente con IA. Video final próximamente disponible.',status:'video-final-pendiente',sources:[],fullUrl:null,
  source:approval.source,date:approval.date}];
manifest.version=4;manifest.referenceDate='2026-12-12';manifest.approval=approval;
manifest.qebExclusions=[
  {id:'03',reason:'La única creatividad disponible afirma inscripción en Mercado Público no confirmada.'},
  {id:'04',reason:'La creatividad incluye nombres de productoras sin indicación editorial para publicarlos y obras sin video final; el permiso de piezas no autoriza esa lista.'},
  {id:'06',reason:'La creatividad conserva la descripción antigua de Simo; se utiliza HTML actualizado.'},
  {id:'07',reason:'La única creatividad disponible contiene Instagram retirado.'}
];
writeFileSync('data/visualizers.json',JSON.stringify(manifest,null,2)+'\n');
writeFileSync('data/frontend-v4.json',JSON.stringify(config,null,2)+'\n');
writeFileSync('media-delivery-v3/SHA256SUMS.txt',manifest.items.flatMap(item=>item.sources.map(s=>`${s.metrics.sha256}  aptos/${s.path}`)).concat(manifest.qeb.filter(x=>x.metrics).map(x=>`${x.metrics.sha256}  aptos/${x.path}`)).join('\n')+'\n');
mkdirSync('.local-v3/v4-editorial-2026-12-12',{recursive:true});
const log='.local-v3/v4-editorial-2026-12-12/promotion.json';
const previous=existsSync(log)?JSON.parse(readFileSync(log,'utf8')).moves:[];
writeFileSync(log,JSON.stringify({approval,moves:[...previous,...moves]},null,2)+'\n');
console.log('15 Visualizers autorizados, 22 videos en lote apto, posters y cuatro stills promovidos con hashes; legacy intacto.');
