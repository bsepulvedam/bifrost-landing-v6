import {readFileSync} from 'node:fs';
export const servicePages=['videos-corporativos','comerciales-y-campanas','contenido-para-redes-sociales',
  'videos-con-ia','postproduccion-vfx','cobertura-de-eventos'].map(slug=>'producciones/'+slug+'.html');
export const solutionPages=['marcas-y-empresas','agencias-y-productoras','instituciones-publicas',
  'restaurantes-bares-y-comercio'].map(slug=>'soluciones/'+slug+'.html');
export const draftPages=['caja-los-andes','innmersive-t','amarock-producciones','lola-bar','philipai','dai-heladeria',
  'juntos','chucao-films','sfsg','alaska-films','brutal-films','bendita-escena'].map(slug=>'clientes/'+slug+'.html');
export const manifest=JSON.parse(readFileSync(new URL('../data/visualizers.json',import.meta.url),'utf8'));
const byId=new Map(manifest.items.map(item=>[item.id,item]));
export const isApproved=item=>item.permission==='apto' && (item.dependencies??[]).every(id=>byId.get(id)?.permission==='apto');
export const v4=JSON.parse(readFileSync(new URL('../data/frontend-v4.json',import.meta.url),'utf8'));
export const reviewProjectIds=[...new Set([...manifest.featuredProposal,...Object.values(v4.serviceRelated).flat(),
  ...v4.solutionFeatures,...Object.values(v4.qebAssociated).flat()])];
for(const id of reviewProjectIds) if(!byId.has(id)) throw new Error('Obra V4 inexistente: '+id);
for(const still of v4.stills) if(!byId.has(still.projectId) || !/^assets\/visualizers\/(?:revision|stills)\/[\w-]+\.webp$/.test(still.path)) throw new Error('Still V4 inválido');
export const reviewAssets=[...reviewProjectIds.map(id=>byId.get(id).poster),...v4.stills.map(still=>still.path)];
export const publicPages=['index.html','producciones.html','soluciones.html','trabajos.html','clientes.html','nosotros.html','contacto.html',
  ...servicePages,...solutionPages,'404.html'];
export const publicAssets=['assets/bifrost-logo.png','assets/bifrost-footer.png','assets/brand/bifrost-b.svg','assets/brand/bifrost-b-sdf.png',
  ...manifest.items.filter(isApproved).map(item=>item.poster),
  ...v4.stills.filter(still=>isApproved(byId.get(still.projectId))).map(still=>still.path),
  'assets/equipo/enzo.webp','assets/equipo/javier.webp','assets/equipo/simo.webp',
  'assets/fonts/SpaceGrotesk-Variable.woff2','assets/fonts/Inter-Regular.woff2','assets/fonts/Inter-SemiBold.woff2',
  'assets/fonts/SpaceGrotesk-OFL.txt','assets/fonts/Inter-OFL.txt',
  ...manifest.qeb.filter(item=>/\.(avif|webp)$/.test(item.path)).map(item=>item.path)];
export const publicFiles=[...publicPages,...publicAssets,'styles.css','script.js','frontend-v4.js','bifrost-stage.js',
  'que-es-bifrost.css','que-es-bifrost.js','robots.txt','sitemap.xml'];
for(const file of publicFiles) if(!/^[\w./-]+$/.test(file) || file.includes('..') || /\.(mp4|webm)$/.test(file)) throw new Error('Ruta pública inválida: '+file);
export const mediaFiles=manifest.items.filter(isApproved).flatMap(item=>item.sources.map(s=>s.path))
  .concat(manifest.qeb.filter(item=>item.metrics).map(item=>item.path));
export const stripReview=html=>html.replace(/^[ \t]*<!-- review-local -->[ \t]*\r?\n[\s\S]*?^[ \t]*<!-- \/review-local -->[ \t]*\r?\n/gm,'');
