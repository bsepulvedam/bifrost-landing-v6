
const clientSlider = document.getElementById("clientSlider");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

if (clientSlider) {
  const section = clientSlider.closest(".clients");
  const cards = Array.from(clientSlider.querySelectorAll(".work-card"));
  const links = cards.map((card) => card.querySelector("h3 a"));
  const toggle = section.querySelector(".slider-toggle");
  const interval = 3000;
  const touchPointers = new Set();
  let timer;
  let inView = false;
  let hovered = false;
  let touchReadyAt = 0;
  let dragPointerId = null;
  let dragStartX = 0;
  let dragStartScroll = 0;
  let ignorePointerClick = false;

  const motionPaused = () => reducedMotion.matches || toggle.getAttribute("aria-pressed") === "true";
  const scrollBehavior = () => reducedMotion.matches ? "auto" : "smooth";

  function step(direction, wrap = false) {
    const left = clientSlider.scrollLeft;
    const max = clientSlider.scrollWidth - clientSlider.clientWidth;
    const positions = cards.map((card) => Math.min(card.offsetLeft - cards[0].offsetLeft, max));
    const next = direction > 0
      ? positions.find((position) => position > left + 3)
      : positions.findLast((position) => position < left - 3);
    if (next !== undefined || (wrap && left > 3)) {
      clientSlider.scrollTo({ left: next ?? 0, behavior: scrollBehavior() });
    }
  }

  function schedule() {
    window.clearTimeout(timer);
    const canAdvance = clientSlider.scrollWidth > clientSlider.clientWidth + 3;
    toggle.hidden = reducedMotion.matches || !canAdvance || !("IntersectionObserver" in window);
    if (motionPaused() || !inView || document.hidden || hovered || !canAdvance ||
        section.contains(document.activeElement) || dragPointerId !== null || touchPointers.size) {
      return;
    }
    timer = window.setTimeout(() => {
      step(1, true);
      schedule();
    }, Math.max(interval, touchReadyAt - performance.now()));
  }

  reducedMotion.addEventListener("change", schedule);
  toggle.addEventListener("click", () => {
    toggle.setAttribute("aria-pressed", String(!motionPaused()));
    schedule();
  });
  section.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "touch") {
      hovered = true;
      schedule();
    }
  });
  section.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "touch") {
      hovered = false;
      schedule();
    }
  });
  section.addEventListener("focusin", schedule);
  section.addEventListener("focusout", () => queueMicrotask(schedule));
  document.addEventListener("visibilitychange", schedule);
  window.addEventListener("resize", schedule, { passive: true });
  clientSlider.addEventListener("wheel", schedule, { passive: true });
  clientSlider.addEventListener("scroll", () => {
    if (touchReadyAt > performance.now()) {
      touchReadyAt = performance.now() + interval;
      schedule();
    }
  }, { passive: true });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= 0.3;
      schedule();
    }, { threshold: 0.3 }).observe(clientSlider);
  }

  clientSlider.addEventListener("pointerdown", (event) => {
    ignorePointerClick = false;
    if (event.target.closest("button")) return;
    if (event.pointerType === "touch") {
      touchPointers.add(event.pointerId);
    } else if (dragPointerId === null && event.pointerType === "mouse" && event.button === 0) {
      dragPointerId = event.pointerId;
      dragStartX = event.clientX;
      dragStartScroll = clientSlider.scrollLeft;
    }
    schedule();
  });

  clientSlider.addEventListener("pointermove", (event) => {
    if (event.pointerId !== dragPointerId) return;

    const distance = event.clientX - dragStartX;
    if (!ignorePointerClick) {
      if (Math.abs(distance) <= 5) return;
      ignorePointerClick = true;
      clientSlider.classList.add("is-dragging");
      clientSlider.setPointerCapture(event.pointerId);
    }
    clientSlider.scrollLeft = dragStartScroll - distance;
  });

  function endPointer(event) {
    const touched = touchPointers.delete(event.pointerId);
    if (touched) touchReadyAt = performance.now() + interval;

    if (event.pointerId === dragPointerId) {
      dragPointerId = null;
      clientSlider.classList.remove("is-dragging");
    } else if (!touched) {
      return;
    }
    schedule();
  }

  window.addEventListener("pointerup", endPointer);
  window.addEventListener("pointercancel", endPointer);
  clientSlider.addEventListener("lostpointercapture", endPointer);
  clientSlider.addEventListener("click", (event) => {
    if (ignorePointerClick && event.detail > 0) {
      event.preventDefault();
      ignorePointerClick = false;
    }
  }, { capture: true });

  clientSlider.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    if (event.target.closest("button")) return;

    event.preventDefault();
    const direction = event.key === "ArrowLeft" ? -1 : 1;
    const index = links.indexOf(event.target);
    if (index >= 0) {
      links[index + direction]?.focus();
    } else {
      step(direction);
    }
  });

  schedule();
}

