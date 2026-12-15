'use strict';

const paths = {
  flag: 'M5 21V3m0 1c5-4 9 4 16 0v10c-7 4-11-4-16 0',
  plus: 'M4 12h16M12 4v16',
  mic: 'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 11v1a7 7 0 0 0 14 0v-1M12 19v3M9 22h6',
  down: 'm6 9 6 6 6-6',
  sparkle: 'M10 4q1 8 8 8-7 0-8 8-1-8-8-8 7 0 8-8Zm9-2v5m-2.5-2.5h5M19 17v4m-2-2h4',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  check: 'm4 12 5 5L20 6',
  saved: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-14 0 3 3 5-6',
  left: 'm15 6-6 6 6 6', right: 'm9 6 6 6-6 6',
  close: 'M6 6l12 12M18 6 6 18',
  sun: 'M6 16a6 6 0 0 1 12 0M2 17h20M6 21h12M12 7V3m-2 2 2-2 2 2M3 9l2 2M21 9l-2 2',
  copy: 'M8 9h12v13H8ZM15 5V2H3v14h1'
};

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', paths[name]);
  if (name === 'flag') svg.classList.add('flag');
  svg.append(path);
  return svg;
}

const el = id => document.getElementById(id);
function make(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}
document.querySelectorAll('[data-icon]').forEach(node => node.replaceWith(icon(node.dataset.icon)));

const modal = el('modal');
const body = el('modalBody');
const close = () => modal.close();
el('close').onclick = close;
function action(text, callback, primary = false, symbol) {
  const button = make('button', text, primary ? 'primary' : 'secondary');
  if (symbol) button.prepend(icon(symbol));
  button.onclick = callback;
  return button;
}
function show(title, content, buttons) {
  el('toast').hidden = true;
  el('title').textContent = title;
  body.replaceChildren(...content);
  el('buttons').replaceChildren(...buttons);
  if (modal.open) el('close').focus({ preventScroll: true });
  else modal.showModal();
  modal.scrollTop = 0;
}

function field(title, input) {
  const label = make('label', title, 'inputLabel');
  label.append(input);
  return label;
}
function entry(value, rows = 1) {
  const input = make('textarea');
  input.rows = rows;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.value = value;
  input.className = 'entry';
  return input;
}
function buttonLink(label, callback) {
  const button = action(label, callback);
  button.className = 'link';
  return button;
}

const key = 'rounds-handoff.demo.v5';
function restore() {
  try {
    const data = JSON.parse(sessionStorage.getItem(key));
    if (data && Array.isArray(data.added) && data.hospital && data.saved && data.drafts && data.summaries) {
      data.discharged ??= {};
      if (patientsFor(data, PATIENTS, data.hospital, 'all').length) {
        const active = patientsFor(data, PATIENTS, data.hospital);
        if (!active.some(p => p.id === data.patient)) data.patient = active[0]?.id ?? null;
        return data;
      }
    }
  } catch { el('memory').hidden = false; }
  return initialState(PATIENTS);
}
let state = restore();
function persist() {
  try {
    sessionStorage.setItem(key, JSON.stringify(state));
    el('memory').hidden = true;
  } catch { el('memory').hidden = false; }
}
// Keep a hospital selectable even when its last patient was discharged.
const hospitals = () => [...new Set(patientsFor(state, PATIENTS, '', 'all').map(p => p.hospital))];
const patients = () => patientsFor(state, PATIENTS, state.hospital);
const patientLabel = p => p.name + ' · ' + p.hospital + ' · Room ' + p.room;
const current = () => patients().find(p => p.id === state.patient);
const saved = () => state.saved[state.patient];
const openItems = id => REQUESTS_ENABLED ? requestList(state, id).filter(r => r.state !== 'Done') : [];
function nowOnRound() {
  const date = new Date(state.start);
  date.setDate(date.getDate() + state.day);
  const now = new Date();
  return date.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), 0);
}

function dateString(day = state.day) {
  const date = new Date(state.start);
  date.setDate(date.getDate() + day);
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}
function byline(record) {
  const time = new Date(record.time);
  const viewed = new Date(state.start);
  viewed.setDate(viewed.getDate() + state.day);
  const same = time.toDateString() === viewed.toDateString();
  const day = same ? '' : time.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ';
  return CLINICIANS[record.author] + ' · ' + day + time.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}
