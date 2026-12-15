'use strict';

const example = () => requestExamplesFor(current());
const patientTag = () => make('div', current().name + ' · Room ' + current().room, 'patientTag');
const badge = item => make('span', item.state, 'badge ' + item.state);
const subject = item => [item.action, item.context, item.goal].filter(Boolean).join('. ');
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

function teamRequests() {
  return PATIENTS.flatMap(patient => requestList(state, patient.id).map(item => ({ patient, item })));
}
el('allRequests').onclick = () => {
  const results = make('div', '', 'overview');
  const rows = teamRequests().sort((a, b) => Number(a.item.state === 'Done') - Number(b.item.state === 'Done'));
  for (const { patient, item } of rows) {
    const row = action('', () => {
      close();
      el('search').value = '';
      select(patient);
      const index = requestList(state, patient.id).indexOf(item);
      el('thread').children[index].focus();
    });
    const text = make('span');
    text.append(make('strong', 'Room ' + patient.room + ' · ' + patient.name), make('span', item.action));
    if (item.reply) text.append(make('small', CLINICIANS[item.updatedBy] + ' · ' + item.reply));
    row.append(text, badge(item), icon('right'));
    results.append(row);
  }
  if (!rows.length) results.append(make('p', 'No requests yet. Choose a patient to post one.'));
  show('All requests', [results], [action('Close', close)]);
};
function renderRequests() {
  document.querySelector('.requests').hidden = !REQUESTS_ENABLED;
  el('allRequests').hidden = el('openCount').hidden = !REQUESTS_ENABLED;
  if (!REQUESTS_ENABLED) return;
  const rows = teamRequests();
  const openCount = rows.filter(r => r.item.state !== 'Done').length;
  el('openCount').textContent = openCount + (openCount === 1 ? ' open request' : ' open requests');
  el('requestCount').textContent = rows.length;
  el('tryText').textContent = '“' + example() + '”';
  const items = requestList(state, state.patient);
  el('askBox').hidden = !!items.length;
  el('more').hidden = !items.length;
  const target = el('thread');
  target.replaceChildren();
  for (const item of items) {
    const block = make('article', '', 'request');
    block.tabIndex = -1;
    const meta = make('div', '', 'requestMeta');
    meta.append(badge(item), make('span', 'Posted by ' + CLINICIANS[item.from]));
    if (state.day > item.day) meta.append(make('span', 'Yesterday', 'age'));
    block.append(meta, make('h4', item.action));
    if (item.context) block.append(make('p', item.context));
    if (item.goal) block.append(make('p', item.goal));
    if (item.updatedBy) {
      const attribution = CLINICIANS[item.updatedBy] + ' · ';
      block.append(make('blockquote', attribution + (item.reply || 'Marked ' + item.state.toLowerCase())));
    }
    if (item.history.length) {
      const details = make('details', '', 'source');
      details.append(make('summary', 'Earlier updates (' + item.history.length + ')'));
      for (const update of item.history) {
        details.append(make('p', CLINICIANS[update.author] + ' · ' + dateString(update.day) + ' · ' + update.text));
      }
      block.append(details);
    }
    if (item.state !== 'Done') {
      const actions = make('div', '', 'actions flexwrap');
      actions.append(action('Dictate update', () => recordReply(item), true, 'mic'),
        buttonLink('Type update', () => typeReply(item)),
        action('Mark done', () => update(item, 'Done', ''), false, 'check'));
      block.append(actions);
    }
    target.append(block);
  }
}

let captureSession = null;
function endCapture() {
  if (!captureSession) return;
  clearInterval(captureSession.tick);
  captureSession = null;
  window.voice.cancel();
}
modal.addEventListener('close', endCapture);
modal.addEventListener('cancel', endCapture);

async function capture({title, sample, review, typed}) {
  endCapture();
  const session = captureSession = {};
  const status = make('strong', 'Preparing microphone…');
  status.setAttribute('role', 'status');
  const showStatus = text => { if (captureSession === session) status.textContent = text; };
  const box = make('div', '', 'recordBox');
  const clock = make('span', '0:00', 'clock');
  const mic = icon('mic');
  box.append(mic, status, clock);
  const hint = make('p', 'English · Fictional details only. Audio stays on this device. The first use downloads about 66 MB.');
  const idea = make('p', '“' + sample + '”', 'say');
  const switchInput = action('Type instead', () => { endCapture(); typed(); });
  const stop = action('Stop & review', finish, true);
  stop.disabled = true;
  function fail(error) {
    if (captureSession !== session) return;
    endCapture();
    show(title, [patientTag(), make('p', error.message, 'warning'), idea],
      [switchInput, action('Try again', () => capture({title, sample, review, typed}), true, 'mic')]);
  }
  async function finish() {
    if (stop.disabled || captureSession !== session) return;
    stop.disabled = true;
    clearInterval(session.tick);
    box.classList.remove('recording');
    box.classList.add('processing');
    let transcript;
    try {
      transcript = await window.voice.stop(showStatus);
    } catch (error) { fail(error); return; }
    if (captureSession !== session || !modal.open) return;
    captureSession = null;
    review(transcript);
  }
  show(title, [patientTag(), box, idea, hint], [switchInput, stop]);
  try {
    await window.voice.start(showStatus);
    if (captureSession !== session || !modal.open) return;
    const start = Date.now();
    box.classList.add('recording');
    showStatus('Listening…');
    stop.disabled = false;
    stop.focus();
    session.tick = setInterval(() => {
      const seconds = Math.floor((Date.now() - start) / 1000);
      clock.textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
      if (seconds >= 90) finish();
    }, 250);
  } catch (error) { fail(error); }
}

