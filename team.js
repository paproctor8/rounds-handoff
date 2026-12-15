'use strict';

const patientTag = () => make('div', current().name + ' · Room ' + current().room, 'patientTag');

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

function renderTeam() {
  const record = saved();
  el('handoffPanel').hidden = !HANDOFF_ENABLED;
  el('handoff').textContent = record.text || 'No handoff yet.';
  el('author').textContent = record.version ? byline(record) : '';
  el('author').hidden = !record.version;
  el('updateActions').hidden = !HANDOFF_ENABLED && !REQUESTS_ENABLED;
  const target = el('followUps');
  const items = REQUESTS_ENABLED ? requestList(state, state.patient) : [];
  const open = items.filter(r => r.state !== 'Done');
  const done = items.filter(r => r.state === 'Done');
  target.hidden = !items.length;
  target.replaceChildren();
  if (open.length) {
    const title = make('h3');
    title.append(icon('flag'), make('span', open.length > 1 ? 'Follow-ups' : 'Follow-up'));
    target.append(title);
  }
  for (const item of open) {
    const article = make('article', '', 'followUp');
    const label = make('label', '', 'checkLine');
    const check = make('input');
    check.type = 'checkbox';
    check.onchange = () => finishFollowUp(item, true, '');
    label.append(check, make('span', item.action));
    article.append(label);
    if (item.day < state.day) article.append(make('small', 'From yesterday', 'subtle'));
    if (item.reply) article.append(make('p', CLINICIANS[item.updatedBy] + ' · ' + item.reply, 'reply'));
    article.append(buttonLink('Update', () => updateFollowUp(item)));
    target.append(article);
  }
  if (done.length) {
    const details = make('details', '', 'completed');
    details.append(make('summary', 'Completed today (' + done.length + ')'));
    for (const item of done) {
      const row = make('div');
      row.append(make('strong', item.action));
      for (const earlier of item.history) row.append(make('p', CLINICIANS[earlier.author] + ' · ' + earlier.text));
      row.append(make('p', CLINICIANS[item.updatedBy] + ' · ' + (item.reply || 'Completed')),
        buttonLink('Reopen', () => {
          if (!reopenFollowUp(state, item)) return;
          render();
          toast('Follow-up reopened');
        }));
      details.append(row);
    }
    target.append(details);
  }
}

el('editTeam').onclick = () => {
  const input = entry(saved().text, 5);
  input.id = 'editHandoff';
  const error = make('p', '', 'warning');
  const save = action('Save handoff', () => {
    editDraft(state, input.value);
    if (!saveDraft(state, nowOnRound())) return;
    close();
    render();
  }, true);
  input.oninput = () => {
    error.textContent = validationError(input.value);
    error.hidden = !error.textContent;
    save.disabled = !error.hidden || normalizeText(input.value) === saved().text;
  };
  input.oninput();
  show('Edit handoff', [patientTag(), field('Team handoff', input), error,
    make('p', 'Shared with the team. This text stays out of AI and chart notes.', 'subtle')],
    [action('Cancel', close), save]);
  input.focus();
};