document.querySelectorAll(".has-sub").forEach((item) => {
  const parentLink = item.firstElementChild;
  item.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    parentLink.focus();
    item.classList.add("is-dismissed");
  });
  item.addEventListener("pointerleave", () => {
    if (!item.contains(document.activeElement)) item.classList.remove("is-dismissed");
  });
  item.addEventListener("focusout", () => queueMicrotask(() => {
    if (!item.contains(document.activeElement)) item.classList.remove("is-dismissed");
  }));
});

document.querySelectorAll(".client-video").forEach((video) => {
  const status = video.closest(".client-project").querySelector(".client-video-status");
  const showPlaybackError = () => {
    status.textContent = "Este video no está disponible en este momento.";
  };

  video.addEventListener("error", showPlaybackError);
  if (video.error) {
    showPlaybackError();
  }
});

const filters = document.querySelector("[data-work-filters]");
if (filters) {
  const buttons = [...filters.querySelectorAll("[data-category]")];
  const cards = [...document.querySelectorAll("[data-work-grid] [data-categories]")];
  const status = document.querySelector("[data-filter-status]");

  function applyFilter() {
    const requested = new URL(location.href).searchParams.get("categoria");
    const category = buttons.some((button) => button.dataset.category === requested) ? requested : "todos";
    let count = 0;
    for (const card of cards) {
      card.hidden = category !== "todos" && !card.dataset.categories.split(" ").includes(category);
      if (!card.hidden) count++;
    }
    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(button.dataset.category === category));
    }
    status.textContent = count === 0 ? "Por ahora no hay trabajos en esta categoría."
      : `${count} ${count === 1 ? "trabajo" : "trabajos"}`;
  }

  filters.addEventListener("click", (event) => {
    const button = event.target.closest("[data-category]");
    if (!button || button.getAttribute("aria-pressed") === "true") return;
    const url = new URL(location.href);
    if (button.dataset.category === "todos") url.searchParams.delete("categoria");
    else url.searchParams.set("categoria", button.dataset.category);
    history.pushState(null, "", url);
    applyFilter();
  });
  window.addEventListener("popstate", applyFilter);
  applyFilter();
  filters.hidden = false;
}

if ("IntersectionObserver" in window) {
  const previews = [...document.querySelectorAll("[data-visualizer]")];
  const updatePreview = new Map();
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) updatePreview.get(entry.target)(entry.intersectionRatio >= 0.5);
  }, { threshold: 0.5 });

  for (const preview of previews) {
    const video = preview.querySelector("video");
    const toggle = preview.querySelector("[data-preview-toggle]");
    const title = toggle.dataset.previewTitle;
    let visible = false;
    let loaded = false;
    let paused = false;
    let failed = false;

    function sync() {
      toggle.hidden = reducedMotion.matches || failed;
      toggle.textContent = paused ? "Reproducir" : "Pausar";
      toggle.setAttribute("aria-label", `${toggle.textContent} vista previa de ${title}`);
      if (!visible || document.hidden || reducedMotion.matches || paused || failed || (document.querySelector('dialog[open]') && !video.closest('dialog[open]'))) {
        video.pause();
        preview.classList.remove("is-playing");
        return;
      }
      if (!loaded) {
        const sources = preview.querySelector("template").content.cloneNode(true);
        sources.lastElementChild.addEventListener("error", () => {
          if (video.currentSrc && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return;
          failed = true;
          sync();
        });
        video.append(sources);
        video.muted = true;
        video.load();
        loaded = true;
      }
      video.play().catch((error) => {
        if (error.name === "AbortError" || failed) return;
        paused = true;
        sync();
      });
    }

    video.addEventListener("playing", () => {
      if (visible && !document.hidden && !reducedMotion.matches && !paused && !failed) {
        preview.classList.add("is-playing");
      } else sync();
    });
    video.addEventListener("error", () => {
      failed = true;
      sync();
    });
    toggle.addEventListener("click", () => {
      paused = !paused;
      sync();
    });
    updatePreview.set(preview, (isVisible) => {
      visible = isVisible;
      sync();
    });
    observer.observe(preview);
    document.addEventListener("visibilitychange", sync);
    document.addEventListener('bifrost:dialog-change',sync);
    reducedMotion.addEventListener("change", sync);
  }
}

