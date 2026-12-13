/* V4: fichas accesibles e interacción decorativa, sin dependencias ni listeners de scroll. */
(() => {
  'use strict';
  const dialogs=new Map([...document.querySelectorAll('[data-work-dialog]')].map(dialog=>[dialog.id,dialog]));
  let current=null,opener=null;
  const pauseVideos=dialog=>dialog?.querySelectorAll('video').forEach(video=>video.pause());
  const hashId=()=>{try{return decodeURIComponent(location.hash.slice(1));}catch{return '';}};
  function syncDialog() {
    const target=dialogs.get(hashId());
    if(current && current!==target) {const previous=current;current=null;pauseVideos(previous);previous.close();}
    if(target && !target.open) {
      opener??=document.querySelector('[data-work-grid] a[href$="#'+target.id+'"]');
      current=target;target.showModal();target.querySelector('[data-dialog-close]').focus();
    }
    document.documentElement.classList.toggle('has-work-dialog',Boolean(target));
    document.dispatchEvent(new Event('bifrost:dialog-change'));
  }
  function closeDialog(dialog) {
    pauseVideos(dialog);dialog.close();current=null;document.documentElement.classList.remove('has-work-dialog');
    if(dialogs.has(hashId())) {
      if(history.state?.bifrostWork===dialog.id) history.back();
      else history.replaceState(null,'',location.pathname+location.search);
    }
    if(opener?.isConnected && !opener.closest('[hidden]'))opener.focus();
    opener=null;
    document.dispatchEvent(new Event('bifrost:dialog-change'));
  }
  for(const dialog of dialogs.values()) {
    dialog.querySelector('[data-dialog-close]').addEventListener('click',()=>closeDialog(dialog));
    dialog.addEventListener('cancel',event=>{event.preventDefault();closeDialog(dialog);});
    dialog.addEventListener('close',()=>pauseVideos(dialog));
    dialog.addEventListener('keydown',event=>{
      if(event.key!=='Tab')return;
      const stops=[...dialog.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter(node=>node.getClientRects().length && getComputedStyle(node).visibility!=='hidden');
      const first=stops[0],last=stops.at(-1);
      if(!event.shiftKey && document.activeElement===last){event.preventDefault();first?.focus();}
      if(event.shiftKey && document.activeElement===first){event.preventDefault();last?.focus();}
    });
    dialog.addEventListener('click',event=>{
      if(event.target!==dialog)return;const rect=dialog.getBoundingClientRect();
      if(event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom)closeDialog(dialog);
    });
  }
  document.addEventListener('click',event=>{
    if(event.defaultPrevented || event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.target.closest('button'))return;
    const direct=event.target.closest('a[href]');
    const link=direct??event.target.closest('.work-card')?.querySelector('h3 a');if(!link)return;
    const url=new URL(link.href,location.href);
    const alias=path=>/\/(trabajos|clientes)\.html$/.test(path);
    if(url.origin!==location.origin)return;
    const id=decodeURIComponent(url.hash.slice(1));
    if(dialogs.has(id) && (url.pathname===location.pathname || alias(url.pathname)&&alias(location.pathname))) {
      event.preventDefault();opener=direct??link;
      const next=new URL(location.href);next.hash=url.hash;
      history.pushState({bifrostWork:id},'',next);syncDialog();
    }else if(!direct && event.target.closest('.work-card'))location.assign(url.href);
  });
  window.addEventListener('hashchange',syncDialog);window.addEventListener('popstate',syncDialog);syncDialog();

  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=false;
  const toolbar=document.createElement('div');toolbar.className='motion-toolbar';
  const toggle=document.createElement('button');toggle.type='button';toggle.className='button motion-toggle';toggle.dataset.motionToggle='';
  toolbar.append(toggle);document.querySelector('main')?.before(toolbar);
  const regions=new Map();
  for(const node of document.querySelectorAll('.nebula-scene,.brand-ribbon,.site-footer'))regions.set(node,false);
  for(const section of document.querySelectorAll('main > .section')) {section.classList.add('bridge-section');regions.set(section,false);}
  for(const step of document.querySelectorAll('.timeline > li'))regions.set(step,false);
  function syncMotion() {
    toggle.textContent=paused?'Reanudar fondo y cinta':'Pausar fondo y cinta';toggle.setAttribute('aria-pressed',String(paused));toolbar.hidden=reduced.matches;
    for(const [node,visible]of regions) {
      node.classList.toggle('motion-active',visible&&!paused&&!reduced.matches&&!document.hidden);
      if(visible){node.classList.add('bridge-reached');if(node.matches('.timeline > li'))node.classList.add('is-reached');}
    }
  }
  if('IntersectionObserver'in window) {
    const observer=new IntersectionObserver(entries=>{for(const entry of entries)regions.set(entry.target,entry.isIntersecting);syncMotion();},{threshold:0});
    for(const node of regions.keys())observer.observe(node);
  }
  toggle.addEventListener('click',()=>{paused=!paused;syncMotion();});
  reduced.addEventListener('change',syncMotion);document.addEventListener('visibilitychange',syncMotion);syncMotion();
})();
