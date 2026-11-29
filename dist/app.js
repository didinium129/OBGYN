"use strict";

const icons = {
  flower: '<path d="M12 12C5 12 4 8 6 6s6-1 6 6c0-7 4-8 6-6s1 6-6 6c7 0 8 4 6 6s-6 1-6-6c0 7-4 8-6 6s-1-6 6-6Z"/><circle cx="12" cy="12" r="1"/>',
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-7h6v7"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  clipboard: '<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="8" y="3" width="8" height="4" rx="1"/><path d="M9 12h6m-6 4h6"/>',
  notebook: '<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M3 7h4m-4 5h4m-4 5h4m3-9h6m-6 4h6"/>',
  book: '<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14"/>',
  message: '<path d="M4 4h16v12h-9l-5 4v-4H4zM8 8h8m-8 4h5"/>',
  sprout: '<path d="M12 21v-8m0 2c1-5 4-7 9-7 0 5-3 8-9 8m0-3c0-5-3-8-9-8 0 5 3 8 9 8Z"/>',
  user: '<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  "chevron-down": '<path d="m6 9 6 6 6-6"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>',
  heart: '<path d="M20.8 9c0 4.3-8.8 9-8.8 9s-8.8-4.7-8.8-9a4.3 4.3 0 0 1 8.8-1.1A4.3 4.3 0 0 1 20.8 9Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="m14 5 5 5M4 20l4-.8L21 6l-4-4L4 15z"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  trash: '<path d="M4 7h16m-10 4v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  external: '<path d="M13 5h6v6m0-6-9 9m8-1v6H5V6h6"/>'
};

const pages = {
  overview: "Overview", schedule: "Schedule", guides: "Rotation Guides", "text-pass": "Text Pass", log: "Learning Log",
  notes: "Study Notes", resources: "Resources"
};
const types = {
  "Labor & delivery": "sage", "Clinic": "rose", "Operating room": "honey",
  "Teaching": "lavender", "Other": "sage"
};
const oldDemoShifts = [
  { id: "s1", date: "2026-11-30", title: "Labor & delivery rounds", time: "07:00", location: "L&D unit", type: "Labor & delivery" },
  { id: "s2", date: "2026-12-01", title: "Antenatal clinic", time: "09:00", location: "Outpatient clinic", type: "Clinic" },
  { id: "s3", date: "2026-12-03", title: "Gynecology OR", time: "07:30", location: "Main OR", type: "Operating room" }
];
const defaults = {
  rotation: { startMonth: "2026-12", start: "", end: "2027-01-31" },
  shifts: [],
  tasks: [
    { id: "t1", title: "Review the stages of labor", detail: "Obstetrics", done: true },
    { id: "t2", title: "Practice an antenatal history", detail: "Clinical skills", done: false },
    { id: "t3", title: "Prepare for gynecology OR", detail: "Gynecology", done: false },
    { id: "t4", title: "Write a weekly reflection", detail: "Learning log", done: false }
  ],
  log: [],
  notes: []
};

const storageKey = "rotation-room-v1";
let state = structuredClone(defaults);
try {
  const previous = JSON.parse(localStorage.getItem(storageKey));
  if (previous && typeof previous === "object") {
    const saved = { ...state, ...previous };
    if (saved.rotation.weeks) {
      const { start, weeks } = saved.rotation;
      if (start === "2026-11-30" && weeks === 4) {
        saved.rotation = { ...defaults.rotation };
      } else {
        const end = new Date(Date.parse(start) + (weeks * 7 - 1) * 86400000);
        saved.rotation = { startMonth: start.slice(0, 7), start, end: end.toISOString().slice(0, 10) };
      }
      saved.shifts = saved.shifts.filter(shift => !oldDemoShifts.some(demo =>
        Object.entries(demo).every(([key, value]) => shift[key] === value)
      ));
    }
    state = saved;
  }
} catch { /* The workspace still works for this session when storage is unavailable. */ }