function updateExample() {
  const samples = {
    p1: 'Her sister is at the bedside. Please confirm the ride home before noon.',
    p2: 'Family can join after nine. Call them when rounds start.',
    p3: 'Her sister is at the bedside. Please check with the unit clerk after lunch.',
    p4: 'Rehab called back. Please confirm the pickup time.',
    p5: 'The family has more questions. Please arrange a family meeting.',
    p6: 'His brother will drive him. Please bring the paperwork to his room.'
  };
  return samples[state.patient] || 'Family is here. Please confirm their ride home.';
}
function dictateUpdate() {
  capture({ title: 'Dictate update', sample: updateExample(), typed: () => typeUpdate(), review: reviewUpdate });
}
function typeUpdate(value = '') {
  const input = entry(value, 4);
  input.placeholder = updateExample();
  const review = action('Review update', () => reviewUpdate(input.value), true, 'sparkle');
  input.oninput = () => { review.disabled = !input.value.trim(); };
  input.oninput();
  show('Type update', [patientTag(), field('What should the team know or do?', input),
    buttonLink('Use example', () => { input.value = updateExample(); input.oninput(); input.focus(); }),
    make('p', 'On-device AI will suggest a handoff and any follow-up. Use fictional details only.', 'subtle')],
    [action('Cancel', close), review]);
  input.focus();
}
function reviewUpdate(text) {
  // Only the new input is classified. Saved handoffs are never read by the model.
  const draft = draftTeamUpdate(text);
  const previous = saved().text;
  const addition = REQUESTS_ENABLED ? draft.handoff : text;
  // Show the exact combined handoff for editing, including any older wording that no longer applies.
  const handoff = entry([addition, previous].filter(Boolean).join('\n'), previous && addition ? 4 : 2);
  const follow = entry(HANDOFF_ENABLED ? draft.followUp : text, 2);
  handoff.id = 'draftHandoff';
  follow.id = 'draftFollow';
  handoff.placeholder = 'Optional team information';
  follow.placeholder = 'Optional action for the team';
  const error = make('p', '', 'warning');
  const source = make('details', '', 'source');
  source.append(make('summary', 'Original wording'), make('p', text),
    buttonLink('Edit and try again', () => typeUpdate(text)));
  const handoffText = () => HANDOFF_ENABLED ? normalizeText(handoff.value) : '';
  const followText = () => REQUESTS_ENABLED ? normalizeText(follow.value) : '';
  const changesHandoff = () => handoffText() && handoffText() !== previous;
  const save = action('Save update', () => {
    if (changesHandoff()) {
      editDraft(state, handoffText());
      if (!saveDraft(state, nowOnRound())) return;
    }
    if (followText()) newRequest(state, { action: followText() });
    close();
    render();
    toast('Team update saved');
  }, true);
  handoff.oninput = follow.oninput = () => {
    error.textContent = changesHandoff() && validationError(handoff.value)
      ? 'The combined handoff is over 1,000 characters. Shorten this update or edit the handoff first.' : '';
    error.hidden = !error.textContent;
    save.disabled = !!error.textContent || !(changesHandoff() || followText());
  };
  handoff.oninput();
  const fields = [patientTag(), make('p', previous && addition
    ? 'Your update appears above the previous handoff. Remove anything out of date.'
    : 'Review before saving. Blank fields leave existing details unchanged.')];
  if (HANDOFF_ENABLED) fields.push(field('Team handoff', handoff));
  if (REQUESTS_ENABLED) fields.push(field('New follow-up', follow));
  const open = openItems(state.patient);
  if (open.length === 1) {
    fields.push(buttonLink('Update existing follow-up instead', () => reviewFollowUp(open[0], text)));
  }
  show('Review update', [...fields, error, source], [action('Cancel', close), save]);
}
el('dictate').onclick = dictateUpdate;
el('type').onclick = () => typeUpdate();

function followExample(item) {
  if (/family|daughter|son\b|call|phone/i.test(item.action)) {
    return item.reply ? 'I reached the family and answered their questions.' : 'I left a voicemail. I’ll try again after lunch.';
  }
  return item.reply ? 'I checked and confirmed it.' : 'I tried but could not get through. I’ll check again after lunch.';
}
function updateFollowUp(item) {
  const input = entry('', 3);
  input.placeholder = 'What happened?';
  const sample = followExample(item);
  const review = action('Review update', () => reviewFollowUp(item, input.value), true);
  input.oninput = () => { review.disabled = !input.value.trim(); };
  input.oninput();
  const record = action('Dictate update', () => capture({
    title: 'Update follow-up', sample,
    typed: () => { showInput(); input.focus(); },
    review: text => reviewFollowUp(item, text)
  }), true, 'mic');
  const history = make('details', '', 'source');
  history.append(make('summary', 'Earlier updates'));
  for (const h of item.history) history.append(make('p', CLINICIANS[h.author] + ' · ' + dateString(h.day) + ' · ' + h.text));
  function showInput() {
    show('Update follow-up', [patientTag(), make('strong', item.action),
      ...(item.reply ? [make('p', item.reply, 'reply')] : []),
      ...(item.history.length ? [history] : []), record, field('Or type an update', input),
      buttonLink('Use example', () => { input.value = sample; input.oninput(); })],
      [action('Cancel', close), review]);
  }
  showInput();
}
function reviewFollowUp(item, text) {
  const input = entry(text, 3);
  const explanation = make('p', '', 'suggestion');
  const complete = make('input');
  complete.type = 'checkbox';
  complete.id = 'completeFollow';
  const label = make('label', '', 'checkLine');
  label.append(complete, 'Mark follow-up complete');
  const save = action('Save update', () => finishFollowUp(item, complete.checked, input.value), true);
  input.oninput = () => {
    const suggestion = assessReply(item.action, input.value);
    complete.checked = suggestion.status === 'Done';
    explanation.textContent = suggestion.reason;
    save.disabled = !input.value.trim();
  };
  complete.onchange = () => { explanation.textContent = complete.checked ? 'This will close the follow-up.' : 'This follow-up will stay open.'; };
  input.oninput();
  show('Review follow-up', [patientTag(), make('strong', item.action), field('Team update', input), explanation, label],
    [action('Cancel', close), save]);
}
function finishFollowUp(item, done, text) {
  if (!report(state, item, done ? 'Done' : 'Tried', text)) return;
  close();
  render();
  toast(done ? 'Follow-up complete' : 'Update saved · Follow-up still open');
}
