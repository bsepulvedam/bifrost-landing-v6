import { readFileSync, writeFileSync } from "node:fs";
import {isApproved,v4} from './public-files.mjs';

const categories = {
  comerciales: "Comerciales y campañas",
  postproduccion: "Postproducción y VFX",
  corporativo: "Corporativo e institucional",
  redes: "Contenido para redes",
  gastronomia: "Gastronomía y comercio",
  ia: "Videos con IA",
};

const manifest = JSON.parse(readFileSync(new URL('../data/visualizers.json',import.meta.url),'utf8'));
const aliases = {'vz-adidas-third-kit':'adidas','vz-samsung-vision-ai':'samsung','vz-tnt-senal-del-hincha':'hbo-max',
  'vz-salcobrand-euphoria':'salcobrand','vz-innmersive':'innmersive-t','vz-fly-with-us':'fly-with-us',
  'vz-dai':'dai-heladeria','vz-lola-bar':'lola-bar'};
// Texto editorial v3: prevalece sobre notas internas de implementación de los TXT.
const narratives = {
  'vz-adidas-third-kit':'Desarrollamos los efectos visuales de la campaña Adidas Third Kit, con intervenciones de IA, como equipo de VFX para la productora a cargo.',
  'vz-samsung-vision-ai':'Postproducción del spot de Samsung Vision AI para el Mundial, que muestra el modo fútbol de sus televisores.',
  'vz-tnt-senal-del-hincha':'Postproducción de la campaña del Clásico Universitario para TNT Sports, con intervenciones de IA.',
  'vz-salcobrand-euphoria':'Postproducción de la pieza de Salcobrand para el estreno de Euphoria, en versión horizontal y vertical.',
  'vz-innmersive':'Grabamos y editamos cápsulas de capacitación para un simulador minero, combinando cámara, capturas de pantalla y locución.',
  'vz-fly-with-us':'Postproducción del video institucional de la escuela de aviación, con testimonios de instructores y alumnos.',
  'vz-dai':'Producimos el contenido mensual de la heladería para redes.',
  'vz-lola-bar':'Reels de la carta, cócteles y eventos del bar, grabados por jornadas.',
  'vz-score-tnt':'Postproducción de la pieza de Score para TNT Sports.',
  'vz-philipai':'Registramos sesiones de masaje en video y entregamos una batería de contenido para sus redes.',
};
const all = manifest.items.filter(item=>item.type==='trabajo').map(item=>({...item,id:aliases[item.id] ?? item.id,
  brand:item.label.split(' · ')[0], title:item.id==='vz-tnt-senal-del-hincha'?'TNT Sports — Señal del Hincha':item.title,
  featured:manifest.featuredProposal.includes(item.id), text:narratives[item.id] ?? item.description}));
// La grilla V3 conserva su selección. V4 usa Score/Philipai sólo en sus columnas de revisión.
const projects = all.filter(item=>isApproved(item) || item.featured);
const categoryIds={comerciales:'vz-cat-comerciales',postproduccion:'vz-cat-post-vfx',corporativo:'vz-cat-corporativo',redes:'vz-cat-redes',gastronomia:'vz-cat-gastronomia'};
const categoryMedia=Object.fromEntries(Object.entries(categoryIds).map(([key,id])=>[key,manifest.items.find(item=>item.id===id)]));
const review = (project,html) => isApproved(project) ? html : '<!-- review-local -->\n'+html+'\n<!-- /review-local -->';

const pages = {
  "producciones/comerciales-y-campanas.html": "comerciales",
  "producciones/postproduccion-vfx.html": "postproduccion",
  "producciones/videos-corporativos.html": "corporativo",
  "producciones/contenido-para-redes-sociales.html": "redes",
  "producciones/videos-con-ia.html": "ia",
  "producciones/cobertura-de-eventos.html": "eventos",
  "soluciones/marcas-y-empresas.html": "comerciales",
  "soluciones/agencias-y-productoras.html": "postproduccion",
  "soluciones/instituciones-publicas.html": "corporativo",
  "soluciones/restaurantes-bares-y-comercio.html": "gastronomia",
};

const escape = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);
const posterFor = (project) => project.poster;
const attribution = (project) => [project.brand, project.role, project.year].filter(Boolean).join(" · ");
const featured = projects.filter((project) => project.featured && posterFor(project)).slice(0, 6);
const workUrl = "trabajos.html";

