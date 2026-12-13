FROM nginx/nginx-unprivileged:stable-alpine AS prepare
USER root

COPY index.html producciones.html soluciones.html trabajos.html clientes.html nosotros.html contacto.html 404.html styles.css script.js frontend-v4.js bifrost-stage.js que-es-bifrost.css que-es-bifrost.js robots.txt sitemap.xml /srv/bifrost/
COPY producciones/videos-corporativos.html producciones/comerciales-y-campanas.html producciones/contenido-para-redes-sociales.html producciones/videos-con-ia.html producciones/postproduccion-vfx.html producciones/cobertura-de-eventos.html /srv/bifrost/producciones/
COPY soluciones/marcas-y-empresas.html soluciones/agencias-y-productoras.html soluciones/instituciones-publicas.html soluciones/restaurantes-bares-y-comercio.html /srv/bifrost/soluciones/
COPY assets/bifrost-logo.png assets/bifrost-footer.png /srv/bifrost/assets/
COPY assets/brand/bifrost-b.svg assets/brand/bifrost-b-sdf.png /srv/bifrost/assets/brand/
COPY assets/visualizers/posters/vz-adidas-third-kit.webp assets/visualizers/posters/vz-samsung-vision-ai.webp assets/visualizers/posters/vz-tnt-senal-del-hincha.webp assets/visualizers/posters/vz-salcobrand-euphoria.webp assets/visualizers/posters/vz-innmersive.webp assets/visualizers/posters/vz-fly-with-us.webp assets/visualizers/posters/vz-score-tnt.webp assets/visualizers/posters/vz-philipai.webp assets/visualizers/posters/vz-dai.webp assets/visualizers/posters/vz-lola-bar.webp assets/visualizers/posters/vz-cat-comerciales.webp assets/visualizers/posters/vz-cat-post-vfx.webp assets/visualizers/posters/vz-cat-corporativo.webp assets/visualizers/posters/vz-cat-redes.webp assets/visualizers/posters/vz-cat-gastronomia.webp /srv/bifrost/assets/visualizers/posters/
COPY assets/visualizers/stills/v4-fly-with-us-03.webp assets/visualizers/stills/v4-fly-with-us-06.webp assets/visualizers/stills/v4-innmersive-03.webp assets/visualizers/stills/v4-innmersive-06.webp /srv/bifrost/assets/visualizers/stills/
COPY assets/equipo/enzo.webp assets/equipo/javier.webp assets/equipo/simo.webp /srv/bifrost/assets/equipo/
COPY assets/fonts/SpaceGrotesk-Variable.woff2 assets/fonts/Inter-Regular.woff2 assets/fonts/Inter-SemiBold.woff2 assets/fonts/SpaceGrotesk-OFL.txt assets/fonts/Inter-OFL.txt /srv/bifrost/assets/fonts/
COPY assets/que-es-bifrost/qeb-01-portada-poster-1080.avif assets/que-es-bifrost/qeb-01-portada-poster-1080.webp assets/que-es-bifrost/qeb-02-que-hacemos-1080.avif assets/que-es-bifrost/qeb-02-que-hacemos-1080.webp assets/que-es-bifrost/qeb-05-como-trabajamos-1080.avif assets/que-es-bifrost/qeb-05-como-trabajamos-1080.webp /srv/bifrost/assets/que-es-bifrost/

RUN find /srv/bifrost -type f -name '*.html' -exec sed -i '/^[[:space:]]*<!-- review-local -->[[:space:]]*$/,/^[[:space:]]*<!-- \/review-local -->[[:space:]]*$/d' {} +

FROM nginx/nginx-unprivileged:stable-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=prepare /srv/bifrost/ /srv/bifrost/
EXPOSE 8080