let timer;
function toast(message) {
  clearTimeout(timer);
  el('toast').textContent = message;
  el('toast').hidden = false;
  timer = setTimeout(() => { el('toast').hidden = true; }, 1800);
}

function populateHospitals(select) {
  const options = hospitals().map(name => new Option(name, name));
  select.replaceChildren(...options);
  select.value = state.hospital;
}
function switchHospital(name) {
  state.hospital = name;
  state.patient = patients()[0]?.id ?? null;
  el('discharged').open = false;
  el('search').value = '';
  listPosition = el('list').scrollTop = 0;
  render();
}
el('hospitalFilter').onchange = event => switchHospital(event.target.value);

function matches() {
  const query = el('search').value.trim().toLowerCase();
  return patients().filter(p => (p.name + ' ' + p.room).toLowerCase().includes(query));
}

function renderRoster() {
  const all = patients();
  const total = all.filter(p => state.seen[state.day][p.id]).length;
  el('hospitalLabel').textContent = state.hospital;
  populateHospitals(el('hospitalFilter'));
  el('date').textContent = dateString();
  el('totals').hidden = !VISITS_ENABLED || !all.length;
  el('visitCount').textContent = total + ' of ' + all.length + ' seen today';
  el('visitProgress').max = Math.max(1, all.length);
  el('visitProgress').value = total;
  el('search').closest('label').hidden = !all.length;
  el('add').hidden = !ADD_PATIENT_ENABLED;
  renderDischarged();
  const list = el('roster');
  list.replaceChildren();
  for (const p of matches()) {
    const visit = VISITS_ENABLED && state.seen[state.day][p.id];
    const row = make('button', '', visit ? 'patient seen' : 'patient');
    row.id = 'active-' + p.id;
    const info = make('span', '', 'info');
    const top = make('span', '', 'patientName');
    top.append(make('strong', p.name));
    const pending = openItems(p.id).length;
    if (pending) top.append(icon('flag'));
    info.append(top);
    const handoff = state.saved[p.id];
    // The initial fictional case has a short caption. Edits always show the saved wording.
    const preview = handoff.version === 1 && p.preview ? p.preview : handoff.text;
    if (HANDOFF_ENABLED && preview) info.append(make('span', preview, 'preview'));
    const visitStatus = visit ? 'Seen today by ' + byline(visit) : 'Not seen today';
    row.setAttribute('aria-label', [p.hospital, 'Room ' + p.room, p.name, VISITS_ENABLED && visitStatus,
      pending && pending + ' open follow-up' + (pending > 1 ? 's' : ''), HANDOFF_ENABLED && preview]
      .filter(Boolean).join('. '));
    row.append(make('span', p.room, 'roomTile'), info);
    row.onclick = () => selectPatient(p);
    list.append(row);
  }
  if (!all.length) {
    list.append(make('p', 'No active patients.'));
  } else if (!list.childElementCount) {
    list.append(make('p', 'No matching patients.'), buttonLink('Clear search', () => {
      el('search').value = '';
      renderRoster();
      el('search').focus();
    }));
  }
}

function renderDischarged() {
  const rows = patientsFor(state, PATIENTS, state.hospital, 'discharged');
  const section = el('discharged');
  section.hidden = !DISCHARGE_ENABLED || !rows.length;
  if (section.hidden) section.open = false;
  el('dischargedCount').textContent = 'Discharged (' + rows.length + ')';
  const list = el('dischargedList');
  list.replaceChildren();
  for (const p of rows) {
    const row = make('div', '', 'dischargedPatient');
    const restore = buttonLink('Put back on list', () => {
      if (!restorePatient(state, PATIENTS, p.id)) return;
      el('search').value = '';
      render();
      const restored = el('active-' + p.id);
      restored.focus({ preventScroll: true });
      restored.scrollIntoView({ block: 'nearest' });
      toast(p.name + ' is back on the list');
    });
    const title = make('strong', p.room + ' · ' + p.name);
    title.id = 'discharged-' + p.id;
    restore.setAttribute('aria-describedby', title.id);
    row.append(title, make('p', byline(state.discharged[p.id]), 'byline'), restore);
    list.append(row);
  }
}

