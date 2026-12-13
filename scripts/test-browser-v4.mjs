// Navegador local: V4 editorial autorizada. Sin red externa, correos reales ni cambios de infraestructura.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {serve} from './serve-v3.mjs';
import {publicFiles,publicPages,servicePages,mediaFiles,manifest,v4} from './public-files.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.BIFROST_PLAYWRIGHT_PATH??'../.local-v3/node_modules/playwright');
const output='.local-v3/v4-editorial-2026-12-12';mkdirSync(output+'/screenshots',{recursive:true});
const publicServer=await serve(),reviewServer=await serve({review:true});
const origin='http://127.0.0.1:'+publicServer.address().port,reviewOrigin='http://127.0.0.1:'+reviewServer.address().port;
const browser=await chromium.launch({executablePath:process.env.BIFROST_CHROME??'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const results={browser:browser.version(),widths:[],http:[],interactions:[],screenshots:[],errors:[]};
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
try {
  assert.equal(publicServer.address().address,'127.0.0.1');assert.equal(reviewServer.address().address,'127.0.0.1');
  const hero=html=>html.match(/<section class="hero"[\s\S]*?<\/section>/)?.[0].replace(/\s+/g,' ');
  assert.ok(hero(readFileSync('index.html','utf8')));
  assert.equal(hero(readFileSync('index.html','utf8')),hero(readFileSync(output+'/before/index.html','utf8')),'Hero de Inicio alterado');
  for(const path of publicFiles)assert.equal((await fetch(origin+'/'+path)).status,200,path);
  const forbidden=['.env','.git/config','crm/','.claude/','data/visualizers.json','data/frontend-v4.json','scripts/serve-v3.mjs','media-delivery-v3/SHA256SUMS.txt','INFORME_FRONTEND_V4.md',
    ...['adidas','samsung','hbo-max','salcobrand','score'].map(id=>'assets/clientes/videos/'+id+'.mp4'),
    ...['03-para-quien','04-con-quien-poster','06-quienes-somos','07-cierre'].flatMap(id=>['webp','avif'].map(ext=>'assets/que-es-bifrost/qeb-'+id+'-1080.'+ext)),
    'assets/clientes/videos/que-es-bifrost/qeb-04-con-quien-loop.mp4','assets/clientes/videos/visualizers/no-autorizado.mp4','assets/visualizers/revision/vz-score-tnt.webp','clientes/sfsg.html','no/existe/ruta'];
  for(const path of forbidden)assert.equal((await fetch(origin+'/'+path)).status,404,path);
  for(const path of mediaFiles) {
    const r=await fetch(origin+'/'+path,{headers:{Range:'bytes=0-31'}});
    assert.equal(r.status,206);assert.match(r.headers.get('content-range'),/^bytes 0-31\//);assert.equal((await r.arrayBuffer()).byteLength,32);
    assert.equal(r.headers.get('content-type'),path.endsWith('.mp4')?'video/mp4':'video/webm');assert.match(r.headers.get('x-robots-tag'),/noindex/);
    results.http.push({path,status:r.status,mime:r.headers.get('content-type')});
  }
  const reviewPages=['index.html','trabajos.html','nosotros.html',...servicePages,'soluciones/marcas-y-empresas.html'];
  for(const width of [320,390,768,1024,1366,1440]) {
    const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'}),page=await context.newPage();
    const errors=[],requests=[];
    page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>requests.push(r.url()));
    for(const [base,path]of [...publicPages.map(path=>[origin,path]),...reviewPages.map(path=>[reviewOrigin,path])]) {
      await page.goto(base+'/'+path,{waitUntil:'networkidle'});
      await page.evaluate(async()=>{for(let y=0;y<document.body.scrollHeight;y+=700){scrollTo(0,y);await new Promise(r=>setTimeout(r,10));}scrollTo(0,0);});
      await page.evaluate(()=>document.fonts.ready);
      const layout=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,
        broken:[...document.images].filter(i=>!i.closest('dialog:not([open])')&&i.complete&&i.naturalWidth===0).map(i=>i.src),
        noSrc:[...document.querySelectorAll('video')].every(v=>!v.querySelector('source')&&!v.getAttribute('src'))}));
      assert.ok(layout.scroll<=width+1,path+' desborda a '+width+': '+layout.scroll);assert.deepEqual(layout.broken,[],path);assert.ok(layout.noSrc,path+' descarga video con reduced-motion');
      assert.doesNotMatch(await page.locator('main').innerText(),/permiso de exhibición pendiente|El envío por formulario aún no está habilitado/);
      for(const link of await page.locator('.main-nav a[aria-current="page"]').all()) {
        assert.equal(await link.evaluate(el=>getComputedStyle(el).backgroundImage),'none');assert.equal(await link.evaluate(el=>getComputedStyle(el).borderTopColor),'rgb(255, 255, 255)');
      }
      if(servicePages.includes(path)) {
        const slug=path.split('/').pop().replace('.html','');
        assert.deepEqual(await page.locator('.service-related [data-project-id]').evaluateAll(nodes=>nodes.map(n=>n.dataset.projectId)),v4.serviceRelated[slug]);
        const main=await page.locator('.service-main').boundingBox(),related=await page.locator('.service-related').boundingBox();
        assert.ok(width>=1024?related.x>=main.x+main.width-1:related.y>=main.y+main.height-1,path+' orden de columnas');
        const boxes=await page.locator('.service-related .related-card').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return{top:r.top,bottom:r.bottom};}));
        for(let i=1;i<boxes.length;i++)assert.ok(boxes[i].top>=boxes[i-1].bottom,path+' previews apiladas');
        if(slug==='videos-con-ia'){assert.equal(await page.locator('.service-related .work-reservation').count(),1);assert.equal(await page.locator('.work-reservation video').count(),0);}
      }
      if(path==='contacto.html') {
        const data=await page.locator('.contact-aside').boundingBox(),form=await page.locator('.contact-form-panel').boundingBox();
        assert.ok(width>=1024?data.x+data.width<=form.x+1:form.y>=data.y+data.height-1,'Contacto: orden');
        assert.equal(await page.getByRole('heading',{name:'Canales de contacto'}).count(),0);assert.ok(await page.locator('.contact-whatsapp').isVisible());
      }
      if(path==='nosotros.html') {
        assert.equal(await page.locator('.qeb-slide').count(),7);assert.equal(await page.locator('.qeb-person').count(),3);
        assert.equal(await page.locator('.qeb-team-summary').count(),0);assert.equal(await page.locator('[data-capsule="NOS-05"]').count(),0);
        assert.equal(await page.locator('.qeb-person').last().locator('div > p').last().textContent(),'Profesional del rubro audiovisual: dirige la fotografía, graba y edita.');
        assert.equal(await page.locator('.qeb-slide > .qeb-companion [data-visualizer]').count(),7);
        assert.ok(await page.locator('.qeb-slide').evaluateAll(nodes=>nodes.every(node=>{
          const left=node.querySelector(':scope > .qeb-media').getBoundingClientRect(),right=node.querySelector(':scope > .qeb-companion').getBoundingClientRect();
          return innerWidth>900?right.x>=left.right-1:right.y>=left.bottom-1;
        })),'Orden de siete composiciones QEB');
        assert.ok(await page.locator('.qeb-equivalent').evaluateAll(nodes=>nodes.every(n=>!n.hidden&&!n.hasAttribute('aria-hidden')&&getComputedStyle(n).display!=='none')));
        assert.equal(await page.locator('h1:visible').count(),1);
        assert.ok(await page.evaluate(()=>[...document.fonts].every(font=>font.status==='loaded')),'Fuentes QEB locales');
      }
      if(path==='index.html') {
        assert.equal(await page.locator('.qeb-teaser-index a').count(),7);
        for(let i=1;i<=7;i++)assert.equal(await page.locator('.qeb-teaser-index a').nth(i-1).getAttribute('href'),'nosotros.html#qeb-0'+i);
        const steps=await page.locator('.timeline > li').evaluateAll(nodes=>nodes.map(n=>({x:n.getBoundingClientRect().x,y:n.getBoundingClientRect().y})));
        assert.equal(steps.length,5);if(width>=1024)assert.ok(steps.every(s=>Math.abs(s.y-steps[0].y)<1),'Línea de tiempo horizontal');
        assert.equal(await page.locator('.step-summary').count(),5);
      }
      if(path==='producciones.html')assert.equal(await page.locator('.service-preview [data-visualizer]').count(),5);
      if(path==='soluciones/marcas-y-empresas.html') {
        assert.deepEqual(await page.locator('.solution-features [data-project-id]').evaluateAll(nodes=>nodes.map(n=>n.dataset.projectId)),v4.solutionFeatures);
        assert.equal(await page.locator('.solution-stills img').count(),4);assert.ok(await page.locator('.solution-stills img').evaluateAll(images=>images.every(i=>i.naturalWidth===960&&i.naturalHeight===540)));
      }
      if(width>=1024) {
        for(const grid of await page.locator('.card-grid.grid-count-3').all())assert.equal(new Set(await grid.locator(':scope > li').evaluateAll(nodes=>nodes.map(n=>Math.round(n.getBoundingClientRect().y)))).size,1,'Tres tarjetas en una fila');
        for(const grid of await page.locator('.card-grid.grid-count-4').all())assert.equal(new Set(await grid.locator(':scope > li').evaluateAll(nodes=>nodes.map(n=>Math.round(n.getBoundingClientRect().y)))).size,2,'Cuatro tarjetas en 2×2');
      }
      const shot=output+'/screenshots/'+(base===reviewOrigin?'review-':'public-')+path.replaceAll('/','-').replace('.html','')+'-'+width+'.png';
      await page.screenshot({path:shot,fullPage:true});results.screenshots.push(shot);
    }
    assert.deepEqual(errors,[],width+' errores');assert.ok(!requests.some(url=>/\.(mp4|webm)(?:\?|$)/.test(url)),'Reduced-motion no debe descargar videos');
    assert.ok(requests.every(url=>url.startsWith(origin+'/')||url.startsWith(reviewOrigin+'/')),'Solicitud de red externa');
    results.widths.push({width,pages:18,localReviewPages:10,errors:0,overflow:false});await context.close();
    console.log(`Chrome ${width}px: 18 públicas + 10 revisiones; columnas, grillas, timeline, QEB y medios OK.`);
  }
  const context=await browser.newContext({viewport:{width:1366,height:900}}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/trabajos.html');assert.equal(await page.locator('[data-work-grid] .work-card').count(),11);
  await page.locator('[data-category="ia"]').focus();await page.keyboard.press('Enter');assert.equal(await page.locator('[data-work-grid] .work-card:visible').count(),3);
  assert.match(page.url(),/categoria=ia/);assert.equal(await page.locator('.work-reservation video').count(),0);
  await page.locator('[data-category="redes"]').click();await page.goBack();assert.match(page.url(),/categoria=ia/);await page.goForward();assert.match(page.url(),/categoria=redes/);
  await page.locator('[data-category="todos"]').click();
  const trigger=page.locator('[data-work-grid] a[href$="#adidas"]');await trigger.click();
  const dialog=page.locator('#adidas');await dialog.waitFor({state:'visible'});assert.ok(await dialog.locator('[data-dialog-close]').evaluate(n=>n===document.activeElement));
  for(let i=0;i<8;i++){await page.keyboard.press('Tab');assert.ok(await dialog.evaluate(n=>n.contains(document.activeElement)),'Foco sale del diálogo');}
  await page.waitForFunction(()=>{const v=document.querySelector('#adidas video');return v.videoWidth===1280&&!v.paused;});
  await page.screenshot({path:output+'/screenshots/dialog-adidas-1366.png'});results.screenshots.push(output+'/screenshots/dialog-adidas-1366.png');
  await page.keyboard.press('Escape');await pause(250);assert.ok(!await dialog.isVisible());assert.ok(await dialog.locator('video').evaluate(v=>v.paused));assert.ok(await trigger.evaluate(n=>n===document.activeElement));
  await page.goto(origin+'/clientes.html?categoria=ia#caja-los-andes');assert.ok(await page.locator('#caja-los-andes').isVisible());assert.equal(await page.locator('#caja-los-andes video').count(),0);
  await page.locator('#caja-los-andes [data-dialog-close]').click();await pause(100);assert.match(page.url(),/clientes.html\?categoria=ia$/);
  results.interactions.push('Filtro IA (dos intervenciones y reserva), historial, alias y fichas: nombre/foco/Tab/Escape/cierre/pausa/restauración OK.');
  await page.goto(origin+'/index.html');const titles=await page.locator('#clientSlider h3').allTextContents();assert.equal(titles.length,6);
  await page.locator('#clientSlider').scrollIntoViewIfNeeded();const preview=page.locator('#clientSlider [data-visualizer]').first();await pause(700);
  await preview.locator('video').evaluate(v=>v.play());assert.ok(await preview.locator('video').evaluate(v=>v.muted&&v.loop&&v.playsInline));
  await preview.locator('button').click();assert.ok(await preview.locator('video').evaluate(v=>v.paused));await preview.locator('button').click();
  await page.evaluate(()=>scrollTo(0,0));await pause(300);assert.ok(await preview.locator('video').evaluate(v=>v.paused));
  await page.locator('.brand-ribbon').scrollIntoViewIfNeeded();await pause(200);
  assert.equal(await page.locator('.ribbon-track').evaluate(n=>getComputedStyle(n).animationPlayState),'running');
  await page.locator('[data-motion-toggle]').click();assert.equal(await page.locator('.ribbon-track').evaluate(n=>getComputedStyle(n).animationPlayState),'paused');
  await page.locator('[data-motion-toggle]').click();await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('.ribbon-track').evaluate(n=>getComputedStyle(n).animationName),'none');
  results.interactions.push('Carrusel conservado, autoplay/pausa/fuera de pantalla; cinta con pausa y reduced-motion dinámico OK.');
  await page.goto(origin+'/producciones.html');await page.emulateMedia({reducedMotion:'no-preference'});await pause(200);
  assert.equal(await page.locator('.nebula-scene').evaluate(n=>getComputedStyle(n,'::before').animationPlayState),'running');
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
  assert.equal(await page.locator('.nebula-scene').evaluate(n=>getComputedStyle(n,'::before').animationPlayState),'paused');
  results.interactions.push('Pausa de nebulosas por visibilitychange: simulación de document.hidden explícita OK.');
  await page.goto(origin+'/contacto.html');assert.ok(await page.locator('[type="submit"]').isDisabled());
  const posts=[];page.on('request',r=>{if(r.method()==='POST')posts.push(r.url());});
  await page.locator('#contact-email').fill('invalido');await page.locator('#contact-name').focus();assert.equal(await page.locator('#contact-email').getAttribute('aria-invalid'),'true');
  await page.locator('#contact-email').fill('revision@example.invalid');await page.locator('#contact-name').fill('Revisión local');await page.keyboard.press('Enter');
  await page.locator('[data-contact-form]').evaluate(form=>form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));assert.deepEqual(posts,[]);
  assert.match(await page.locator('[data-contact-status]').textContent(),/pendiente de conexión/);assert.equal(await page.locator('select option[value]:not([value=""])').count(),6);
  results.interactions.push('Formulario sin receptor: validación/ARIA, seis servicios, envío deshabilitado y cero POST/éxito ficticio OK.');
  const failure=await browser.newContext({viewport:{width:390,height:900}}),failurePage=await failure.newPage();
  await failurePage.route(/\.(mp4|webm)$/,route=>route.abort('failed'));await failurePage.goto(origin+'/trabajos.html');
  const failedPreview=failurePage.locator('[data-work-grid] [data-visualizer]').first();await failedPreview.scrollIntoViewIfNeeded();await pause(500);
  assert.ok(await failedPreview.locator('button').isHidden());assert.ok(await failedPreview.locator('img').evaluate(img=>img.naturalWidth>0));await failure.close();
  results.interactions.push('Fallo real de red simulado: poster visible y control oculto OK.');assert.deepEqual(errors,[]);await context.close();
  console.log(results.interactions.join('\n'));
}catch(error){results.errors.push(error.stack);process.exitCode=1;console.error(error);}
finally{writeFileSync(output+'/browser-results.json',JSON.stringify(results,null,2)+'\n');await browser.close();await new Promise(r=>publicServer.close(r));await new Promise(r=>reviewServer.close(r));}
