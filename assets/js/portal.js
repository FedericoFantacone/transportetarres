(() => {
  "use strict";

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const TZ = "America/Argentina/Buenos_Aires";

  const state = {
    user: null,
    data: null,
    month: new Intl.DateTimeFormat("en-CA", {
      timeZone: TZ,
      year: "numeric",
      month: "2-digit",
    }).format(new Date()),
    busy: false,
  };

  const el = {
    loginView: $("#login-view"),
    appView: $("#app-view"),
    loginForm: $("#login-form"),
    legajo: $("#login-legajo"),
    pin: $("#login-pin"),
    loginError: $("#login-error"),
    loginNotice: $("#login-notice"),
    loginSubmit: $("#login-submit"),
    userName: $("#user-name"),
    userInitial: $("#user-initial"),
    greeting: $("#greeting"),
    todayDate: $("#today-date"),
    clock: $("#clock"),
    clockDate: $("#clock-date"),
    todayIn: $("#today-in"),
    todayOut: $("#today-out"),
    todayWorked: $("#today-worked"),
    punchStatus: $("#punch-status"),
    punchBtn: $("#punch-btn"),
    punchLabel: $("#punch-label"),
    punchSub: $("#punch-sub"),
    punchAgain: $("#punch-again"),
    punchNote: $("#punch-note"),
    punchAlert: $("#punch-alert"),
    monthInput: $("#month-input"),
    monthTotals: $("#month-totals"),
    historyBody: $("#history-body"),
    logout: $("#logout-btn"),
    themeToggle: $("#theme-toggle"),
    toast: $("#toast"),
  };

  /* ---------- Utilidades ---------- */

  async function api(path, options = {}) {
    const response = await fetch(path, {
      credentials: "same-origin",
      headers: { "content-type": "application/json", ...(options.headers || {}) },
      ...options,
    });
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (!response.ok) {
      const error = new Error(payload?.error || "No pudimos completar la operación.");
      error.status = response.status;
      error.payload = payload;
      throw error;
    }
    return payload;
  }

  let toastTimer = null;
  function toast(message, type = "ok") {
    el.toast.textContent = message;
    el.toast.className = `toast is-open${type === "error" ? " toast--error" : type === "ok" ? " toast--ok" : ""}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove("is-open"), 3600);
  }

  function showAlert(message) {
    el.punchAlert.textContent = message;
    el.punchAlert.hidden = !message;
  }

  function formatMinutes(mins) {
    const value = Math.max(0, Math.round(Number(mins) || 0));
    return `${Math.floor(value / 60)} h ${String(value % 60).padStart(2, "0")} m`;
  }

  function longDate(date) {
    return new Date(`${date}T12:00:00Z`).toLocaleDateString("es-AR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    });
  }

  function shortDate(date) {
    return new Date(`${date}T12:00:00Z`).toLocaleDateString("es-AR", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      timeZone: "UTC",
    });
  }

  function tickClock() {
    const now = new Date();
    el.clock.textContent = new Intl.DateTimeFormat("es-AR", {
      timeZone: TZ,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(now);
    const date = new Intl.DateTimeFormat("en-CA", {
      timeZone: TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    el.clockDate.textContent = longDate(date);
  }

  function greetingForHour() {
    const hour = Number(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: TZ,
        hour: "2-digit",
        hour12: false,
      }).format(new Date())
    );
    if (hour < 12) return "Buen día";
    if (hour < 20) return "Buenas tardes";
    return "Buenas noches";
  }

  function getPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Tu navegador no permite obtener la ubicación."));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (position) =>
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: Math.round(position.coords.accuracy),
          }),
        (error) => {
          if (error.code === 1) {
            reject(
              new Error(
                "Necesitamos permiso de ubicación para fichar. Habilitalo en el navegador y volvé a intentar."
              )
            );
          } else {
            reject(new Error("No pudimos obtener tu ubicación. Salí a un lugar abierto y probá de nuevo."));
          }
        },
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
      );
    });
  }

  // Apply saved theme on load (before login)
  const savedTheme = localStorage.getItem("tarres_theme") || "light";
  document.documentElement.setAttribute("data-theme", savedTheme);

  // Login page theme toggle
  const loginToggle = document.getElementById("theme-toggle-login");
  if (loginToggle) {
    loginToggle.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") || "light";
      const newTheme = current === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", newTheme);
      localStorage.setItem("tarres_theme", newTheme);
    });
  }

  function showLogin() {
    el.appView.hidden = true;
    el.loginView.hidden = false;
    el.loginForm.reset();
    el.loginError.hidden = true;
    setTimeout(() => el.legajo.focus(), 60);
  }

  function showApp() {
    el.loginView.hidden = true;
    el.appView.hidden = false;
    el.userName.textContent = state.user?.name || "";
    el.userInitial.textContent = (state.user?.name || "T").trim().charAt(0).toUpperCase();
    el.greeting.textContent = `${greetingForHour()}, ${state.user?.name?.split(" ")[0] || ""}`.trim();
  }

  function renderToday() {
    const today = state.data?.today;
    if (!today) return;

    el.todayIn.textContent = today.firstIn || "—";
    el.todayOut.textContent = today.lastOut || "—";
    el.todayWorked.textContent = today.firstIn ? formatMinutes(today.workedMinutes) : "—";
    el.todayDate.textContent = longDate(today.date);

    const status = el.punchStatus;
    const label = $("#punch-label");
    status.querySelectorAll(".badge").forEach((badge) => badge.remove());

    el.punchBtn.className = "punch__btn";
    el.punchBtn.disabled = false;
    el.punchAgain.hidden = true;

    if (today.open) {
      el.punchBtn.dataset.action = "out";
      label.textContent = "Fichar salida";
      el.punchSub.textContent = `Entraste a las ${today.firstIn}`;
      el.punchBtn.classList.add("punch__btn--out");
      status.className = "punch__status";
      status.querySelector("span").textContent = `En la empresa desde las ${today.firstIn}`;
      el.punchNote.textContent = state.data.geofence?.enabled
        ? "Validamos tu ubicación al fichar. El registro se guarda al instante."
        : "El registro se guarda al instante.";
    } else if (today.firstIn) {
      el.punchBtn.dataset.action = "in";
      label.textContent = "Jornada completa";
      el.punchSub.textContent = `Salida registrada a las ${today.lastOut}`;
      el.punchBtn.classList.add("punch__btn--done");
      el.punchBtn.disabled = true;
      el.punchAgain.hidden = false;
      status.className = "punch__status punch__status--out";
      status.querySelector("span").textContent = `Jornada completa · ${formatMinutes(today.workedMinutes)}`;
      el.punchNote.textContent = "Si tuviste otro turno hoy, podés registrar una entrada más.";
    } else {
      el.punchBtn.dataset.action = "in";
      label.textContent = "Fichar entrada";
      el.punchSub.textContent = "Registrá tu llegada";
      status.className = "punch__status punch__status--out";
      status.querySelector("span").textContent = "Sin fichajes hoy";
      el.punchNote.textContent = state.data.geofence?.enabled
        ? "Tu ubicación se valida para confirmar que estás en la empresa."
        : "El registro se guarda al instante.";
    }

    if (today.lateMinutes > 0) {
      const late = document.createElement("span");
      late.className = "badge badge--late";
      late.textContent = `Tarde +${today.lateMinutes} min`;
      status.appendChild(late);
    }
  }

  function statusBadge(day) {
    if (day.status === "in") return '<span class="badge badge--open">En curso</span>';
    if (day.status === "incomplete") return '<span class="badge badge--open">Salida pendiente</span>';
    if (day.status === "out") return '<span class="badge badge--out">Completa</span>';
    if (day.status === "absent") return '<span class="badge badge--absent">Ausente</span>';
    return '<span class="badge badge--rest">Franco</span>';
  }

  function renderHistory() {
    const data = state.data;
    if (!data) return;

    const days = (data.days || [])
      .filter((day) => day.firstIn || day.status === "incomplete")
      .sort((a, b) => (a.date < b.date ? 1 : -1));

    el.monthTotals.innerHTML = `
      <span><strong>${data.totals.daysWorked}</strong> ${data.totals.daysWorked === 1 ? "día trabajado" : "días trabajados"}</span>
      <span><strong>${formatMinutes(data.totals.workedMinutes)}</strong> total</span>
      ${data.totals.lateCount ? `<span><strong>${data.totals.lateCount}</strong> ${data.totals.lateCount === 1 ? "llegada tarde" : "llegadas tarde"}</span>` : ""}
    `;

    if (!days.length) {
      el.historyBody.innerHTML =
        '<tr><td colspan="5" class="empty">Todavía no hay fichajes en este mes.</td></tr>';
      return;
    }

    el.historyBody.innerHTML = days
      .map((day) => {
        const late =
          day.lateMinutes > 0
            ? `<span class="badge badge--late">+${day.lateMinutes} min</span>`
            : "";
        return `
          <tr>
            <td>
              <div class="table__name">
                <strong>${shortDate(day.date)}</strong>
                <small>${day.schedule ? `${day.schedule.start} a ${day.schedule.end}` : "Sin horario"}</small>
              </div>
            </td>
            <td class="num">${day.firstIn || "—"}</td>
            <td class="num">${day.lastOut || "—"}</td>
            <td class="num">${day.firstIn ? formatMinutes(day.workedMinutes) : "—"}</td>
            <td>${statusBadge(day)} ${late}</td>
          </tr>
        `;
      })
      .join("");
  }

  /* ---------- Datos ---------- */

  async function loadMonth(month = state.month) {
    state.month = month;
    el.monthInput.value = month;
    el.historyBody.innerHTML =
      '<tr><td colspan="5" class="empty">Cargando…</td></tr>';
    try {
      state.data = await api(`/api/time?month=${encodeURIComponent(month)}`);
      renderToday();
      renderHistory();
    } catch (error) {
      if (error.status === 401) {
        state.user = null;
        showLogin();
        return;
      }
      el.historyBody.innerHTML = `<tr><td colspan="5" class="empty">${error.message}</td></tr>`;
      showAlert(error.message);
    }
  }

  async function loadSession() {
    try {
      const session = await api("/api/auth");
      state.user = session.user;
      if (session.user.role === "admin") {
        location.replace("/admin/");
        return;
      }
      showApp();
      await loadMonth();
    } catch {
      showLogin();
    }
  }

  /* ---------- Acciones ---------- */

  async function punch(action, sourceButton) {
    if (state.busy) return;
    state.busy = true;
    showAlert("");

    const original = sourceButton.innerHTML;
    const setLabel = (text) => {
      sourceButton.disabled = true;
      const strong = sourceButton.querySelector("strong");
      if (strong) strong.textContent = text;
    };

    try {
      let coords = {};
      if (state.data?.geofence?.enabled) {
        setLabel("Ubicando…");
        coords = await getPosition();
      }
      setLabel("Registrando…");
      const result = await api("/api/time", {
        method: "POST",
        body: JSON.stringify({ action, ...coords }),
      });
      toast(
        action === "in"
          ? `Entrada registrada a las ${result.entry.time}`
          : `Salida registrada a las ${result.entry.time}`
      );
      state.data = null;
      await loadMonth();
    } catch (error) {
      if (error.status === 401) {
        showLogin();
        return;
      }
      showAlert(error.message);
      if (error.status === 409) await loadMonth();
    } finally {
      state.busy = false;
      sourceButton.innerHTML = original;
      sourceButton.disabled = false;
      renderToday();
    }
  }

  /* ---------- Eventos ---------- */

  el.loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    el.loginError.hidden = true;
    el.loginNotice.hidden = true;
    el.loginSubmit.disabled = true;
    el.loginSubmit.textContent = "Ingresando…";
    try {
      const result = await api("/api/auth", {
        method: "POST",
        body: JSON.stringify({
          username: el.legajo.value.trim(),
          password: el.pin.value,
        }),
      });
      state.user = result.user;
      if (result.user.role === "admin") {
        location.replace("/admin/");
        return;
      }
      el.loginForm.reset();
      showApp();
      await loadMonth();
    } catch (error) {
      el.loginError.textContent = error.message;
      el.loginError.hidden = false;
    } finally {
      el.loginSubmit.disabled = false;
      el.loginSubmit.textContent = "Ingresar";
    }
  });

  el.legajo.addEventListener("input", () => {
    el.legajo.value = el.legajo.value.replace(/\s/g, "").slice(0, 40);
  });

  el.punchBtn.addEventListener("click", () => {
    if (el.punchBtn.disabled) return;
    punch(el.punchBtn.dataset.action || "in", el.punchBtn);
  });

  el.punchAgain.addEventListener("click", () => punch("in", el.punchAgain));

  el.monthInput.addEventListener("change", () => {
    if (el.monthInput.value) loadMonth(el.monthInput.value);
  });

  el.logout.addEventListener("click", async () => {
    try {
      await api("/api/auth", { method: "DELETE" });
    } catch {
      /* nada */
    }
    state.user = null;
    showLogin();
  });

  // Dark mode toggle
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("tarres_theme", theme);
  }

  el.themeToggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") || "light";
    applyTheme(current === "dark" ? "light" : "dark");
  });

  /* ---------- Inicio ---------- */

  el.monthInput.value = state.month;
  tickClock();
  setInterval(tickClock, 1000);

  if (new URLSearchParams(location.search).get("expirado") === "1") {
    el.loginNotice.textContent = "Tu sesión venció. Volvé a ingresar.";
    el.loginNotice.hidden = false;
  }

  loadSession();
})();
