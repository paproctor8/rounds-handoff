'use strict';

const paths = {
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9.3 9a2.8 2.8 0 1 1 4.6 2.3c-1.5 1-1.9 1.4-1.9 2.6M12 17h.01',
  reset: 'M3 4v6h6M3.2 10a9 9 0 1 1 .9 6',
  message: 'M20.5 14.5a3 3 0 0 1-3 3H10l-6 4v-5a3 3 0 0 1-1.5-2.5V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3ZM7.5 8.5h8m-8 4h5',
  clipboard: 'M9 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3M9 3h6v4H9zM8.5 12h7m-7 5h5',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M8 12h8m-8 5h6',
  check: 'm4 12 5 5L20 6',
  saved: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-14 0 3 3 5-6',
  shield: 'M12 2 3.5 5v6c0 5 4 9 8.5 11 4.5-2 8.5-6 8.5-11V5ZM8 12l3 3 5-6',
  left: 'm15 6-6 6 6 6', right: 'm9 6 6 6-6 6',
  close: 'M6 6l12 12M18 6 6 18',
  list: 'M4 5h.01M4 12h.01M4 19h.01M9 5h11M9 12h11M9 19h11',
  bed: 'M2 4v16m20 0v-8a3 3 0 0 0-3-3h-8v6m-9 0h20M8.5 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  edit: 'M15 5 4 16l-1 5 5-1L20 8a3 3 0 0 0-4-4ZM14 6l4 4',
  sun: 'M6 16a6 6 0 0 1 12 0M2 17h20M6 21h12M12 7V3m-2 2 2-2 2 2M3 9l2 2M21 9l-2 2',
  copy: 'M8 9h12v13H8ZM15 5V2H3v14h1'
};

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', paths[name]);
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

const key = 'rounds-handoff.demo.v1';
function restore() {
  try {
    const data = JSON.parse(sessionStorage.getItem(key));
    if (data && PATIENTS.some(p => p.id === data.patient) && data.saved && data.drafts && data.summaries) return data;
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
const current = () => PATIENTS.find(p => p.id === state.patient);
const draft = () => state.drafts[state.role][state.patient];
const saved = () => state.saved[state.patient];
const clinical = () => state.summaries[state.day][state.patient];
const editor = el('handoff');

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
  timer = setTimeout(() => { el('toast').hidden = true; }, 2600);
}

function matches() {
  const query = el('search').value.trim().toLowerCase();
  return PATIENTS.filter(p => (p.name + ' ' + p.room + ' ' + p.reason).toLowerCase().includes(query));
}
function renderRoster() {
  const patients = matches();
  el('count').textContent = patients.length;
  const list = el('roster');
  list.replaceChildren();
  for (const p of patients) {
    const button = make('button', '', 'patient');
    button.setAttribute('aria-current', String(p.id === state.patient));
    const info = make('span');
    const unsaved = HANDOFF_ENABLED && state.drafts[state.role][p.id];
    info.append(make('strong', p.name), make('span', unsaved ? 'Unsaved handoff' : p.reason, unsaved ? 'unsaved' : ''));
    button.append(make('span', p.room, 'number'), info);
    if (HANDOFF_ENABLED && state.saved[p.id].text) {
      button.append(icon('message'));
      button.title = 'Has a team handoff';
    }
    button.onclick = () => select(p);
    list.append(button);
  }
  if (!patients.length) {
    const clear = make('button', 'Clear search', 'link');
    clear.onclick = () => { el('search').value = ''; renderRoster(); el('search').focus(); };
    list.append(make('p', 'No matching patients'), clear);
  }
  const index = patients.indexOf(current());
  el('prev').disabled = index <= 0;
  el('next').disabled = index === patients.length - 1;
}
function select(p) {
  if (!p) return;
  state.patient = p.id;
  if (narrow.matches) el('search').value = '';
  closeList();
  render();
  if (narrow.matches) window.scrollTo(0, 0);
}
el('search').oninput = renderRoster;
el('search').onkeydown = event => {
  if (event.key === 'Enter') select(matches()[0]);
};
el('prev').onclick = () => select(matches()[matches().indexOf(current()) - 1]);
el('next').onclick = () => select(matches()[matches().indexOf(current()) + 1]);

function renderTeam() {
  if (!HANDOFF_ENABLED) return;
  const pending = draft();
  const record = saved();
  const conflict = !!pending && pending.version !== record.version;
  const error = pending ? validationError(pending.text) : '';
  el('validation').textContent = error;
  el('validation').hidden = !error;
  el('handoff').setAttribute('aria-invalid', Boolean(error));
  el('conflict').hidden = !conflict;
  if (conflict) {
    el('conflictTitle').textContent = 'Another edit was saved by ' + byline(record);
    el('theirs').textContent = record.text || '(Handoff cleared)';
  }
  el('undo').hidden = !pending || conflict;
  el('save').disabled = !pending || !!error || conflict;
  const status = el('status');
  status.classList.toggle('unsaved', !!pending);
  if (pending) status.replaceChildren('Unsaved changes');
  else if (record.version) status.replaceChildren(icon('saved'), 'Saved by ' + byline(record));
  else status.replaceChildren('No handoff yet');
}
function render() {
  const p = current();
  document.querySelectorAll('[data-role]').forEach(button =>
    button.setAttribute('aria-pressed', String(button.dataset.role === state.role)));
  el('date').textContent = dateString();
  el('advance').replaceChildren(icon(state.day ? 'reset' : 'sun'), state.day ? 'Back to first morning' : 'Try the next morning');
  el('room').textContent = 'Room ' + p.room;
  el('name').textContent = p.name;
  el('details').textContent = [p.age + (p.sex === 'F' ? 'F' : 'M'), 'Hospital day ' + (p.day + state.day), p.reason].join('  ·  ');
  el('clinical').textContent = clinical();
  el('team').hidden = !HANDOFF_ENABLED;
  document.querySelector('.legend').hidden = !HANDOFF_ENABLED;
  editor.value = HANDOFF_ENABLED ? draft()?.text ?? saved().text : '';
  renderRoster();
  renderTeam();
  persist();
}

editor.oninput = () => {
  const hadDraft = !!draft();
  editDraft(state, editor.value);
  renderTeam();
  if (hadDraft !== !!draft()) renderRoster();
  persist();
};
el('save').onclick = () => {
  const time = new Date();
  if (state.day) time.setDate(time.getDate() + 1);
  if (!saveDraft(state, time.getTime())) return;
  render();
  toast(saved().text ? 'Handoff saved for the team' : 'Handoff cleared');
};
function useSaved() {
  delete state.drafts[state.role][state.patient];
  render();
  editor.focus();
}
el('undo').onclick = el('accept').onclick = useSaved;
el('keep').onclick = () => {
  draft().version = saved().version;
  render();
  editor.focus();
};
document.querySelectorAll('[data-role]').forEach(button => {
  button.onclick = () => {
    if (button.dataset.role === state.role) return;
    state.role = button.dataset.role;
    render();
    toast('Viewing as ' + CLINICIANS[state.role]);
  };
});
el('advance').onclick = () => {
  state.day = 1 - state.day;
  render();
  window.scrollTo(0, 0);
  toast(state.day ? 'Next morning · Handoffs carry over' : 'First morning · Handoffs stay with the patient');
};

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
  modal.showModal();
}

