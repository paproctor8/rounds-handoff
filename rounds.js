'use strict';

const CLINICIANS = { np: 'Maya Chen, NP', md: 'Alex Reed, NP', pa: 'Jordan Kim, NP' };
const VISITS_ENABLED = true;
const REQUESTS_ENABLED = true;
const HANDOFF_ENABLED = true;
const ADD_PATIENT_ENABLED = true;
const DISCHARGE_ENABLED = true;
const LIMIT = 1000;

function initialState(patients, date = new Date()) {
  const saved = {};
  const summaries = [{}, {}];
  const seen = [{}, {}];
  for (const patient of patients) {
    const time = new Date(date);
    time.setHours(8, 15, 0, 0);
    if (time > date) time.setDate(time.getDate() - 1);
    saved[patient.id] = {
      text: patient.team, version: patient.team ? 1 : 0,
      author: 'np', time: time.getTime()
    };
    summaries[0][patient.id] = patient.summary;
    summaries[1][patient.id] = patient.tomorrow;
    if (patient.seenBy) {
      const morning = new Date(date);
      morning.setHours(8, 15, 0, 0);
      seen[0][patient.id] = { author: patient.seenBy, time: Math.min(date.getTime(), morning.getTime()) };
    }
  }
  return {
    hospital: patients[0].hospital, patient: patients[0].id, role: 'np', day: 0, start: date.getTime(),
    saved, summaries, seen, drafts: { np: {}, md: {}, pa: {} },
    chart: false, notes: [{}, {}], added: [], discharged: {},
    requests: patients.filter(p => p.followUp).map(p => ({
      patient: p.id, from: 'np', history: [], state: 'Open', day: 0, updatedDay: 0,
      action: p.followUp, reply: ''
    }))
  };
}

function patientsFor(state, patients, hospital = '', view = 'active') {
  const order = { numeric: true, sensitivity: 'base' };
  return [...patients, ...state.added.filter(p => p.dayAdded <= state.day)]
    .filter(p => !hospital || p.hospital === hospital)
    .filter(p => view === 'all' || (view === 'discharged') === !!state.discharged[p.id])
    .sort((a, b) => a.hospital.localeCompare(b.hospital, 'en', order) || a.room.localeCompare(b.room, 'en', order));
}

// Discharge only changes list membership. Restoring the same stay preserves its work.
function dischargePatient(state, patients, id, time) {
  if (!DISCHARGE_ENABLED || id !== state.patient || !Object.hasOwn(CLINICIANS, state.role)) return false;
  const active = patientsFor(state, patients, state.hospital);
  if (!active.some(p => p.id === id)) return false;
  state.discharged[id] = { author: state.role, time };
  state.patient = active.find(p => p.id !== id)?.id ?? null;
  return true;
}

function restorePatient(state, patients, id) {
  if (!DISCHARGE_ENABLED || !Object.hasOwn(CLINICIANS, state.role)) return false;
  if (!patientsFor(state, patients, state.hospital, 'discharged').some(p => p.id === id)) return false;
  delete state.discharged[id];
  state.patient = id;
  return true;
}

// All entered examples live in this tab. A patient ID stays stable across room sorting.
function addPatient(state, name, room, hospital) {
  name = normalizeText(name);
  room = normalizeText(room);
  hospital = normalizeText(hospital || '').replace(/\s+/g, ' ');
  if (!ADD_PATIENT_ENABLED || !name || !room || !hospital ||
      name.length > 60 || room.length > 12 || hospital.length > 60) return null;
  const patient = { id: 'demo' + (state.added.length + 1), name, room, hospital, dayAdded: state.day };
  state.added.push(patient);
  state.saved[patient.id] = { text: '', author: state.role, version: 0, time: 0 };
  return patient;
}

// A visit is an explicit checkoff for one patient on one simulated rounding day.
function markSeen(state, now = new Date()) {
  const visits = state.seen[state.day];
  if (!VISITS_ENABLED || visits[state.patient] || !Object.hasOwn(CLINICIANS, state.role)) return false;
  const time = new Date(state.start);
  time.setDate(time.getDate() + state.day);
  time.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), 0);
  visits[state.patient] = { author: state.role, time: time.getTime() };
  return true;
}

function undoSeen(state) {
  const visits = state.seen[state.day];
  if (!VISITS_ENABLED || visits[state.patient]?.author !== state.role) return false;
  delete visits[state.patient];
  return true;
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
function progressNote({ name, hospital, room, age, sex, hospitalDay, reason, date, summary, observations }) {
  return [
    'INTERNAL MEDICINE  /  PROGRESS NOTE',
    date + '  |  Hospital day ' + hospitalDay,
    name + '  |  ' + age + sex,
    [hospital, 'Room ' + room].filter(Boolean).join('  |  '),
    '', 'Reason for admission', reason,
    '', 'Interval history', summary,
    ...(observations ? ['', 'Rounding update', observations] : []),
    '', 'Fictional demonstration only'
  ].join('\n');
}

if (typeof module !== 'undefined') {
  module.exports = { initialState, patientsFor, addPatient, dischargePatient, restorePatient, markSeen, undoSeen, normalizeText, validationError, editDraft, saveDraft, progressNote };
}
