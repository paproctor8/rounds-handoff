const test = require('node:test');
const assert = require('node:assert/strict');
const { initialState, patientsFor, addPatient, dischargePatient, restorePatient, markSeen, undoSeen, editDraft, saveDraft, validationError, normalizeText, progressNote } = require('./rounds.js');

const patient = {
  id: 'one', name: 'Example A', hospital: 'Oak Hill Hospital', room: '401', age: 66, sex: 'F', day: 3,
  reason: 'Observation', team: 'TEAM_ONLY', summary: 'First day', tomorrow: 'Second day'
};
const setup = () => initialState([patient, { ...patient, id: 'two', room: '402', team: '' }]);

test('Added patients stay in room order with independent visits, no chart and no borrowed handoff', () => {
  const s = setup();
  assert.equal(addPatient(s, '   ', '400A', patient.hospital), null);
  assert.equal(addPatient(s, 'Fictional name', '', patient.hospital), null);
  assert.equal(addPatient(s, 'Fictional name', '400A', '  '), null);
  assert.equal(addPatient(s, 'Fictional name', '400A', 'X'.repeat(61)), null);
  const a = addPatient(s, '  Fictional A ', ' 400A ', '  Oak Hill Hospital  ');
  assert.equal(a.hospital, patient.hospital);
  assert.deepEqual(patientsFor(s, [patient]).map(p => p.room), ['400A', '401']);
  assert.equal(a.name, 'Fictional A');
  assert.equal(a.summary, undefined);
  assert.equal(s.saved[a.id].text, '');
  s.patient = a.id;
  assert.ok(markSeen(s));
  assert.equal(s.seen[0].one, undefined);
  s.day = 1;
  const b = addPatient(s, 'Fictional B', '7', patient.hospital);
  assert.deepEqual(patientsFor(s, [patient]).map(p => p.id), [b.id, a.id, patient.id]);
  assert.deepEqual(s.seen[1], {});
  s.day = 0;
  assert.equal(patientsFor(s, [patient]).length, 2);
});

test('Same room across hospitals has separate visits and handoffs, including the next morning', () => {
  const s = initialState([patient]);
  const other = addPatient(s, 'Example B', patient.room, 'Valley Medical Center');
  const earlier = addPatient(s, 'Example C', '12', other.hospital);
  const ids = hospital => patientsFor(s, [patient], hospital).map(p => p.id);
  assert.deepEqual(ids(), [patient.id, earlier.id, other.id]);
  assert.deepEqual(ids(patient.hospital), [patient.id]);
  assert.deepEqual(ids(other.hospital), [earlier.id, other.id]);

  s.patient = other.id;
  assert.ok(markSeen(s));
  assert.equal(s.seen[0][patient.id], undefined);
  editDraft(s, 'Valley handoff');
  assert.ok(saveDraft(s));
  s.day = 1;
  s.patient = patient.id;
  assert.ok(markSeen(s));
  assert.equal(s.seen[1][other.id], undefined);
  assert.equal(s.saved[patient.id].text, patient.team);
  assert.equal(s.saved[other.id].text, 'Valley handoff');
});

test('Discharge and restore apply only to the selected stay, even with duplicate room numbers', () => {
  const roster = [patient, { ...patient, id: 'two', hospital: 'Other Hospital' }];
  const s = initialState(roster);
  const ids = view => patientsFor(s, roster, '', view).map(p => p.id);
  assert.equal(dischargePatient(s, roster, 'two', 100), false);
  assert.ok(dischargePatient(s, roster, 'one', 123));
  assert.deepEqual(s.discharged.one, { author: 'np', time: 123 });
  assert.equal(s.patient, null);
  assert.deepEqual(ids(), ['two']);
  assert.deepEqual(ids('discharged'), ['one']);
  assert.deepEqual(ids('all'), ['one', 'two']);
  assert.equal(dischargePatient(s, roster, 'one', 456), false);
  assert.equal(s.discharged.one.time, 123);
  s.hospital = 'Other Hospital';
  assert.equal(restorePatient(s, roster, 'one'), false);
  s.hospital = patient.hospital;
  s.role = 'pa';
  assert.ok(restorePatient(s, roster, 'one'));
  assert.equal(restorePatient(s, roster, 'one'), false);
  assert.equal(s.patient, 'one');
  assert.deepEqual(ids(), ['one', 'two']);
  assert.deepEqual(ids('discharged'), []);
});

test('Putting a patient back keeps visits, handoff, replies and chart data on their original day', () => {
  const roster = [{ ...patient, followUp: 'Check in' }, { ...patient, id: 'two', room: '402' }];
  const s = initialState(roster);
  assert.ok(markSeen(s));
  editDraft(s, 'Edited handoff');
  assert.ok(saveDraft(s));
  s.requests[0].reply = 'Still waiting';
  s.notes[0].one = 'Sample only';
  const before = structuredClone(s);
  assert.ok(dischargePatient(s, roster, 'one', 123));
  assert.equal(s.patient, 'two');
  assert.ok(restorePatient(s, roster, 'one'));
  assert.deepEqual(s, before);
  assert.ok(dischargePatient(s, roster, 'one', 456));
  const tomorrow = JSON.parse(JSON.stringify(s));
  tomorrow.day = 1;
  assert.deepEqual(patientsFor(tomorrow, roster).map(p => p.id), ['two']);
  assert.ok(restorePatient(tomorrow, roster, 'one'));
  assert.deepEqual(tomorrow, { ...before, day: 1 });
  assert.equal(tomorrow.seen[1].one, undefined);
});