const page = document.querySelector("#page");
const dialog = document.querySelector("#editor");
const fields = document.querySelector("#fields");
const form = document.querySelector("#editor-form");
const toast = document.querySelector(".toast");
let editing;
let toastTimer;

function icon(name, classes = "") {
  return `<span class="${classes}" data-icon="${name}"></span>`;
}

function fillIcons(root = document) {
  for (const element of root.querySelectorAll("[data-icon]:empty")) {
    element.setAttribute("aria-hidden", "true");
    element.innerHTML = `<svg viewBox="0 0 24 24" focusable="false">${icons[element.dataset.icon]}</svg>`;
  }
}

function escapeText(value = "") {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value).replace(/[&<>"']/g, character => entities[character]);
}

function formatDate(date, options) {
  return new Intl.DateTimeFormat("en", { timeZone: "UTC", ...options }).format(new Date(`${date}T00:00:00Z`));
}

function today() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function timeLabel(time) {
  if (!time) return "";
  const [hour, minute] = time.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

function orderedShifts() {
  return [...state.shifts].sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
}

function rotationDates() {
  const { startMonth, start, end } = state.rotation;
  const from = start
    ? formatDate(start, { dateStyle: "long" })
    : formatDate(startMonth + "-01", { month: "long", year: "numeric" });
  return `${from} – ${formatDate(end, { dateStyle: "long" })}`;
}

function rotationStatus() {
  const { startMonth, start, end } = state.rotation;
  const date = today();
  if (date > end) return "Completed";
  if (date < (start || startMonth + "-01")) return "Upcoming";
  if (!start) {
    const from = formatDate(startMonth + "-01", { month: "short" });
    return startMonth === end.slice(0, 7) ? from : `${from}–${formatDate(end, { month: "short" })}`;
  }
  const days = (Date.parse(date) - Date.parse(start)) / 86400000;
  return `Week ${Math.floor(days / 7) + 1}`;
}

function announce(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2800);
}

function save(message) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    if (message) announce(message);
  } catch {
    announce("Changes are saved for this session only.");
  }
  render();
}

function getRoute() {
  const route = location.hash.slice(1).split("/")[0];
  return Object.hasOwn(pages, route) ? route : "overview";
}

function primaryButton(label, kind) {
  return `<button class="button button-primary" type="button" data-new="${kind}">${icon("plus")}${label}</button>`;
}

function actions(kind, id, title) {
  return `<div class="row-actions">
    <button class="icon-button" type="button" data-edit="${kind}" data-id="${escapeText(id)}" aria-label="Edit ${escapeText(title)}">${icon("edit")}</button>
    <button class="icon-button" type="button" data-remove="${kind}" data-id="${escapeText(id)}" aria-label="Delete ${escapeText(title)}">${icon("trash")}</button>
  </div>`;
}

function shiftRows(shifts, editable = false) {
  if (!shifts.length) return '<p class="empty">Your duty schedule is pending. Add shifts when your assignments are available.</p>';
  return `<ul class="shift-list">${shifts.map(shift => {
    const date = formatDate(shift.date, { weekday: "short" });
    const detail = [timeLabel(shift.time), shift.location].filter(Boolean).join(" · ");
    return `<li class="shift">
      <time class="shift-date ${shift.date === today() ? "current" : ""}" datetime="${shift.date}" title="${formatDate(shift.date, { dateStyle: "long" })}">
        <small>${date}</small><b>${formatDate(shift.date, { day: "numeric" })}</b>
      </time>
      <div><strong>${escapeText(shift.title)}</strong><p>${editable ? formatDate(shift.date, { month: "short", day: "numeric" }) + " · " : ""}${escapeText(detail)}</p></div>
      <div class="row-actions"><span class="tag ${types[shift.type]}">${escapeText(shift.type)}</span>${editable ? actions("shifts", shift.id, shift.title) : ""}</div>
    </li>`;
  }).join("")}</ul>`;
}

