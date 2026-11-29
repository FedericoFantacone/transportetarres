/* ============================================================
   Transportes Tarrés — interacciones del sitio
   Sin dependencias. Todo progresivo.
   ============================================================ */
(() => {
  "use strict";

  const $  = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------------------------------------------------------
     Video del hero: pausa / play
     --------------------------------------------------------- */
  const heroVideo = $(".hero__video");
  const videoToggle = $("[data-video-toggle]");

  if (heroVideo) {
    if (reduceMotion.matches) {
      heroVideo.removeAttribute("autoplay");
      heroVideo.pause();
    }

    if (videoToggle) {
      videoToggle.addEventListener("click", () => {
        if (heroVideo.paused) {
          heroVideo.play().catch(() => {});
          heroVideo.dataset.userPaused = "";
          videoToggle.classList.remove("is-paused");
          videoToggle.setAttribute("aria-label", "Pausar video de fondo");
          const label = videoToggle.querySelector("span");
          if (label) label.textContent = "Pausar video";
        } else {
          heroVideo.pause();
          heroVideo.dataset.userPaused = "1";
          videoToggle.classList.add("is-paused");
          videoToggle.setAttribute("aria-label", "Reproducir video de fondo");
          const label = videoToggle.querySelector("span");
          if (label) label.textContent = "Reproducir video";
        }
      });
    }

    // Pausar cuando el hero sale de pantalla (ahorra batería)
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (heroVideo.dataset.userPaused) return;
            if (entry.isIntersecting && !reduceMotion.matches) {
              const p = heroVideo.play();
              if (p && p.catch) p.catch(() => {});
            } else {
              heroVideo.pause();
            }
          });
        },
        { threshold: 0.05 }
      );
      const hero = $(".hero");
      if (hero) io.observe(hero);
    }
  }

  /* ---------------------------------------------------------
     Video de la sección quiebre: solo se reproduce en pantalla
     --------------------------------------------------------- */
  const breakVideo = $("[data-break-video]");
  if (breakVideo && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !reduceMotion.matches) {
            const p = breakVideo.play();
            if (p && p.catch) p.catch(() => {});
          } else {
            breakVideo.pause();
          }
        });
      },
      { threshold: 0.15 }
    );
    io.observe(breakVideo);
  }

  /* ---------------------------------------------------------
     Barra de progreso de lectura
     --------------------------------------------------------- */
  const progressBar = $("[data-scroll-bar]");
  const onProgress = () => {
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    const value = max > 0 ? (window.scrollY / max) * 100 : 0;
    if (progressBar) progressBar.style.width = value + "%";
  };

  /* ---------------------------------------------------------
     Header al scrollear
     --------------------------------------------------------- */
  const head = $("#site-head");
  const onHead = () => {
    if (!head) return;
    head.classList.toggle("is-scrolled", window.scrollY > 24);
  };

  /* ---------------------------------------------------------
     Menú móvil
     --------------------------------------------------------- */
  const menu = $("#mobile-menu");
  const openBtn = $(".menu-toggle");
  const closeBtns = $$("[data-close-menu]");

  const setMenu = (open) => {
    if (!menu || !openBtn) return;
    menu.classList.toggle("is-open", open);
    menu.setAttribute("aria-hidden", open ? "false" : "true");
    openBtn.setAttribute("aria-expanded", open ? "true" : "false");
    openBtn.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
    document.body.classList.toggle("menu-open", open);
    if (open) {
      const first = menu.querySelector(".menu-close");
      if (first) first.focus({ preventScroll: true });
    }
  };

  if (openBtn) openBtn.addEventListener("click", () => setMenu(!menu.classList.contains("is-open")));
  closeBtns.forEach((btn) => btn.addEventListener("click", () => setMenu(false)));
  if (menu) {
    $$("a[href^='#']", menu).forEach((link) =>
      link.addEventListener("click", () => setMenu(false))
    );
  }

  /* ---------------------------------------------------------
     Reveal on scroll
     --------------------------------------------------------- */
  const revealItems = $$(".reveal");
  if (revealItems.length) {
    if ("IntersectionObserver" in window && !reduceMotion.matches) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-in");
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.1, rootMargin: "0px 0px -6% 0px" }
      );
      revealItems.forEach((el, i) => {
        el.style.transitionDelay = Math.min(i % 3, 2) * 80 + "ms";
        io.observe(el);
      });
    } else {
      revealItems.forEach((el) => el.classList.add("is-in"));
    }
  }

  /* ---------------------------------------------------------
     Scroll global
     --------------------------------------------------------- */
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => {
      onProgress();
      onHead();
      ticking = false;
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onProgress();
  onHead();

  /* ---------------------------------------------------------
     Año actual
     --------------------------------------------------------- */
  const year = $("[data-year]");
  if (year) year.textContent = String(new Date().getFullYear());

const WA_NUMBER = "5492233466022";

  /* ---------------------------------------------------------
     Formulario de cotización -> email
     --------------------------------------------------------- */
  const quoteForm = $("[data-quote-form]");
  if (quoteForm) {
    quoteForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const status = quoteForm.querySelector(".form__status");
      const required = $$("[required]", quoteForm);
      let valid = true;

      required.forEach((field) => {
        const ok = field.checkValidity() && field.value.trim() !== "";
        field.style.borderColor = ok ? "" : "var(--red)";
        if (!ok) valid = false;
      });

      if (!valid) {
        if (status) {
          status.textContent = "Revisá los campos marcados para poder preparar la consulta.";
          status.classList.add("is-visible");
        }
        return;
      }

      const submitBtn = quoteForm.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Enviando…";
      }
      if (status) {
        status.textContent = "Enviando tu consulta…";
        status.classList.add("is-visible");
      }

      try {
        const formData = new FormData(quoteForm);
        formData.append("_subject", "Nueva cotización - Transportes Tarrés");
        formData.append("_template", "table");
        formData.append("_captcha", "false");

        const response = await fetch("https://formsubmit.co/ajax/9e0e8483168b876465e51969437f5d11", {
          method: "POST",
          headers: { Accept: "application/json" },
          body: formData,
        });
        const result = await response.json().catch(() => ({}));

        if (!response.ok || result.success === false || result.success === "false") {
          throw new Error(result.message || "No pudimos enviar la consulta. Probá de nuevo.");
        }

        if (status) {
          status.textContent = "¡Gracias! Tu consulta fue enviada. Te respondemos a la brevedad.";
          status.classList.add("is-visible");
        }
        quoteForm.reset();
        required.forEach((field) => (field.style.borderColor = ""));
      } catch (error) {
        if (status) {
          status.textContent = error.message || "No pudimos enviar la consulta. Probá de nuevo o llamanos al 223 346-6022.";
          status.classList.add("is-visible");
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = 'Enviar consulta <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M14 6l6 6-6 6"/></svg>';
        }
        if (status) status.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });

    $$("[required]", quoteForm).forEach((field) => {
      field.addEventListener("input", () => {
        field.style.borderColor = "";
      });
    });
  }

  /* ---------------------------------------------------------
     Panel de WhatsApp (próximamente)
     --------------------------------------------------------- */
  const wa = $("[data-wa]");
  const waPanel = $("[data-wa-panel]");
  const waToggle = $("[data-wa-toggle]");
  const waClose = $$("[data-wa-close]");

  const setWa = (open) => {
    if (!waPanel || !waToggle) return;
    waPanel.classList.toggle("is-open", open);
    waPanel.setAttribute("aria-hidden", open ? "false" : "true");
    waToggle.setAttribute("aria-expanded", open ? "true" : "false");
  };

  if (waToggle) {
    waToggle.addEventListener("click", () =>
      setWa(!waPanel.classList.contains("is-open"))
    );
  }
  waClose.forEach((btn) => btn.addEventListener("click", () => setWa(false)));

  document.addEventListener("click", (e) => {
    if (!wa || !waPanel || !waPanel.classList.contains("is-open")) return;
    if (!wa.contains(e.target)) setWa(false);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (menu && menu.classList.contains("is-open")) setMenu(false);
    if (waPanel && waPanel.classList.contains("is-open")) setWa(false);
  });

  /* ---------------------------------------------------------
     Anchors con offset para el header fijo
     --------------------------------------------------------- */
  $$('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      const id = link.getAttribute("href");
      if (!id || id === "#") return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      const headerH = head ? head.getBoundingClientRect().height : 0;
      const top = target.getBoundingClientRect().top + window.scrollY - (headerH + 12);
      window.scrollTo({
        top,
        behavior: reduceMotion.matches ? "auto" : "smooth",
      });
      if (history.replaceState) history.replaceState(null, "", id);
    });
  });
})();