test('A hospital with only a discharged demo patient can still be selected and restored', () => {
  const s = initialState([patient]);
  const added = addPatient(s, 'Example B', '401', 'Other Hospital');
  s.hospital = added.hospital;
  s.patient = added.id;
  assert.ok(dischargePatient(s, [patient], added.id, 123));
  assert.deepEqual(patientsFor(s, [patient], s.hospital), []);
  assert.deepEqual(patientsFor(s, [patient], s.hospital, 'all'), [added]);
  assert.ok(restorePatient(s, [patient], added.id));
  assert.deepEqual(patientsFor(s, [patient], s.hospital), [added]);
});

test('Visits are explicit, shared by all NPs, and independent of patient requests and charting', () => {
  const s = setup();
  const before = JSON.stringify(s.requests);
  assert.equal(s.chart, false);
  assert.deepEqual(s.seen[0], {});
  assert.ok(markSeen(s, new Date(2026, 11, 15, 8, 23)));
  const visit = s.seen[0].one;
  assert.equal(visit.author, 'np');
  assert.equal(new Date(visit.time).getMinutes(), 23);
  s.patient = 'two';
  assert.equal(s.seen[0].two, undefined);
  s.patient = 'one';
  s.role = 'pa';
  assert.equal(markSeen(s), false);
  assert.equal(undoSeen(s), false);
  assert.equal(s.seen[0].one, visit);
  s.role = 'np';
  assert.equal(undoSeen(s), true);
  assert.deepEqual(s.seen[0], {});
  assert.equal(JSON.stringify(s.requests), before);
  assert.deepEqual(s.notes, [{}, {}]);
});

test('Next morning starts with no visits and retains the earlier day separately', () => {
  const s = setup();
  assert.ok(markSeen(s));
  s.day = 1;
  assert.deepEqual(s.seen[1], {});
  s.role = 'md';
  assert.ok(markSeen(s));
  assert.equal(s.seen[1].one.author, 'md');
  assert.equal(s.seen[0].one.author, 'np');
  assert.ok(undoSeen(s));
  assert.deepEqual(s.seen[1], {});
  assert.equal(s.seen[0].one.author, 'np');
});

test('A stay has one shared handoff, two daily summaries and a distinct record per patient', () => {
  const state = setup();
  editDraft(state, '   Speak clearly.\nFace the patient.   ');
  assert.equal(state.saved.one.text, patient.team);
  assert.ok(saveDraft(state, 1234));
  state.role = 'md';
  state.day = 1;
  assert.deepEqual(state.saved.one, { text: 'Speak clearly.\nFace the patient.', author: 'np', time: 1234, version: 2 });
  assert.equal(state.summaries[state.day].one, patient.tomorrow);
  state.patient = 'two';
  assert.equal(state.saved.two.version, 0);
  editDraft(state, 'First entry');
  assert.ok(saveDraft(state));
  assert.equal(state.saved.two.version, 1);
  editDraft(state, ' ');
  assert.ok(saveDraft(state));
  assert.equal(state.saved.two.text, '');
  assert.equal(state.saved.two.version, 2);
  assert.equal(state.saved.one.author, 'np');
});

test('Saving an older draft cannot overwrite a new edit, even after typing more', () => {
  const state = setup();
  editDraft(state, 'Unfinished');
  state.role = 'md';
  editDraft(state, 'New text');
  assert.ok(saveDraft(state));
  state.role = 'np';
  editDraft(state, 'Unfinished edit');
  assert.equal(saveDraft(state), false);
  assert.equal(state.saved.one.text, 'New text');
  assert.equal(state.drafts.np.one.text, 'Unfinished edit');
  state.drafts.np.one.version = state.saved.one.version;
  assert.ok(saveDraft(state));
  assert.equal(state.saved.one.text, 'Unfinished edit');
});

test('Normalize before counting Unicode code points and refuse overlong drafts intact', () => {
  const state = setup();
  assert.equal(normalizeText(' a\r\nb\u0003\tc '), 'a\nb\tc');
  assert.equal(validationError('🙂'.repeat(1000)), '');
  assert.equal(validationError('e\u0301'.repeat(1000)), '');
  assert.ok(validationError(' '.repeat(4001)));
  const raw = '🙂'.repeat(1001);
  editDraft(state, raw);
  assert.equal(saveDraft(state), false);
  assert.equal(state.saved.one.text, patient.team);
  assert.equal(state.drafts.np.one.text, raw);
});

test('Chart text only uses clinical fields on either day', () => {
  const state = setup();
  editDraft(state, 'SECOND_TEAM_ONLY');
  assert.ok(saveDraft(state));
  for (const day of [0, 1]) {
    const note = progressNote({
      ...patient, date: 'Example date', hospitalDay: patient.day + day,
      summary: state.summaries[day].one, saved: state.saved.one
    });
    assert.ok(note.includes(patient.hospital));
    assert.ok(note.includes(day ? patient.tomorrow : patient.summary));
    assert.ok(!note.includes('TEAM_ONLY'));
  }
});