function taskRows(tasks, editable = false) {
  if (!tasks.length) return '<p class="empty">No study tasks yet.</p>';
  return `<ul class="task-list">${tasks.map(task => `<li class="task">
    <label><input type="checkbox" data-task="${escapeText(task.id)}" ${task.done ? "checked" : ""}>
      <span><strong>${escapeText(task.title)}</strong>${task.detail ? `<small>${escapeText(task.detail)}</small>` : ""}</span>
    </label>${editable ? actions("tasks", task.id, task.title) : ""}
  </li>`).join("")}</ul>`;
}

function progress() {
  const done = state.tasks.filter(task => task.done).length;
  const width = state.tasks.length ? Math.round(done / state.tasks.length * 100) : 0;
  return `<div class="progress" aria-hidden="true"><span style="width:${width}%"></span></div><p class="progress-label">${done} of ${state.tasks.length} complete</p>`;
}

function overview() {
  const upcoming = orderedShifts().filter(shift => shift.date >= today());
  const shifts = upcoming.length ? upcoming.slice(0, 3) : orderedShifts().slice(-3);
  const taskCount = state.tasks.filter(task => task.done).length;
  const stats = [
    ["calendar", "", "Rotation", rotationStatus(), rotationDates()],
    ["clock", "rose", "Upcoming shifts", upcoming.length, upcoming.length ? "On your schedule" : state.shifts.length ? "No upcoming shifts" : "Schedule pending"],
    ["clipboard", "honey", "Learning log", state.log.length, state.log.length === 1 ? "Entry saved" : "Entries saved"],
    ["check", "lavender", "Study tasks", `${taskCount}/${state.tasks.length}`, "Completed"]
  ];
  return `
    <section class="hero">
      <div class="hero-inner">
        <div class="eyebrow">${icon("sprout")} OB/GYN CLERKSHIP</div>
        <h1>The Rotation Room</h1>
        <p>Plan your shifts, keep track of what you’re learning, and make a little space to study.</p>
        <div class="hero-actions">
          <a class="button button-primary" href="#schedule">View schedule ${icon("arrow")}</a>
          <a class="text-link" href="#text-pass">Draft a text pass ${icon("arrow")}</a>
        </div>
      </div>
    </section>
    <section class="stats" aria-label="Rotation at a glance">${stats.map(([symbol, tone, label, value, detail]) => `
      <div class="stat">${icon(symbol, "tile " + tone)}<div><p>${label}</p><strong>${value}</strong><small>${detail}</small></div></div>`).join("")}
    </section>
    <div class="overview-grid">
      <section class="panel">
        <div class="panel-heading"><div><h2>${upcoming.length || !shifts.length ? "Upcoming shifts" : "Recent shifts"}</h2><p>Your rotation schedule at a glance</p></div>
          <a class="text-link" href="#schedule">Full schedule ${icon("arrow")}</a></div>
        ${shiftRows(shifts)}
      </section>
      <section class="panel">
        <div class="panel-heading"><div><h2>Study checklist</h2></div>
          <a class="text-link" href="#notes">Manage ${icon("arrow")}</a></div>
        ${taskRows(state.tasks.slice(0, 5))}${progress()}
      </section>
    </div>`;
}

function heading(title, description, button = "") {
  return `<header class="page-title"><div><h1>${title}</h1><p>${description}</p></div>${button}</header>`;
}

function schedule() {
  const shifts = orderedShifts();
  return heading("Schedule", "Plan rounds, clinics, teaching sessions, and time in the OR.", primaryButton("Add shift", "shifts")) +
    `<section class="panel"><div class="panel-heading"><div><h2>Rotation calendar</h2><p>${rotationDates()}${state.rotation.start ? "" : " · Exact start date pending"}</p></div></div>${shiftRows(shifts, true)}</section>
     <section class="panel schedule-reference">
       <div class="panel-heading"><div><h2>Reference rosters</h2><p>October–November duty patterns from the rotation guides</p></div></div>
       <div class="reference-links"><a class="text-link" href="#guides/duty-overview">Duty schedule overview ${icon("arrow")}</a>
       <a class="text-link" href="#guides/ward-roster">Updated ward duty roster ${icon("arrow")}</a></div>
     </section>`;
}

