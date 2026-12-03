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
    settings: null,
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
    loginView: $("#checking-view"),
    appView: $("#app-view"),
    userName: $("#user-name"),
    userInitial: $("#user-initial"),
    logout: $("#logout-btn"),
    themeToggle: $("#theme-toggle"),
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
    geoLocation: $("#geo-location"),
    geoAddress: $("#geo-address"),
    geoSearch: $("#geo-search"),
    geoLat: $("#geo-lat"),
    geoLng: $("#geo-lng"),
    geoRadius: $("#geo-radius"),
    geoEnabled: $("#geo-enabled"),
    geoUse: $("#geo-use"),
    geoStatus: $("#geo-status"),
    geoSave: $("#geo-save"),
    geoSummaryBody: $("#geo-summary-body"),
    employeeModal: $("#employee-modal"),
    empTitle: $("#emp-title"),
    empForm: $("#employee-form"),
    empLegajo: $("#emp-legajo"),
    empPin: $("#emp-pin"),
    empFirst: $("#emp-first"),
    empLast: $("#emp-last"),
    empPosition: $("#emp-position"),
    empLocation: $("#emp-location"),
    empPhone: $("#emp-phone"),
    schedDays: $("#sched-days"),
    schedStart: $("#sched-start"),
    schedEnd: $("#sched-end"),
    schedTolerance: $("#sched-tolerance"),
    empActiveWrap: $("#emp-active-wrap"),
    empActive: $("#emp-active"),
    empLeave: $("#emp-leave"),
    empLeaveUntilWrap: $("#emp-leave-until-wrap"),
    empLeaveUntil: $("#emp-leave-until"),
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

  function punchLocation(entry) {
    if (!entry || !entry.mapsUrl) return "";
    return `<a class="geo-link" href="${entry.mapsUrl}" target="_blank" rel="noopener">Ver ubicación</a>`;
  }

  function shortDate(value) {
    if (!value) return "";
    const [year, month, day] = String(value).slice(0, 10).split("-");
    return `${day}/${month}`;
  }

  function statusBadge(day) {
    const late = Number(day.lateMinutes || 0) > 0;
    if (day.status === "in")
      return `<span class="badge ${late ? "badge--late" : "badge--in"}">En curso</span>`;
    if (day.status === "incomplete")
      return `<span class="badge ${late ? "badge--late" : "badge--in"}">Salida pendiente</span>`;
    if (day.status === "out")
      return `<span class="badge ${late ? "badge--late" : "badge--in"}">Completa</span>`;
    if (day.status === "leave") {
      const until = day.leaveUntil ? ` <small class="badge-note">vuelve ${shortDate(day.leaveUntil)}</small>` : "";
      return `<span class="badge badge--leave">Licencia</span>${until}`;
    }
    if (day.status === "absent") return '<span class="badge badge--absent">Ausente</span>';
    if (day.status === "pending") return '<span class="badge">Sin fichar</span>';
    if (day.status === "fuera") return '<span class="badge badge--rest">Fuera de horario</span>';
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

  function goToPortal(expired = false) {
    location.replace(expired ? "/portal/?expirado=1" : "/portal/");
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
        goToPortal();
        return;
      }
      showApp();
      setTab("today");
    } catch {
      goToPortal();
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
    if (state.todayTimer) {
      clearInterval(state.todayTimer);
      state.todayTimer = null;
    }
    if (name === "today") {
      loadOverview();
      state.todayTimer = setInterval(() => {
        if (state.tab === "today" && !document.hidden) loadOverview();
      }, 60000);
    }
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

    const allEnabled = data.geofences && Object.values(data.geofences).every((g) => g?.enabled);
    el.geoAlert.hidden = Boolean(allEnabled);

    if (!data.employees.length) {
      el.todayBody.innerHTML =
        '<tr><td colspan="7" class="empty">Todavía no hay empleados cargados.</td></tr>';
      return;
    }

    const groups = groupByLocation(data.employees);
    el.todayBody.innerHTML = groups
      .map(([location, items]) => {
        const rows = items
          .map((employee) => {
            const late =
              employee.lateMinutes > 0
                ? `<span class="badge badge--late">+${employee.lateMinutes} min</span>`
                : "";
            const entries = employee.entries || [];
            const inEntry = entries.find((entry) => entry.type === "in");
            const outEntry = [...entries].reverse().find((entry) => entry.type === "out");
            return `
          <tr>
            <td data-label="Empleado">
              <div class="table__name">
                <strong>${escapeHtml(employee.name)}</strong>
                <small>Legajo ${escapeHtml(employee.legajo)}${employee.position ? ` · ${escapeHtml(employee.position)}` : ""}</small>
              </div>
            </td>
            <td class="num" data-label="Horario">${scheduleLabel(employee.schedule)}</td>
            <td class="num" data-label="Entrada">${employee.firstIn ? `${employee.firstIn} ${late}${punchLocation(inEntry)}` : "—"}</td>
            <td class="num" data-label="Salida">${employee.lastOut ? `${employee.lastOut}${punchLocation(outEntry)}` : "—"}</td>
            <td class="num" data-label="Horas">${employee.firstIn ? formatMinutes(employee.workedMinutes) : "—"}</td>
            <td data-label="Estado">${statusBadge(employee)}</td>
            <td data-label="">
              <div class="table__actions">
                <button class="btn btn--ghost btn--sm" type="button" data-view-employee="${employee.id}">Ver mes</button>
              </div>
            </td>
          </tr>
        `;
          })
          .join("");
        return `
        <tr class="group-row group-row--${locationClass(location)}">
          <td colspan="7"><strong>${escapeHtml(location || "Sin ubicación")}</strong></td>
        </tr>
        ${rows}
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

    const groups = groupByLocation(list);
    el.employeesBody.innerHTML = groups
      .map(([location, items]) => {
        const rows = items
          .map((employee) => {
            const state = !employee.active
              ? '<span class="badge badge--absent">Baja</span>'
              : employee.onLeave
                ? statusBadge({ status: "leave", leaveUntil: employee.leaveUntil })
                : '<span class="badge badge--in">Activo</span>';
            return `
        <tr>
          <td data-label="Empleado">
            <div class="table__name">
              <strong>${escapeHtml(employee.name)}</strong>
              <small>Legajo ${escapeHtml(employee.legajo)}</small>
            </div>
          </td>
          <td class="num" data-label="Puesto">${escapeHtml(employee.position || "—")}</td>
          <td class="num" data-label="Ubicación">${escapeHtml(employee.location || "—")}</td>
          <td class="num" data-label="Usuario">${escapeHtml(employee.username || employee.legajo)}</td>
          <td class="num" data-label="PIN">${escapeHtml(employee.password || "—")}</td>
          <td class="num" data-label="Último ingreso">${employee.lastLoginAt ? formatMoment(employee.lastLoginAt) : "Nunca"}</td>
          <td data-label="Estado">${state}</td>
          <td data-label="">
            <div class="table__actions">
              <button class="btn btn--ghost btn--sm" type="button" data-edit-employee="${employee.id}">Editar</button>
            </div>
          </td>
        </tr>
      `;
          })
          .join("");
        return `
        <tr class="group-row group-row--${locationClass(location)}">
          <td colspan="8"><strong>${escapeHtml(location || "Sin ubicación")}</strong></td>
        </tr>
        ${rows}
      `;
      })
      .join("");
  }

  function locationClass(location) {
    if (location === "Buenos Aires") return "ba";
    if (location === "Mar del Plata") return "mdq";
    return "other";
  }

  function groupByLocation(list) {
    const order = ["Buenos Aires", "Mar del Plata"];
    const groups = new Map();
    for (const employee of list) {
      const key = employee.location || "Sin ubicación";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(employee);
    }
    const sorted = [...groups.entries()].sort((a, b) => {
      const ia = order.indexOf(a[0]);
      const ib = order.indexOf(b[0]);
      const ra = ia === -1 ? 99 : ia;
      const rb = ib === -1 ? 99 : ib;
      if (ra !== rb) return ra - rb;
      return String(a[0]).localeCompare(String(b[0]));
    });
    return sorted;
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

  function syncLeaveFields() {
    const checked = el.empLeave.checked;
    el.empLeaveUntilWrap.hidden = !checked;
    el.empLeaveUntil.disabled = !checked;
    if (!checked) el.empLeaveUntil.value = "";
  }

  function openNewEmployee() {
    state.editingId = null;
    el.empTitle.textContent = "Nuevo empleado";
    el.empForm.reset();
    el.empLegajo.disabled = false;
    el.empPin.value = "";
    el.empPin.placeholder = "Obligatorio: 6 números";
    el.empActiveWrap.hidden = true;
    el.empLeave.checked = false;
    el.empLeaveUntil.value = "";
    syncLeaveFields();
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
      el.empPin.placeholder = employee.password ? `Actual: ${employee.password} (dejalo vacío para no cambiarlo)` : "Dejalo vacío para no cambiarlo";
      el.empFirst.value = employee.firstName;
      el.empLast.value = employee.lastName;
      el.empPosition.value = employee.position || "";
      el.empLocation.value = employee.location || "";
      el.empPhone.value = employee.phone || "";
      el.empActiveWrap.hidden = false;
      el.empActive.checked = employee.active;
      el.empLeave.checked = Boolean(employee.onLeave);
      el.empLeaveUntil.value = employee.leaveUntil || "";
      syncLeaveFields();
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
      location: el.empLocation.value.trim(),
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
      payload.onLeave = el.empLeave.checked;
      payload.leaveUntil = el.empLeave.checked ? el.empLeaveUntil.value || "" : "";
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
      else if (day.status === "leave") classes.push("calendar__day--leave");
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
      } else if (day.status === "leave") {
        times = '<div class="calendar__times">Licencia</div>';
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
        const location = entry.mapsUrl
          ? `<div class="entry-geo">
              <a href="${entry.mapsUrl}" target="_blank" rel="noopener">Ver ubicación en el mapa</a>
              <small>${[
                entry.accuracy != null ? `precisión ±${entry.accuracy} m` : "",
                entry.distance != null ? `${entry.distance} m de la empresa` : "",
                `${entry.latitude.toFixed(5)}, ${entry.longitude.toFixed(5)}`,
              ]
                .filter(Boolean)
                .join(" · ")}</small>
            </div>`
          : "";
        return `
          <div class="inline-list" style="justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--line-2)">
            <span>
              <strong>${entry.type === "in" ? "Entrada" : "Salida"} ${entry.time}</strong>
              <span style="display:block;font-size:11px">${source}${entry.distance != null ? ` · ${entry.distance} m` : ""}</span>
              ${note}
              ${location}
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
      state.settings = data;
      const location = el.geoLocation.value;
      const geo = data.geofences?.[location] || {};
      el.geoAddress.value = data.addresses?.[location] || "";
      el.geoLat.value = geo.lat ?? "";
      el.geoLng.value = geo.lng ?? "";
      el.geoRadius.value = geo.radius ?? 250;
      el.geoEnabled.checked = Boolean(geo.enabled);
      updateGeoStatus(geo);
      renderGeoSummary(data);
    } catch (error) {
      toast(error.message, "error");
    }
  }

  function updateGeoStatus(geofence) {
    if (geofence?.enabled) {
      el.geoStatus.innerHTML = `<strong>Activa.</strong> Radio de ${geofence.radius} m.`;
    } else if (geofence?.lat != null && geofence?.lng != null) {
      el.geoStatus.innerHTML = "<strong>Configurada, pero desactivada.</strong>";
    } else {
      el.geoStatus.textContent = "Configurá la ubicación estando en la empresa.";
    }
  }

  async function searchAddress() {
    const address = el.geoAddress.value.trim();
    if (!address) {
      toast("Ingresá una dirección primero.", "error");
      return;
    }
    el.geoSearch.disabled = true;
    el.geoSearch.textContent = "Buscando…";
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(address)}`,
        { headers: { "Accept-Language": "es" } }
      );
      const results = await response.json();
      if (!Array.isArray(results) || !results.length) {
        toast("No encontramos esa dirección. Probá con más detalle.", "error");
        return;
      }
      el.geoLat.value = Number(results[0].lat).toFixed(7);
      el.geoLng.value = Number(results[0].lon).toFixed(7);
      el.geoStatus.innerHTML = `<strong>Ubicación encontrada.</strong> Revisá las coordenadas y guardá.`;
    } catch (error) {
      toast("No pudimos buscar la dirección. Cargá latitud y longitud manualmente.", "error");
    } finally {
      el.geoSearch.disabled = false;
      el.geoSearch.textContent = "Buscar";
    }
  }

  async function useCurrentLocation() {
    if (!navigator.geolocation) {
      toast("Tu navegador no permite obtener la ubicación.", "error");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        el.geoLat.value = position.coords.latitude.toFixed(7);
        el.geoLng.value = position.coords.longitude.toFixed(7);
        el.geoStatus.innerHTML = `<strong>Ubicación tomada.</strong> Precisión ±${Math.round(position.coords.accuracy)} m. Guardá para aplicar.`;
      },
      () => {
        toast("No pudimos obtener tu ubicación. Probá de nuevo.", "error");
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
    );
  }

  async function saveSettings(event) {
    event.preventDefault();
    const location = el.geoLocation.value;
    const payload = {
      location,
      enabled: el.geoEnabled.checked,
      lat: el.geoLat.value.trim() === "" ? null : Number(el.geoLat.value),
      lng: el.geoLng.value.trim() === "" ? null : Number(el.geoLng.value),
      radius: Number(el.geoRadius.value),
      address: el.geoAddress.value.trim(),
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
      if (state.tab === "today") loadOverview();
    } catch (error) {
      toast(error.message, "error");
    } finally {
      el.geoSave.disabled = false;
      el.geoSave.textContent = "Guardar configuración";
    }
  }

  function renderGeoSummary(data) {
    const locations = ["Buenos Aires", "Mar del Plata"];
    el.geoSummaryBody.innerHTML = locations
      .map((location) => {
        const geo = data.geofences?.[location] || {};
        const address = data.addresses?.[location] || "";
        const coords =
          geo.lat != null && geo.lng != null ? `${geo.lat}, ${geo.lng}` : "Sin configurar";
        return `
        <tr>
          <td><strong>${escapeHtml(location)}</strong>${address ? `<br><small>${escapeHtml(address)}</small>` : ""}</td>
          <td>${geo.enabled ? '<span class="badge badge--in">Activa</span>' : '<span class="badge badge--absent">Inactiva</span>'}</td>
          <td class="num">${geo.radius || 250} m</td>
          <td class="num">${coords}</td>
        </tr>
      `;
      })
      .join("");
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
      goToPortal(true);
      return;
    }
    target.innerHTML = `<tr><td colspan="${colspan}" class="empty">${escapeHtml(error.message)}</td></tr>`;
  }

  /* ---------- Eventos ---------- */

  el.logout.addEventListener("click", async () => {
    try {
      await api("/api/auth", { method: "DELETE" });
    } catch {
      /* nada */
    }
    state.user = null;
    goToPortal();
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
  el.empLeave.addEventListener("change", syncLeaveFields);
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
  el.geoSearch.addEventListener("click", searchAddress);
  el.geoUse.addEventListener("click", useCurrentLocation);
  el.geoLocation.addEventListener("change", loadSettings);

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
