# Bifröst

Entrega V4 preparada el 13 de diciembre de 2026 para staging. Consulta [la documentación de publicación](PUBLICACION_FRONTEND_V4.md) para reproducir el artefacto, montar los medios y verificar el despliegue. El artefacto mantiene `noindex`. Los informes editoriales y evidencias de navegador se conservan localmente.

Bifröst es el sitio web de una productora audiovisual que trabaja también con inteligencia artificial y marketing. Este repositorio contiene la versión 6 de la landing: un sitio estático, oscuro y sobrio, donde el protagonista es el material de los clientes y no la interfaz.

La web busca transmitir cuidado y oficio. Fondo negro, tipografía grande, pocos elementos en pantalla y un movimiento que acompaña sin llamar la atención. La identidad gráfica (el logo, el degradado de colores y el footer ilustrado) es lo único que aporta color.

## El sitio

La arquitectura contiene 30 páginas HTML conectadas mediante enlaces normales. El artefacto Docker incluye 18, contando el alias de Clientes y la página 404. Las 12 fichas históricas de clientes permanecen fuera del artefacto y llevan `noindex, nofollow`.

| Página | Archivo | Contenido actual |
| --- | --- | --- |
| Inicio | `index.html` | Hero, carrusel, servicios y metodología |
| Producción audiovisual + IA | `producciones.html` y `producciones/*.html` | Hub y seis servicios con preguntas frecuentes |
| Soluciones | `soluciones.html` y `soluciones/*.html` | Hub y cuatro tipos de cliente |
| Trabajos | `trabajos.html`; alias `clientes.html` | Grilla y fichas con los 15 Visualizers autorizados; Caja Los Andes conserva una reserva |
| Nosotros | `nosotros.html` | Siete partes QEB, fotos y biografías, estudio y datos corporativos |
| Contacto | `contacto.html` | Correo, WhatsApp, oficina y formulario con envío deshabilitado hasta verificar receptor |

El logo enlaza a Inicio. Producción y Soluciones ofrecen submenús en escritorio y llevan a sus hubs en móvil. La sección activa se indica con `aria-current="page"`, y las páginas internas incluyen una ruta de navegación.

## Diseño e interacción

La interfaz es oscura y mantiene una jerarquía simple: un título grande por página, navegación en forma de píldoras y, en Inicio, una fila de tarjetas con pósteres y logos. Los colores, el logo y la composición son de Bifröst. El sistema de movimiento toma como referencia el comportamiento de las interfaces de escritorio modernas (cambios pequeños, respuesta inmediata, curvas suaves), pero sin cambiar la identidad del sitio.

El movimiento se usa con moderación a propósito. Un enlace responde al pasar el cursor, un botón se hunde un poco al pulsarlo, una card sube apenas de escala y el logo de la cabecera recibe un breve resplandor en la primera visita de la sesión.

### La B de energía (Inicio)

El hero de Inicio muestra la B de Bifröst rellena de energía en movimiento: un shader WebGL propio (`bifrost-stage.js`, sin librerías) mezcla los colores de marca con ruido animado y se desplaza hacia el cursor. La forma de la B viene de `assets/brand/bifrost-b-sdf.png`, un campo de distancia generado desde el vector `assets/brand/bifrost-b.svg`.

Se dibuja en un único `<canvas class="b-stage">` fijo detrás del contenido:

1. En el hero, la B reacciona al cursor.
2. Al bajar, queda fija en su lugar de la pantalla, se atenúa y se difumina, y el contenido pasa por encima.
3. Al llegar al footer, viaja hasta quedar centrada detrás del logo final (`assets/bifrost-footer.png`), más nítida.

Arranca después de `load`, así que el H1 sigue siendo el LCP. Se pausa fuera de pantalla o con la pestaña oculta, usa menor resolución y 30 fps en táctiles, y no se activa sin WebGL de alta precisión, sin JavaScript o con `prefers-reduced-motion`. En esos casos se ve la B estática del hero, recortada con máscara CSS.

### Liquid glass

Las cápsulas del sitio (servicios, "Por qué Bifröst", "Cómo trabajamos", fichas, equipo, contacto y franja de CTA) usan un vidrio translúcido sutil: fondo semitransparente, `backdrop-filter` (18 px, 12 px en móvil), borde con luz superior y un reflejo que sigue al cursor (`--gx/--gy` desde `script.js`). Sin soporte de `backdrop-filter` o con `prefers-reduced-transparency`, vuelven a la superficie sólida.

