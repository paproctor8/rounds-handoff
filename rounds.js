'use strict';

const CLINICIANS = { np: 'Maya Chen, NP', md: 'Alex Reed, MD' };
const HANDOFF_ENABLED = true;
const LIMIT = 1000;

function initialState(patients, date = new Date()) {
  const saved = {};
  const summaries = [{}, {}];
  for (const patient of patients) {
    const time = new Date(date);
    time.setHours(6, 32 + Number(patient.room) % 30, 0, 0);
    if (time > date) time.setDate(time.getDate() - 1);
    saved[patient.id] = {
      text: patient.team, version: patient.team ? 1 : 0,
      author: 'np', time: time.getTime()
    };
    summaries[0][patient.id] = patient.summary;
    summaries[1][patient.id] = patient.tomorrow;
  }
  return {
    patient: patients[0].id, role: 'np', day: 0, start: date.getTime(),
    saved, summaries, drafts: { np: {}, md: {} }
  };
}

function normalizeText(text) {
  return text.normalize('NFC').replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, '').trim();
}

function validationError(raw) {
  if ([...raw].length > 4 * LIMIT || [...normalizeText(raw)].length > LIMIT) {
    return 'Shorten the handoff to 1,000 characters or fewer. Your draft is still here.';
  }
  return '';
}

function editDraft(state, text) {
  const { patient: id, role, saved, drafts } = state;
  const existing = drafts[role][id];
  if (text === saved[id].text) {
    delete drafts[role][id];
  } else {
    drafts[role][id] = { text, version: existing?.version ?? saved[id].version };
  }
}

function saveDraft(state, now = Date.now()) {
  const { patient: id, role, saved, drafts } = state;
  const draft = drafts[role][id];
  if (!HANDOFF_ENABLED || !draft || validationError(draft.text)) return false;
  if (draft.version !== saved[id].version) return false;
  saved[id] = {
    text: normalizeText(draft.text), version: draft.version + 1,
    author: role, time: now
  };
  delete drafts[role][id];
  return true;
}

// Only the clinical fields passed here can appear in the preview and clipboard.
function progressNote({ name, room, age, sex, hospitalDay, reason, date, summary }) {
  return [
    'INTERNAL MEDICINE  /  PROGRESS NOTE',
    date + '  |  Hospital day ' + hospitalDay,
    name + '  |  ' + age + sex + '  |  Room ' + room,
    '', 'Reason for admission', reason,
    '', 'Interval history', summary,
    '', 'Fictional demonstration only'
  ].join('\n');
}

if (typeof module !== 'undefined') {
  module.exports = { initialState, normalizeText, validationError, editDraft, saveDraft, progressNote };
}
