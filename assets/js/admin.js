(() => {
  "use strict";

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
  const TZ = "America/Argentina/Buenos_Aires";

  const state = {
    user: null,
    tab: "today",
    employees: [],
    overview: null,
    attendance: null,
    selectedEmployee: null,
    month: new Intl.DateTimeFormat("en-CA", {
      timeZone: TZ,
      year: "numeric",
      month: "2-digit",
    }).format(new Date()),
    editingId: null,
    busy: false,
  };

  const el = {
    loginView: $("#login-view"),
    appView: $("#app-view"),
    loginForm: $("#login-form"),
    loginUser: $("#login-user"),
    loginPass: $("#login-pass"),
    loginError: $("#login-error"),
    loginSubmit: $("#login-submit"),
    userName: $("#user-name"),
    userInitial: $("#user-initial"),
    logout: $("#logout-btn"),
    subtitle: $("#page-subtitle"),
    tabs: $$(".tab"),
    sections: {
      today: $("#tab-today"),
      employees: $("#tab-employees"),
      attendance: $("#tab-attendance"),
      settings: $("#tab-settings"),
    },
    geoAlert: $("#geo-alert"),
    statPresent: $("#stat-present"),
    statOpen: $("#stat-open"),
    statLate: $("#stat-late"),
    statAbsent: $("#stat-absent"),
    todayLabel: $("#today-label"),
    todayBody: $("#today-body"),
    refreshToday: $("#refresh-today"),
    employeeSearch: $("#employee-search"),
    employeesBody: $("#employees-body"),
    newEmployee: $("#new-employee"),
    attEmployee: $("#att-employee"),
    attMonth: $("#att-month"),
    attExport: $("#att-export"),
    addEntry: $("#add-entry"),
    attDays: $("#att-days"),
    attHours: $("#att-hours"),
    attLate: $("#att-late"),
    attAbsent: $("#att-absent"),
    attTitle: $("#att-title"),
    attSubtitle: $("#att-subtitle"),
    calendar: $("#calendar"),
    attEmpty: $("#att-empty"),
    geoForm: $("#geo-form"),
    geoLat: $("#geo-lat"),
    geoLng: $("#geo-lng"),
    geoRadius: $("#geo-radius"),
    geoEnabled: $("#geo-enabled"),
    geoUse: $("#geo-use"),
    geoStatus: $("#geo-status"),
    geoSave: $("#geo-save"),
    employeeModal: $("#employee-modal"),
    empTitle: $("#emp-title"),
    empForm: $("#employee-form"),
    empLegajo: $("#emp-legajo"),
    empPin: $("#emp-pin"),
    empFirst: $("#emp-first"),
    empLast: $("#emp-last"),
    empPosition: $("#emp-position"),
    empPhone: $("#emp-phone"),
    schedDays: $("#sched-days"),
    schedStart: $("#sched-start"),
    schedEnd: $("#sched-end"),
    schedTolerance: $("#sched-tolerance"),
    empActiveWrap: $("#emp-active-wrap"),
    empActive: $("#emp-active"),
    empDeactivate: $("#emp-deactivate"),
    empSave: $("#emp-save"),
    entryModal: $("#entry-modal"),
    entryForm: $("#entry-form"),
    entryEmployee: $("#entry-employee"),
    entryDate: $("#entry-date"),
    entryTime: $("#entry-time"),
    entryType: $("#entry-type"),
    entryNote: $("#entry-note"),
    entrySave: $("#entry-save"),
    dayModal: $("#day-modal"),
    dayTitle: $("#day-title"),
    daySubtitle: $("#day-subtitle"),
    dayBody: $("#day-body"),
    dayAdd: $("#day-add"),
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
    toastTimer = setTimeout(() => el.toast.classList.remove("is-open"), 3800);
  }

  function formatMinutes(mins) {
    const value = Math.max(0, Math.round(Number(mins) || 0));
    return `${Math.floor(value / 60)} h ${String(value % 60).padStart(2, "0")} m`;
  }

  function hhmmToday() {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: TZ,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date());
  }

  function todayISO() {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  }

  function longDate(date) {
    return new Date(`${date}T12:00:00Z`).toLocaleDateString("es-AR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  }

  function monthLabel(month) {
    return new Date(`${month}-15T12:00:00Z`).toLocaleDateString("es-AR", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  }

  function scheduleLabel(schedule) {
    if (!schedule) return "Sin horario";
    return `${schedule.start} a ${schedule.end}`;
  }

  function statusBadge(day) {
    if (day.status === "in") return '<span class="badge badge--open">En curso</span>';
    if (day.status === "incomplete") {
      return '<span class="badge badge--open">Salida pendiente</span>';
    }
    if (day.status === "out") return '<span class="badge badge--out">Completa</span>';
    if (day.status === "absent") return '<span class="badge badge--absent">Ausente</span>';
    if (day.status === "pending") return '<span class="badge">Sin fichar</span>';
    if (day.status === "future") return '<span class="badge badge--rest">—</span>';
    return '<span class="badge badge--rest">Franco</span>';
  }

  function openModal(name) {
    const map = {
      employee: el.employeeModal,
      entry: el.entryModal,
      day: el.dayModal,
    };
    map[name]?.classList.add("is-open");
  }

  function closeModal(name) {
    const map = {
      employee: el.employeeModal,
      entry: el.entryModal,
      day: el.dayModal,
    };
    map[name]?.classList.remove("is-open");
  }

  function closeAllModals() {
    ["employee", "entry", "day"].forEach(closeModal);
  }

  /* ---------- Sesión ---------- */

  function showLogin() {
    el.appView.hidden = true;
    el.loginView.hidden = false;
    el.loginForm.reset();
    el.loginError.hidden = true;
    setTimeout(() => el.loginUser.focus(), 60);
  }

  function showApp() {
    el.loginView.hidden = true;
    el.appView.hidden = false;
    el.userName.textContent = state.user?.name || "";
    el.userInitial.textContent = (state.user?.name || "A").trim().charAt(0).toUpperCase();
  }

  async function loadSession() {
    try {
      const session = await api("/api/auth");
      state.user = session.user;
      if (session.user.role !== "admin") {
        location.replace("/portal/");
        return;
      }
      showApp();
      setTab("today");
    } catch {
      showLogin();
    }
  }

  /* ---------- Tabs ---------- */

  function setTab(name) {
    state.tab = name;
    for (const tab of el.tabs) {
      tab.classList.toggle("is-active", tab.dataset.tab === name);
    }
    for (const [key, section] of Object.entries(el.sections)) {
      section.hidden = key !== name;
    }
    if (name === "today") loadOverview();
    if (name === "employees") loadEmployees();
    if (name === "attendance") loadAttendance();
    if (name === "settings") loadSettings();
  }

  /* ---------- Hoy ---------- */

  async function loadOverview() {
    el.todayBody.innerHTML = '<tr><td colspan="7" class="empty">Cargando…</td></tr>';
    try {
      const data = await api("/api/admin/overview");
      state.overview = data;
      renderOverview();
    } catch (error) {
      handleError(error, el.todayBody, 7);
    }
  }

  function renderOverview() {
    const data = state.overview;
    if (!data) return;

    el.statPresent.textContent = data.counts.present;
    el.statOpen.textContent = data.counts.open;
    el.statLate.textContent = data.counts.late;
    el.statAbsent.textContent = data.counts.absent;
    el.todayLabel.textContent = longDate(data.date);
    el.subtitle.textContent = `Hoy · ${longDate(data.date)}`;

    el.geoAlert.hidden = Boolean(data.geofence?.enabled);

    if (!data.employees.length) {
      el.todayBody.innerHTML =
        '<tr><td colspan="7" class="empty">Todavía no hay empleados cargados.</td></tr>';
      return;
    }

    el.todayBody.innerHTML = data.employees
      .map((employee) => {
        const late =
          employee.lateMinutes > 0
            ? `<span class="badge badge--late">+${employee.lateMinutes} min</span>`
            : "";
        return `
          <tr>
            <td>
              <div class="table__name">
                <strong>${escapeHtml(employee.name)}</strong>
                <small>Legajo ${escapeHtml(employee.legajo)}${employee.position ? ` · ${escapeHtml(employee.position)}` : ""}</small>
              </div>
            </td>
            <td class="num">${scheduleLabel(employee.schedule)}</td>
            <td class="num">${employee.firstIn || "—"} ${late}</td>
            <td class="num">${employee.lastOut || "—"}</td>
            <td class="num">${employee.firstIn ? formatMinutes(employee.workedMinutes) : "—"}</td>
            <td>${statusBadge(employee)}</td>
            <td>
              <div class="table__actions">
                <button class="btn btn--ghost btn--sm" type="button" data-view-employee="${employee.id}">Ver mes</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  /* ---------- Empleados ---------- */

  async function loadEmployees() {
    el.employeesBody.innerHTML = '<tr><td colspan="6" class="empty">Cargando…</td></tr>';
    try {
      const data = await api("/api/admin/employees");
      state.employees = data.employees;
      renderEmployees();
      fillEmployeeSelects();
    } catch (error) {
      handleError(error, el.employeesBody, 6);
    }
  }

  function renderEmployees() {
    const term = (el.employeeSearch.value || "").trim().toLowerCase();
    const list = state.employees.filter((employee) => {
      if (!term) return true;
      return (
        employee.name.toLowerCase().includes(term) ||
        employee.legajo.toLowerCase().includes(term)
      );
    });

    if (!list.length) {
      el.employeesBody.innerHTML =
        '<tr><td colspan="6" class="empty">No hay empleados que coincidan.</td></tr>';
      return;
    }

    el.employeesBody.innerHTML = list
      .map(
        (employee) => `
        <tr>
          <td>
            <div class="table__name">
              <strong>${escapeHtml(employee.name)}</strong>
              <small>Legajo ${escapeHtml(employee.legajo)}${employee.position ? ` · ${escapeHtml(employee.position)}` : ""}</small>
            </div>
          </td>
          <td class="num">${scheduleLabel(employee.schedule)}</td>
          <td class="num">${escapeHtml(employee.username || employee.legajo)}</td>
          <td class="num">${employee.lastLoginAt ? formatMoment(employee.lastLoginAt) : "Nunca"}</td>
          <td>${employee.active ? '<span class="badge badge--in">Activo</span>' : '<span class="badge badge--absent">Baja</span>'}</td>
          <td>
            <div class="table__actions">
              <button class="btn btn--ghost btn--sm" type="button" data-edit-employee="${employee.id}">Editar</button>
            </div>
          </td>
        </tr>
      `
      )
      .join("");
  }

  function formatMoment(iso) {
    return new Date(iso).toLocaleString("es-AR", {
      timeZone: TZ,
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function fillEmployeeSelects() {
    const options = state.employees
      .map(
        (employee) =>
          `<option value="${employee.id}">${escapeHtml(employee.name)} · ${escapeHtml(employee.legajo)}</option>`
      )
      .join("");
    el.attEmployee.innerHTML = options;
    el.entryEmployee.innerHTML = state.employees
      .filter((employee) => employee.active)
      .map(
        (employee) =>
          `<option value="${employee.id}">${escapeHtml(employee.name)} · ${escapeHtml(employee.legajo)}</option>`
      )
      .join("");

    if (state.selectedEmployee) el.attEmployee.value = String(state.selectedEmployee);
  }

  function setScheduleForm(schedule) {
    const days = new Set(schedule?.days || [1, 2, 3, 4, 5]);
    for (const input of $$("input[type=checkbox]", el.schedDays)) {
      input.checked = days.has(Number(input.value));
    }
    el.schedStart.value = schedule?.start || "07:00";
    el.schedEnd.value = schedule?.end || "15:00";
    el.schedTolerance.value = schedule?.tolerance ?? 10;
  }

  function getScheduleForm() {
    return {
      days: $$("input[type=checkbox]", el.schedDays)
        .filter((input) => input.checked)
        .map((input) => Number(input.value)),
      start: el.schedStart.value,
      end: el.schedEnd.value,
      tolerance: Number(el.schedTolerance.value) || 0,
    };
  }

  function openNewEmployee() {
    state.editingId = null;
    el.empTitle.textContent = "Nuevo empleado";
    el.empForm.reset();
    el.empLegajo.disabled = false;
    el.empPin.value = "";
    el.empPin.placeholder = "Obligatorio: 6 números";
    el.empActiveWrap.hidden = true;
    el.empDeactivate.hidden = true;
    setScheduleForm(null);
    openModal("employee");
    setTimeout(() => el.empLegajo.focus(), 80);
  }

  async function openEditEmployee(id) {
    try {
      const data = await api(`/api/admin/employees/${id}`);
      const employee = data.employee;
      state.editingId = employee.id;
      el.empTitle.textContent = "Editar empleado";
      el.empLegajo.value = employee.legajo;
      el.empLegajo.disabled = true;
      el.empPin.value = "";
      el.empPin.placeholder = "Dejalo vacío para no cambiarlo";
      el.empFirst.value = employee.firstName;
      el.empLast.value = employee.lastName;
      el.empPosition.value = employee.position || "";
      el.empPhone.value = employee.phone || "";
      el.empActiveWrap.hidden = false;
      el.empActive.checked = employee.active;
      el.empDeactivate.hidden = !employee.active;
      setScheduleForm(employee.schedule);
      openModal("employee");
    } catch (error) {
      toast(error.message, "error");
    }
  }

  async function saveEmployee(event) {
    event.preventDefault();
    const payload = {
      legajo: el.empLegajo.value.trim(),
      pin: el.empPin.value.trim(),
      firstName: el.empFirst.value.trim(),
      lastName: el.empLast.value.trim(),
      position: el.empPosition.value.trim(),
      phone: el.empPhone.value.trim(),
      schedule: getScheduleForm(),
    };
    if (!state.editingId) {
      if (!/^\d{6}$/.test(payload.pin)) {
        toast("El PIN tiene que ser de 6 números.", "error");
        return;
      }
    } else {
      payload.active = el.empActive.checked;
      if (payload.pin && !/^\d{6}$/.test(payload.pin)) {
        toast("El PIN tiene que ser de 6 números.", "error");
        return;
      }
    }

    el.empSave.disabled = true;
    el.empSave.textContent = "Guardando…";
    try {
      if (state.editingId) {
        await api(`/api/admin/employees/${state.editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        toast("Empleado actualizado");
      } else {
        await api("/api/admin/employees", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast("Empleado creado");
      }
      closeModal("employee");
      await loadEmployees();
      if (state.tab === "today") loadOverview();
    } catch (error) {
      toast(error.message, "error");
    } finally {
      el.empSave.disabled = false;
      el.empSave.textContent = "Guardar";
    }
  }

  async function deactivateEmployee() {
    if (!state.editingId) return;
    const employee = state.employees.find((e) => e.id === state.editingId);
    if (!confirm(`¿Dar de baja a ${employee?.name || "este empleado"}? Sus fichajes se conservan.`)) {
      return;
    }
    try {
      await api(`/api/admin/employees/${state.editingId}`, { method: "DELETE" });
      toast("Empleado dado de baja");
      closeModal("employee");
      await loadEmployees();
    } catch (error) {
      toast(error.message, "error");
    }
  }

  /* ---------- Asistencia ---------- */

  async function loadAttendance() {
    if (!state.employees.length) {
      try {
        const data = await api("/api/admin/employees");
        state.employees = data.employees;
        fillEmployeeSelects();
      } catch (error) {
        toast(error.message, "error");
        return;
      }
    }

    if (!state.selectedEmployee && state.employees.length) {
      state.selectedEmployee = state.employees[0].id;
    }
    el.attEmployee.value = String(state.selectedEmployee || "");
    el.attMonth.value = state.month;

    if (!state.selectedEmployee) {
      el.attEmpty.hidden = false;
      el.calendar.innerHTML = "";
      return;
    }

    el.calendar.innerHTML = '<p class="skeleton">Cargando…</p>';
    try {
      const data = await api(
        `/api/admin/attendance?employee_id=${state.selectedEmployee}&month=${state.month}`
      );
      state.attendance = data;
      renderAttendance();
    } catch (error) {
      el.calendar.innerHTML = `<p class="empty">${escapeHtml(error.message)}</p>`;
    }
  }

  function renderAttendance() {
    const data = state.attendance;
    if (!data) return;

    el.attEmpty.hidden = true;
    el.attTitle.textContent = data.employee.name;
    el.attSubtitle.textContent = `${monthLabel(data.month)} · ${scheduleLabel(data.employee.schedule)}`;
    el.attDays.textContent = data.totals.daysWorked;
    el.attHours.textContent = formatMinutes(data.totals.workedMinutes);
    el.attLate.textContent = data.totals.lateCount;
    el.attAbsent.textContent = data.totals.absences;

    const [year, month] = data.month.split("-").map(Number);
    const first = new Date(Date.UTC(year, month - 1, 1));
    const offset = (first.getUTCDay() + 6) % 7; // lunes = 0
    const heads = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]
      .map((label) => `<div class="calendar__head">${label}</div>`)
      .join("");

    const cells = [];
    for (let i = 0; i < offset; i++) {
      cells.push('<div class="calendar__day calendar__day--empty"></div>');
    }

    for (const day of data.days) {
      const num = Number(day.date.slice(8, 10));
      const classes = ["calendar__day"];
      if (day.status === "absent") classes.push("calendar__day--absent");
      else if (day.firstIn && day.lateMinutes > 0) classes.push("calendar__day--late");
      else if (day.status === "in" || day.status === "incomplete") {
        classes.push("calendar__day--in");
      } else if (day.status === "rest" || day.status === "before") classes.push("calendar__day--rest");

      let times = "";
      if (day.firstIn) {
        times = `<div class="calendar__times">
            <strong>${day.firstIn} → ${day.lastOut || "—"}</strong>
            <span class="calendar__hours">${formatMinutes(day.workedMinutes)}</span>
          </div>`;
      } else if (day.status === "absent") {
        times = '<div class="calendar__times">Ausente</div>';
      }

      cells.push(`
        <div class="${classes.join(" ")}" ${day.status !== "future" ? `data-day="${day.date}"` : ""}>
          <div class="calendar__num">${num}${day.lateMinutes > 0 ? `<small>+${day.lateMinutes}′</small>` : ""}</div>
          ${times}
        </div>
      `);
    }

    el.calendar.innerHTML = heads + cells.join("");
  }

  function openDay(date) {
    const day = state.attendance?.days.find((d) => d.date === date);
    if (!day) return;

    el.dayTitle.textContent = longDate(date);
    el.daySubtitle.textContent = `${state.attendance.employee.name} · ${scheduleLabel(day.schedule)}`;
    el.dayModal.dataset.date = date;

    if (!day.entries.length) {
      el.dayBody.innerHTML = '<p class="empty">No hay fichajes registrados este día.</p>';
      return;
    }

    el.dayBody.innerHTML = day.entries
      .map((entry) => {
        const note = entry.note ? `<div class="field-note">${escapeHtml(entry.note)}</div>` : "";
        const source =
          entry.source === "manual"
            ? "Corrección manual"
            : entry.source === "web"
              ? "Desde el portal"
              : escapeHtml(entry.source);
        return `
          <div class="inline-list" style="justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--line-2)">
            <span>
              <strong>${entry.type === "in" ? "Entrada" : "Salida"} ${entry.time}</strong>
              <span style="display:block;font-size:11px">${source}${entry.distance != null ? ` · ${entry.distance} m` : ""}</span>
              ${note}
            </span>
            ${
              entry.voided
                ? '<span class="badge badge--absent">Anulado</span>'
                : `<button class="btn btn--danger btn--sm" type="button" data-void-entry="${entry.id}">Anular</button>`
            }
          </div>
        `;
      })
      .join("");

    openModal("day");
  }

  async function voidEntry(id) {
    if (!confirm("¿Anular este fichaje? Queda registrado en la auditoría.")) return;
    try {
      await api("/api/admin/attendance", {
        method: "POST",
        body: JSON.stringify({ voidEntryId: id }),
      });
      toast("Fichaje anulado");
      closeModal("day");
      await loadAttendance();
      if (state.tab === "today") loadOverview();
    } catch (error) {
      toast(error.message, "error");
    }
  }

  function openEntryForm(prefill = {}) {
    el.entryForm.reset();
    el.entryDate.value = prefill.date || todayISO();
    el.entryTime.value = prefill.time || hhmmToday();
    el.entryType.value = prefill.type || "in";
    if (prefill.employeeId) el.entryEmployee.value = String(prefill.employeeId);
    openModal("entry");
  }

  async function saveEntry(event) {
    event.preventDefault();
    const payload = {
      employee_id: Number(el.entryEmployee.value),
      date: el.entryDate.value,
      time: el.entryTime.value,
      type: el.entryType.value,
      note: el.entryNote.value.trim(),
    };
    el.entrySave.disabled = true;
    el.entrySave.textContent = "Agregando…";
    try {
      await api("/api/admin/attendance", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      toast("Fichaje agregado");
      closeModal("entry");
      state.selectedEmployee = payload.employee_id;
      await loadAttendance();
      if (state.tab === "today") loadOverview();
    } catch (error) {
      toast(error.message, "error");
    } finally {
      el.entrySave.disabled = false;
      el.entrySave.textContent = "Agregar";
    }
  }

  /* ---------- Configuración ---------- */

  async function loadSettings() {
    try {
      const data = await api("/api/admin/settings");
      el.geoLat.value = data.geofence.lat ?? "";
      el.geoLng.value = data.geofence.lng ?? "";
      el.geoRadius.value = data.geofence.radius ?? 250;
      el.geoEnabled.checked = Boolean(data.geofence.enabled);
      updateGeoStatus(data.geofence);
    } catch (error) {
      toast(error.message, "error");
    }
  }

  function updateGeoStatus(geofence) {
    if (geofence.enabled) {
      el.geoStatus.innerHTML = `<strong>Activa.</strong> Radio de ${geofence.radius} m alrededor de la empresa.`;
    } else if (geofence.lat != null && geofence.lng != null) {
      el.geoStatus.innerHTML = "<strong>Configurada, pero desactivada.</strong>";
    } else {
      el.geoStatus.textContent = "Configurá la ubicación estando en la empresa.";
    }
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      toast("Tu navegador no permite obtener la ubicación.", "error");
      return;
    }
    el.geoUse.disabled = true;
    el.geoUse.textContent = "Ubicando…";
    navigator.geolocation.getCurrentPosition(
      (position) => {
        el.geoLat.value = position.coords.latitude.toFixed(7);
        el.geoLng.value = position.coords.longitude.toFixed(7);
        el.geoStatus.innerHTML = `<strong>Ubicación tomada.</strong> Precisión ±${Math.round(position.coords.accuracy)} m. Guardá para aplicar.`;
        el.geoUse.disabled = false;
        el.geoUse.textContent = "Usar mi ubicación actual";
      },
      () => {
        toast("No pudimos obtener tu ubicación. Probá de nuevo.", "error");
        el.geoUse.disabled = false;
        el.geoUse.textContent = "Usar mi ubicación actual";
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
    );
  }

  async function saveSettings(event) {
    event.preventDefault();
    const payload = {
      enabled: el.geoEnabled.checked,
      lat: Number(el.geoLat.value),
      lng: Number(el.geoLng.value),
      radius: Number(el.geoRadius.value),
    };
    if (payload.enabled && (!Number.isFinite(payload.lat) || !Number.isFinite(payload.lng))) {
      toast("Cargá la latitud y la longitud antes de activar la geocerca.", "error");
      return;
    }
    el.geoSave.disabled = true;
    el.geoSave.textContent = "Guardando…";
    try {
      await api("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      toast("Configuración guardada");
      await loadSettings();
    } catch (error) {
      toast(error.message, "error");
    } finally {
      el.geoSave.disabled = false;
      el.geoSave.textContent = "Guardar configuración";
    }
  }

  /* ---------- Auxiliares ---------- */

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function handleError(error, target, colspan) {
    if (error.status === 401) {
      state.user = null;
      showLogin();
      return;
    }
    target.innerHTML = `<tr><td colspan="${colspan}" class="empty">${escapeHtml(error.message)}</td></tr>`;
  }

  /* ---------- Eventos ---------- */

  el.loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    el.loginError.hidden = true;
    el.loginSubmit.disabled = true;
    el.loginSubmit.textContent = "Ingresando…";
    try {
      const result = await api("/api/auth", {
        method: "POST",
        body: JSON.stringify({
          username: el.loginUser.value.trim(),
          password: el.loginPass.value,
        }),
      });
      if (result.user.role !== "admin") {
        location.href = "/portal/";
        return;
      }
      state.user = result.user;
      el.loginForm.reset();
      showApp();
      setTab("today");
    } catch (error) {
      el.loginError.textContent = error.message;
      el.loginError.hidden = false;
    } finally {
      el.loginSubmit.disabled = false;
      el.loginSubmit.textContent = "Ingresar";
    }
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

  for (const tab of el.tabs) {
    tab.addEventListener("click", () => setTab(tab.dataset.tab));
  }

  document.addEventListener("click", (event) => {
    const target = event.target.closest("[data-go-tab]");
    if (target) {
      event.preventDefault();
      setTab(target.dataset.goTab);
    }
  });

  el.refreshToday.addEventListener("click", loadOverview);

  el.employeeSearch.addEventListener("input", renderEmployees);
  el.newEmployee.addEventListener("click", openNewEmployee);
  el.empForm.addEventListener("submit", saveEmployee);
  el.empDeactivate.addEventListener("click", deactivateEmployee);

  el.attEmployee.addEventListener("change", () => {
    state.selectedEmployee = Number(el.attEmployee.value);
    loadAttendance();
  });
  el.attMonth.addEventListener("change", () => {
    if (el.attMonth.value) {
      state.month = el.attMonth.value;
      loadAttendance();
    }
  });
  el.attExport.addEventListener("click", () => {
    window.location.href = `/api/admin/export?month=${encodeURIComponent(state.month)}`;
  });
  el.addEntry.addEventListener("click", () =>
    openEntryForm({ employeeId: state.selectedEmployee })
  );

  el.calendar.addEventListener("click", (event) => {
    const cell = event.target.closest("[data-day]");
    if (cell) openDay(cell.dataset.day);
  });

  el.dayAdd.addEventListener("click", () => {
    closeModal("day");
    openEntryForm({
      date: el.dayModal.dataset.date,
      employeeId: state.selectedEmployee,
    });
  });

  el.dayBody.addEventListener("click", (event) => {
    const button = event.target.closest("[data-void-entry]");
    if (button) voidEntry(Number(button.dataset.voidEntry));
  });

  el.entryForm.addEventListener("submit", saveEntry);
  el.geoForm.addEventListener("submit", saveSettings);
  el.geoUse.addEventListener("click", useCurrentLocation);

  el.todayBody.addEventListener("click", (event) => {
    const button = event.target.closest("[data-view-employee]");
    if (!button) return;
    state.selectedEmployee = Number(button.dataset.viewEmployee);
    setTab("attendance");
  });

  el.employeesBody.addEventListener("click", (event) => {
    const button = event.target.closest("[data-edit-employee]");
    if (button) openEditEmployee(Number(button.dataset.editEmployee));
  });

  $$("[data-close]").forEach((button) => {
    button.addEventListener("click", () => closeModal(button.dataset.close));
  });

  for (const modal of [el.employeeModal, el.entryModal, el.dayModal]) {
    modal.addEventListener("click", (event) => {
      if (event.target === modal) modal.classList.remove("is-open");
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeAllModals();
  });

  /* ---------- Inicio ---------- */

  el.attMonth.value = state.month;
  loadSession();
})();