const contactForm = document.querySelector("[data-contact-form]");
// Validación accesible también durante la revisión, aunque el envío permanezca deshabilitado.
if (contactForm && !contactForm.dataset.endpoint) {
  contactForm.addEventListener("focusout", (event) => {
    const field = event.target;
    if (!field.matches("input[aria-describedby], select[aria-describedby], textarea[aria-describedby]")) return;
    const value = field.value.trim();
    let message = "";
    if (field.required && !value) message = "Completa este campo.";
    else if (field.validity.typeMismatch) message = "Ingresa un correo electrónico válido.";
    else if (field.type === "tel" && value && (!/^\+?[\d ().-]+$/.test(value) || value.replace(/\D/g, "").length < 7 || value.replace(/\D/g, "").length > 15)) {
      message = "Ingresa un número de teléfono válido.";
    }
    document.getElementById(field.getAttribute("aria-describedby")).textContent = message;
    field.setAttribute("aria-invalid", String(Boolean(message)));
  });
}
if (contactForm?.dataset.endpoint === "/api/contacto") {
  const submit = contactForm.querySelector('button[type="submit"]');
  const status = contactForm.querySelector("[data-contact-status]");
  const fields = [...contactForm.querySelectorAll("[aria-describedby]")];
  const availability = document.getElementById("contact-availability");
  let sending = false;
  let previousPayload;
  let requestKey;

  function validate(field) {
    const value = field.value.trim();
    let message = "";
    if (field.required && !value) message = "Completa este campo.";
    else if (field.validity.typeMismatch) message = "Ingresa un correo electrónico válido.";
    else if (field.maxLength > 0 && value.length > field.maxLength) message = `Usa hasta ${field.maxLength} caracteres.`;
    else if (field.type === "tel" && value) {
      const digits = value.replace(/\D/g, "").length;
      if (!/^\+?[\d ().-]+$/.test(value) || digits < 7 || digits > 15) {
        message = "Ingresa un número de teléfono válido.";
      }
    }
    document.getElementById(field.getAttribute("aria-describedby")).textContent = message;
    if (message) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
    return !message;
  }

  contactForm.addEventListener("input", (event) => {
    if (event.target.hasAttribute("aria-invalid")) validate(event.target);
  });
  contactForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (sending) return;

    const invalid = fields.filter((field) => !validate(field));
    if (invalid.length) {
      status.textContent = "Revisa los campos indicados.";
      invalid[0].focus();
      return;
    }
    const data = Object.fromEntries([...new FormData(contactForm)].map(([name, value]) => [name, value.trim()]));
    if (data.sitioWeb) {
      status.textContent = "No pudimos procesar el mensaje. Puedes escribirnos por correo.";
      return;
    }

    sending = true;
    submit.setAttribute("aria-disabled", "true");
    status.textContent = "Enviando mensaje…";
    try {
      const body = JSON.stringify(data);
      if (body !== previousPayload) {
        requestKey = crypto.randomUUID();
        previousPayload = body;
      }
      const response = await fetch(contactForm.dataset.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": requestKey },
        body,
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      if (response.status === 429) {
        status.textContent = "Espera unos minutos antes de volver a enviar tu consulta.";
        return;
      }
      if (!response.ok || !response.headers.get("content-type")?.startsWith("application/json") ||
          (await response.json()).recibido !== true) {
        throw new Error("Recepción sin confirmar");
      }
      contactForm.reset();
      status.textContent = "Recibimos tu mensaje. Gracias por escribirnos.";
    } catch {
      status.textContent = "No pudimos confirmar la recepción. Inténtalo nuevamente o escríbenos por correo.";
    } finally {
      sending = false;
      submit.removeAttribute("aria-disabled");
    }
  });
  contactForm.noValidate = true;
  submit.disabled = false;
  availability.hidden = true;
  contactForm.setAttribute("aria-describedby", "contact-privacy");
}

// Sin receptor verificado, tampoco se permite enviar por Enter o requestSubmit().
if (contactForm && !contactForm.dataset.endpoint) {
  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();
    contactForm.querySelector("[data-contact-status]").textContent =
      "Para enviar tu consulta, escríbenos por correo o WhatsApp. El formulario está pendiente de conexión.";
  });
}

/* El resplandor es decorativo y el almacenamiento solo decide si se repite. */
if (!reducedMotion.matches) {
  try {
    if (!sessionStorage.getItem("bifrost:seen")) {
      sessionStorage.setItem("bifrost:seen", "1");
      document.querySelector(".brand")?.classList.add("is-intro");
    }
  } catch {
    /* Con el almacenamiento bloqueado, el logo conserva su estado normal. */
  }
}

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

/* Liquid glass: el reflejo de cada cápsula sigue al cursor (solo punteros finos). */
if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
  const glass = ".info-card, .client-tile, .team-card, .feature-grid > *, .steps > *, .cta-band__content";
  document.addEventListener("pointermove", (event) => {
    const card = event.target instanceof Element ? event.target.closest(glass) : null;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--gx", ((event.clientX - rect.left) / rect.width * 100).toFixed(1) + "%");
    card.style.setProperty("--gy", ((event.clientY - rect.top) / rect.height * 100).toFixed(1) + "%");
  }, { passive: true });
}