## Tipografía

El sitio usa fuentes del sistema, definidas en la variable `--font-ui` de `styles.css`:

```css
-apple-system,
BlinkMacSystemFont,
"SF Pro Display",
"SF Pro Text",
"Segoe UI",
Helvetica,
Arial,
sans-serif
```

El repositorio no incluye ningún archivo de fuente. SF Pro solo se usa si ya está instalada en el equipo de quien visita la página; en macOS e iOS el navegador usa la fuente del sistema, y en Windows normalmente se resuelve a Segoe UI. Por eso los títulos pueden verse algo más anchos o más estrechos según el sistema, y conviene revisar los títulos largos (en especial "Producciones audiovisuales + IA") en ambos.

La jerarquía se resuelve con peso e interletrado más que con tamaños. Los títulos de página y de sección usan peso 600 con interletrado negativo (entre -0.035em y -0.055em, más apretado cuanto más grande el texto), la navegación va en 500 y el resto del texto en 400.

## Motion

Los tiempos y las curvas viven en un pequeño conjunto de variables al inicio de `styles.css`.

| Variable | Valor | Uso |
| --- | --- | --- |
| `--motion-fast` | 160 ms | Pulsación de botones |
| `--motion-normal` | 260 ms | Hover de enlaces, botones y cards |
| `--motion-slow` | 420 ms | Resplandor del logo y relleno de degradado en la navegación |
| `--ease-apple` | `cubic-bezier(0.22, 1, 0.36, 1)` | Curva general de las animaciones |

**Tarjetas, botones y navegación.** Cada póster lleva el nombre de la marca en blanco y una línea gris ("Cliente: …") abajo a la izquierda, al estilo de una sinopsis, con el logo pequeño abajo a la derecha. Al pasar el cursor, el póster se amplía a escala 1.03 dentro de la tarjeta y la capa de contraste se oscurece. Los botones y las píldoras de la navegación tienen estado `:active`. Los enlaces de la navegación suben 2 px en hover y rellenan el fondo con el degradado de la marca desde abajo.

## Carga inicial

El contenido se muestra desde el inicio y los enlaces usan la navegación nativa del navegador. El script compartido se carga con `defer`.

En la primera visita de una sesión, el logo de la cabecera recibe un resplandor de 420 ms. El efecto es decorativo. `sessionStorage` solo guarda si ya se mostró. Cuando el almacenamiento está bloqueado, JavaScript no está disponible o el usuario prefiere reducir el movimiento, el logo se presenta en su estado normal.

## Carrusel

La galería de clientes del inicio no usa ninguna librería. Es un contenedor con `overflow-x: auto` y `scroll-snap`, al que `script.js` añade lo siguiente:

- Avance automático cada tres segundos mientras el carrusel está visible y la pestaña activa, con botón para pausar y reanudar.
- Pausas temporales durante el hover, el foco, el arrastre y el desplazamiento táctil. Salir del área visible o cambiar de pestaña también detiene el avance.
- Arrastre con el mouse mediante pointer events. Con el tacto se usa el desplazamiento nativo del navegador.
- Flechas izquierda y derecha del teclado cuando el contenedor o una tarjeta tiene el foco.

Cada tarjeta enlaza a una ficha en `trabajos.html`. Los Visualizers usan fuentes diferidas en template, `preload="none"`, IntersectionObserver, pausa y poster. Con movimiento reducido no se adjuntan fuentes. Los videos optimizados están en `media-delivery-v3/`, excluidos de Git, separados en aptos y bloqueados. No se alojan videos completos. La [documentación de publicación](PUBLICACION_FRONTEND_V4.md) describe el volumen persistente y sus rutas.

## Accesibilidad

Cuando el sistema operativo pide reducir el movimiento (`prefers-reduced-motion: reduce`):

- El logo se muestra sin el resplandor de entrada.
- Se desactiva el efecto de escala en cards y los desplazamientos en hover.
- El carrusel no avanza solo.
- La B de energía no se anima: se ve estática en el hero.

El carrusel permite pausar con un botón y también se detiene con hover, foco, toque o arrastre.

El primer Tab ofrece un salto al contenido principal. Los enlaces, los botones y el carrusel tienen un indicador de foco. Si JavaScript no está disponible, el carrusel conserva el desplazamiento nativo. Los efectos hover están dentro de `@media (hover: hover)`, así que en pantallas táctiles no se quedan pegados tras tocar.

