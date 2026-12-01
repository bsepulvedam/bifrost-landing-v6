# BIFRÖST V1 — BITÁCORA TÉCNICA DEL FRONTEND

Documento vivo y compartido entre los agentes que trabajan el frontend (Codex, Claude Code) y el equipo Bifröst.
Cada sesión de trabajo agrega una entrada al **Registro de sesiones** (sección 9) antes de terminar.
Este archivo complementa la auditoría editorial y visual del 29-11-2026 (ChatGPT/Codex); no la reemplaza.

**Último agente en trabajar:** Codex (GPT-6) — 30-11-2026 21:24 CLT, validación de la entrega a staging.

---

## 1. Protocolo obligatorio para cualquier agente

Antes de tocar código:

1. `git fetch origin` y confirmar rama y SHA (`git status -sb`, `git log --oneline -3`, `git rev-parse origin/<rama>`).
2. Leer la última entrada de la sección 9 de esta bitácora.
3. Confirmar que ningún otro agente está trabajando en la misma rama (una rama = un agente a la vez).

Durante el trabajo:

4. No modificar `main` ni `develop`. No hacer push sin autorización explícita del equipo.
5. El despliegue de staging en Coolify es **manual** (`Manual deployments only`). Un push no despliega; el deploy lo ejecuta el equipo después de CI verde y revisión del SHA.
6. No tocar Hostinger, Coolify, firewall, DNS, autenticación de staging ni el CRM.
7. Nunca agregar a Git: `crm/`, `auditoria-crm/`, `.claude/`, `.codex/`, `AUDITORIA_BIFROST_V1.md`, `assets/clientes/videos/`, `.env*`, claves. El validador falla si aparecen rutas sensibles.
8. Todo archivo nuevo que deba publicarse requiere actualizar **tres listas que el CI compara entre sí** (ver 3.2). Si falta una, CI falla.

Antes de terminar:

9. Ejecutar `node --check script.js` (y cada JS nuevo), `node scripts/validate-frontend.mjs` y, si es posible, `docker build`.
10. Agregar la entrada de sesión en la sección 9 **en el mismo commit** que los cambios.

---

## 2. Estado verificado del repositorio (Claude Code, 29-11-2026)

### 2.1 Método y límites de la verificación

- Se leyeron directamente los archivos de `.git` (HEAD, refs, FETCH_HEAD, index) del repositorio local `C:\Users\Usuario\Desktop\bifrost-landing-v6`.
- **No se pudo ejecutar `git fetch` ni el validador** desde esta sesión: la shell remota del equipo no arrancó por falta de espacio en disco (requiere hasta ~17 GB libres). Pendiente: correr `git fetch` desde VS Code antes de implementar.
- No se revisó staging en el navegador (protegido por HTTP Basic).

### 2.2 Ramas y commits

| Rama | Local | `origin` (según último fetch) | Observación |
|---|---|---|---|
| `feature/arquitectura-bifrost-v1` (activa) | `2d6381d` | `2d6381d` | Sincronizada al 25-11-2026 22:57 (último FETCH_HEAD) |
| `develop` | `ef8bedc` | `ef8bedc` | Sin cambios |
| `main` | `258349b` | `258349b` | Sin cambios |

Último commit de la rama activa: `2d6381dcf11955f757aa8afb1ea39ece1a9c36cd` — "Preparar staging privado de Bifröst en Hostinger".

### 2.3 Árbol de trabajo

- 58 archivos versionados. Los archivos principales (`index.html`, `styles.css`, `script.js`, `Dockerfile`, `.dockerignore`, `deploy/nginx.conf`, validador, workflow) **coinciden con el índice** (mtime del índice = mtime del archivo), por lo que no hay cambios locales sin commit en ellos.
- `.gitignore` tiene una modificación local (agrega `auditoria-crm/`), ya conocida por la auditoría anterior. No incluirla en commits del frontend salvo decisión expresa.
- Material local no versionado: `.claude/`, `crm/`, `auditoria-crm/`, `AUDITORIA_BIFROST_V1.md`, `assets/clientes/videos/*.mp4` (ignorado). Correcto que siga fuera.
- `.git/refs/codex/turn-diffs/` contiene checkpoints internos de Codex. Inofensivo; no tocar.

### 2.4 Flujo de publicación real (según `STAGING_BIFROST_HOSTINGER.md` y `DEPLOY_BIFROST.md`)

`VS Code → push a feature/arquitectura-bifrost-v1 → GitHub Actions (validate) → revisión del SHA → Deploy manual en Coolify (bifrost-staging) → Nginx :8080 detrás de Traefik + HTTP Basic`.

Producción (`main`) aún no se publica. Riesgo de "botar producción" hoy = romper staging o CI.

---

## 3. Restricciones técnicas detectadas en el código (lectura obligatoria antes de implementar efectos)

### 3.1 Content-Security-Policy de Nginx

`default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`

Consecuencias directas:

- **Prohibido** `<style>` inline, atributos `style="..."` en el HTML y `<script>` inline (salvo JSON-LD, que no se ejecuta).
- **Permitido** modificar estilos desde JS con CSSOM (`el.style.setProperty('--x', ...)`). Es la vía para pasar la posición del cursor a CSS.
- Sin CDN: ninguna librería (Three.js, GSAP, fuentes externas) salvo que se copie al repo. Recomendación: no usar librerías.
- WebGL y `<canvas>` funcionan sin cambios de CSP.
- Un SVG servido como archivo también recibe esta CSP: un `<style>` dentro del SVG queda bloqueado; las animaciones SMIL sí funcionan.
- Videos e imágenes solo desde el mismo origen.

### 3.2 Lista blanca de archivos públicos (tres lugares que deben coincidir)

1. `Dockerfile` → líneas `COPY`.
2. `.dockerignore` → empieza con `**` y re-incluye cada archivo con `!ruta`.
3. `scripts/validate-frontend.mjs` → `publicAssets` / `publicFiles`.

El CI compara además el inventario real de la imagen contra `--public-routes`. Cada SVG, JS o video nuevo debe agregarse en los tres.

### 3.3 Reglas del validador que afectan los nuevos efectos

- `Inicio debe funcionar sin reproductores`: **cualquier `<video>` en `index.html` hace fallar CI.** La galería REF-2 exige cambiar esta regla de forma explícita (ver 5.2).
- Ningún marcador `[[PENDIENTE` visible fuera de comentarios.
- Un único `h1`, `header`, `main`, `footer` por página; toda `<img>` con `alt`; IDs únicos; referencias ARIA válidas.
- Bloques `<!-- review-local --> ... <!-- /review-local -->` (cada marcador en su propia línea) se **eliminan de la imagen Docker**. Sirven para tener contenido visible en local pero no en staging. El CI verifica que no queden marcadores en el HTML servido.
- Rutas a `clientes/*.html` (fichas) no pueden aparecer en el HTML publicado.

### 3.4 Workflow de CI

- Corre en push a `develop`, `main`, `feature/arquitectura-bifrost-v1` y en PR hacia `develop`/`main`. **Una rama nueva no ejecuta CI** al hacer push, salvo que se agregue al workflow o se abra un PR.
- `node --check` solo se ejecuta sobre `script.js`; un JS nuevo debe añadirse ahí.

---

## 4. Hallazgos de la auditoría de Claude Code

| ID | Hallazgo | Impacto | Acción propuesta |
|---|---|---|---|
| CC-01 | El logo existe solo como PNG raster (`assets/bifrost-logo.png`, 519×457, 162 KB, con extrusión negra y texto "Bifröst"). No hay SVG. | Bloquea REF-1 y REF-3 (se necesita el trazado vectorial de la B). | Obtener el vector original del diseñador o vectorizar la cara frontal de la B desde el PNG. |
| CC-02 | El validador prohíbe `<video>` en Inicio. | REF-2 haría fallar CI tal como está. | Reemplazar la regla por una más precisa (solo videos de galería, `preload="none"`, `muted`, `loop`, `playsinline`, sin `autoplay`, con póster). |
| CC-03 | CSP estricta (3.1). | Define la técnica de los efectos: CSS externo + JS propio + WebGL, sin librerías ni estilos inline. | Respetar 3.1. |
| CC-04 | Cada asset nuevo debe declararse en tres listas (3.2). | Error frecuente de CI. | Checklist en cada entrada de la bitácora. |
| CC-05 | El hero ya tiene un halo radial en `83% 34%` (`.hero`), lado derecho vacío. | Espacio natural para la B de REF-1. | Ubicar la B en esa zona. |
| CC-06 | El favicon usa el PNG completo de 162 KB. | Peso y nitidez del favicon. | Con el SVG de la B, generar favicon SVG + PNG 32/180 px (fase SEO). |
| CC-07 | `script.js` aplica `.is-intro` (resplandor) a `.brand img`. | REF-3 reemplaza esa imagen. | Adaptar el selector o retirar el resplandor antiguo al implementar REF-3. |
| CC-08 | INI-04 tiene 3 argumentos; "Proveedor del Estado" está como comentario pendiente. | La auditoría anterior lista 4. | Bifröst figura como proveedor en Mercado Público desde sept-2026: el equipo puede aprobar el texto y activarlo. |
| CC-09 | Están versionadas (aunque excluidas de la imagen) las fichas `lola-bar`, `juntos` y `dai-heladeria`. | Bifröst ya no trabaja con esos tres clientes (nov-2026). | Decisión editorial: mantener como portafolio histórico o retirar. |
| CC-10 | El hero no carga imágenes; LCP actual = H1 (944 ms lab). | Cualquier efecto pesado en el hero puede empeorar LCP. | Iniciar efectos después de `load`, sin bloquear el render del H1. |

---

## 5. Plan técnico de los efectos de referencia

### 5.0 Recurso base compartido: trazado vectorial de la B

- Archivos nuevos:
  - `assets/brand/bifrost-b.svg` — silueta rellena de la cara frontal de la B (máscara para REF-1).
  - `assets/brand/bifrost-b-outline.svg` — solo contorno, trazo uniforme (máscara para REF-3).
- Sin `<style>` interno (CSP). `viewBox` ajustado al contorno, sin márgenes.
- Origen: vector del diseñador (preferido) o vectorización de la cara frontal del PNG (sin extrusión ni texto) y suavizado manual de curvas.
- Peso objetivo: < 3 KB cada uno.

**Estado (29-11-2026, Claude Code):** vectorización generada y guardada en `assets/brand/` (sin versionar, pendiente de aprobación):

- `bifrost-b.svg` — 1,4 KB, `viewBox="0 0 430 369.9"`, un solo `path`: bordes superior, izquierdo e inferior rectos; curvas superior e inferior y muesca central como Béziers cúbicas con continuidad tangente.
- `bifrost-b-outline.svg` — 1,4 KB, mismo trazado con `stroke-width="14"`, `fill="none"`, `viewBox` ampliado 10 unidades por lado.
- Método: campo de cobertura subpíxel (alfa + luminancia) de la cara frontal del PNG, rellenando el hueco del texto "Bifröst" → contorno por *marching squares* → tramos rectos detectados y forzados, curvas ajustadas con *splines* y convertidas a Bézier.
- Precisión: 78 píxeles distintos de 150 440 al rasterizar el vector a 430 px y compararlo con la silueta original (0,05 %).
- Nota: la B original no tiene contraformas (es sólida). La extrusión negra y el texto no forman parte del vector.
- Aclaración (Fase 0): los archivos versionados pesan ~9,2 KB porque, al copiarse a la carpeta local, la herramienta de entrega de Claude les agregó un bloque `<metadata>` con credenciales de contenido C2PA (procedencia). El trazado es idéntico. El objetivo de < 3 KB era orientativo: ~16 KB en total no tiene impacto medible. Ver D-11.

