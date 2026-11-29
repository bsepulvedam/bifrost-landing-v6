# BIFRÖST V1 — BITÁCORA TÉCNICA DEL FRONTEND

Documento vivo y compartido entre los agentes que trabajan el frontend (Codex, Claude Code) y el equipo Bifröst.
Cada sesión de trabajo agrega una entrada al **Registro de sesiones** (sección 9) antes de terminar.
Este archivo complementa la auditoría editorial y visual del 29-11-2026 (ChatGPT/Codex); no la reemplaza.

**Último agente en trabajar:** Claude Code (Claude Opus 5.5) — 29-11-2026, Fase 0 (rama `feature/frontend-efectos-v1`, sin cambios en el sitio).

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
| — | (sin decisiones abiertas para la Fase 0) | |

### 7.3 Decididas (Enzo, 29-11-2026, 20:21)

| # | Decisión |
|---|---|
| D-01b | Vector de la B **aprobado**. |
| D-08 | La bitácora se **versiona en Git** y el trabajo sigue en la rama nueva **`feature/frontend-efectos-v1`**. |
| D-10 | Aclaración de alcance: REF-1 = la B rellena del hero con energía interna que se mueve sola, mezcla colores de marca y además reacciona al cursor. REF-3 = el contorno animado es el ícono de inicio arriba a la izquierda (header; footer según D-04). |
| D-06 | ¿Las tarjetas de la galería enlazan a algo? | Enlazar a `producciones/videos-con-ia.html` |
| D-07 | Móvil en REF-1: ¿B detrás del titular atenuada o sobre el titular más pequeña? | Detrás, atenuada (~35 %) |
| D-08 | ¿Se versiona esta bitácora en Git? | Sí, en la raíz, excluida de la imagen Docker (lista blanca) y agregada a la prueba 404 del CI |
| D-09 | Fichas de clientes con los que ya no trabajan (CC-09) | Decisión editorial del equipo |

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
