/* INI-01.B — Energía dentro de la B del hero.
   WebGL1 sin librerías. La forma la recorta la máscara CSS (assets/brand/bifrost-b.svg).
   Sin WebGL, sin JS o con error, queda el degradado estático de .hero-b (respaldo CSS). */
(() => {
  "use strict";

  const host = document.querySelector(".hero-b");
  const canvas = host && host.querySelector(".hero-b__canvas");
  const hero = host && host.closest(".hero");
  if (!canvas || !hero) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const coarse = window.matchMedia("(pointer: coarse)");

  const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

  const FRAG = `
precision mediump float;
varying vec2 v_uv;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_ptr;
uniform float u_ptrAmt;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = r * p * 2.02 + 3.1;
    a *= 0.5;
  }
  return v;
}

void main() {
  float aspect = u_res.x / max(u_res.y, 1.0);
  vec2 uv = v_uv;
  vec2 p = vec2(uv.x * aspect, uv.y) * 2.2;
  vec2 ptr = vec2(u_ptr.x * aspect, u_ptr.y) * 2.2;

  /* El campo se desplaza hacia el cursor y gana brillo cerca de él. */
  vec2 toPtr = ptr - p;
  float infl = u_ptrAmt * exp(-dot(toPtr, toPtr) * 0.9);
  p += toPtr * infl * 0.55;

  float t = u_time;
  vec2 q = vec2(fbm(p + vec2(0.0, t * 0.12)), fbm(p + vec2(5.2, 1.3) - t * 0.10));
  vec2 r = vec2(fbm(p + 3.6 * q + vec2(1.7, 9.2) + t * 0.16),
                fbm(p + 3.6 * q + vec2(8.3, 2.8) - t * 0.13));
  float f = fbm(p + 3.2 * r);

  vec3 cyan   = vec3(0.400, 0.875, 1.000); /* #66dfff */
  vec3 mint   = vec3(0.773, 0.949, 0.855); /* #c5f2da */
  vec3 rose   = vec3(1.000, 0.816, 0.851); /* #ffd0d9 */
  vec3 violet = vec3(0.608, 0.427, 1.000); /* #9b6dff */

  vec3 col = mix(cyan, violet, smoothstep(0.25, 0.85, length(q)));
  col = mix(col, rose, smoothstep(0.45, 0.95, r.x));
  col = mix(col, mint, smoothstep(0.55, 1.0, f * f * 1.7));

  /* Vetas de energía sobre base casi negra: mantiene contraste con el texto blanco. */
  float energy = pow(smoothstep(0.18, 0.92, f), 1.6) * 1.15 + 0.06;
  energy += infl * 0.35;
  vec3 base = vec3(0.034, 0.028, 0.068);
  vec3 outc = base + col * energy * 0.95;

  gl_FragColor = vec4(clamp(outc, 0.0, 1.0), 1.0);
}`;

  let gl;
  let program;
  let uniforms;
  let raf = 0;
  let running = false;
  let visible = true;
  let lastFrame = 0;
  let startTime = 0;
  const ptr = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, amt: 0, tamt: 0 };

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  function setup() {
    gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      powerPreference: "low-power",
    });
    if (!gl) return false;

    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return false;

    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, "a_pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    uniforms = {
      res: gl.getUniformLocation(program, "u_res"),
      time: gl.getUniformLocation(program, "u_time"),
      ptr: gl.getUniformLocation(program, "u_ptr"),
      ptrAmt: gl.getUniformLocation(program, "u_ptrAmt"),
    };
    return true;
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(window.devicePixelRatio || 1, 1.5) * (coarse.matches ? 0.6 : 1);
    const w = Math.max(1, Math.round(rect.width * scale));
    const h = Math.max(1, Math.round(rect.height * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  }

  function draw(seconds) {
    ptr.x += (ptr.tx - ptr.x) * 0.06;
    ptr.y += (ptr.ty - ptr.y) * 0.06;
    ptr.amt += (ptr.tamt - ptr.amt) * 0.05;
    gl.uniform2f(uniforms.res, canvas.width, canvas.height);
    gl.uniform1f(uniforms.time, seconds);
    gl.uniform2f(uniforms.ptr, ptr.x, ptr.y);
    gl.uniform1f(uniforms.ptrAmt, ptr.amt);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function frame(now) {
    raf = 0;
    if (!running) return;
    const minGap = coarse.matches ? 1000 / 30 : 0;
    if (now - lastFrame >= minGap) {
      lastFrame = now;
      draw((now - startTime) / 1000 * 0.35);
    }
    raf = requestAnimationFrame(frame);
  }

  function update() {
    const shouldRun = visible && !document.hidden && !reducedMotion.matches;
    if (shouldRun && !running) {
      running = true;
      raf = requestAnimationFrame(frame);
    } else if (!shouldRun && running) {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
    if (reducedMotion.matches) {
      ptr.tamt = 0;
      ptr.amt = 0;
      draw(12);
    }
  }

  function onPointer(event) {
    if (reducedMotion.matches) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    ptr.tx = (event.clientX - rect.left) / rect.width;
    ptr.ty = 1 - (event.clientY - rect.top) / rect.height;
    ptr.tamt = 1;
  }

  function start() {
    try {
      if (!setup()) return;
    } catch {
      return;
    }
    startTime = performance.now();
    resize();
    draw(0);
    host.classList.add("is-live");

    new ResizeObserver(() => {
      resize();
      if (!running) draw(reducedMotion.matches ? 12 : (performance.now() - startTime) / 1000 * 0.35);
    }).observe(canvas);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }).observe(hero);

    hero.addEventListener("pointermove", onPointer, { passive: true });
    hero.addEventListener("pointerdown", onPointer, { passive: true });
    hero.addEventListener("pointerleave", () => { ptr.tamt = 0; }, { passive: true });
    hero.addEventListener("pointercancel", () => { ptr.tamt = 0; }, { passive: true });
    document.addEventListener("visibilitychange", update);
    reducedMotion.addEventListener("change", update);
    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      host.classList.remove("is-live");
    });

    update();
  }

  /* Después de load y en tiempo ocioso: el H1 sigue siendo el LCP. */
  function schedule() {
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(start, { timeout: 1500 });
    } else {
      window.setTimeout(start, 200);
    }
  }

  if (document.readyState === "complete") {
    schedule();
  } else {
    window.addEventListener("load", schedule, { once: true });
  }
})();
