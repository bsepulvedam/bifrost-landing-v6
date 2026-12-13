
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

import {publicFiles as fileList, publicPages, publicAssets, servicePages, solutionPages, draftPages, manifest, mediaFiles, isApproved, reviewAssets, v4} from './public-files.mjs';
const pages=[...publicPages,...draftPages];
const publicFiles=new Set(fileList);
const copiedExpected=new Set([...publicFiles,'deploy/nginx.conf']);
const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const errors = [];

function check(condition, message) {
  if (!condition) errors.push(message);
}
const parse = html => [...html.matchAll(/<([a-z][\w-]*)\b((?:[^"'<>]|"[^"]*"|'[^']*')*)>/gi)]
  .map(([, tag, attrs]) => ({
    tag: tag.toLowerCase(),
    attrs: Object.fromEntries([...attrs.matchAll(/\s+([\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g)]
      .map(([, name, double, single]) => [name.toLowerCase(), double ?? single ?? ""])),
  }));

const origin = "https://bifrost.invalid";
const resolve = (file, value) => new URL(value, origin + "/" + file);
const targetOf = url => decodeURIComponent(url.pathname.slice(1)) || "index.html";
const hasClass = (attrs, token) => attrs.class?.split(/\s+/).includes(token);
const byId = tags => new Set(tags.map(({ attrs }) => attrs.id).filter(Boolean));
const stripComments = html => html.replace(/<!--[\s\S]*?-->/g, "");
const stripReview = html => html.replace(/^[ \t]*<!-- review-local -->[ \t]*\r?\n[\s\S]*?^[ \t]*<!-- \/review-local -->[ \t]*\r?\n/gm, "");
const sameSet = (a, b) => a.size === b.size && [...a].every(value => b.has(value));

const copyLines = read("Dockerfile").match(/^COPY .+$/gm) ?? [];
check(copyLines.filter(line => line.startsWith("COPY --from")).join("\n") ===
  "COPY --from=prepare /srv/bifrost/ /srv/bifrost/", "La imagen final debe usar la etapa de preparación.");
const copied = new Set(copyLines.filter(line => !line.startsWith("COPY --from=prepare "))
  .flatMap(line => line.trim().split(/\s+/).slice(1, -1)));
const [firstIgnore, ...excludes] = read(".dockerignore").trim().split(/\r?\n/);
check(firstIgnore === "**", "El contexto Docker debe excluir todo como regla inicial.");
check(sameSet(copiedExpected, copied), "COPY debe coincidir con la lista de archivos públicos.");
check(sameSet(new Set(excludes), new Set(["!Dockerfile", ...[...copiedExpected].map(file => "!" + file)])),
  ".dockerignore debe incluir exclusivamente los archivos públicos.");
for (const file of publicFiles) read(file);

const development = new Map();
const publication = new Map();
const titles = new Set();
const descriptions = new Set();
for (const file of pages) {
  const raw = read(file);
  const html = stripComments(raw);
  const tags = parse(html);
  const nav = html.match(/<nav class="main-nav"[\s\S]*?<\/nav>/)?.[0] ?? "";
  const menuPaths = parse(nav).filter(({ tag }) => tag === "a")
    .map(({ attrs }) => targetOf(resolve(file, attrs.href)));
  const navigation = [...(draftPages.includes(file) ? [] : ["index.html"]), "producciones.html", ...servicePages, "soluciones.html", ...solutionPages,
    "trabajos.html", "nosotros.html", "contacto.html"];
  check(JSON.stringify(menuPaths) === JSON.stringify(navigation), file + ": navegación principal incorrecta.");
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
  const description = tags.find(({ tag, attrs }) => tag === "meta" && attrs.name === "description")?.attrs.content;
  check(title && (file === "clientes.html" || !titles.has(title)), file + ": title ausente o repetido.");
  check(description && (file === "clientes.html" || !descriptions.has(description)), file + ": descripción ausente o repetida.");
  titles.add(title);
  descriptions.add(description);
  check(!/\[\[(?:PENDIENTE|CORREO_CONTACTO)/.test(html), file + ": marcador visible.");
  check(/^<!doctype html>/i.test(html) && ["es", "es-CL"].includes(tags[0]?.attrs.lang), file + ": falta doctype o idioma.");
  for (const landmark of ["title", "h1", "main", "footer"]) {
    check(tags.filter(({ tag }) => tag === landmark).length === 1, file + ": se esperaba un elemento " + landmark);
  }
  check(tags.filter(({ tag }) => tag === "nav").length === (file==='404.html' ? 1 : file==='nosotros.html' ? 3 : 2),
    file + ": navegación o breadcrumbs incorrectos.");
  check(tags.some(({ tag, attrs }) => tag === "main" && attrs.id === "contenido" && attrs.tabindex === "-1"),
    file + ": destino del salto al contenido ausente o sin foco.");
  check(tags.find(({ tag }) => tag === "a")?.attrs.href === "#contenido", file + ": el primer enlace debe saltar al contenido.");
  const current = tags.filter(({ tag, attrs }) => tag === "a" && attrs["aria-current"] === "page");
  const currentHub = file === "clientes.html" || file.startsWith("clientes/") ? "trabajos.html" : file.includes("/") ? file.split("/")[0] + ".html" : file;
  check(file === "404.html" ? current.length === 0 : current.length === 1 && targetOf(resolve(file, current[0].attrs.href)) === currentHub,
    file + ": enlace de página actual incorrecto.");
  const ids = byId(tags);
  check(ids.size === tags.filter(({ attrs }) => attrs.id).length, file + ": ID duplicado.");
  check(!/\binstagram\b|bifrost\.content/i.test(html), file + ": referencia pública a Instagram.");
  check(tags.some(({ tag, attrs }) => tag === "a" && attrs.href === "mailto:contacto@bifrostcontent.com"),
    file + ": correo oficial ausente.");
  for (const { tag, attrs } of tags) {
    if (tag === "img") check("alt" in attrs, file + ": imagen sin alt.");
    if (tag === "a") check(Boolean(attrs.href) && attrs.href !== "#", file + ": enlace vacío.");
    if (attrs.src || attrs.href || attrs.poster) check(!/^http:\/\//.test(attrs.src ?? attrs.href ?? attrs.poster), file + ": recurso HTTP inseguro.");
    if (tag === "a" && attrs.target === "_blank") check(attrs.rel?.split(/\s+/).includes("noopener"), file + ": enlace externo sin noopener.");
  }
  for (const [, data] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const json = JSON.parse(data);
      if (servicePages.includes(file)) {
        check(json["@type"] === "FAQPage" && json.mainEntity?.length === 2, file + ": datos de FAQ incompletos.");
      }
      if (json["@type"] === "ProfessionalService") {
        check(json.email === "contacto@bifrostcontent.com" && !json.sameAs?.some((link) => link.includes("instagram")),
          file + ": datos estructurados de contacto incorrectos.");
      }
    } catch {
      errors.push(file + ": JSON-LD inválido.");
    }
  }
  if (servicePages.includes(file)) {
    check(tags.filter(({ tag }) => tag === "details").length === 2 &&
      tags.some(({ tag, attrs }) => tag === "script" && attrs.type === "application/ld+json"),
      file + ": se esperaban dos FAQ y sus datos estructurados.");
  }
  if (draftPages.includes(file)) {
    check(tags.some(({ attrs }) => attrs.name === "robots" && attrs.content?.includes("noindex")), file + ": borrador indexable.");
  } else {
    const canonical = tags.filter(({ tag, attrs }) => tag === "link" && attrs.rel === "canonical");
    const canonicalUrl = "https://bifrost.digital/" + (file === "index.html" ? "" : file === "clientes.html" ? "trabajos.html" : file);
    check(canonical.length === 1 && canonical[0].attrs.href === canonicalUrl, file + ": canonical incorrecto.");
    const publicHtml = stripReview(raw);
    check(!/<!-- \/?review-local -->/.test(publicHtml), file + ": bloque local mal delimitado.");
    publication.set(file, parse(stripComments(publicHtml)));
  }
  development.set(file, tags);
}

function checkReference(file, value, available, documents, video = false) {
  const url = resolve(file, value);
  if (url.origin !== origin) return;
  const target = targetOf(url);

  check(available.has(target), file + ": referencia local no disponible " + value);
  if (url.hash) {
    check(byId(documents.get(target) ?? []).has(decodeURIComponent(url.hash.slice(1))),
      file + ": fragmento inexistente " + value);
  }
}

function checkDocuments(documents, available) {
  for (const [file, tags] of documents) {
    const ids = byId(tags);
    for (const { tag, attrs } of tags) {
      for (const name of ["href", "src", "poster"]) {
        if (attrs[name]) checkReference(file, attrs[name], available, documents, tag === "video" && name === "src");
      }
      for (const candidate of attrs.srcset?.split(',') ?? []) {
        checkReference(file, candidate.trim().split(/\s+/)[0], available, documents);
      }
      for (const name of ["aria-controls", "aria-labelledby", "aria-describedby"]) {
        for (const id of attrs[name]?.split(/\s+/) ?? []) check(ids.has(id), file + ": referencia ARIA inexistente " + id);
      }
    }
  }
}

checkDocuments(development, new Set([...publicFiles, ...draftPages, ...reviewAssets, ...manifest.items.map(item=>item.poster),
  ...manifest.items.flatMap(item=>item.sources.map(s=>s.path)), ...mediaFiles]));
checkDocuments(publication, new Set([...publicFiles, ...mediaFiles]));
for (const css of ['styles.css','que-es-bifrost.css']) {
  for (const [, value] of read(css).matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
    checkReference(css, value.trim(), publicFiles, publication);
  }
}
const nginx = read('deploy/nginx.conf');
for (const path of mediaFiles) check(nginx.includes('location = /'+path+' { try_files $uri =404; }'),'Medio apto sin allowlist Nginx: '+path);
check(nginx.includes('location ^~ /assets/clientes/videos/') && /location \^~ \/assets\/clientes\/videos\/ \{\s*return 404;/.test(nginx),'Nginx debe denegar videos no autorizados por URL directa.');

const homeTags = development.get("index.html");
const workTags = development.get("trabajos.html");
const players = workTags.filter(({ tag, attrs }) => tag === "video" && hasClass(attrs, "client-video"));
const featuredCount = (tags) => tags.filter(({ attrs }) => hasClass(attrs, "work-card--featured")).length;
check(!homeTags.some(({ tag, attrs }) => tag === "video" && (attrs.src || attrs.preload !== "none")),
  "Inicio debe cargar los clips bajo demanda.");
check(homeTags.some(({ tag, attrs }) => tag === "button" && attrs["aria-controls"] === "clientSlider" &&
  attrs["aria-pressed"] === "false"), "El carrusel debe permitir pausar el avance automático.");
check(featuredCount(homeTags) === 6 && featuredCount(homeTags) === featuredCount(workTags),
  "Inicio y Trabajos deben compartir hasta seis destacados.");
check(workTags.filter(({ attrs }) => attrs["data-category"]).length === 7, "Faltan filtros de categoría.");
const formTags = development.get("contacto.html");
const form = formTags.find(({ tag }) => tag === "form");
check(form?.attrs.method === "post" && "data-contact-form" in form.attrs, "Configuración del formulario incorrecta.");
check(formTags.some(({ tag, attrs }) => tag === "button" && attrs.type === "submit" && "disabled" in attrs),
  "El formulario debe iniciar con el envío deshabilitado.");
check(players.length===0, 'No alojar videos completos en el frontend.');
const qebTags=development.get('nosotros.html');
check(qebTags.filter(({attrs})=>attrs.class?.split(/\s+/).includes('qeb-slide')).length===7,'QEB requiere siete láminas.');
check(!/data-capsule="NOS-0[12]"/.test(read('nosotros.html')),'V4 debe retirar NOS-01 y NOS-02.');
check(qebTags.filter(({attrs})=>hasClass(attrs,'qeb-equivalent') && hasClass(attrs,'visually-hidden')).length===3,'Las tres láminas válidas necesitan HTML equivalente accesible.');
check(!/aria-hidden="true"[^>]*class="qeb-equivalent|class="qeb-equivalent[^>]*(?:hidden=|aria-hidden=)/.test(read('nosotros.html')),'No ocultar el equivalente a tecnologías de asistencia.');
check(JSON.stringify(v4.serviceRelated['videos-con-ia'])===JSON.stringify(['vz-adidas-third-kit','vz-tnt-senal-del-hincha']),'IA debe usar únicamente las dos intervenciones confirmadas.');
check(v4.pendingProjects?.[0]?.id==='caja-los-andes' && !v4.pendingProjects[0].sources.length,'Caja Los Andes debe ser una reserva sin video ficticio.');
check(manifest.version===4 && manifest.items.every(item=>item.approval?.date==='2026-12-12' && item.permissionHistory?.length),'Falta trazabilidad de la autorización V4.');
check(!/permiso de exhibición pendiente/.test(stripReview(read('trabajos.html'))),'Aviso de permisos obsoleto en Trabajos.');
check(workTags.filter(({tag,attrs})=>tag==='dialog' && 'data-work-dialog'in attrs).length===11,'Las fichas deben ser diez trabajos más una reserva, en diálogos.');
for(const id of ['03','04','06','07']) {
  const blocked='qeb-'+id+'-';
  check(![...publicFiles,...mediaFiles].some(path=>path.includes(blocked)), 'Lámina bloqueada en inventario público: '+id);
  for(const file of publicPages) check(!stripReview(read(file)).includes('assets/que-es-bifrost/'+blocked),'Lámina bloqueada referenciada en '+file+': '+id);
}
check(manifest.items.length===15,'Inventario incompleto.');
for(const item of manifest.items) {
  const v=item.optimized;
  check(v.codec==='h264' && v.width===1280 && v.height===720 && v.pixelFormat==='yuv420p' && v.audioTracks===0,'Formato incorrecto: '+item.id);
  check(v.bytes<=(item.type==='trabajo'?1.5e6:3e6),'Presupuesto excedido: '+item.id);
  check(!item.fullUrl,'URL completa pendiente debe permanecer vacía: '+item.id);
  check(item.permission!=='apto' || isApproved(item),'Permisos heredados sin resolver: '+item.id);
  for(const source of item.sources) {
    try {execFileSync('git',['check-ignore','-q','--',source.path],{stdio:'ignore'});} catch {errors.push('Video sin excluir de Git: '+source.path);}
  }
}
for(const file of publicPages) {
  const html=stripReview(read(file));
  check(!/visualizers\/revision\//.test(html),file+': poster bloqueado en artefacto público.');
  check(!/assets\/clientes\/videos\/(?:adidas|samsung|hbo-max|salcobrand|score)\.mp4/.test(html),file+': video completo antiguo.');
  for(const item of manifest.items.filter(item=>!isApproved(item))) for(const source of item.sources)
    check(!html.includes(source.path),file+': clip bloqueado en artefacto público '+item.id);
}
const tracked = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
for (const file of tracked) {
  check(!/^assets\/clientes\/videos\//i.test(file) &&
    !/(^|\/)(?:crm|bi|auditoria-crm|\.aws|\.claude|\.codex)(?:\/|$)/i.test(file) &&
    !/(^|\/)(?:\.env(?:\..*)?|id_rsa|id_ed25519)(?:$|\/)|\.(?:pem|key|p12|pfx)$/i.test(file),
    "Ruta sensible o fuera de alcance registrada en Git: " + file);
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else if (process.argv.includes("--public-routes")) {
  console.log([...publicFiles].join("\n"));
} else if (process.argv.includes("--draft-routes")) {
  console.log(draftPages.join("\n"));
} else {
  console.log(pages.length + " páginas de desarrollo y " + publicPages.length + " páginas públicas verificadas.");
}
