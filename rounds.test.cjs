const test = require('node:test');
const assert = require('node:assert/strict');
const { initialState, editDraft, saveDraft, validationError, normalizeText, progressNote } = require('./rounds.js');

const patient = {
  id: 'one', name: 'Example A', room: '401', age: 66, sex: 'F', day: 3,
  reason: 'Observation', team: 'TEAM_ONLY', summary: 'First day', tomorrow: 'Second day'
};
const setup = () => initialState([patient, { ...patient, id: 'two', room: '402', team: '' }]);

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
    assert.ok(note.includes(day ? patient.tomorrow : patient.summary));
    assert.ok(!note.includes('TEAM_ONLY'));
  }
});