### 5.1 REF-1 — B con energía interactiva en el hero (INI-01)

**Respuesta a la duda de diseño:** no conviene diseñar el panel completo como una imagen o video. El texto dentro de una imagen pierde SEO, accesibilidad y nitidez, pesa más y empeora LCP, y no se adapta a móvil. Lo recomendado es **dos capas**: la B como capa decorativa (`aria-hidden`) detrás, y el texto real encima, que puede cruzar la B como en el boceto.

**Estructura:**

```html
<section class="hero" data-capsule="INI-01">
  <div class="hero-b" data-capsule="INI-01.B" aria-hidden="true">
    <canvas class="hero-b__canvas"></canvas>
  </div>
  <div class="page-hero__content"> … (sin cambios) … </div>
</section>
```

**CSS (styles.css):**

- `.hero { position: relative; isolation: isolate; overflow: hidden; }`
- `.hero-b`: `position:absolute`, anclada a la derecha (aprox. `right: 4vw`, alto ~78% del hero), `aspect-ratio` fijo de la B → **CLS 0**.
- Máscara: `mask: url(assets/brand/bifrost-b.svg) center / contain no-repeat` (+ `-webkit-mask`). Recorta tanto el canvas como el fondo de respaldo.
- Respaldo sin JS/WebGL: `background: var(--brand-gradient)` atenuado → la B se ve igual, estática.
- `.page-hero__content { position: relative; z-index: 1; }`.
- Contraste: los tonos claros de la paleta (#c5f2da, #ffd0d9) bajo texto blanco no alcanzan contraste suficiente. Se resuelve oscureciendo la energía dentro de la B (base casi negra con vetas de color) y con una sombra de texto muy suave en el H1 solo donde se superpone.

**JS (archivo nuevo `hero-energy.js`, solo en `index.html`, `defer`):**

- WebGL1, un solo *fragment shader* sobre un rectángulo:
  - Ruido fBm con *domain warping* (2–3 octavas) que fluye con el tiempo → "energía" moviéndose sola dentro de la B.
  - Paleta: mapeo del ruido a `#66dfff → #c5f2da → #ffd0d9 → #9b6dff` sobre base `#050508`.
  - Interacción: `u_pointer` (posición del cursor normalizada) con inercia (*lerp* ~0,06 por frame). El campo de flujo se desplaza hacia el cursor y aumenta el brillo cerca de él, de modo que la energía "se va" hacia donde está el mouse y vuelve sola al retirarlo.
- Rendimiento:
  - Arranca después del evento `load` + `requestIdleCallback` → no compite con el H1 (LCP).
  - `devicePixelRatio` máximo 1,5; resolución interna al 60 % en móvil; tope de 30 fps en móvil.
  - Se pausa con `IntersectionObserver` (fuera de pantalla) y `visibilitychange` (pestaña oculta).
  - `prefers-reduced-motion: reduce` → dibuja un solo frame estático, sin animación ni seguimiento del cursor.
  - Si WebGL no está disponible o falla la compilación → se queda el respaldo CSS.
- Móvil/táctil: sin hover; la energía fluye sola y responde al arrastre del dedo sobre el hero (opcional).

**Cambios de CI:** agregar `hero-energy.js` y `assets/brand/bifrost-b.svg` a las tres listas; `node --check hero-energy.js` en el workflow.

**Criterios de aceptación:**

- Movimiento autónomo continuo + desplazamiento visible hacia el cursor en escritorio.
- LCP ≤ 2,5 s y CLS = 0 tras el cambio (repetir las 3 mediciones móviles).
- Sin errores en consola; texto del hero legible (contraste AA en la zona superpuesta).
- Funciona sin JS (B estática) y con movimiento reducido.

**Alternativa ligera (si WebGL se descarta):** 3–4 manchas de gradiente radial desenfocadas, animadas con CSS dentro de la máscara y desplazadas con variables `--px/--py` desde JS. Más barata, efecto tipo "aurora" menos intenso.

### 5.2 REF-2 — Galería de 4 bloques "Hecho con IA" (estilo Higgsfield)

**Referencia observada:** tarjetas horizontales ~16:9 con bordes redondeados, video que corre en silencio, título breve en mayúsculas debajo; en pantallas medianas la cuarta tarjeta queda cortada e invita a desplazar.

**Estructura (nueva cápsula `INI-06 — Galería Hecho con IA`):**

```html
<section class="section ai-gallery" data-capsule="INI-06" aria-labelledby="ai-gallery-title">
  <p class="section-kicker">Hecho con IA</p>
  <h2 class="section-title" id="ai-gallery-title">…</h2>
  <ul class="ai-gallery__grid">
    <li class="ai-card" data-capsule="INI-06.1">
      <figure>
        <div class="ai-card__media">            <!-- aspect-ratio: 16/9 → espacio reservado -->
          <img class="ai-card__poster" src="assets/ia/posters/ia-01.webp" alt="" width="960" height="540" loading="lazy">
          <video class="ai-card__video" src="assets/ia/videos/ia-01.mp4" poster="assets/ia/posters/ia-01.webp"
                 muted loop playsinline preload="none" aria-hidden="true"></video>
        </div>
        <figcaption class="ai-card__title">…</figcaption>
      </figure>
    </li>
    … (4 bloques)
  </ul>
</section>
```

**Distribución:**

- ≥ 1100 px: 4 columnas.
- 721–1099 px: 2 × 2.
- ≤ 720 px: fila horizontal con `scroll-snap`, tarjetas al ~85 % del ancho (efecto "asoma la siguiente" de Higgsfield).
- Radio y bordes iguales a `.info-card`; hover: zoom leve del video (1,03) dentro de `overflow:hidden` y borde más claro.

**Comportamiento de reproducción (`script.js`):**

- Escritorio: reproduce en silencio cuando la tarjeta está ≥ 50 % visible; pausa al salir.
- Móvil o `Save-Data`: solo póster; reproduce al tocar.
- `prefers-reduced-motion`: nunca reproduce sola; muestra un botón de reproducción.
- Si el video falla → queda el póster (sin mensaje de error visible).

**Espacio reservado mientras no existan los videos:**

- La sección completa se envuelve en `<!-- review-local -->` … `<!-- /review-local -->`: se ve en local para diseñar y **no sale a staging** hasta tener los 4 videos aprobados.
- Placeholders locales: superficie oscura 16:9 con borde degradado de marca.

**Especificación de los videos que deben preparar:**

| Parámetro | Valor |
|---|---|
| Duración | 4–8 s, en loop limpio (último frame empalma con el primero) |
| Resolución | 1280 × 720 (16:9) |
| Códec | H.264 MP4, `-movflags +faststart`, **sin pista de audio** (`-an`) |
| Peso objetivo | ≤ 3 MB por video (~12 MB total) |
| Póster | WebP 960 × 540, calidad ~80, primer frame del loop |
| Contenido | Producciones IA propias de Bifröst con derechos de publicación |

**Cambio obligatorio del validador:** reemplazar `Inicio debe funcionar sin reproductores` por: "en Inicio, solo se permiten `<video>` dentro de `.ai-gallery`, con `preload="none"`, `muted`, `loop`, `playsinline`, sin `autoplay`, con `poster` y `src` bajo `assets/ia/videos/`".

**Alojamiento (decisión pendiente, ver 7):**

- A (recomendada): loops livianos versionados en Git e incluidos en la imagen Docker. Funcionan en staging sin depender del montaje de volumen que aún no existe. Requiere exceptuar `assets/ia/videos/` de la regla de pesos y documentarlo.
- B: mismo montaje persistente de solo lectura previsto para los MP4 de clientes. Hasta configurarlo, staging mostraría solo pósteres.

### 5.3 REF-3 — Logo de contorno con luz de marca cambiante (header)

**Técnica recomendada (solo CSS, compatible con la CSP):**

```html
<a class="brand-area" href="index.html" aria-label="Bifröst, inicio">
  <span class="brand brand--outline" aria-hidden="true"><span class="brand__light"></span></span>
</a>
```

- `.brand--outline`: tamaño fijo con `aspect-ratio` de la B, `mask: url(assets/brand/bifrost-b-outline.svg)`.
- `.brand__light`: pseudo-capa más grande con `conic-gradient` de los colores de marca, girando con `transform: rotate()` (animación en el compositor, sin costo de layout). Resultado: un barrido de luz recorre el contorno y los colores van cambiando.
- Resplandor: `filter: drop-shadow(...)` sobre el contenedor (sigue la forma del contorno).
- `prefers-reduced-motion`: contorno estático con el degradado de marca.
- Se descarta un SVG con `<style>` interno (lo bloquea la CSP). Un SVG con animación SMIL usado como `<img>` funcionaría, pero no respeta movimiento reducido.

**Alcance de los cambios (D-04: header + footer):** header y footer están duplicados en cada HTML (sitio estático sin *includes*) → el reemplazo toca las 28 páginas (16 públicas + 12 fichas) en dos puntos idénticos (`.brand` y `.footer-brand`), más `styles.css` y el ajuste de `.is-intro` en `script.js`. En el footer la animación es más lenta y se pausa fuera de pantalla para no gastar recursos.

**Criterios de aceptación:** contorno nítido en 1× y 2×; animación continua sin repintar layout; `aria-label` del enlace conservado; validador en verde.

### 5.4 Orden de implementación propuesto

1. Fase 0: `git fetch`, rama de trabajo, obtener o generar el SVG de la B (5.0).
2. REF-1 (hero) — mayor impacto visual en Inicio.
3. REF-3 (logo de contorno) — reutiliza el mismo SVG.
4. REF-2 (galería) — en `review-local` hasta tener videos aprobados.
5. Validación: validador, `docker build`, mediciones LCP/CLS/INP, revisión en móvil real.
6. Commit con entrada en esta bitácora → push (autorizado) → CI verde → deploy manual de staging por el equipo.

### 5.5 Archivos que se tocarán

| Archivo | REF-1 | REF-2 | REF-3 |
|---|---|---|---|
| `index.html` | ✔ | ✔ | ✔ |
| 27 HTML restantes (header) | | | ✔ |
| `styles.css` | ✔ | ✔ | ✔ |
| `script.js` | | ✔ | ✔ (`.is-intro`) |
| `hero-energy.js` (nuevo) | ✔ | | |
| `assets/brand/*.svg` (nuevos) | ✔ | | ✔ |
| `assets/ia/**` (nuevos) | | ✔ | |
| `Dockerfile`, `.dockerignore` | ✔ | ✔ | ✔ |
| `scripts/validate-frontend.mjs` | ✔ | ✔ | ✔ |
| `.github/workflows/frontend.yml` | ✔ (`node --check`) | | |

---

## 6. Estrategia de ramas propuesta

- Crear `feature/frontend-efectos-v1` desde `feature/arquitectura-bifrost-v1` (`2d6381d`) para aislar el trabajo de Claude Code de cualquier sesión paralela de Codex.
- Agregar la rama a `on.push.branches` del workflow para que CI corra en cada push (o validar mediante PR de borrador).
- Al aprobarse visualmente: merge a `feature/arquitectura-bifrost-v1` → CI → deploy manual de staging.
- `develop` y `main` no se tocan en esta etapa.

### 6.1 Fase 0 — creación de la rama (a ejecutar por Claude Code en VS Code)

1. `git fetch origin`. Confirmar rama `feature/arquitectura-bifrost-v1` y que local y `origin` apuntan a `2d6381d`. Si no coincide, detenerse e informar.
2. `git status`: lo esperado sin versionar es `BITACORA_TECNICA_BIFROST.md`, `assets/brand/bifrost-b.svg`, `assets/brand/bifrost-b-outline.svg`, más lo ya conocido (`.claude/`, `crm/`, `AUDITORIA_BIFROST_V1.md`, `.gitignore` modificado). Lo conocido **no se agrega**.
3. `git switch -c feature/frontend-efectos-v1`.
4. En `.github/workflows/frontend.yml`: agregar `feature/frontend-efectos-v1` a `on.push.branches` y `BITACORA_TECNICA_BIFROST.md` a la lista de rutas que deben responder 404.
5. `node --check script.js` y `node scripts/validate-frontend.mjs` en verde.
6. Agregar entrada de sesión en la sección 9.
7. `git add` solo por ruta: la bitácora, los 2 SVG y el workflow. `git diff --cached --check`.
8. Commit y `git push -u origin feature/frontend-efectos-v1`. Verificar el run de GitHub Actions de esa rama.

Los SVG quedan versionados pero **no** en Dockerfile, `.dockerignore` ni validador hasta que REF-1/REF-3 los usen (un archivo versionado que no se publica no rompe CI).

---

### 6.2 REF-1 — Especificación de implementación (preparada por Claude Code, 29-11-2026 20:35)

**Estado:** `hero-energy.js` ya está escrito y probado; queda integrar HTML, CSS y listas de publicación.

**Prueba previa realizada** (Chrome headless con WebGL por software, servidor local que envía la **misma CSP** de `deploy/nginx.conf`):

- La B se recorta con la máscara SVG, la energía fluye sola y se desplaza y aclara hacia el cursor; al salir el cursor vuelve sola.
- Sin errores de consola ni violaciones de CSP.
- `prefers-reduced-motion: reduce` → un cuadro estático, sin animación.
- 1366 × 768 y 390 × 844 revisados; el texto del hero sigue legible sobre la B.
- No probado todavía: GPU real, Safari/iOS, Firefox, mediciones LCP/CLS/INP.

**1. `hero-energy.js` (raíz del repo, archivo nuevo, ya copiado a la carpeta local)**

WebGL1 sin librerías. *Fragment shader* con fBm y *domain warping* (4 octavas) mapeado a la paleta de marca sobre base casi negra violácea; uniforms `u_time`, `u_ptr`, `u_ptrAmt`. Arranca tras `load` + `requestIdleCallback`; DPR ≤ 1,5, 60 % de resolución y 30 fps en táctil; pausa con `IntersectionObserver` y `visibilitychange`; libera el bucle si se pierde el contexto; con movimiento reducido dibuja un único cuadro. Si WebGL falla, no agrega `.is-live` y queda el respaldo CSS.

**2. `index.html`** (solo Inicio)

- En `<head>`, después de `script.js`: `<script src="hero-energy.js" defer></script>`
- Primer hijo de `<section class="hero" data-capsule="INI-01">`:

```html
<div class="hero-b" data-capsule="INI-01.B" aria-hidden="true"><canvas class="hero-b__canvas"></canvas></div>
```

**3. `styles.css`** — agregar al final:

```css
/* ==================================================
   INI-01.B — B con energía en el hero (REF-1)
================================================== */
.hero {
  position: relative;
  isolation: isolate;
  overflow: hidden;
}

.hero > .page-hero__content {
  position: relative;
  z-index: 1;
}

.hero h1 {
  text-shadow: 0 2px 28px rgba(0, 0, 0, .55);
}

.hero-b {
  position: absolute;
  z-index: 0;
  top: 50%;
  right: clamp(16px, 5vw, 96px);
  height: min(78%, 640px);
  aspect-ratio: 430 / 369.9;
  transform: translateY(-50%);
  pointer-events: none;
  -webkit-mask: url("assets/brand/bifrost-b.svg") center / contain no-repeat;
  mask: url("assets/brand/bifrost-b.svg") center / contain no-repeat;
  /* Respaldo sin JS ni WebGL: degradado de marca atenuado sobre negro. */
  background:
    radial-gradient(circle at 30% 30%, rgba(102, 223, 255, .42), transparent 55%),
    radial-gradient(circle at 75% 70%, rgba(155, 109, 255, .5), transparent 60%),
    radial-gradient(circle at 70% 25%, rgba(255, 208, 217, .28), transparent 50%),
    #050508;
}

.hero-b__canvas {
  display: block;
  width: 100%;
  height: 100%;
  opacity: 0;
  transition: opacity 900ms var(--ease-apple);
}

.hero-b.is-live .hero-b__canvas {
  opacity: 1;
}

@media (max-width: 720px) {
  .hero-b {
    top: 3%;
    right: 4%;
    height: 34%;
    transform: none;
    opacity: .4;
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero-b__canvas {
    transition: none;
  }
}
```

**4. Listas de publicación (3.2) y CI**

- `Dockerfile`: agregar `hero-energy.js` a la primera línea `COPY … /srv/bifrost/` y una línea nueva `COPY assets/brand/bifrost-b.svg /srv/bifrost/assets/brand/`.
- `.dockerignore`: `!hero-energy.js` y `!assets/brand/bifrost-b.svg`.
- `scripts/validate-frontend.mjs`: `"hero-energy.js"` en `publicFiles` y `"assets/brand/bifrost-b.svg"` en `publicAssets` (el validador revisa los `url()` de `styles.css`).
- `.github/workflows/frontend.yml`: paso `- run: node --check hero-energy.js` después del de `script.js`.
- `bifrost-b-outline.svg` **no** se publica todavía (se agrega en REF-3).

**5. Verificación local antes del commit**

- `node --check script.js`, `node --check hero-energy.js`, `node scripts/validate-frontend.mjs`.
- Con Docker Desktop encendido: `docker build -t bifrost-local .` y `docker run --rm -p 127.0.0.1:8081:8080 bifrost-local` → abrir `http://127.0.0.1:8081/` (sirve con la CSP real). Sin Docker: `npx --yes http-server -p 8081 -c-1` y revisar consola.
- **Detenerse y pedir a Enzo la revisión visual** (escritorio y celular real) antes de commit y push.

**6. Limpieza local (no se versiona)**

- Agregar `Claude outputs/` a `.git/info/exclude` para que un `git add .` accidental no la incluya.

### 6.3 REF-1 v2 — "B portal": la B baja con el scroll y se convierte en el marco de Clientes y Servicios

**Pedido (Enzo, 29-11-2026 21:22):** la misma B del hero, al bajar, se anima completa, acompaña el recorrido y se transforma en el marco de la sección siguiente (Clientes); luego Servicios, con la galería tipo Higgsfield, tiene de fondo un marco/interfaz animada con la misma energía. Lo sorprendente es la transición inicial.

**Estado:** prototipo funcional construido y probado por Claude (claude.ai) con Chrome headless (WebGL por software) y la CSP real. Videos de la prueba entregados por chat: `b-portal-escritorio.mp4` (1280×720) y `b-portal-movil.mp4` (390×844). **Reemplaza a 6.2** (`hero-energy.js` queda obsoleto).

**Coreografía (progreso `t` = scroll hasta que Clientes queda centrado):**

| Tramo | Qué pasa |
|---|---|
| `t = 0` | B rellena con energía en el hero; sigue al cursor (igual que 6.2). |
| `0 → 0,45` | La B se queda en pantalla mientras el texto del hero sube; baja al centro y crece. |
| `0,28 → 0,58` | La B se vacía desde adentro hasta quedar como **contorno de energía** (el mismo lenguaje de REF-3). |
| `0,55 → 1` | El contorno se deforma (interpolación de campos de distancia) hasta un rectángulo redondeado que calza con la sección Clientes. |
| `t = 1` | El marco queda pegado a Clientes y sube con ella. |
| Clientes → Servicios | Cuando Clientes va saliendo, el marco viaja y se agranda hasta envolver Servicios, que suma una **interfaz de visor de cámara** (esquinas, REC, timecode, `BFR · 4K · 24 FPS · IA`). |
| Fin de Servicios | El marco se desvanece y el canvas deja de dibujar. |

**Arquitectura técnica:**

- Un solo `<canvas class="b-stage">` fijo (`position: fixed`, detrás del contenido, `pointer-events: none`) como primer hijo de `.site`. Header, main y footer pasan a `position: relative; z-index: 1`.
- Forma de la B: campo de distancia con signo precalculado `assets/brand/bifrost-b-sdf.png` (298 × 262, escala de grises, ~4 KB; B de 256 px de ancho con 21 px de margen, rango ±24 px). Generado desde `bifrost-b.svg`. La geometría está fija en la constante `SDF` de `bifrost-stage.js`: si se regenera el PNG, actualizarla.
- Shader: `d = mix(mix(dB, |dB| − w, hollow), |dMarco| − w, morph)`. Energía (fBm + *domain warping*) solo donde `d` es cercano a la forma; el resto de píxeles sale temprano (barato).
- Los rectángulos se leen del DOM en cada frame (`.hero-b` al inicio, `[data-b-frame="1"]` y `[data-b-frame="2"]`): **no hay alturas fijas ni secciones "pegajosas"**, el contenido conserva su flujo normal y sus enlaces.
- Rendimiento: canvas al 75 % (escritorio) / 50 % (táctil) de resolución con DPR ≤ 1,5; 30 fps en táctil; `IntersectionObserver` detiene el dibujo fuera del tramo hero–servicios; pausa con pestaña oculta; arranque tras `load` + `requestIdleCallback` (el H1 sigue siendo el LCP).
- Accesibilidad y respaldos: con `prefers-reduced-motion`, sin WebGL, sin JS o con contexto perdido **no se activa** (`html.has-b-stage` ausente) y se ven la B estática del hero (máscara CSS) y marcos estáticos con el degradado de marca en Clientes y Servicios.

**Archivos entregados en la carpeta local (sin versionar):** `bifrost-stage.js` (raíz) y `assets/brand/bifrost-b-sdf.png`.

**Cambios a integrar (sobre el estado REF-1 v1 ya integrado en el árbol de trabajo):**

1. `index.html`
   - `<head>`: reemplazar `<script src="hero-energy.js" defer></script>` por `<script src="bifrost-stage.js" defer></script>`.
   - Primer hijo de `<div class="site">`: `<canvas class="b-stage" aria-hidden="true"></canvas>`.
   - `.hero-b` queda **sin canvas interno**: `<div class="hero-b" data-capsule="INI-01.B" aria-hidden="true"></div>` (sirve de respaldo y de referencia de posición).
   - `<section class="clients" …>`: agregar `data-b-frame="1"`.
   - Sección `INI-03`: `class="section services-stage"` y `data-b-frame="2"`; como primer hijo, el visor:

```html
<div class="vf" aria-hidden="true">
  <span class="vf__corner vf__corner--tl"></span><span class="vf__corner vf__corner--tr"></span>
  <span class="vf__corner vf__corner--bl"></span><span class="vf__corner vf__corner--br"></span>
  <span class="vf__rec">REC</span><span class="vf__tc" data-timecode>00:00:00:00</span>
  <span class="vf__meta">BFR · 4K · 24 FPS · IA</span>
</div>
```

   - Entre `section-lead` y `<ul class="card-grid ">` de Servicios, la galería (D-12), **envuelta en `review-local`** (D-05b), cada marcador en su propia línea:

```html
<!-- review-local -->
<ul class="ai-gallery__grid" data-capsule="INI-06">
  <li class="ai-card"><div class="ai-card__media"></div><p class="ai-card__title">Hecho con IA · 01</p></li>
  <li class="ai-card"><div class="ai-card__media"></div><p class="ai-card__title">Hecho con IA · 02</p></li>
  <li class="ai-card"><div class="ai-card__media"></div><p class="ai-card__title">Hecho con IA · 03</p></li>
  <li class="ai-card"><div class="ai-card__media"></div><p class="ai-card__title">Hecho con IA · 04</p></li>
</ul>
<!-- /review-local -->
```

2. `styles.css`: **reemplazar** el bloque "INI-01.B — B con energía en el hero (REF-1)" por este bloque:

```css
/* ==================================================
   B PORTAL — hero → clientes → servicios
================================================== */
.b-stage {
  position: fixed;
  inset: 0;
  z-index: 0;
  width: 100vw;
  height: 100vh;
  pointer-events: none;
  opacity: 0;
  transition: opacity 700ms var(--ease-apple);
}

.has-b-stage .b-stage { opacity: 1; }
.site > header, .site > main, .site > footer { position: relative; z-index: 1; }

.hero { position: relative; isolation: isolate; overflow: hidden; }
.hero > .page-hero__content { position: relative; z-index: 1; }
.hero h1 { text-shadow: 0 2px 28px rgba(0, 0, 0, .55); }

.hero-b {
  position: absolute;
  z-index: 0;
  top: 50%;
  right: clamp(16px, 5vw, 96px);
  height: min(78%, 640px);
  aspect-ratio: 430 / 369.9;
  transform: translateY(-50%);
  pointer-events: none;
  -webkit-mask: url("assets/brand/bifrost-b.svg") center / contain no-repeat;
  mask: url("assets/brand/bifrost-b.svg") center / contain no-repeat;
  background:
    radial-gradient(circle at 30% 30%, rgba(102, 223, 255, .42), transparent 55%),
    radial-gradient(circle at 75% 70%, rgba(155, 109, 255, .5), transparent 60%),
    radial-gradient(circle at 70% 25%, rgba(255, 208, 217, .28), transparent 50%),
    #050508;
  transition: opacity 500ms var(--ease-apple);
}

/* Con el escenario activo, el canvas dibuja la B: el respaldo queda invisible pero medible. */
.has-b-stage .hero-b { opacity: 0; }

.has-b-stage .clients { background: transparent; }
.clients { padding-block-end: clamp(28px, 4vw, 56px); }

/* Respaldo sin WebGL / movimiento reducido: marcos estáticos con el degradado de marca. */
[data-b-frame] { position: relative; }
html:not(.has-b-stage) [data-b-frame]::before {
  content: "";
  position: absolute;
  inset: 0 clamp(8px, 2.5vw, 40px);
  border: 2px solid transparent;
  border-radius: 28px;
  background: var(--brand-gradient) border-box;
  -webkit-mask: linear-gradient(#000 0 0) padding-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) padding-box exclude, linear-gradient(#000 0 0);
  opacity: .55;
  pointer-events: none;
}

/* Servicios: interfaz tipo visor de cámara. */
.services-stage { padding-block-end: clamp(40px, 6vw, 80px); }
.vf { position: absolute; inset: -18px clamp(8px, 2.5vw, 40px) 0; pointer-events: none; }
.vf__corner { position: absolute; width: 26px; height: 26px; border: 0 solid rgba(245, 245, 243, .7); }
.vf__corner--tl { top: 22px; left: 22px; border-width: 2px 0 0 2px; }
.vf__corner--tr { top: 22px; right: 22px; border-width: 2px 2px 0 0; }
.vf__corner--bl { bottom: 22px; left: 22px; border-width: 0 0 2px 2px; }
.vf__corner--br { bottom: 22px; right: 22px; border-width: 0 2px 2px 0; }
.vf__rec, .vf__tc, .vf__meta {
  position: absolute;
  top: 26px;
  font: 600 .72rem/1 var(--font-ui);
  letter-spacing: .14em;
  color: rgba(245, 245, 243, .75);
  font-variant-numeric: tabular-nums;
}
.vf__rec { right: 58px; color: #ffd0d9; }
.vf__rec::before {
  content: "";
  display: inline-block;
  width: 8px; height: 8px;
  margin-right: 7px;
  border-radius: 50%;
  background: #ff4d6d;
  box-shadow: 0 0 10px #ff4d6d;
  animation: vf-blink 1.2s steps(2, jump-none) infinite;
}
.vf__tc { right: 128px; }
.vf__meta { top: auto; bottom: 28px; left: 58px; color: rgba(245, 245, 243, .45); }
@keyframes vf-blink { 50% { opacity: .15; } }

.services-stage > :not(.vf) { position: relative; }
.services-stage > .section-kicker { padding-top: 40px; }

/* Galería "Hecho con IA" (espacios reservados) */
.ai-gallery__grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: clamp(10px, 1.2vw, 16px);
  margin: 28px 0 0;
  padding: 0;
  list-style: none;
}
.ai-card__media {
  aspect-ratio: 16 / 9;
  border: 1px solid var(--line);
  border-radius: clamp(14px, 1.6vw, 20px);
  background:
    radial-gradient(circle at 25% 20%, rgba(102, 223, 255, .14), transparent 55%),
    radial-gradient(circle at 80% 85%, rgba(155, 109, 255, .18), transparent 60%),
    var(--surface);
}
.ai-card__title { margin: 10px 2px 0; font-size: .78rem; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
@media (max-width: 1099px) { .ai-gallery__grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 720px) {
  .ai-gallery__grid { grid-auto-flow: column; grid-template-columns: none; grid-auto-columns: 85%; overflow-x: auto; scroll-snap-type: inline mandatory; }
  .ai-card { scroll-snap-align: start; }
  .hero-b { top: 3%; right: 4%; height: 34%; transform: none; opacity: .4; }
  .vf__meta { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .vf__rec::before { animation: none; }
}
```

3. `script.js`: agregar al final:

```js
/* Timecode decorativo del visor de Servicios. */
document.querySelectorAll("[data-timecode]").forEach((el) => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const start = performance.now();
  const pad = (n) => String(n).padStart(2, "0");
  let visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(el);
  window.setInterval(() => {
    if (!visible || document.hidden) return;
    const t = (performance.now() - start) / 1000;
    el.textContent = pad(Math.floor(t / 3600)) + ":" + pad(Math.floor(t / 60) % 60) + ":" +
      pad(Math.floor(t) % 60) + ":" + pad(Math.floor((t % 1) * 24));
  }, 1000 / 24);
});
```

4. Listas de publicación y CI: quitar `hero-energy.js` de `Dockerfile`, `.dockerignore`, validador y workflow; agregar `bifrost-stage.js` y `assets/brand/bifrost-b-sdf.png` (mantener `assets/brand/bifrost-b.svg`, que usa el respaldo); `node --check bifrost-stage.js` en el workflow. Borrar `hero-energy.js` (con `git rm` si ya quedó versionado en el checkpoint).

5. Verificación: validador, `node --check`, Docker local con la CSP real; recorrer el scroll en escritorio y celular real; probar con "reducir movimiento" activado en el sistema; revisar fluidez en un notebook sin GPU dedicada y en un Android de gama media. **Detenerse para revisión visual de Enzo antes del commit.**

**Riesgos y pendientes de v2:**

- Rendimiento solo verificado con render por software. Si un equipo real baja de ~50 fps, bajar la resolución del canvas (`0.75` → `0.6`) o las octavas de fBm (4 → 3).
- Safari/iOS y Firefox sin probar.
- El texto del visor (`4K · 24 FPS`) es decorativo pero afirma una capacidad: confirmar que corresponde al equipo de Bifröst o cambiarlo.

### 6.4 REF-1 v2.1 — correcciones tras la primera revisión técnica (29-11-2026 21:40)

Aplicadas directamente por Claude (claude.ai) sobre el árbol de trabajo de `feature/frontend-efectos-v1` (sin commit), en `bifrost-stage.js` y `styles.css`. No se tocaron `index.html` ni `script.js`.

| Punto reportado | Corrección |
|---|---|
| Precisión `mediump` en GPU móviles | El shader usa `highp`. Si el equipo no tiene `highp` en fragmentos (`getShaderPrecisionFormat`), el escenario **no se activa** y quedan los respaldos CSS. El desplazamiento del ruido por scroll se acota con `mod(…, 64)`. |
| Legibilidad al ~40 % del recorrido | La B intermedia es más chica (50 % del ancho / 58 % del alto de pantalla), se vacía antes (`hollow` 0,18 → 0,5) y la B rellena se atenúa hasta 55 % mientras viaja (`u_fillDim`). Menos menta casi blanca y brillo máximo acotado. |
| Tramos oscuros del marco | Brillo mínimo del contorno (`energy ≥ 0,5`); el marco brilla menos que antes (+60 % en vez de +90 %). |
| Corte visible del halo interior | El halo se desvanece suavemente antes del límite de cálculo (`glowW`). |
| El carrusel tapa los lados del marco | `clip-path` en `.clients .client-slider`: las tarjetas quedan dentro de la ventana. Variable única `--b-frame-inset` (CSS) que también lee el JS. |
| Espacio vacío en Servicios | `padding-block-start` propio en `.services-stage` y sin `padding-top` extra en el kicker. |
| Marcos casi pegados con movimiento reducido | `margin-block-end` en `.clients`. |

Se mantiene el ajuste de la sesión de VS Code: `.site > header { z-index: 2; }` (submenús).

Validado en Chrome headless con la CSP real (1366×768, 1280×720 y 390×844), sin errores. Videos: `b-portal-v2-1-escritorio.mp4`, `b-portal-v2-1-movil.mp4` (entregados por chat). Pendiente: reconstruir Docker y revisar en equipos reales.

### 6.5 REF-1 v2.2 — el marco final queda fijo y difuminado (30-11-2026 14:48)

**Pedido (Enzo):** que el logo no pase de sección en sección; dejar solo el último fotograma de la animación, atrás, al final de la transición, y que se mantenga difuminado mientras se sigue bajando.

**Cambio (solo `bifrost-stage.js`, sin commit):**

- Se eliminó el traslado del marco de Clientes a Servicios.
- Al terminar la transición (`t = 1`), el marco queda **fijo en pantalla** en su posición de calce con Clientes (centrado verticalmente), detrás del contenido. Clientes y el resto de la página pasan por encima.
- Durante los siguientes 0,6 alturas de pantalla de scroll, el marco se difumina (`u_blur` 0 → 1: borde suave de ~26 px, halo más amplio, 55 % menos de intensidad). La energía sigue moviéndose.
- Se apaga gradualmente cuando el footer entra en pantalla.
- El canvas dibuja mientras `main` está visible (antes solo hasta Servicios). Con el marco ya difuminado baja a 30 fps.
- Sin cambios en HTML ni CSS. `data-b-frame="2"` queda solo para el respaldo estático y el visor de Servicios.

Validado en Chrome headless con la CSP real, recorrido completo de Inicio en 1280×720 y 390×844, sin errores. Videos: `b-portal-v2-2-escritorio.mp4`, `b-portal-v2-2-movil.mp4` (por chat).

### 6.6 REF-1 v2.3 — se retira el marco: la B queda fija y difuminada (30-11-2026 14:55)

**Pedido (Enzo):** eliminar la conversión en marco; dejar solo la B, como se ve hasta el segundo 0:02 del video de v2.2.

**Cambios (sin commit):**

- `bifrost-stage.js`: la B rellena queda **fija en su posición del hero** dentro de la pantalla, detrás del contenido. Al bajar (primeros 0,8 altos de pantalla) se atenúa (hasta 55 %) y se difumina (`u_blur`); se apaga al entrar el footer. Sin vaciado, sin marco, sin viaje entre secciones. Se eliminaron `frameRect`, la interpolación de rectángulos y la dependencia de `[data-b-frame]`; el shader conserva `u_hollow`/`u_morph` fijos en 0 por si se quiere recuperar el marco.
- `styles.css`: se eliminaron los marcos estáticos de respaldo (`[data-b-frame]::before`) y el recorte del carrusel (`clip-path`); el carrusel de Clientes vuelve a ir de borde a borde. `.services-stage` pasa a tener su propio `position: relative` (lo necesita el visor).
- `index.html`: sin cambios obligatorios. Los atributos `data-b-frame` quedan sin uso y pueden retirarse. El visor de Servicios (REC/timecode) sigue: decisión pendiente D-16.
- Con movimiento reducido o sin WebGL: B estática del hero (máscara CSS), sin marcos.

Validado en Chrome headless con la CSP real, Inicio completo en 1280×720 y 390×844, sin errores. Videos: `b-fija-v2-3-escritorio.mp4`, `b-fija-v2-3-movil.mp4` (por chat).

### 6.7 REF-1 v2.4 — la B acompaña hasta el final y se ubica detrás del logo del footer (30-11-2026 15:07)

**Pedido (Enzo):** v2.3 aprobado ("quedó perfecto"). Que el efecto llegue hasta el final de la página, pase por detrás de la zona de contacto y termine centrado detrás del logo final de Bifröst, haciendo contraste.

**Cambios (sin commit):**

- `bifrost-stage.js`: ya no se apaga en el footer. Cuando el footer entra en pantalla, la B viaja desde su posición fija hasta quedar centrada detrás de la cara frontal de la B de `assets/bifrost-footer.png`, 1,7 veces su alto; recupera nitidez (difuminado 1 → 0,2) e intensidad. La posición del logo dentro del PNG está en la constante `LOGO` (`cx 0.492`, `cy 0.622`, `h 0.617`): si se cambia esa imagen, recalcularla. El canvas dibuja mientras hero, `main` o footer estén visibles.
- `styles.css`: `.has-b-stage .site-footer { background: transparent; }` (sin escenario activo, el footer conserva su fondo negro).

Validado en Chrome headless con la CSP real, recorrido completo hasta el final en 1280×720 y 390×844, sin errores. Videos: `b-footer-v2-4-escritorio.mp4`, `b-footer-v2-4-movil.mp4` (por chat). En móvil el logo final es pequeño (ancho de pantalla) y la B detrás también.

### 6.8 Ajustes de Inicio — pósteres, carrusel sin pausa, sin galería y liquid glass (30-11-2026 20:09)

**Pedido (Enzo):** REF-1 v2.4 aprobado ("quedó perfecto"). Nuevos ajustes:

1. **Pósteres de clientes** (`assets/clientes/posters/*.webp`, WebP 1280×720, Lanczos, calidad 82, mismos nombres):
   - Adidas → fotograma 0:29. HBO Max → 0:01. Salcobrand → 0:26.
   - Samsung y Score sin cambios.
   - Nota: el póster de HBO Max (0:01) tiene el texto "¡VUELVEN LOS CLÁSICOS!" quemado en el video, y el logo superpuesto queda encima de ese texto.
2. **Galería "Hecho con IA" retirada** de `index.html` (bloque `review-local`) y sus estilos (`.ai-gallery`, `.ai-card`). El visor de Servicios se mantiene (D-16 sigue abierta).
3. **Carrusel sin botón de pausa (D-19):** se eliminó `.slider-toggle` (HTML, CSS y JS). Avanza solo cada 3 s; se detiene con hover, foco de teclado, toque o arrastre, pestaña oculta y siempre con "reducir movimiento". Texto de ayuda actualizado. El validador ahora exige que **no** exista el botón.
   - Riesgo de accesibilidad: WCAG 2.2.2 (Pausar, detener, ocultar) pide un mecanismo explícito para pausar contenido que se mueve solo más de 5 s. Las pausas automáticas lo mitigan, pero no lo cumplen al pie de la letra. Decisión de Enzo.
4. **Liquid glass sutil (D-20)** en `.info-card`, `.client-tile`, `.team-card`, `.contact-aside`, columnas de `.feature-grid` y `.steps`, y `.cta-band__content`. El CSS es compartido, así que aplica a todo el sitio:
   - Fondo translúcido con degradado, `backdrop-filter: blur(18px) saturate(150%)` (12 px en móvil), borde con luz superior y sombra suave.
   - Reflejo radial que sigue al cursor (`--gx/--gy` vía CSSOM desde `script.js`, solo en punteros finos).
   - "Por qué Bifröst" y "Cómo trabajamos" pasan de columnas con línea superior a cápsulas.
   - Respaldos: sin `backdrop-filter` o con `prefers-reduced-transparency`, superficie sólida.
   - Costo: el desenfoque se recalcula sobre la B animada; medir fluidez en equipos modestos.

**Pendiente (D-21):** títulos sobre los pósteres (carrusel de Inicio y fichas de la página Clientes) con el estilo de la referencia "sinopsis Moisés": título blanco con simbología similar y descripción gris ("Cliente: Adidas"). **La imagen de referencia no llegó adjunta**; se implementa al recibirla.

**Archivos (sin commit):** `index.html`, `styles.css`, `script.js`, `scripts/validate-frontend.mjs`, `assets/clientes/posters/{adidas,hbo-max,salcobrand}.webp`.

Validado en Chrome headless con la CSP real (1366×768): Clientes, Servicios, Por qué Bifröst, Cómo trabajamos y CTA, más hover del reflejo; sin errores. No se corrió el validador completo en esta sesión (sin shell local).

### 6.9 D-21 — Títulos sobre pósteres estilo "sinopsis" (especificación, 30-11-2026 20:16)

**Referencia (Enzo):** grilla de fichas de películas con foto oscura a sangre y texto superpuesto a la izquierda: **título blanco** (sans geométrica redondeada, peso medio, ~20 px) y debajo **líneas de datos en gris** más chicas con interlineado amplio ("Director: …", "Duración: …", "Género: …"). La referencia no lleva logos; en Bifröst se mantienen pequeños abajo a la derecha (D-22). Imagen guardada como `referencia-sinopsis.png` (entregada por chat, no va al repo).

**Contenido por ahora:** título = nombre de la marca; una línea gris `Cliente: <Marca>`. Más adelante se agregarán líneas (pieza, año, servicio…), por eso la descripción es una lista ampliable. Cuando se identifique cada pieza (comentarios `[[PENDIENTE…]]` de `clientes.html`), el título pasará a ser el nombre de la pieza.

| Marca | Título | Línea gris |
|---|---|---|
| adidas | Adidas | Cliente: Adidas |
| samsung | Samsung | Cliente: Samsung |
| hbo-max | HBO Max | Cliente: HBO Max |
| salcobrand | Salcobrand | Cliente: Salcobrand |
| score | Score | Cliente: Score |

**Estilo (común, en `styles.css`):**

- Bloque `.poster-caption` a la izquierda (≈ 9–12 % del ancho), anclado abajo a la izquierda en el carrusel y centrado-bajo en el reproductor de Clientes, `pointer-events: none`.
- Título `.poster-caption__title`: `color: #fff`, `font: 500 clamp(1.05rem, 1.6vw, 1.35rem)/1.2 var(--font-ui)`, `letter-spacing: -.01em`. Fuente del sistema (la CSP no permite fuentes externas; una fuente redondeada tipo Quicksand solo si se aloja en el repo y se decide aparte).
- Líneas `.poster-caption__meta`: `color: rgba(245, 245, 243, .62)`, `font-size: .82rem`, `line-height: 1.75`, sin margen entre líneas.
- Contraste: velo `linear-gradient(to top right, rgba(0,0,0,.72), rgba(0,0,0,.25) 55%, transparent)` sobre el póster, debajo del texto. El gris de la referencia es muy tenue: aquí se sube para alcanzar contraste AA sobre el velo.
- Sin `style=""` en el HTML (CSP).

**Inicio — carrusel (`index.html`, cada `.client-card`):**

- Agregar dentro del enlace, después de las imágenes: `<span class="poster-caption" aria-hidden="true"><span class="poster-caption__title">Adidas</span><span class="poster-caption__meta">Cliente: Adidas</span></span>`. `aria-hidden` porque el enlace ya tiene `aria-label`.
- Logos SVG (D-22): se **conservan, pequeños, abajo a la derecha** de cada tarjeta (`.client-card__logo`): ancho ≈ 14–18 % de la tarjeta (máx. ~110 px en escritorio, ~72 px en móvil), margen interior igual al del texto, opacidad ~0,9 y una sombra suave para separarlos de fotos claras. Alineados con la base del bloque de texto.
- El validador revisa los logos del carrusel: se mantienen, así que esa regla no cambia.

**Clientes (`clientes.html`, cada `.client-project`):**

- Envolver el `<video>` en `<div class="client-media">` (posición relativa) y agregar dentro el mismo `.poster-caption` (`aria-hidden="true"`), ubicado a media altura hacia abajo para no tapar los controles.
- El `<h3>` de cada proyecto pasa a `visually-hidden` (lo sigue usando `aria-labelledby`), porque el título ahora se ve sobre la imagen.
- En `script.js`: al evento `play` del video, agregar `.is-playing` a `.client-media` y ocultar el texto con una transición de opacidad; al `pause`/`ended` volver a mostrarlo.

**Criterios:** texto legible sobre los 5 pósteres (revisar en especial Adidas en blanco y negro y HBO Max, que trae texto propio); sin desbordes a 320 px; los controles del video siguen clicables; validador y Docker en verde.

## 10. Entrega a Codex — publicar en staging (30-11-2026 21:06)

**Aprobado por Enzo:** todo lo descrito en 6.3–6.9 con las diferencias registradas por la sesión de VS Code (entrada 20:57). Codex se encarga de GitHub y del despliegue en el VPS.

### 10.1 Estado de partida (verificar con `git fetch` antes de actuar)

| Elemento | Valor conocido |
|---|---|
| Rama de trabajo | `feature/frontend-efectos-v1` @ `fb1bb38` (igual en `origin`) + **cambios sin commit** en el árbol local |
| Rama que despliega staging (Coolify, manual) | `feature/arquitectura-bifrost-v1` @ `2d6381d` (último dato; confirmar) |
| Staging | `staging.bifrost.digital`, HTTP Basic, contenedor Nginx :8080 tras Traefik |
| Commits ya en `origin` desde `2d6381d` | `f9946f4` (Fase 0: bitácora, vector de la B, CI) · `fb1bb38` (REF-1 v1, checkpoint) |

### 10.2 Cambios para publicar (desde lo que hoy está en staging)

| Área | Cambio | Detalle |
|---|---|---|
| Hero / Inicio | B de Bifröst con energía WebGL que sigue al cursor; al bajar queda fija detrás, se atenúa y difumina; termina centrada detrás del logo del footer | 6.3–6.7 |
| Carrusel de Inicio | Sin botón de pausa (avance cada 3 s, pausa con hover/foco/toque) | 6.8, D-19 |
| Carrusel de Inicio | Texto estilo sinopsis (marca en blanco + "Cliente: X" en gris) y logo pequeño abajo a la derecha | 6.9, D-21, D-22 |
| Pósteres | Adidas 0:29, HBO Max 0:01, Salcobrand 0:26 (mismos nombres de archivo) | 6.8, D-18 |
| Clientes | Mismo texto sobre cada video; se oculta al reproducir; `h3` visualmente oculto | 6.9 |
| Todo el sitio | Liquid glass sutil en las cápsulas; header con `z-index: 2` (submenús) | 6.8 |
| Retirado | Galería "Hecho con IA" y `hero-energy.js` | 6.8, 6.6 |
| CI | `node --check bifrost-stage.js`; validador exige que no exista el botón de pausa; bitácora con 404 | 6.1, 6.8 |
| Documentación | `README.md`, `DEPLOY_BIFROST.md` y esta bitácora actualizados | — |

Sin cambios: CSP y `deploy/nginx.conf`, autenticación, dominio, Coolify, montaje de videos (sigue pendiente), CRM.

### 10.3 Archivos del commit

Agregar **solo por ruta**:

```
index.html  clientes.html  styles.css  script.js  bifrost-stage.js
assets/brand/bifrost-b-sdf.png
assets/clientes/posters/adidas.webp  assets/clientes/posters/hbo-max.webp  assets/clientes/posters/salcobrand.webp
Dockerfile  .dockerignore  scripts/validate-frontend.mjs  .github/workflows/frontend.yml
README.md  DEPLOY_BIFROST.md  BITACORA_TECNICA_BIFROST.md
hero-energy.js   (eliminación, ya preparada con git rm)
```

**No agregar:** `.gitignore` (cambio local), `AUDITORIA_BIFROST_V1.md`, `crm/`, `auditoria-crm/`, `.claude/`, `Claude outputs/`, `assets/clientes/videos/`. Revisar `git status` y `git diff --cached --stat` antes del commit: si aparece otro archivo, detenerse y preguntar.

### 10.4 Pasos

1. `git fetch origin`; confirmar 10.1. Si `feature/arquitectura-bifrost-v1` avanzó, detenerse e informar.
2. `node --check script.js`, `node --check bifrost-stage.js`, `node scripts/validate-frontend.mjs`, `git diff --check` y `docker build` local.
3. Commit en `feature/frontend-efectos-v1` con la entrada de sesión en la sección 9; push; esperar CI en verde.
4. Integrar en la rama de staging: `git switch feature/arquitectura-bifrost-v1` y `git merge --ff-only feature/frontend-efectos-v1` (debe ser *fast-forward*; si no lo es, detenerse). Push; esperar CI en verde.
5. En Coolify, **Deploy manual** del recurso de staging. Confirmar que despliega el SHA del paso 4.
6. Verificación en `https://staging.bifrost.digital/` (con credenciales):
   - `/healthz` → 200; sin credenciales → 401.
   - 200 en `bifrost-stage.js`, `assets/brand/bifrost-b.svg`, `assets/brand/bifrost-b-sdf.png`; 404 en `hero-energy.js` y `BITACORA_TECNICA_BIFROST.md`.
   - Cabecera CSP igual que antes; consola del navegador sin errores ni violaciones de CSP.
   - Inicio: B con energía en el hero, sigue al cursor, se difumina al bajar y termina detrás del logo del footer. Pósteres nuevos visibles (si se ven los antiguos, recargar sin caché).
   - Carrusel sin botón de pausa y con textos/logos; Clientes con texto sobre cada video. Los MP4 siguen sin montar: el aviso de video no disponible es esperado.
   - Revisar en un celular real.
7. Registrar SHA desplegado, resultado de CI y de la verificación en la sección 9.

**Vuelta atrás:** redeploy en Coolify del SHA anterior (`2d6381d`) o `git revert` del rango en la rama de staging. No reescribir historia publicada.

**Prohibido en esta entrega:** tocar `main` o `develop`, cambiar configuración de Coolify/Traefik/firewall/DNS/autenticación, publicar puertos, modificar el CRM.

### 10.5 Riesgos y pendientes conocidos

- Sin probar en equipos reales: fluidez de la B y del liquid glass (el desenfoque se recalcula sobre el canvas animado), Safari/iOS, Firefox y Android; LCP/CLS/INP por medir.
- WCAG 2.2.2: carrusel sin botón de pausa (riesgo aceptado, D-19).
- El borde de foco de `.client-card` queda tapado por el póster al navegar con teclado (pendiente).
- Los textos sobre pósteres llevan `aria-hidden`; al sumar datos reales deben ser accesibles.
- D-16 abierta: visor de cámara (REC/timecode/"4K · 24 FPS") en Servicios.
- Regresión de botones, **corregida y verificada**: al quitar `.slider-toggle` en 6.8, Claude (claude.ai) borró por error reglas compartidas de `.button` y del movimiento reducido; la sesión de VS Code las restauró. El 30-11 21:15 se comparó regla por regla contra `styles.css` de v2.4: `.button`, `.button:active`, `.button:hover`, `.button--primary` y el bloque de movimiento reducido son idénticos a los originales; los 6 botones de Inicio se ven como píldoras (radio 999 px, alto 48/44 px, sin subrayado). El validador no detecta este tipo de pérdida: revisar visualmente los botones tras cambios de CSS.
- Corrección adicional en `styles.css`: el hover heredado de `.info-card` y `.client-tile` (`background: var(--surface-soft)`) volvía sólida la cápsula de vidrio al pasar el cursor. Ahora el hover mantiene el vidrio, un poco más claro.

---

## 7. Decisiones pendientes del equipo

### 7.1 Decididas (Enzo, 29-11-2026)

| # | Decisión |
|---|---|
| D-01 | No hay vector original: **Claude vectoriza** la cara frontal de la B desde `assets/bifrost-logo.png`. El resultado se presenta para aprobación visual antes de usarlo. |
| D-03 | La galería va como **sección propia entre Clientes (INI-02) y Servicios (INI-03)**. Servicios no cambia. |
| D-04 | El contorno animado reemplaza el logo **del header y del footer** (`.brand img` y `.footer-brand img`) en las 28 páginas. `assets/bifrost-footer.png` y el favicon no cambian por ahora. |
| D-05 | Galería con **solo espacios reservados** por ahora: 4 placeholders 16:9 sin `<video>`, dentro de `review-local`. Por lo tanto, **la regla del validador sobre videos en Inicio no se modifica en esta etapa**; se cambiará cuando lleguen los videos y se decida su alojamiento. |
| D-02 | REF-1: **capa B detrás, texto real encima** (confirmado). |
| D-05b | Los placeholders de la galería se ven **solo en local** (`review-local`), no en staging. |

### 7.2 Abiertas

| # | Pregunta | Recomendación por defecto |
|---|---|---|
| D-06 | ¿Las tarjetas de la galería enlazan a algo? | Enlazar a `producciones/videos-con-ia.html` |
| D-09 | Fichas de clientes con los que ya no trabajan (CC-09) | Decisión editorial del equipo |
| D-16 | ¿Se mantiene el visor de cámara (REC, timecode, `4K · 24 FPS`) en Servicios ahora que no hay marco? | Decisión de Enzo |
| D-21 | Títulos sobre pósteres estilo "sinopsis" (título blanco + "Cliente: X" en gris) | Referencia recibida; especificación en 6.9 |
| D-11 | Metadatos C2PA en los SVG de `assets/brand/` (ver 5.0) | Mantenerlos: el peso extra (~8 KB por archivo) no afecta el rendimiento |

### 7.3 Decididas (Enzo, 29-11-2026, 20:21)

| # | Decisión |
|---|---|
| D-01b | Vector de la B **aprobado**. |
| D-08 | La bitácora se **versiona en Git** (excluida de la imagen Docker y con prueba 404 en CI) y el trabajo sigue en la rama **`feature/frontend-efectos-v1`**. |
| D-10 | Aclaración de alcance: REF-1 = la B rellena del hero con energía interna que se mueve sola, mezcla colores de marca y además reacciona al cursor. REF-3 = el contorno animado es el ícono de inicio arriba a la izquierda (header; footer según D-04). |
| D-12 | (21:22) La galería "Hecho con IA" va **dentro de Servicios**, entre el subtítulo y las 6 tarjetas, sobre el marco/visor animado. **Reemplaza D-03.** |
| D-13 | (21:22) REF-1 evoluciona a **"B portal"** (6.3): la B baja con el scroll y se transforma en el marco de Clientes y luego en la interfaz de Servicios. REF-1 v1 (6.2) se aprobó ("perfecto") y se guarda como checkpoint antes de v2. |
| D-14 | (30-11 14:48) El marco **no viaja** a Servicios: el último fotograma queda fijo detrás y difuminado hasta el footer (6.5). |
| D-15 | (30-11 14:55) Se **retira la conversión en marco**: la B queda fija detrás, se atenúa y difumina al bajar (6.6). Reemplaza D-13 y D-14. |
| D-17 | (30-11 15:07) v2.3 aprobado. La B sigue hasta el final y termina centrada detrás del logo del footer (6.7). |
| D-18 | (30-11 20:09) v2.4 aprobado. Pósteres: Adidas 0:29, HBO Max 0:01, Salcobrand 0:26; Samsung y Score se mantienen. Galería "Hecho con IA" retirada por ahora. |
| D-19 | (30-11 20:09) Carrusel de Clientes **sin botón de pausa**, avance automático (riesgo WCAG 2.2.2 documentado en 6.8). |
| D-20 | (30-11 20:09) Estilo **liquid glass** sutil en las cápsulas de todo el sitio (6.8). |
| D-22 | (30-11 20:37) En el carrusel de Inicio, el logo de cada marca va **pequeño abajo a la derecha**; el texto estilo sinopsis, abajo a la izquierda (6.9). |
| D-07 | Móvil en REF-1: B completa, más pequeña, arriba a la derecha y atenuada (40 %) detrás del titular. Aplicado por defecto en 6.2; ajustable tras revisión visual. |

---

## 8. Plantilla de entrada de sesión

```
### [AAAA-MM-DD HH:MM CLT] <Agente> (<modelo>) — <tipo de sesión>
- Rama / SHA inicial → final:
- Objetivo:
- Cambios realizados (archivos):
- Assets nuevos declarados en Dockerfile / .dockerignore / validador: sí / no / no aplica
- Validaciones ejecutadas y resultado:
- Decisiones tomadas (con quién):
- Pendientes / siguiente paso:
- Advertencias para el próximo agente:
```

---

## 9. Registro de sesiones

### [2026-11-29 19:40 CLT] Claude Code (Claude Opus 5.5) — auditoría técnica y planificación de efectos REF-1/2/3

- Rama / SHA: `feature/arquitectura-bifrost-v1` @ `2d6381d` (sin cambios).
- Objetivo: auditar el estado real del repositorio y planificar tres efectos visuales (B con energía en el hero, galería de 4 videos IA, logo de contorno animado).
- Cambios realizados: solo se creó este archivo (`BITACORA_TECNICA_BIFROST.md`). Ningún archivo del sitio fue modificado. Sin commit ni push.
- Validaciones ejecutadas: lectura de `.git` (refs, FETCH_HEAD, index), comparación de mtimes índice/árbol, revisión de `index.html`, `styles.css`, `script.js`, `Dockerfile`, `.dockerignore`, `deploy/nginx.conf`, workflow y validador. No se pudo ejecutar `git fetch`, Node ni Docker (shell remota sin espacio en disco).
- Decisiones: D-01, D-02, D-03, D-04, D-05 y D-05b tomadas por Enzo (sección 7.1). Resto abiertas (7.2).
- Segunda parte de la sesión (20:16 CLT): vectorización de la B (5.0). Archivos nuevos sin versionar: `assets/brand/bifrost-b.svg`, `assets/brand/bifrost-b-outline.svg` (la vista previa PNG se entregó solo por chat, no está en el repo). Todavía no están declarados en Dockerfile, `.dockerignore` ni validador: se agregan al implementar REF-1/REF-3.
- Entorno: la shell remota de Claude Desktop (VM de Cowork) no arranca por espacio en C:. Esa VM vive en el paquete MSIX dentro de `AppData\Local\Packages\Claude_*\LocalCache` y no tiene opción oficial para cambiar de disco. No afecta a Claude Code en VS Code, que ejecuta git/node/docker directamente en Windows.
- Siguiente paso: aprobar el vector, ejecutar `git fetch` desde VS Code, crear la rama de trabajo y comenzar por 5.0 + REF-1.
- Advertencias para el próximo agente: cualquier `<video>` en Inicio rompe CI hasta modificar el validador; todo asset nuevo va en tres listas; CSP prohíbe estilos inline y CDN.

### [2026-11-29 20:24 CLT] Claude Code (Claude Opus 5.5) — Fase 0: rama de efectos y CI

- Rama / SHA inicial → final: `feature/arquitectura-bifrost-v1` @ `2d6381d` → `feature/frontend-efectos-v1` @ commit que incluye esta entrada ("Fase 0: bitácora técnica, vector de la B y CI para rama de efectos").
- Objetivo: ejecutar la Fase 0 (sección 6.1).
- Cambios realizados (archivos): `.github/workflows/frontend.yml` (rama nueva en `on.push.branches` y esta bitácora en la prueba 404); se versionan `BITACORA_TECNICA_BIFROST.md`, `assets/brand/bifrost-b.svg` y `assets/brand/bifrost-b-outline.svg`. Sin cambios en HTML, CSS ni JS del sitio.
- Assets nuevos declarados en Dockerfile / .dockerignore / validador: no; corresponde hacerlo en REF-1/REF-3 (sección 6.1).
- Validaciones ejecutadas y resultado: `git fetch origin` correcto, con local y `origin` en `2d6381d`; `node --check script.js` correcto; `node scripts/validate-frontend.mjs` correcto (28 páginas de desarrollo y 16 públicas). `docker build` no se ejecutó en local porque Docker Desktop estaba apagado; lo cubre el CI. El run de Actions es posterior al commit: consultarlo en GitHub por el SHA.
- Decisiones tomadas (con quién): ninguna nueva. El push de esta rama fue autorizado en la instrucción de la Fase 0.
- Pendientes / siguiente paso: confirmar CI en verde y comenzar REF-1.
- Advertencias para el próximo agente:
  - Los SVG pesan 9216 y 9288 bytes, no 1,4 KB como indica 5.0: incluyen un bloque `<metadata>` con un manifiesto C2PA (credenciales de procedencia). El trazado, el `viewBox` y el grosor coinciden con 5.0 y no hay `<style>` ni scripts. Se versionan sin modificar. Superan el objetivo de < 3 KB: decidir con el equipo antes de publicarlos en REF-1/REF-3.
  - `Claude outputs/preview-b-vector.png` está en la raíz del repositorio local, aunque la entrada anterior dice que la vista previa no estaba ahí. No se agregó a Git; mantenerla fuera.

### [2026-11-29 20:35 CLT] Claude Code (Claude Opus 5.5, sesión de planificación en claude.ai) — preparación de REF-1

- Rama / SHA: `feature/frontend-efectos-v1` @ `f9946f4` (CI run 46323157595 en verde, informado por la sesión de VS Code). Sin commit desde esta sesión.
- Objetivo: dejar REF-1 listo para integrar.
- Cambios realizados (archivos, sin versionar): `hero-energy.js` nuevo en la raíz; esta bitácora (sección 6.2 nueva, sección 7 reordenada: se corrigió una tabla mezclada y se agregó D-11; aclaración C2PA en 5.0).
- Assets nuevos declarados en Dockerfile / .dockerignore / validador: no; las instrucciones están en 6.2 punto 4.
- Validaciones ejecutadas: `node --check hero-energy.js`; prueba visual en Chrome headless (WebGL por software) con la CSP de producción, escritorio 1366 px, móvil 390 px y movimiento reducido; sin errores de consola ni de CSP.
- Decisiones: D-07 aplicado con valor por defecto (B completa y atenuada arriba a la derecha en móvil), sujeto a revisión.
- Siguiente paso: Claude Code en VS Code ejecuta 6.2 (puntos 2 a 6), Enzo revisa en navegador y celular, luego commit + push + CI.
- Advertencias para el próximo agente: no publicar todavía `bifrost-b-outline.svg`; el ajuste de intensidad/colores se hace en el shader (`energy`, `0.95`, `base`) y en `.hero-b` (`opacity`, `height`, `right`) sin tocar la estructura.

### [2026-11-29 21:35 CLT] Claude Code (Claude Opus 5.5, sesión de planificación en claude.ai) — prototipo "B portal" (REF-1 v2)

- Rama / SHA: `feature/frontend-efectos-v1` @ `f9946f4` + REF-1 v1 integrado sin commit en el árbol de trabajo (por la sesión de VS Code). Sin commit desde esta sesión.
- Objetivo: diseñar y prototipar la transición B → marco de Clientes → interfaz de Servicios (D-13).
- Cambios realizados (sin versionar): `bifrost-stage.js` y `assets/brand/bifrost-b-sdf.png` nuevos; esta bitácora (6.3, D-12, D-13). No se tocaron `index.html`, `styles.css`, `script.js` ni listas de publicación (los está usando la integración de v1).
- Validaciones: `node --check`; prototipo completo con la CSP real en Chrome headless, escritorio 1366×768 / 1280×720 y móvil 390×844; capturas por tramo y video del recorrido; sin errores de consola ni de CSP.
- Siguiente paso: (1) commit + push de REF-1 v1 como checkpoint; (2) integrar 6.3; (3) revisión visual de Enzo en dispositivos reales.
- Advertencias: un solo agente por rama; el PNG del campo de distancia y la constante `SDF` del JS deben coincidir; si la carpeta local recibe archivos con metadatos C2PA (ver D-11), el PNG sigue funcionando como textura.

### [2026-11-29 21:33 CLT] Claude Code (Claude Opus 5.5, sesión de VS Code) — checkpoint de REF-1 v1

- Rama / SHA inicial → final: `feature/frontend-efectos-v1` @ `f9946f4` → commit que incluye esta entrada ("REF-1 v1: B con energía interactiva en el hero").
- Objetivo: guardar REF-1 v1 (6.2) antes de integrar v2 (6.3).
- Cambios realizados (archivos): `hero-energy.js` (nuevo, sin cambios respecto del archivo entregado), `index.html`, `styles.css`, `Dockerfile`, `.dockerignore`, `scripts/validate-frontend.mjs`, `.github/workflows/frontend.yml` y esta bitácora, que ya incluye la especificación de v2 (6.3). `bifrost-stage.js` y `assets/brand/bifrost-b-sdf.png` no se incluyen en este commit.
- Assets nuevos declarados en Dockerfile / .dockerignore / validador: sí (`hero-energy.js` y `assets/brand/bifrost-b.svg`). `bifrost-b-outline.svg` sigue sin publicarse.
- Validaciones ejecutadas y resultado: `node --check` de `script.js` y `hero-energy.js`, y validador, correctos (28 páginas de desarrollo y 16 públicas). En Chrome headless a 1366 × 768, con las cabeceras de Nginx en un servidor Node temporal, el efecto se activó sin errores de consola ni de CSP. `docker build` no se ejecutó en local antes de este commit; lo cubre el CI, posterior al commit (consultarlo por el SHA). Sin mediciones de LCP/CLS/INP ni pruebas propias en Safari, Firefox o celular.
- Decisiones tomadas (con quién): Enzo aprobó REF-1 v1 (D-13) y autorizó este commit y su push.
- Pendientes / siguiente paso: integrar 6.3 sin commit y detenerse para la revisión visual de Enzo.
- Advertencias para el próximo agente: v2 reemplaza `hero-energy.js`; para volver a v1, usar este commit. `Claude outputs/` está excluida en local mediante `.git/info/exclude`.

### [2026-11-29 21:40 CLT] Claude Code (Claude Opus 5.5, sesión de planificación en claude.ai) — REF-1 v2.1

- Rama / SHA: `feature/frontend-efectos-v1` @ `fb1bb38` + v2 integrado sin commit.
- Cambios (sin commit): `bifrost-stage.js` y `styles.css` según 6.4.
- Validaciones: `node --check bifrost-stage.js`; recorrido completo en Chrome headless con la CSP real, escritorio y móvil; sin errores de consola ni de CSP.
- Siguiente paso: la sesión de VS Code re-valida (validador, `docker build`) y reinicia el contenedor local; Enzo revisa en notebook y celular.
- Advertencia: estos dos archivos cambiaron fuera de la sesión de VS Code; volver a leerlos antes de editarlos.

### [2026-11-30 14:55 CLT] Claude Code (Claude Opus 5.5, sesión de planificación en claude.ai) — REF-1 v2.2

- Rama / SHA: `feature/frontend-efectos-v1` @ `fb1bb38` + v2/v2.1 sin commit.
- Cambios (sin commit): `bifrost-stage.js` según 6.5 (D-14).
- Validaciones: `node --check`; recorrido completo en Chrome headless con la CSP real, escritorio y móvil; sin errores.
- Siguiente paso: la sesión de VS Code vuelve a leer `bifrost-stage.js`, re-valida, reconstruye Docker y Enzo revisa en notebook y celular.

### [2026-11-30 15:05 CLT] Claude Code (Claude Opus 5.5, sesión de planificación en claude.ai) — REF-1 v2.3

- Rama / SHA: `feature/frontend-efectos-v1` @ `fb1bb38` + cambios v2.x sin commit.
- Cambios (sin commit): `bifrost-stage.js` y `styles.css` según 6.6 (D-15).
- Validaciones: `node --check`; recorrido completo en Chrome headless con la CSP real, escritorio y móvil; sin errores.
- Siguiente paso: la sesión de VS Code vuelve a leer ambos archivos, re-valida, reconstruye Docker; Enzo revisa en notebook y celular.

### [2026-11-30 15:15 CLT] Claude Code (Claude Opus 5.5, sesión de planificación en claude.ai) — REF-1 v2.4

- Rama / SHA: `feature/frontend-efectos-v1` @ `fb1bb38` + cambios v2.x sin commit.
- Cambios (sin commit): `bifrost-stage.js` y `styles.css` según 6.7 (D-17).
- Validaciones: `node --check`; recorrido completo en Chrome headless con la CSP real, escritorio y móvil; sin errores.
- Siguiente paso: la sesión de VS Code vuelve a leer ambos archivos, re-valida y reconstruye Docker; Enzo revisa en dispositivos reales.

### [2026-11-30 20:25 CLT] Claude Code (Claude Opus 5.5, sesión de planificación en claude.ai) — ajustes de Inicio (6.8)

- Rama / SHA: `feature/frontend-efectos-v1` @ `fb1bb38` + REF-1 v2.x sin commit.
- Cambios (sin commit): ver 6.8 (pósteres, galería retirada, carrusel sin pausa, liquid glass, validador).
- Validaciones: `node --check script.js`; capturas en Chrome headless con la CSP real; sin errores. Falta el validador completo y Docker (sesión de VS Code).
- Pendiente: D-21 (falta la imagen de referencia) y D-16.

### [2026-11-30 20:57 CLT] Claude Code (Claude Opus 5.5, sesión de VS Code) — validación de 6.8 y títulos sobre pósteres (6.9)

- Rama / SHA inicial → final: `feature/frontend-efectos-v1` @ `fb1bb38` → sin commit (`git fetch` hecho; local y `origin` coinciden).
- Objetivo: validar 6.8 tal como estaba, implementar 6.9 (D-21, D-22) y dejar Inicio y Clientes en Docker para la revisión de Enzo.
- Validación de 6.8 sin cambios: pasaron `node --check`, el validador, `git diff --check` y `docker build`. **En el navegador apareció una regresión que el validador no detecta:** al quitar `.slider-toggle` se borraron también las reglas de `.button` (compartían selectores) y el bloque de movimiento reducido de `.info-card`, `.client-tile` y `.button`. Los botones se veían como enlaces subrayados de 21 px de alto. Se restauraron solo esas reglas; `.slider-toggle` sigue eliminado.
- Cambios realizados (archivos):
  - `index.html`: `.poster-caption` en las 5 tarjetas.
  - `clientes.html`: `.client-media` y `.poster-caption` en los 5 videos; `h3` con `visually-hidden`.
  - `script.js`: `.is-playing` según el estado del video (`play`, `pause`, `ended` y `error`).
  - `styles.css`: texto, velo, logos y la restauración de `.button`. Se quitó la regla `.client-project h3`, ya sin uso.
- Diferencias con 6.9:
  - La descripción es un `<ul class="poster-caption__meta">` con un `<li>` por dato, y `.poster-caption` es un `<div>`. Para sumar un dato se agrega un `<li>`.
  - Se agregó `error`: si falta el MP4, Chrome emite `play` pero no `pause`, y el texto habría quedado oculto.
  - El velo lineal de 6.9 no alcanzaba AA en todos los pósteres. Se sumó un refuerzo radial detrás del texto (`--poster-veil-ink`: .5; .66 hasta 900 px) y otro detrás del logo en Inicio. Las fotos se ven más oscuras. En Clientes, el velo se desvanece sobre los controles.
  - En Clientes, hasta 900 px, el texto va **arriba a la izquierda**: abajo chocaba con los controles y con "¡VUELVEN LOS CLÁSICOS!". En escritorio va a `max(80px, 15%)` del borde inferior; más arriba se leía "HBO Max S" por una letra del decorado. Hasta 360 px, el interlineado baja a 1.4.
  - En Inicio, el margen inferior de la tarjeta es 8 % de su ancho (5 % hasta 720 px).
  - Los SVG tienen márgenes internos distintos. `--logo-x` y `--logo-y` los compensan por marca con `data-item`. La imagen completa ocupa el 18 % de la tarjeta, pero el dibujo visible es menor: 39–65 px en escritorio y 27–45 px a 390 px.
  - El foco de los videos va por fuera (`outline-offset: 2px`) para que el velo no lo tape.
- Assets nuevos declarados en Dockerfile / .dockerignore / validador: no aplica. El validador no se modificó en esta sesión.
- Validaciones ejecutadas y resultado (versión final):
  - `node --check` de los tres JS, validador (28 páginas de desarrollo y 16 públicas), `git diff --check`, `docker build`, `nginx -t`, inventario de la imagen y CSP: correctos. No hay `style=""` en `index.html` ni en `clientes.html`.
  - Chrome headless a 1366, 768, 390 y 320 px, con los 5 pósteres en ambas páginas: sin choques entre texto y logo ni desborde horizontal. La base del logo y la del texto difieren en 0,6 px. Contraste mínimo, medido en el píxel más claro detrás del texto y sin controles nativos: 5,15:1 en la línea gris y 11,3:1 en el título.
  - Reproducir y pausar con clics en los controles de los 5 videos, en ventanas de 1366 y 390 px: el texto se oculta y vuelve. El fin del video se probó con Samsung. Estas pruebas usaron un servidor local con los MP4 y la misma CSP, no Docker.
  - En Docker, sin los MP4: el texto sigue visible y aparece el aviso de video no disponible. Al reproducir solo se registran los 404 esperados de los MP4.
  - El carrusel avanza solo y un clic sobre el texto abre `clientes.html#hbo-max`. Con 4 líneas de datos, el texto no se sale de la tarjeta ni del video a 1366, 390 y 320 px.
  - Sin probar: equipos reales, controles nativos de Safari, Firefox y Android, fluidez del liquid glass ni LCP/CLS/INP.
- Decisiones tomadas (con quién): ninguna nueva. Las diferencias con 6.9 quedan sujetas a la revisión de Enzo.
- Pendientes / siguiente paso: revisión visual de Enzo. Sin commit ni push hasta su aprobación. D-16 sigue abierta.
- Advertencias para el próximo agente:
  - **Foco del carrusel (ya ocurría en 6.8):** el póster tapa el borde de foco de `.client-card`, así que no se ve al navegar con teclado. No se corrigió.
  - Chrome descartó el velo completo al usar `min(88%, 480px)` como radio de `radial-gradient()`. Por eso los tamaños son valores simples en `--poster-veil-size`.
  - Los textos llevan `aria-hidden`. Cuando sumen datos reales (pieza, año, servicio), también deben quedar accesibles para lectores de pantalla.
  - Con más líneas, el texto puede volver a cruzarse con el texto propio de HBO Max o con los controles en pantallas chicas. Revisarlo al agregarlas.
  - `bifrost-stage.js:283` tiene espacios sobrantes. `git diff --cached --check` fallará al agregarlo a Git.
  - `.site > header { z-index: 2; }` mantiene los submenús clicables; conservarlo.

### [2026-11-30 21:10 CLT] Claude Code (Claude Opus 5.5, sesión de planificación en claude.ai) — documentación para la entrega a staging

- Rama / SHA: `feature/frontend-efectos-v1` @ `fb1bb38` + cambios aprobados sin commit.
- Cambios (sin commit): sección 10 de esta bitácora (entrega a Codex); `README.md` (B de energía, liquid glass, carrusel, accesibilidad, estructura, estado); `DEPLOY_BIFROST.md` (lista blanca y `node --check bifrost-stage.js`); `bifrost-stage.js` (se quitaron espacios sobrantes de la línea 283); addendum en `AUDITORIA_BIFROST_V1.md` (local, no versionar).
- Validaciones: `node --check bifrost-stage.js`; sin espacios sobrantes.
- Siguiente paso: Codex ejecuta la sección 10.

### [2026-11-30 21:15 CLT] Claude Code (Claude Opus 5.5, sesión de planificación en claude.ai) — verificación de botones y hover del vidrio

- Rama / SHA: `feature/frontend-efectos-v1` @ `fb1bb38` + cambios aprobados sin commit.
- Verificación: comparación regla por regla de `styles.css` contra v2.4 (antes de 6.8): las reglas de `.button` y de movimiento reducido están completas e iguales; captura en Chrome headless de los botones de Inicio y del CTA.
- Cambio (sin commit): `styles.css`, hover de `.info-card`/`.client-tile` mantiene el vidrio (10.5).
- Siguiente paso: Codex ejecuta la sección 10.

### [2026-11-30 21:24 CLT] Codex (GPT-6) — validación para staging

- `git fetch origin` confirmó `feature/frontend-efectos-v1` local y remota en `fb1bb38`, con cambios locales aprobados, y `feature/arquitectura-bifrost-v1` local y remota en `2d6381d`.
- Se prepara el commit con las 17 rutas de 10.3, incluida la corrección del hover de 10.5. `bifrost-stage.js` y `assets/brand/bifrost-b-sdf.png` están declarados en el Dockerfile, `.dockerignore` y el validador.
- Pasaron `node --check script.js`, `node --check bifrost-stage.js`, `node scripts/validate-frontend.mjs` (28 páginas de desarrollo y 16 públicas), `git diff --check` y `docker build` local.
- En Chrome, sobre la imagen Docker, se revisaron visualmente los 11 botones de Inicio, Clientes y Contacto a 1366 y 390 px. Conservan la forma de píldora, radio de 999 px, altura de 44 a 48 px y texto sin subrayado. El hover de `.info-card` conserva el fondo translúcido y el desenfoque. `.client-tile` comparte la regla CSS y no aparece en el HTML actual.
- Quedan por registrar las dos ejecuciones de CI, el SHA desplegado y la verificación autenticada de staging, incluida la revisión en un celular real.