el('edit').onclick = () => {
  const p = current();
  const input = make('textarea');
  input.value = clinical();
  input.rows = 6;
  input.id = 'editClinical';
  const label = make('label', p.name + ' · Room ' + p.room);
  label.htmlFor = input.id;
  const save = action('Save summary', () => {
    if (!input.value.trim()) return;
    state.summaries[state.day][p.id] = input.value.trim();
    close();
    render();
    toast('Clinical summary and note preview updated');
  }, true);
  const add = action('Add sample update', () => {
    input.value = [input.value.trim(), p.update].filter(Boolean).join(' ');
    input.oninput();
    input.focus();
  });
  add.hidden = Boolean(state.day);
  input.oninput = () => {
    add.disabled = input.value.includes(p.update);
    save.disabled = !input.value.trim() || input.value.trim() === clinical();
  };
  input.oninput();
  show('Edit pre-rounding summary', [label, make('p', 'This text appears in the chart preview. Use fictional information only.'), input, add],
    [action('Cancel', close), save]);
  input.focus();
};
el('preview').onclick = () => {
  const { name, age, sex, room, reason, day } = current();
  const note = progressNote({
    name, age, sex, room, reason, hospitalDay: day + state.day,
    date: dateString(), summary: clinical()
  });
  const text = make('pre', note);
  const feedback = make('p', '');
  feedback.setAttribute('role', 'status');
  const copy = action('Copy note', async () => {
    try {
      await navigator.clipboard.writeText(note);
      copy.replaceChildren(icon('check'), 'Copied');
      feedback.textContent = 'Chart text copied.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(text);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      feedback.textContent = 'Use your device’s Copy command on the selected text.';
    }
  }, true, 'copy');
  show('Progress note', [
    make('p', 'Sample chart text built from the clinical summary. Internal communication stays with the team.'), text, feedback
  ], [action('Done', close), copy]);
};
el('reset').onclick = () => show('Reset this demo?', [
  make('p', 'Restore all six fictional patients and discard both clinicians’ changes and drafts in this tab.')
], [action('Cancel', close), action('Reset demo', () => {
  state = initialState(PATIENTS);
  el('search').value = '';
  close();
  render();
  toast('Demo reset');
}, true)]);
el('guide').onclick = () => {
  const steps = make('ol');
  for (const [heading, text] of [
    ['Leave a handoff. ', 'Type a fictional detail in Internal communication and save it.'],
    ['Switch clinicians. ', 'Choose the other clinician to see what the team can read and edit. Only saved changes are shared.'],
    ['Check the chart. ', 'Edit the summary, then select View note. The handoff stays out of the chart.'],
    ['Try the next morning. ', 'Use the link below the patient to see a fresh summary with the same handoff.']
  ]) {
    const li = make('li');
    li.append(make('strong', heading), text);
    steps.append(li);
  }
  show('Try a team handoff', [steps, make('p', 'Both roles run in this tab. There is no live AI, EHR or connection to other devices. Use fictional data only.')],
    [action('Got it', close, true)]);
};

const narrow = window.matchMedia('(max-width: 790px)');
function closeList() {
  el('list').classList.remove('open');
  if (el('list').parentElement === modal) {
    document.querySelector('.workspace').prepend(el('list'));
    modal.classList.remove('listModal');
    modal.setAttribute('aria-labelledby', 'title');
    if (modal.open) modal.close();
  }
}
el('showList').onclick = () => {
  modal.classList.add('listModal');
  modal.setAttribute('aria-labelledby', 'listHeading');
  modal.append(el('list'));
  el('list').classList.add('open');
  modal.showModal();
};
el('dismissList').onclick = closeList;
modal.addEventListener('close', closeList);
narrow.onchange = closeList;
render();
