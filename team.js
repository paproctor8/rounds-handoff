'use strict';

const first = role => CLINICIANS[role].split(' ')[0];
const defaultPerson = () => state.role === 'md' ? 'np' : 'md';
const example = () => requestExamplesFor(current(), first(defaultPerson()));
const patientTag = () => make('div', current().name + ' · Room ' + current().room, 'patientTag');
const badge = item => make('span', item.state, 'badge ' + item.state);
const subject = item => [item.action, item.context, item.goal].filter(Boolean).join('. ');
function changeRole(role) {
  state.role = role;
  el('team').open = false;
  render();
  toast('Viewing as ' + CLINICIANS[role]);
}
function group(...children) {
  const container = make('div', '', 'actions flexwrap');
  container.append(...children);
  return container;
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

function renderRequests() {
  document.querySelector('.requests').hidden = !REQUESTS_ENABLED;
  el('openCount').hidden = !REQUESTS_ENABLED;
  if (!REQUESTS_ENABLED) return;
  el('openCount').textContent = PATIENTS.flatMap(p => requestList(state, p.id)).filter(r => r.state !== 'Done').length + ' open';
  el('tryText').textContent = '“' + example() + '”';
  const items = requestList(state, state.patient);
  el('tryBox').hidden = !!items.length;
  el('askBox').hidden = !!items.length;
  el('more').hidden = !items.length;
  const target = el('thread');
  target.replaceChildren();
  for (const item of items) {
    const mine = item.to === state.role;
    const other = mine ? item.from : item.to;
    const block = make('article', '', 'request');
    const meta = make('div', '', 'requestMeta');
    meta.append(badge(item), make('span', (mine ? 'From ' : 'To ') + CLINICIANS[other]));
    if (state.day > item.day) meta.append(make('span', 'Yesterday', 'age'));
    block.append(meta);
    if (mine && item.state === 'Sent') {
      block.append(make('h4', 'New request for you'), action('Open request', () => respond(item), true, 'right'));
    } else {
      block.append(make('h4', item.action));
      if (item.context) block.append(make('p', item.context));
      if (item.goal) block.append(make('p', item.goal));
      if (item.reply) block.append(make('blockquote', first(item.to) + ' · ' + item.reply));
      if (mine && item.state !== 'Done') {
        block.append(action('Dictate reply', () => recordReply(item), true, 'mic'),
          buttonLink('Update status', () => respond(item)));
      }
      const swap = action('View as ' + first(other), () => changeRole(other), !mine && item.state === 'Sent');
      if (mine || item.state !== 'Sent') swap.className = 'link';
      swap.prepend(icon('switch'));
      block.append(swap);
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
  show('New request', [patientTag(), field('Who should do what?', input),
    buttonLink('Use example', () => { input.value = example(); input.oninput(); input.focus(); })],
    [action('Cancel', close), review]);
  input.focus();
}
function reviewRequest(original) {
  const draft = draftRequest(original, state.role);
  const recipient = make('select');
  recipient.add(new Option('Select a teammate', ''));
  for (const [role, label] of Object.entries(CLINICIANS)) {
    if (role !== state.role) recipient.add(new Option(label, role));
  }
  recipient.value = draft.to;
  const task = entry(draft.action, 2);
  const context = entry(draft.context);
  const goal = entry(draft.goal);
  goal.placeholder = 'Optional · What would count as done?';
  const source = make('details', '', 'source');
  source.append(make('summary', 'Review original wording'), make('p', original),
    buttonLink('Edit and redraft', () => composeRequest(original)));
  const send = action('Send request', () => {
    if (!newRequest(state, { to: recipient.value, action: task.value, context: context.value, goal: goal.value })) return;
    close();
    render();
    toast('Sent in demo · View as ' + first(recipient.value) + ' to respond');
  }, true, 'send');
  function validate() { send.disabled = !recipient.value || !task.value.trim(); }
  recipient.onchange = task.oninput = validate;
  validate();
  show('Review request', [patientTag(), make('p', 'Check the AI draft before sending. This stays in the demo.'),
    field('To', recipient), field('Request', task),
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
  capture({title: 'Dictate reply', sample: replyExample(item), typed: () => typeReply(item),
    review: text => reviewReply(item, text)});
}
function typeReply(item) {
  const input = entry('', 3);
  input.placeholder = 'What happened?';
  const next = action('Review reply', () => reviewReply(item, input.value), true, 'sparkle');
  input.oninput = () => { next.disabled = !input.value.trim(); };
  input.oninput();
  show('Type reply', [patientTag(), make('p', subject(item)), field('Your update', input),
    buttonLink('Use example', () => { input.value = replyExample(item); input.oninput(); })],
    [action('Back', () => respond(item)), next]);
  input.focus();
}
function respond(item) {
  if (item.state === 'Sent') {
    if (!report(state, item, 'Seen')) return;
    render();
  }
  const box = make('div', '', 'incoming');
  box.append(make('strong', 'From ' + CLINICIANS[item.from]), make('p', subject(item)));
  if (item.reply) box.append(make('blockquote', item.reply));
  const sample = replyExample(item);
  show('Respond to request', [patientTag(), box,
    group(action('Dictate reply', () => recordReply(item), true, 'mic'), buttonLink('Type reply', () => typeReply(item))),
    make('p', '“' + sample + '”', 'say'), buttonLink('Use example', () => reviewReply(item, sample)),
    make('p', 'Or send a status without a reply.', 'quick')],
    [action('Tried', () => update(item, 'Tried', '')), action('Done', () => update(item, 'Done', ''), false, 'check')]);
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
  const submit = action('Send update', () => update(item, selected, input.value), true, 'send');
  let selected = '';
  function choose(value) {
    selected = value;
    for (const button of choices.children) button.setAttribute('aria-pressed', String(button.textContent === value));
    submit.disabled = !value || !input.value.trim();
  }
  const statuses = item.state === 'Seen' ? ['Seen', 'Tried', 'Done'] : ['Tried', 'Done'];
  for (const status of statuses) choices.append(action(status, () => choose(status)));
  input.oninput = () => {
    const proposed = assessReply(subject(item), input.value);
    suggestion.replaceChildren(icon('sparkle'), make('span', (proposed.status ? 'AI suggests ' + proposed.status + '. ' : '') + proposed.reason));
    choose(proposed.status);
  };
  input.oninput();
  show('Review reply', [patientTag(), make('p', subject(item)), field('Your update', input), suggestion, choices],
    [action('Record again', () => recordReply(item), false, 'mic'), submit]);
}

el('privatePreview').onclick = () => { el('team').open = true; editor.focus(); };
el('chartMode').onclick = () => {
  state.chart = !state.chart;
  render();
  if (state.chart) document.querySelector('.output').scrollIntoView({block: 'nearest'});
  toast(state.chart ? 'Chart notes on · Separate from requests' : 'Chart notes hidden');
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
  make('p', 'A small local model organizes requests and suggests whether a reply describes an attempt or a completed task. Check each draft.'),
  make('p', 'This preview uses a different AI engine from the signed-in product. No real messages, orders or chart entries are created. Use only fictional details.'),
], [action('Got it', close, true)]);
render();