function composeRequest(value = '') {
  const input = entry(value, 4);
  input.placeholder = example();
  const review = action('Review draft', () => reviewRequest(input.value), true, 'sparkle');
  input.oninput = () => { review.disabled = !input.value.trim(); };
  input.oninput();
  show('New request', [patientTag(), field('What needs doing for this patient?', input),
    buttonLink('Use example', () => { input.value = example(); input.oninput(); input.focus(); })],
    [action('Cancel', close), review]);
  input.focus();
}
function reviewRequest(original) {
  const draft = draftRequest(original);
  const task = entry(draft.action, 2);
  const context = entry(draft.context);
  const goal = entry(draft.goal);
  goal.placeholder = 'Optional · What would count as done?';
  const source = make('details', '', 'source');
  source.append(make('summary', 'Review original wording'), make('p', original),
    buttonLink('Edit and redraft', () => composeRequest(original)));
  const send = action('Post request', () => {
    if (!newRequest(state, { action: task.value, context: context.value, goal: goal.value })) return;
    close();
    render();
    toast('Request posted for the whole team');
  }, true, 'send');
  task.oninput = () => { send.disabled = !task.value.trim(); };
  task.oninput();
  show('Review request', [patientTag(), make('p', 'Check the AI draft. Everyone on this list can see and update it once posted.'),
    field('Request', task),
    ...(draft.context ? [field('Context', context)] : []), field('Follow-up', goal), source],
    [action('Record again', dictateRequest, false, 'mic'), send]);
}
function dictateRequest() {
  capture({title: 'Dictate request', sample: example(), typed: () => composeRequest(), review: reviewRequest});
}
el('dictateNew').onclick = el('more').onclick = dictateRequest;
el('typeNew').onclick = () => composeRequest();
el('exampleNew').onclick = () => reviewRequest(example());

function replyExample(item) {
  if (/family|call|daughter|wife|son\b|phone|reach/i.test(subject(item))) {
    return item.state === 'Tried' ? 'I reached the family and answered their questions.' : 'I left a voicemail. I’ll try again after lunch.';
  }
  if (/record|report/i.test(subject(item))) return item.state === 'Tried' ? 'The report arrived.' : 'I asked for the records and I’m still waiting.';
  return item.state === 'Tried' ? 'I checked and confirmed it.' : 'I tried but could not get through. I’ll check again after lunch.';
}
function recordReply(item) {
  capture({title: 'Dictate update', sample: replyExample(item), typed: () => typeReply(item),
    review: text => reviewReply(item, text)});
}
function typeReply(item) {
  const input = entry('', 3);
  input.placeholder = 'What happened?';
  const next = action('Review update', () => reviewReply(item, input.value), true, 'sparkle');
  input.oninput = () => { next.disabled = !input.value.trim(); };
  input.oninput();
  show('Type update', [patientTag(), make('p', subject(item)), field('Your update', input),
    buttonLink('Use example', () => { input.value = replyExample(item); input.oninput(); })],
    [action('Cancel', close), next]);
  input.focus();
}
function update(item, status, text) {
  if (!report(state, item, status, text)) return;
  close();
  render();
  toast('Status updated · ' + status);
}
function reviewReply(item, text) {
  const input = entry(text, 3);
  const suggestion = make('div', '', 'suggestion');
  const choices = make('div', '', 'choices');
  const submit = action('Post update', () => update(item, selected, input.value), true, 'send');
  let selected = '';
  function choose(value) {
    selected = value;
    for (const button of choices.children) button.setAttribute('aria-pressed', String(button.textContent === value));
    submit.disabled = !value || !input.value.trim();
  }
  for (const status of ['Tried', 'Done']) choices.append(action(status, () => choose(status)));
  input.oninput = () => {
    const proposed = assessReply(subject(item), input.value);
    suggestion.replaceChildren(icon('sparkle'), make('span', (proposed.status ? 'AI suggests ' + proposed.status + '. ' : '') + proposed.reason));
    choose(proposed.status);
  };
  input.oninput();
  show('Review update', [patientTag(), make('p', subject(item)), field('Your update', input), suggestion, choices],
    [action('Record again', () => recordReply(item), false, 'mic'), submit]);
}

el('privatePreview').onclick = () => { el('team').open = true; editor.focus(); };
el('chartMode').onclick = () => {
  state.chart = !state.chart;
  render();
  if (state.chart) document.querySelector('.output').scrollIntoView({block: 'nearest'});
  toast(state.chart ? 'Clinical summary and progress note shown' : 'Clinical summary and progress note hidden');
};
function reviewNote(text) {
  const input = entry(text, 5);
  input.placeholder = 'Enter fictional clinical observations';
  show('Review clinical update', [patientTag(), make('p', 'Only this update and the clinical summary go into the example progress note.'),
    field('Rounding update', input)], [action('Cancel', close), action('Save & preview', () => {
      state.notes[state.day][state.patient] = input.value.trim();
      persist();
      el('preview').click();
    }, true)]);
}
el('noteMic').onclick = () => capture({title: 'Dictate clinical update', sample: current().update,
  typed: () => reviewNote(state.notes[state.day][state.patient] || ''), review: reviewNote});
el('info').onclick = () => show('How on-device AI works', [
  make('p', 'The demo runs English speech recognition on your device. The first recording loads about 66 MB. Audio and text stay in this tab.'),
  make('p', 'A small local model organizes requests and suggests whether an update describes an attempt or a completed task. Check each draft.'),
  make('p', 'This preview uses a different AI engine from the signed-in product. No real messages, orders or chart entries are created. Use only fictional details.'),
], [action('Got it', close, true)]);
render();