function preview({ poster, sources = [], title }, prefix = "") {
  if (!poster) return "";
  const picture = `<img src="${escape(prefix + poster)}" alt="" width="1280" height="720" loading="lazy" decoding="async" draggable="false">`;
  if (!sources.length) return `<div class="work-preview">${picture}</div>`;

  const tracks = sources.map(({ path, type }) => {
    if (!/^assets\/[\w./-]+$/.test(path) || !["video/mp4", "video/webm"].includes(type)) {
      throw new Error(`Fuente de Visualizer inválida: ${path}`);
    }
    return `<source src="${escape(prefix + path)}" type="${type}">`;
  }).join("");
  return `<div class="work-preview" data-visualizer>${picture}
  <video muted loop playsinline preload="none" poster="${escape(prefix + poster)}" aria-hidden="true"></video>
  <template>${tracks}</template>
  <button type="button" class="button preview-toggle" data-preview-toggle data-preview-title="${escape(title)}" hidden>Pausar</button>
</div>`;
}

function card(project, highlight = false) {
  return review(project, `<article class="work-card${highlight ? " work-card--featured" : ""}" data-categories="${project.categories.join(" ")}">
${indent(preview({ ...project, poster: posterFor(project) }))}
  <div class="work-card__caption">
    <h3><a href="${workUrl}#${project.id}" draggable="false">${escape(project.title)}</a></h3>
    <p>${escape(attribution(project))}</p>
  </div>
</article>`);
}

function fullVideo(project) {
  // Ninguna URL completa está autorizada en v3; nunca recurrir al master o al video antiguo del VPS.
  if (project.fullUrl) {
    const url = new URL(project.fullUrl);
    if (url.protocol!=='https:' || !['vimeo.com','www.vimeo.com','youtube.com','www.youtube.com','youtu.be'].includes(url.hostname) || url.username || url.password)
      throw new Error('URL externa no autorizada: '+project.id);
    return preview(project)+'<p><a class="button" href="'+escape(url.href)+'" target="_blank" rel="noopener">Ver video completo<span class="visually-hidden"> (se abre en una pestaña nueva)</span></a></p>';
  }
  return preview(project);
}

function details(project) {
  return review(project, `<dialog class="work-dialog" data-work-dialog id="${project.id}" aria-labelledby="title-${project.id}">
  <button type="button" class="button dialog-close" data-dialog-close autofocus>Cerrar ficha</button>
  <h2 id="title-${project.id}">${escape(project.title)}</h2>
  <p class="project-meta">${escape(attribution(project))}</p>
  <p>${escape(project.text)}</p>
${indent(fullVideo(project))}
</dialog>`);
}

function pendingCard(project) {
  return `<article class="work-card work-card--pending" data-categories="ia"><div class="work-reservation"><span>Próximamente</span><strong>${escape(project.label)}</strong><p>Video final próximamente disponible.</p></div><div class="work-card__caption"><h3><a href="${workUrl}#${project.id}">${escape(project.title)}</a></h3><p>Pieza realizada completamente con IA · Video final pendiente</p></div></article>`;
}
function pendingDialog(project) {
  return `<dialog class="work-dialog" data-work-dialog id="${project.id}" aria-labelledby="title-${project.id}"><button type="button" class="button dialog-close" data-dialog-close autofocus>Cerrar ficha</button><h2 id="title-${project.id}">${escape(project.label)}</h2><div class="work-reservation"><span>Próximamente</span><p>${escape(project.description)}</p></div></dialog>`;
}

const originalById=new Map(manifest.items.map(item=>[item.id,item]));
function relatedCard(id, prefix='../') {
  const project=originalById.get(id);
  if(!project) throw new Error('Proyecto relacionado inexistente: '+id);
  return review(project,`<article class="related-card" data-project-id="${id}">
  <h3>${escape(project.title)}</h3>
  <p class="project-meta">${escape(project.label)}</p>
${indent(preview(project,prefix))}
</article>`);
}

function serviceRelated(slug) {
  const ids=v4.serviceRelated[slug]??[];
  // El enlace público se conserva cuando no hay obras permitidas; nunca queda una columna vacía.
  return ids.map(id=>relatedCard(id)).join('\n')+(slug==='videos-con-ia'?v4.pendingProjects.map(p=>`<article class="related-card"><div class="work-reservation"><span>Próximamente</span><strong>${escape(p.label)}</strong><p>Video final próximamente disponible.</p></div></article>`).join(''):'')+`\n<a href="../${workUrl}" class="button">Ver trabajos</a>`;
}

function solutionFeatures() {
  return `<div class="hero-visualizer solution-features" aria-label="Muestras de videos corporativos e institucionales">
  <div class="solution-feature-grid">${v4.solutionFeatures.map(id=>{
    const p=originalById.get(id);
    return `<article class="related-card" data-project-id="${id}"><h2>${escape(p.title)}</h2><p class="project-meta">${escape(p.label)}</p>${preview(p,'../')}</article>`;
  }).join('\n')}</div>
</div>`;
}

