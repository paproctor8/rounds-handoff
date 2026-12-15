'use strict';

// Only the built-in cases have fictional clinical data for the sample chart.
function chartAvailable() {
  return Boolean(state.chart && current()?.summary);
}

function renderChart() {
  const visible = chartAvailable();
  el('chartSection').hidden = !visible;
  el('clinical').textContent = visible ? state.summaries[state.day][state.patient] : '';
}

el('edit').onclick = () => {
  if (!chartAvailable()) return;
  const p = current();
  const day = state.day;
  const original = state.summaries[day][p.id];
  const input = entry(original, 5);
  input.id = 'editClinical';
  const save = action('Save summary', () => {
    if (!input.value.trim() || !chartAvailable() || state.patient !== p.id || state.day !== day) return;
    state.summaries[day][p.id] = input.value.trim();
    close();
    render();
    toast('Clinical summary updated');
  }, true);
  function append(text) {
    input.value = [input.value.trim(), text].filter(Boolean).join(' ');
    input.oninput();
    input.focus();
  }
  const add = action('Add sample update', () => append(p.update));
  add.hidden = Boolean(day);
  input.oninput = () => {
    add.disabled = input.value.includes(p.update);
    save.disabled = !input.value.trim() || input.value.trim() === original;
  };
  input.oninput();
  const record = action('Dictate update', () => capture({
    title: 'Dictate summary update', sample: p.update,
    typed: reopen, review: text => { reopen(); append(text); }
  }), false, 'mic');
  const controls = make('div', '', 'actions flexwrap');
  controls.append(record, add);
  function reopen() {
    show('Edit clinical summary', [
      field(p.name + ' · Room ' + p.room, input),
      make('p', 'This becomes the interval history in the sample note. Use fictional details only.'),
      controls
    ], [action('Cancel', close), save]);
    input.focus();
  }
  reopen();
};

function previewNote() {
  if (!chartAvailable()) return;
  const { id, name, age, sex, room, reason, day } = current();
  const observations = state.notes[state.day][id] || '';
  const note = progressNote({
    name, age, sex, room, reason, hospitalDay: day + state.day,
    date: dateString(), summary: state.summaries[state.day][id], observations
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
    make('p', 'This sample excludes team handoffs and follow-ups.'), text, feedback
  ], [action('Edit update', () => reviewNote(observations)), copy]);
}
el('preview').onclick = previewNote;

function reviewNote(text) {
  if (!chartAvailable()) return;
  const { id, name, room } = current();
  const day = state.day;
  const input = entry(text, 5);
  input.placeholder = 'Enter fictional clinical observations';
  const save = action('Save & preview', () => {
    if (!chartAvailable() || state.patient !== id || state.day !== day) return;
    state.notes[day][id] = input.value.trim();
    persist();
    previewNote();
  }, true);
  show('Review clinical update', [
    make('div', name + ' · Room ' + room, 'patientTag'),
    field('Rounding update', input),
    make('p', 'This update and the clinical summary appear in the sample note.')
  ], [action('Cancel', close), save]);
}

el('noteMic').onclick = () => {
  if (!chartAvailable()) return;
  const { id, update } = current();
  const day = state.day;
  function review(text) {
    if (state.patient === id && state.day === day) reviewNote(text);
  }
  capture({
    title: 'Dictate clinical update', sample: update,
    typed: () => review(state.notes[day][id] || ''), review
  });
};
