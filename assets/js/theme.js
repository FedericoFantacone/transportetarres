/* Modo claro / oscuro compartido por portal y panel de administración.
   Se carga en el <head> (sin defer) para aplicar el tema antes de pintar. */
(() => {
  "use strict";

  const KEY = "tarres_theme";
  const root = document.documentElement;

  function stored() {
    try {
      const value = localStorage.getItem(KEY);
      return value === "dark" || value === "light" ? value : null;
    } catch {
      return null;
    }
  }

  function systemTheme() {
    try {
      return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
    } catch {
      return "light";
    }
  }

  function paint(theme) {
    const value = theme === "dark" ? "dark" : "light";
    root.setAttribute("data-theme", value);
    try {
      root.style.colorScheme = value;
    } catch {
      /* nada */
    }
    document.querySelectorAll("#theme-toggle").forEach(syncButton);
    return value;
  }

  function apply(theme, persist = true) {
    const value = paint(theme);
    if (persist) {
      try {
        localStorage.setItem(KEY, value);
      } catch {
        /* almacenamiento no disponible: igual funciona en esta página */
      }
    }
    return value;
  }

  function current() {
    return root.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }

  function toggle() {
    return apply(current() === "dark" ? "light" : "dark");
  }

  function syncButton(button) {
    const dark = current() === "dark";
    button.setAttribute("aria-pressed", String(dark));
    button.setAttribute("aria-label", dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
    button.setAttribute("title", dark ? "Modo claro" : "Modo oscuro");
    button.classList.toggle("is-dark", dark);
  }

  // Aplicación inmediata: evita el parpadeo y funciona en cada carga.
  paint(stored() || systemTheme());

  window.TarresTheme = { apply, toggle, current };

  function bind() {
    document.querySelectorAll("#theme-toggle").forEach((button) => {
      syncButton(button);
      if (button.dataset.themeBound === "1") return;
      button.dataset.themeBound = "1";
      button.addEventListener("click", (event) => {
        event.preventDefault();
        toggle();
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bind);
  } else {
    bind();
  }

  // Si el sistema cambia y el usuario nunca eligió, acompañamos.
  try {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (event) => {
      if (!stored()) paint(event.matches ? "dark" : "light");
    });
  } catch {
    /* navegador sin soporte */
  }
})();