function entryRows(entries, kind) {
  if (!entries.length) return `<p class="empty">${kind === "log" ? "Add an observation, takeaway, or question from your rotation." : "Add a topic summary or a question to revisit."}</p>`;
  return `<ul class="entry-list">${[...entries].sort((a, b) => b.date.localeCompare(a.date)).map(entry => `
    <li class="entry"><div>
      <div class="entry-meta"><strong>${escapeText(entry.title)}</strong><time datetime="${entry.date}">${formatDate(entry.date, { dateStyle: "medium" })}</time></div>
      <p class="entry-body">${escapeText(entry.body)}</p>
    </div>${actions(kind, entry.id, entry.title)}</li>`).join("")}</ul>`;
}

function learningLog() {
  return heading("Learning log", "Capture general observations and takeaways. Keep patient identifiers in approved clinical systems.", primaryButton("Add entry", "log")) +
    `<section class="panel">${entryRows(state.log, "log")}</section>`;
}

function notes() {
  return heading("Study notes", "Keep your topic summaries, questions, and study tasks together.", primaryButton("Add note", "notes")) +
    `<div class="entries">
      <section class="panel"><div class="panel-heading"><h2>Notes</h2></div>${entryRows(state.notes, "notes")}</section>
      <section class="panel"><div class="panel-heading"><h2>Study checklist</h2>${primaryButton("Add task", "tasks")}</div>${taskRows(state.tasks, true)}${progress()}</section>
    </div>`;
}

function resources() {
  const list = [
    ["ACOG", "Patient education on pregnancy and gynecologic health.", "https://www.acog.org/womens-health", "heart", ""],
    ["RCOG", "Guidelines and clinical resources from the Royal College of Obstetricians and Gynaecologists.", "https://www.rcog.org.uk/guidance/", "book", "rose"],
    ["WHO", "Maternal health resources and global guidance.", "https://www.who.int/health-topics/maternal-health", "sprout", "honey"],
    ["CDC", "Pregnancy health information and links to related topics.", "https://www.cdc.gov/pregnancy/", "clipboard", "lavender"]
  ];
  return heading("Resources", "Reference material for your rotation and independent study.") +
    `<div class="resources">${list.map(([title, description, url, symbol, tone]) => `
      <article class="panel resource">${icon(symbol, "tile " + tone)}<h2>${title}</h2><p>${description}</p>
      <a class="text-link" href="${url}" target="_blank" rel="noopener noreferrer">Open ${title} ${icon("external")}</a></article>`).join("")}</div>`;
}