let justDischarged = null;
el('discharge').onclick = () => {
  const p = current();
  if (!DISCHARGE_ENABLED || !p) return;
  const identity = make('p', '', 'dischargeIdentity');
  identity.append(make('strong', p.name), make('span', p.hospital + ' · Room ' + p.room));
  const content = [
    identity,
    make('p', 'This removes the patient from the team’s active list. Any NP can put them back from Discharged.')
  ];
  const count = openItems(p.id).length;
  if (count) content.push(make('p', (count === 1 ? '1 open follow-up' : count + ' open follow-ups') +
    ' will be hidden until the patient is back on the list.', 'warning'));
  const confirm = action('Yes, discharge', () => {
    if (!dischargePatient(state, PATIENTS, p.id, nowOnRound())) return;
    close();
    persist();
    el('search').value = '';
    justDischarged = p.id;
    returnToList();
  }, true);
  confirm.classList.add('danger');
  show('Discharge patient?', content, [action('Cancel', close), confirm]);
};

function renderVisit() {
  el('visit').hidden = !VISITS_ENABLED;
  if (!VISITS_ENABLED) return;
  const visit = state.seen[state.day][state.patient];
  el('markSeen').hidden = !!visit;
  el('seenBy').hidden = !visit;
  el('undoSeen').hidden = visit?.author !== state.role;
  el('seenBy').replaceChildren();
  if (visit) el('seenBy').append(icon('saved'), 'Seen today · ' + byline(visit).replace(', NP', ''));
}
el('markSeen').onclick = () => {
  if (!markSeen(state)) return;
  render();
  el('undoSeen').focus({ preventScroll: true });
};
el('undoSeen').onclick = () => {
  if (!undoSeen(state)) return;
  render();
  el('markSeen').focus({ preventScroll: true });
};

function renderPatient() {
  const p = current();
  el('discharge').hidden = !DISCHARGE_ENABLED;
  el('backHospital').textContent = p.hospital;
  el('room').textContent = 'Room ' + p.room;
  el('name').textContent = p.name;
  renderVisit();
  renderTeam();
  renderChart();
  const sorted = patients();
  const next = sorted[sorted.findIndex(row => row.id === p.id) + 1];
  const text = make('span');
  if (next) text.append(make('small', 'Next patient'), make('strong', next.room + '  ' + next.name));
  else text.append(make('small', 'End of list'), make('strong', 'Back to ' + p.hospital));
  el('next').replaceChildren(text, icon('right'));
  el('next').onclick = next ? () => selectPatient(next) : returnToList;
}

let listPosition = 0;
function render() {
  const detail = !el('detail').hidden;
  el('navigation').hidden = !detail;
  el('list').hidden = detail;
  if (detail) renderPatient();
  else renderRoster();
  persist();
}
function navigate(patient) {
  el('toast').hidden = true;
  if (patient) {
    if (el('detail').hidden) listPosition = el('list').scrollTop;
    state.patient = patient.id;
  }
  el('detail').hidden = !patient;
  render();
  const screen = patient ? 'detail' : 'list';
  el(screen).scrollTop = patient ? 0 : listPosition;
  el(patient ? 'name' : 'ward').focus({ preventScroll: true });
  if (!patient && justDischarged) {
    el('discharged').open = true;
    const row = el('discharged-' + justDischarged).parentElement;
    row.scrollIntoView({ block: 'nearest' });
    row.querySelector('button').focus({ preventScroll: true });
    justDischarged = null;
  }
}
function selectPatient(p) {
  // Browser Back returns to the roster even after stepping through several rooms.
  const entry = { roundingDetail: p.id };
  if (el('detail').hidden) history.pushState(entry, '');
  else history.replaceState(entry, '');
  navigate(p);
}
function returnToList() {
  if (history.state?.roundingDetail) history.back();
  else navigate(null);
}
window.onpopstate = () => {
  if (modal.open) close();
  const patient = patients().find(p => p.id === history.state?.roundingDetail);
  if (!patient && history.state?.roundingDetail) history.replaceState(null, '');
  navigate(patient);
};
el('back').onclick = returnToList;
el('search').oninput = renderRoster;
el('search').onkeydown = event => {
  if (event.key === 'Enter' && matches().length) {
    el('search').blur();
    selectPatient(matches()[0]);
  }
};
el('add').onclick = () => {
  if (!ADD_PATIENT_ENABLED) return;
  const name = make('input');
  const room = make('input');
  const hospital = make('select');
  hospital.id = 'newHospital';
  populateHospitals(hospital);
  hospital.add(new Option('Add another hospital…', '__new__'));
  const other = make('input');
  other.id = 'hospitalName';
  other.maxLength = 60;
  other.autocomplete = 'off';
  const hospitalField = field('Hospital name', other);
  function selectedHospital() {
    if (hospital.value !== '__new__') return hospital.value;
    const typed = normalizeText(other.value).replace(/\s+/g, ' ');
    if (typed === '__new__') return '';
    return hospitals().find(h => h.toLowerCase() === typed.toLowerCase()) || typed;
  }
  name.id = 'newName';
  room.id = 'newRoom';
  name.maxLength = 60;
  room.maxLength = 12;
  name.autocomplete = room.autocomplete = 'off';
  const add = action('Add patient', () => {
    const p = addPatient(state, name.value, room.value, selectedHospital());
    if (!p) return;
    close();
    state.hospital = p.hospital;
    el('search').value = '';
    listPosition = el('list').scrollTop = 0;
    selectPatient(p);
  }, true);
  name.oninput = room.oninput = other.oninput = hospital.onchange = () => {
    hospitalField.hidden = hospital.value !== '__new__';
    add.disabled = !normalizeText(name.value) || !normalizeText(room.value) || !selectedHospital();
  };
  name.oninput();
  show('Add patient', [make('p', 'Use a fictional name and room. This patient stays in this demo tab.'),
    field('Hospital', hospital), hospitalField, field('Patient name', name), field('Room', room)], [action('Cancel', close), add]);
  name.focus();
};

