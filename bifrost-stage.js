/* INI-01 → INI-02 → INI-03 — "B portal".
   Un solo canvas WebGL fijo, detrás del contenido. Según el scroll:
   1) dibuja la B con energía en el hero (sigue al cursor);
   2) al bajar, la B queda fija detrás del contenido, se atenúa y se difumina;
   3) en el footer viaja hasta quedar centrada detrás del logo final (assets/bifrost-footer.png).
   (El paso a marco de v2–v2.2 se retiró por decisión D-15; el shader conserva u_hollow/u_morph en 0.)
   La forma de la B viene de un campo de distancia (assets/brand/bifrost-b-sdf.png).
   Sin WebGL, con error o con movimiento reducido: no se activa y quedan los respaldos CSS. */
(() => {
  "use strict";

  const canvas = document.querySelector(".b-stage");
  const heroB = document.querySelector(".hero-b");
  if (!canvas || !heroB) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const coarse = window.matchMedia("(pointer: coarse)");
  if (reducedMotion.matches) return;

  /* Geometría del campo de distancia (debe coincidir con el PNG). */
  const SDF = { w: 298, h: 262, pad: 21, bw: 256, bh: 220.2, range: 24 };

  const VERT = `
attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`;

  const FRAG = `
precision highp float;
uniform sampler2D u_sdf;
uniform vec2 u_res;      /* px del canvas */
uniform float u_scale;   /* px del canvas por px CSS */
uniform float u_time;
uniform float u_scroll;
uniform vec4 u_bRect;    /* x, y, w, h en px CSS (pantalla) */
uniform vec4 u_fRect;    /* rectángulo del marco */
uniform float u_hollow;  /* 0 = B rellena, 1 = contorno de la B */
uniform float u_morph;   /* 0 = contorno de la B, 1 = marco */
uniform float u_dim;
uniform float u_fillDim; /* atenúa la B rellena mientras viaja detrás del texto */
uniform float u_blur;    /* 0 = nítido, 1 = marco final difuminado de fondo */
uniform float u_ring;    /* grosor del marco en px CSS */
uniform float u_radius;
uniform float u_fade;
uniform vec2 u_ptr;
uniform float u_ptrAmt;
uniform vec4 u_sdfGeo;   /* pad/w, pad/h, bw/w, bh/h */
uniform float u_sdfRange;
uniform float u_sdfBw;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0; float a = 0.5;
  mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = r * p * 2.02 + 3.1; a *= 0.5; }
  return v;
}
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdB(vec2 p) {
  /* Escala uniforme: la B conserva su proporción dentro del rectángulo. */
  float k = min(u_bRect.z / 430.0, u_bRect.w / 369.9);
  vec2 size = vec2(430.0, 369.9) * k;
  vec2 c = u_bRect.xy + u_bRect.zw * 0.5;
  vec2 local = (p - (c - size * 0.5)) / size;
  vec2 uv = u_sdfGeo.xy + local * u_sdfGeo.zw;
  float pxPerTex = size.x / u_sdfBw;
  float d = (texture2D(u_sdf, clamp(uv, 0.0, 1.0)).r - 0.5) * 2.0 * u_sdfRange * pxPerTex;
  /* Fuera de la textura: distancia aproximada a la caja. */
  float box = sdRoundBox(p - c, size * 0.5, 0.0);
  return max(d, box);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y) / u_scale;

  float w = u_ring * 0.5;
  float dB = sdB(p);
  float dBOutline = abs(dB) - w;
  vec2 fc = u_fRect.xy + u_fRect.zw * 0.5;
  float dF = abs(sdRoundBox(p - fc, u_fRect.zw * 0.5, u_radius)) - w;
  /* 1) la B se vacía desde adentro hasta quedar en contorno; 2) el contorno se vuelve marco. */
  float d = mix(mix(dB, dBOutline, u_hollow), dF, u_morph);
  float lineness = max(u_hollow, u_morph);

  float glowW = mix(30.0, 70.0, lineness) + u_blur * 90.0;
  if (d > glowW || u_fade <= 0.0) { gl_FragColor = vec4(0.0); return; }

  /* Energía: coordenadas de pantalla + desplazamiento por scroll. */
  vec2 q0 = p / 260.0 + vec2(0.0, mod(u_scroll / 1400.0, 64.0));
  vec2 toPtr = u_ptr / 260.0 + vec2(0.0, mod(u_scroll / 1400.0, 64.0)) - q0;
  float infl = u_ptrAmt * exp(-dot(toPtr, toPtr) * 2.2);
  q0 += toPtr * infl * 0.5;
  float t = u_time * (1.0 + u_morph * 0.8);
  vec2 q = vec2(fbm(q0 + vec2(0.0, t * 0.12)), fbm(q0 + vec2(5.2, 1.3) - t * 0.10));
  vec2 r = vec2(fbm(q0 + 3.6 * q + vec2(1.7, 9.2) + t * 0.16),
                fbm(q0 + 3.6 * q + vec2(8.3, 2.8) - t * 0.13));
  float f = fbm(q0 + 3.2 * r);

  vec3 cyan   = vec3(0.400, 0.875, 1.000);
  vec3 mint   = vec3(0.773, 0.949, 0.855);
  vec3 rose   = vec3(1.000, 0.816, 0.851);
  vec3 violet = vec3(0.608, 0.427, 1.000);
  vec3 col = mix(cyan, violet, smoothstep(0.25, 0.85, length(q)));
  col = mix(col, rose, smoothstep(0.45, 0.95, r.x));
  col = mix(col, mint, smoothstep(0.6, 1.0, f * f * 1.7) * 0.75);

  float energy = pow(smoothstep(0.18, 0.92, f), 1.6) * 1.15 + 0.06;
  energy += infl * 0.35;
  energy *= mix(u_fillDim, 1.0, lineness);
  energy *= 1.0 + u_morph * 0.6;         /* el marco brilla algo más */
  energy = max(energy, 0.5 * lineness);  /* sin tramos negros que parezcan cortes */
  energy = min(energy, 1.25);
  vec3 base = vec3(0.034, 0.028, 0.068);
  vec3 fill = min(base + col * energy * 0.95, vec3(0.92));

  float aa = 1.0 / u_scale + u_blur * 26.0;
  float inside = 1.0 - smoothstep(-aa, aa, d);
  float glow = exp(-max(d, 0.0) / (mix(10.0, 22.0, lineness) + u_blur * 40.0)) * mix(0.18, 0.55, lineness);
  glow *= 1.0 - smoothstep(glowW * 0.55, glowW, d); /* sin borde visible donde termina el halo */
  vec3 glowCol = col * (0.35 + f);

  vec3 rgb = fill * inside + glowCol * glow * (1.0 - inside);
  float alpha = max(inside, glow * 0.9);
  float dim = mix(u_dim, 1.0, lineness) * u_fade * (1.0 - u_blur * 0.55);
  alpha *= dim;
  gl_FragColor = vec4(rgb * dim, alpha);
}`;

  let gl;
  let uniforms = {};
  let raf = 0;
  let running = false;
  let startTime = 0;
  let lastFrame = 0;
  let inRange = true;
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, amt: 0, tamt: 0 };
  let heroBDoc = null;
  let lastBlur = 0;
  const footer = document.querySelector(".site-footer");
  const footerLogo = footer && footer.querySelector(":scope > img");
  /* Cara frontal de la B dentro de assets/bifrost-footer.png (2048×392): centro y alto relativos. */
  const LOGO = { cx: 0.492, cy: 0.622, h: 0.617, scale: 1.7 };

  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  }

  function setup(image) {
    gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
    if (!gl) return false;
    /* Coordenadas en px CSS: con GPU solo de precisión media (16 bits) la forma se deforma.
       En ese caso no se activa y quedan los respaldos CSS. */
    const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    if (!hp || hp.precision < 16) return false;
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return false;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    for (const name of ["u_sdf", "u_res", "u_scale", "u_time", "u_scroll", "u_bRect", "u_fRect", "u_morph", "u_ring",
      "u_radius", "u_fade", "u_hollow", "u_dim", "u_fillDim", "u_blur", "u_ptr", "u_ptrAmt", "u_sdfGeo", "u_sdfRange", "u_sdfBw"]) {
      uniforms[name] = gl.getUniformLocation(prog, name);
    }
    gl.uniform1i(uniforms.u_sdf, 0);
    gl.uniform4f(uniforms.u_sdfGeo, SDF.pad / SDF.w, SDF.pad / SDF.h, SDF.bw / SDF.w, SDF.bh / SDF.h);
    gl.uniform1f(uniforms.u_sdfRange, SDF.range);
    gl.uniform1f(uniforms.u_sdfBw, SDF.bw);
    return true;
  }

  function measureHeroB() {
    const r = heroB.getBoundingClientRect();
    heroBDoc = { x: r.left, y: r.top + window.scrollY, w: r.width, h: r.height };
  }

  function resize() {
    const scale = Math.min(window.devicePixelRatio || 1, 1.5) * (coarse.matches ? 0.5 : 0.75);
    const w = Math.round(window.innerWidth * scale);
    const h = Math.round(window.innerHeight * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.uniform2f(uniforms.u_res, w, h);
    gl.uniform1f(uniforms.u_scale, scale);
    measureHeroB();
  }

  /* Estado según el scroll: la B rellena queda fija en su lugar de la pantalla, detrás del
     contenido; al bajar se atenúa y se difumina. Al llegar al footer viaja hasta quedar
     centrada detrás del logo final, más grande, nítida de nuevo y haciendo contraste. */
  function choreography() {
    const s = window.scrollY;
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const p = smooth(0, vh * 0.8, s);
    let rect = { x: heroBDoc.x, y: heroBDoc.y, w: heroBDoc.w, h: heroBDoc.h };
    let p2 = 0;
    if (footer && footerLogo) {
      const fr = footer.getBoundingClientRect();
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
      const start = Math.min(fr.top + s - vh, maxScroll - 1);
      p2 = smooth(start, maxScroll, s);
      if (p2 > 0) {
        const lr = footerLogo.getBoundingClientRect();
        const h = lr.height * LOGO.h * LOGO.scale;
        const w = h * (430 / 369.9);
        const target = { x: lr.left + lr.width * LOGO.cx - w / 2, y: lr.top + lr.height * LOGO.cy - h / 2, w, h };
        const e = ease(p2);
        rect = { x: lerp(rect.x, target.x, e), y: lerp(rect.y, target.y, e), w: lerp(rect.w, target.w, e), h: lerp(rect.h, target.h, e) };
      }
    }
    const blur = p * (1 - 0.8 * p2);
    const fillDim = 1 - 0.45 * p + 0.3 * p2;
    return { rect, fRect: rect, hollow: 0, morph: 0, fillDim, blur, fade: 1, s, vw };
  }

  function draw(now) {
    const c = choreography();
    lastBlur = c.blur;
    ptr.x += (ptr.tx - ptr.x) * 0.08;
    ptr.y += (ptr.ty - ptr.y) * 0.08;
    ptr.amt += (ptr.tamt - ptr.amt) * 0.06;
    gl.uniform1f(uniforms.u_time, (now - startTime) / 1000 * 0.35);
    gl.uniform1f(uniforms.u_scroll, c.s);
    gl.uniform4f(uniforms.u_bRect, c.rect.x, c.rect.y, c.rect.w, c.rect.h);
    gl.uniform4f(uniforms.u_fRect, c.fRect.x, c.fRect.y, c.fRect.w, c.fRect.h);
    gl.uniform1f(uniforms.u_morph, c.morph);
    gl.uniform1f(uniforms.u_hollow, c.hollow);
    gl.uniform1f(uniforms.u_fillDim, c.fillDim);
    gl.uniform1f(uniforms.u_blur, c.blur);
    gl.uniform1f(uniforms.u_dim, c.vw < 721 ? 0.7 : 1);
    gl.uniform1f(uniforms.u_ring, c.vw < 721 ? 6 : 10);
    gl.uniform1f(uniforms.u_radius, c.vw < 721 ? 18 : 28);
    gl.uniform1f(uniforms.u_fade, c.fade);
    gl.uniform2f(uniforms.u_ptr, ptr.x, ptr.y);
    gl.uniform1f(uniforms.u_ptrAmt, ptr.amt * (1 - c.hollow));
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

  }

  function frame(now) {
    raf = 0;
    if (!running) return;
    const gap = coarse.matches || window.scrollY > 1 && lastBlur > 0.99 ? 1000 / 30 : 0;
    if (now - lastFrame >= gap) {
      lastFrame = now;
      draw(now);
    }
    raf = requestAnimationFrame(frame);
  }

  function update() {
    const should = inRange && !document.hidden && !reducedMotion.matches;
    if (should && !running) {
      running = true;
      raf = requestAnimationFrame(frame);
    } else if (!should && running) {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function onPointer(e) {
    ptr.tx = e.clientX;
    ptr.ty = e.clientY;
    ptr.tamt = 1;
  }

  function start(image) {
    try {
      if (!setup(image)) return;
    } catch {
      return;
    }
    startTime = performance.now();
    resize();
    document.documentElement.classList.add("has-b-stage");

    window.addEventListener("resize", resize, { passive: true });
    const hero = heroB.closest(".hero") || document.body;
    hero.addEventListener("pointermove", onPointer, { passive: true });
    hero.addEventListener("pointerleave", () => { ptr.tamt = 0; }, { passive: true });

    /* Solo se dibuja mientras el tramo hero → servicios está en pantalla. */
    const watched = [hero, document.querySelector("main"), footer].filter(Boolean);
    const visible = new Set();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target));
      inRange = visible.size > 0;
      update();
    });
    watched.forEach((el) => io.observe(el));
    document.addEventListener("visibilitychange", update);
    reducedMotion.addEventListener("change", () => {
      if (reducedMotion.matches) {
        running = false;
        document.documentElement.classList.remove("has-b-stage");
      }
    });
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      running = false;
      document.documentElement.classList.remove("has-b-stage");
    });
    update();
  }

  function boot() {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => start(img);
    img.src = canvas.dataset.sdf || "assets/brand/bifrost-b-sdf.png";
  }

  const schedule = () => ("requestIdleCallback" in window
    ? window.requestIdleCallback(boot, { timeout: 1500 })
    : window.setTimeout(boot, 200));
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
})();