function solutionStills() {
  return `<section class="section solution-stills" aria-labelledby="solution-stills-title">
  <h2 class="section-title section-title--small" id="solution-stills-title">Fotogramas de estos trabajos</h2>
  <div class="still-grid">${v4.stills.map(still=>{
    const project=originalById.get(still.projectId);
    return `<figure data-project-id="${still.projectId}"><img src="../${still.path}" width="960" height="540" loading="lazy" decoding="async" alt="${escape(still.alt)}"><figcaption>${escape(project.title)} · ${still.timeSeconds} s</figcaption></figure>`;
  }).join('\n')}</div>
</section>`;
}

const indent = (html, spaces = "  ") => html.replace(/^(?=\S| )/gm, spaces);

const block = (html, key, content) => {
  const marker = new RegExp(`(^[ \\t]*<!-- trabajos:${key} -->)\\r?\\n[\\s\\S]*?(^[ \\t]*<!-- /trabajos:${key} -->)`, "m");
  const match = html.match(marker);
  if (!match) throw new Error(`No se encontró el bloque ${key}`);
  const margin = match[1].match(/^ */)[0];
  const body = content ? indent(content.replace(/^[ \t]*\n/gm, "").replace(/[ \t]+$/gm, ""), margin) + "\n" : "";
  return html.replace(marker, (_, start, end) => `${start}\n${body}${end}`);
};

function update(path, blocks) {
  const file = new URL("../" + path, import.meta.url);
  const current = readFileSync(file, "utf8");
  let next = current.replace(/\r\n/g, "\n");
  for (const [key, content] of Object.entries(blocks)) next = block(next, key, content);
  if('hero'in blocks) next=next.replace(/class="page-hero(?: page-hero--visual)?"/,blocks.hero?'class="page-hero page-hero--visual"':'class="page-hero"');
  if (next === current.replace(/\r\n/g, "\n")) return;
  if (process.argv.includes("--check")) {
    console.error(`${path}: ejecuta node scripts/render-trabajos.mjs`);
    process.exitCode = 1;
    return;
  }
  writeFileSync(file, current.includes("\r\n") ? next.replace(/\n/g, "\r\n") : next);
}

update("index.html", { destacados: featured.map((project) => card(project, true)).join("\n") });
update(workUrl, {
  destacados: featured.map((project) => card(project, true)).join("\n"),
  filtros: Object.entries({ todos: "Todos", ...categories }).map(([id, label]) =>
    `<button class="button" type="button" data-category="${id}" aria-pressed="${id === "todos"}">${escape(label)}</button>`
  ).join("\n"),
  grilla: projects.map((project) => card(project)).concat(v4.pendingProjects.map(pendingCard)).join("\n"),
  fichas: projects.map(details).concat(v4.pendingProjects.map(pendingDialog)).join("\n"),
});
for (const [path, category] of Object.entries(pages)) {
  const label = categories[category] ?? "Cobertura de eventos";
  const media = categoryMedia[category];
  const blocks = {
    visualizer:'',
  };
  const heroMedia=category==='ia'?originalById.get('vz-adidas-third-kit'):media;
  blocks.hero=path==='soluciones/marcas-y-empresas.html'?solutionFeatures():heroMedia && isApproved(heroMedia)?`<figure class="hero-visualizer">${preview(heroMedia,'../')}<figcaption>${escape(category==='ia'?heroMedia.label:label)}</figcaption></figure>`:'';
  if (path.startsWith("producciones/")) blocks.relacionados = serviceRelated(path.split('/').pop().replace('.html',''));
  if(path==='soluciones/marcas-y-empresas.html') blocks.stills=solutionStills();
  update(path, blocks);
}

for(const [number,ids]of Object.entries(v4.qebAssociated)) {
  update('nosotros.html',{['qeb-'+number]:ids.map(id=>relatedCard(id,'')).join('\n')});
}

for(const [slug,category] of Object.entries({'videos-corporativos':'corporativo','comerciales-y-campanas':'comerciales','contenido-para-redes-sociales':'redes','videos-con-ia':'ia','postproduccion-vfx':'postproduccion','cobertura-de-eventos':'eventos'})) {
  const media=category==='ia'?originalById.get('vz-tnt-senal-del-hincha'):categoryMedia[category];
  update('producciones.html',{['hub-'+slug]:media?preview(media)+`<p class="service-preview-label">${escape(category==='ia'?media.label:categories[category])}</p>`:'<div class="work-reservation"><span>Cobertura de eventos</span><p>Registro audiovisual de encuentros y lanzamientos.</p></div>'});
}

// Alias conservado sin depender de JavaScript; el canonical apunta a Trabajos.
const alias = readFileSync(new URL('../trabajos.html',import.meta.url),'utf8')
  .replace('<meta name="theme-color"', '<meta name="robots" content="noindex, follow">\n    <meta name="theme-color"');
const aliasFile = new URL('../clientes.html',import.meta.url);
if (readFileSync(aliasFile,'utf8') !== alias) {
  if(process.argv.includes('--check')) {console.error('clientes.html: alias desactualizado');process.exitCode=1;}
  else writeFileSync(aliasFile,alias);
}