function settings() {
  const person = make('select');
  person.id = 'person';
  for (const [id, name] of Object.entries(CLINICIANS)) person.add(new Option(name, id));
  person.value = state.role;
  person.onchange = () => {
    state.role = person.value;
    close();
    render();
    toast('Viewing as ' + CLINICIANS[state.role]);
  };
  const day = action(state.day ? 'First morning' : 'Next morning', () => {
    state.day = 1 - state.day;
    close();
    if (!current()) {
      if (!hospitals().includes(state.hospital)) state.hospital = PATIENTS[0].hospital;
      state.patient = patients()[0]?.id ?? null;
      el('search').value = '';
      history.replaceState(null, '');
      navigate(null);
    } else render();
    toast(state.day ? 'New day · Open follow-ups carry over' : 'First morning · Visit history restored');
  }, false, 'sun');
  day.id = 'advance';
  const chart = make('input');
  chart.type = 'checkbox';
  chart.id = 'chartMode';
  chart.checked = state.chart;
  chart.onchange = () => {
    state.chart = chart.checked;
    render();
  };
  const label = make('label', '', 'checkLine');
  label.append(chart, 'Show chart notes for sample patients');
  const reset = buttonLink('Reset demo', () => show('Reset this demo?', [
    make('p', 'Restore both sample hospitals and clear your changes in this tab.')
  ], [action('Cancel', close), action('Reset demo', () => {
    state = initialState(PATIENTS);
    history.replaceState(null, '');
    el('search').value = '';
    listPosition = 0;
    close();
    navigate(null);
    toast('Demo reset');
  }, true)]));
  reset.id = 'reset';
  show('Demo controls', [make('p', 'Fictional patients only. Three NPs share this browser tab.'),
    field('View as', person), make('p', dateString(), 'subtle'), day, label,
    buttonLink('How to try it', guide), reset], [action('Close', close, true)]);
}
function guide() {
  show('Try a round', [
    make('p', 'Tap the hospital name to switch lists. Each hospital has its own patients and daily visit count.'),
    make('p', 'Tap a room. Mark seen today after a visit. Names turn gray for everyone and return to bold the next morning.'),
    make('p', 'To remove a patient, tap Discharge patient and confirm. To undo it, open Discharged below the hospital list and tap Put back on list.'),
    make('p', 'Dictate a handoff and anything to follow up on. Review before saving. An orange flag means a follow-up is still open. Tap Update beside it to report back.'),
    make('p', 'Use Demo to change NPs, advance a day or try the optional sample chart.'),
    make('p', 'English speech recognition and drafting run on this device. First use downloads about 66 MB. No real messages, orders or notes are sent. Use fictional details only.', 'subtle')
  ], [action('Back', settings), action('Got it', close, true)]);
}
el('demo').onclick = settings;
el('guide').onclick = guide;
window.addEventListener('DOMContentLoaded', () => {
  if (current() && history.state?.roundingDetail === state.patient) el('detail').hidden = false;
  render();
});