## Tecnologías

HTML5, CSS3 y JavaScript sin dependencias ni paso de build.

## Estructura del proyecto

```text
bifrost-landing-v6/
├── assets/
│   ├── bifrost-logo.png
│   ├── bifrost-footer.png
│   ├── brand/             Vector de la B y su campo de distancia
│   └── clientes/          Pósteres, logos y videos (los MP4 fuera de Git)
├── index.html
├── producciones.html
├── soluciones.html
├── nosotros.html
├── clientes.html
├── contacto.html
├── producciones/          Seis páginas de servicio
├── soluciones/            Cuatro soluciones
├── clientes/              Doce fichas de revisión local
├── robots.txt
├── styles.css             Estilos de todo el sitio
├── script.js              Resplandor del logo, carrusel, textos de pósteres y reflejo del vidrio
├── bifrost-stage.js       B de energía (WebGL) de Inicio
├── BITACORA_TECNICA_BIFROST.md  Bitácora compartida entre agentes (Codex, Claude Code)
├── README.md
└── .gitignore
```

## Ejecutar el proyecto

No hace falta instalar nada ni compilar.

```bash
git clone https://github.com/bsepulvedam/bifrost-landing-v6.git
cd bifrost-landing-v6
```

Para abrir la propuesta en loopback, sin servir documentos internos del repositorio:

```powershell
node scripts/serve-v3.mjs --review
```

Abrir `http://127.0.0.1:8088`. Omitir `--review` para ver el artefacto público depurado. Las comprobaciones para publicar se describen en [PUBLICACION_FRONTEND_V4.md](PUBLICACION_FRONTEND_V4.md).

## Cómo trabajar con el proyecto

El contenido y la estructura están en los HTML. Localiza cada cápsula con `data-capsule` y cada elemento repetido con `data-item`. El encabezado y el footer se repiten en las 30 páginas. El validador revisa el orden y las rutas de la navegación. Los estilos se comparten en `styles.css` y las interacciones en `script.js`.

Antes de tocar una animación, conviene reutilizar las variables de motion en lugar de escribir tiempos nuevos. Si un hover necesita una duración, que use `--motion-normal` y `--ease-apple`, no algo como `transition: 327ms ease`. Con el tiempo, valores sueltos hacen que cada componente se mueva distinto, y justo eso es lo que el sistema evita.

Las cards del carrusel no deben animarse con `animation ... forwards` porque dejaría el `transform` fijado y anularía el hover.

## Responsive

El diseño usa `clamp()` para tamaños y márgenes, y dos puntos de corte en 720 px y 470 px. Hasta 720 px se compactan el encabezado y la navegación, y las tarjetas usan el 80 % del ancho de la ventana con un máximo de 420 px. Hasta 470 px el encabezado se apila y la navegación se reparte en dos filas.

La guía de [despliegue](DEPLOY_BIFROST.md) documenta Coolify, el contenedor y la CI. El [inventario multimedia](INVENTARIO_MEDIA_BIFROST.md) registra los archivos y decisiones editoriales pendientes.

## Antecedente del 30 de noviembre y estado V4

**30-11-2026.** La rama `feature/frontend-efectos-v1` suma la B de energía, el liquid glass, los textos sobre pósteres, los pósteres nuevos de Adidas, HBO Max y Salcobrand, y el carrusel sin botón de pausa. El detalle de cada cambio, las decisiones y las validaciones está en la [bitácora técnica](BITACORA_TECNICA_BIFROST.md), sección 10. Cualquier agente que trabaje en el repositorio debe leerla y agregar su entrada al terminar.

La versión actual mantiene la estructura original de Bifröst y concentra los últimos cambios en la experiencia de interacción. La tipografía, las transiciones y las microinteracciones comparten ahora un mismo lenguaje de movimiento, sin cambiar la composición general del sitio.

Los 15 Visualizers tienen métricas y permisos V4 en `data/visualizers.json`. La [documentación de publicación V4](PUBLICACION_FRONTEND_V4.md) describe el estado actual; el texto del 30 de noviembre y el informe V1 quedan como antecedentes históricos.

El proyecto sigue siendo deliberadamente pequeño: HTML, CSS y JavaScript nativo. Si su complejidad crece, se podrá reevaluar esa decisión, pero hoy no hay una necesidad técnica de introducir un framework.
