/* Integración de la entrega QEB v3: fuentes diferidas, poster y pausa manual. */
(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  for (const media of document.querySelectorAll('[data-qeb-preview]')) {
    const video = media.querySelector('video');
    const toggle = media.querySelector('[data-qeb-toggle]');
    let visible=false, loaded=false, paused=false, failed=false;
    const canPlay = () => visible && !document.hidden && !reduced.matches && !paused && !failed;
    function sync() {
      toggle.hidden = reduced.matches || failed || !('IntersectionObserver' in window);
      toggle.textContent = paused ? 'Reproducir portada animada' : 'Pausar portada animada';
      toggle.setAttribute('aria-pressed',String(paused));
      if (!canPlay()) {
        video.pause();
        media.classList.add('is-static');
        return;
      }
      if (!loaded) {
        const sources=media.querySelector('template').content.cloneNode(true);
        sources.lastElementChild.addEventListener('error',fallback);
        video.append(sources);
        video.muted=true;
        video.load();
        loaded=true;
      }
      video.play().catch(error=>{
        if(error.name==='AbortError') return;
        paused=true;
        sync();
      });
    }
    function fallback() { failed=true; sync(); }
    video.addEventListener('error',fallback);
    video.addEventListener('playing',()=>{
      if(canPlay()) media.classList.remove('is-static');
      else sync();
    });
    toggle.addEventListener('click',()=>{paused=!paused;sync();});
    reduced.addEventListener('change',sync);
    document.addEventListener('visibilitychange',sync);
    if ('IntersectionObserver' in window) new IntersectionObserver(entries=>{
      visible=entries[0].isIntersecting && entries[0].intersectionRatio>=.25;
      sync();
    },{threshold:.25}).observe(media);
    sync();
  }
})();
