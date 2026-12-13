# Entrega del frontend V4 para staging

Preparación: 13 de diciembre de 2026. Esta entrega no acredita un despliegue.

El frontend incluye los 15 Visualizers autorizados, sus posters, cuatro stills,
fuentes locales y las páginas V4. Caja Los Andes conserva una reserva sin video
final. Contacto mantiene correo y WhatsApp; el formulario no simula envíos.

## Reproducir el artefacto

Con Node.js disponible, sin instalar dependencias de ejecución:

```sh
node scripts/render-trabajos.mjs --check
node scripts/build-public-config.mjs --check
node scripts/validate-frontend.mjs
node --check script.js
node --check frontend-v4.js
node --check bifrost-stage.js
node --check que-es-bifrost.js
docker build -t bifrost-v4 .
```

La CI ejecuta esas comprobaciones y valida Nginx, usuario sin privilegios,
inventario público, cabeceras, rutas excluidas y Range/206 con medios sintéticos
en un montaje de solo lectura. No publica imágenes ni llama a un despliegue.
Los informes de navegador y de integridad con los originales se conservan como
evidencia local; sus utilidades requieren las herramientas y fuentes locales.

El Dockerfile incluye exclusivamente los archivos enumerados por
`scripts/public-files.mjs`; retira los bloques de revisión local del HTML.
Los documentos técnicos, JSON, scripts, originales y videos quedan fuera de la
imagen pública. Para revisar el artefacto local: `node scripts/serve-v3.mjs`.

## Medios externos

`data/visualizers.json` registra las rutas, tamaños y SHA-256 de los derivados.
Son 24 archivos: 22 de Visualizers y dos de la portada de Qué es Bifröst,
27 662 375 bytes en total. No se recodifican. El destino dentro del contenedor es
`/srv/bifrost/assets/clientes/videos`, en modo de solo lectura. La configuración
Nginx permite únicamente esas rutas exactas y deniega los videos legacy.

El lote preparado localmente contiene `videos/`, `SHA256SUMS.txt` e inventario.
No pertenece a Git ni a la imagen. El origen real del montaje en el servidor
debe consultarse en la aplicación existente; no se deduce de ejemplos históricos.

## Operación en la aplicación existente de staging

Antes de desplegar, comprobar repositorio, rama, Auto Deploy y que la aplicación
corresponde exclusivamente a `https://staging.bifrost.digital/`. Registrar el SHA
o digest anterior, origen y destino del montaje y conservar la imagen y medios
anteriores para rollback. Usar el SHA exacto que haya pasado CI.

Recibir el lote en una carpeta privada, comprobar cada SHA-256 y compararlo con
los medios existentes. Promover únicamente los derivados necesarios al origen
comprobado del montaje, preservando las versiones anteriores. No sincronizar con
borrado ni cambiar permisos globales. No retirar Basic Auth ni noindex.

Después del despliegue, comprobar 401 sin autenticación y, mediante acceso
autenticado, páginas y recursos con 200, MIME y Range/206 de medios, rutas
excluidas con 404, noindex y navegación móvil. Ante una regresión crítica,
restaurar la imagen anterior y, si corresponde, sus derivados conservados.

La rama `delivery/staging-v4-*` sirve para entregar y validar el código sin
actualizar las ramas preexistentes. Para enlazarla con staging se necesita la
configuración efectiva y acceso a esa aplicación. No se debe integrar a una rama
de producción para completar esta entrega.