function render() {
  const route = getRoute();
  const views = { overview, schedule, guides: rotationTools.guideView, "text-pass": rotationTools.textPassView, log: learningLog, notes, resources };
  document.querySelector("#breadcrumb").textContent = pages[route];
  document.querySelector("#display-date").textContent = formatDate(today(), { weekday: "long", month: "long", day: "numeric" });
  document.querySelector("#edit-rotation").setAttribute("aria-label", "Edit rotation dates");
  for (const link of document.querySelectorAll(".nav a")) {
    if (link.hash === `#${route}`) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  page.innerHTML = views[route]();
  if (route === "guides") rotationTools.mountGuides(page);
  if (route === "text-pass") rotationTools.mountTextPass(page);
  fillIcons();
}

function input(label, name, value = "", { type = "text", required = true, extra = "" } = {}) {
  return `<label>${label}<input name="${name}" type="${type}" value="${escapeText(value)}" ${required ? "required" : ""} ${extra}></label>`;
}

function openEditor(kind, id) {
  const item = id ? state[kind].find(entry => entry.id === id) : {};
  const names = { shifts: "shift", tasks: "task", notes: "note", log: "learning entry" };
  const verb = id ? "Edit" : "Add";
  editing = { kind, id };
  document.querySelector("#dialog-title").textContent = kind === "rotation" ? "Rotation dates" : `${verb} ${names[kind]}`;
  if (kind === "rotation") {
    fields.innerHTML = input("Start month", "startMonth", state.rotation.startMonth, { type: "month", extra: 'pattern="[0-9]{4}-(0[1-9]|1[0-2])" title="YYYY-MM"' }) +
      input("Exact start date (optional)", "start", state.rotation.start, { type: "date", required: false }) +
      input("End date", "end", state.rotation.end, { type: "date" });
  } else {
    fields.innerHTML = input("Title", "title", item.title, { extra: 'maxlength="100"' });
    if (kind === "shifts") {
      fields.innerHTML += input("Date", "date", item.date || today(), { type: "date" }) +
        input("Time", "time", item.time, { type: "time" }) +
        input("Location", "location", item.location, { required: false, extra: 'maxlength="100"' }) +
        `<label>Type<select name="type">${Object.keys(types).map(type =>
          `<option ${item.type === type ? "selected" : ""}>${type}</option>`).join("")}</select></label>`;
    } else if (kind === "tasks") {
      fields.innerHTML += input("Topic", "detail", item.detail, { required: false, extra: 'maxlength="80"' });
    } else {
      fields.innerHTML += input("Date", "date", item.date || today(), { type: "date" }) +
        `<label>${kind === "log" ? "Takeaway" : "Note"}<textarea name="body" required maxlength="5000">${escapeText(item.body)}</textarea></label>`;
    }
  }
  dialog.showModal();
  fields.querySelector("input").focus();
}

document.querySelector("#edit-rotation").addEventListener("click", () => openEditor("rotation"));
for (const id of ["close-editor", "cancel-editor"]) {
  document.querySelector(`#${id}`).addEventListener("click", () => dialog.close());
}

form.addEventListener("submit", event => {
  event.preventDefault();
  const { kind, id } = editing;
  const values = Object.fromEntries(new FormData(form));
  for (const key of Object.keys(values)) values[key] = values[key].trim();
  const blank = [...fields.querySelectorAll("[required]")].find(field => !values[field.name]);
  if (blank) {
    blank.setCustomValidity("Please enter a value.");
    blank.reportValidity();
    return;
  }
  if (kind === "rotation") {
    const { start, end } = values;
    const startMonth = start ? start.slice(0, 7) : values.startMonth;
    if (end < (start || startMonth + "-01")) {
      const endField = fields.querySelector('[name="end"]');
      endField.setCustomValidity("Choose an end date on or after the rotation starts.");
      endField.reportValidity();
      return;
    }
    state.rotation = { startMonth, start, end };
  } else if (id) {
    const item = state[kind].find(entry => entry.id === id);
    Object.assign(item, values);
  } else {
    const item = { ...values, id: crypto.randomUUID() };
    if (kind === "tasks") item.done = false;
    state[kind].push(item);
  }
  dialog.close();
  save("Saved");
  const button = id ? page.querySelector(`[data-edit="${kind}"][data-id="${id}"]`) : page.querySelector(`[data-new="${kind}"]`);
  button?.focus();
});

form.addEventListener("input", event => {
  event.target.setCustomValidity?.("");
  if (editing?.kind === "rotation") fields.querySelector('[name="end"]').setCustomValidity("");
});

page.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  const { edit, remove, id } = button.dataset;
  if (button.dataset.new) openEditor(button.dataset.new);
  if (edit) openEditor(edit, id);
  if (remove) {
    const entry = state[remove].find(item => item.id === id);
    if (!entry || !confirm(`Delete “${entry.title}”?`)) return;
    state[remove] = state[remove].filter(item => item.id !== id);
    save("Deleted");
    page.querySelector(`[data-new="${remove}"]`)?.focus();
  }
});

page.addEventListener("change", event => {
  const id = event.target.dataset.task;
  if (!id) return;
  state.tasks.find(task => task.id === id).done = event.target.checked;
  save();
  page.querySelector(`[data-task="${id}"]`)?.focus();
});

const main = document.querySelector("#main");
document.querySelector(".skip").addEventListener("click", event => {
  event.preventDefault();
  main.focus();
});
window.addEventListener("hashchange", () => {
  render();
  main.focus();
});
render();
