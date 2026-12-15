const test = require('node:test');
const assert = require('node:assert/strict');
const { draftRequest, newRequest, report, requestList } = require('./requests.js');
const { initialState, progressNote } = require('./rounds.js');
const { assessReply } = require('./reply.js');

const patient = { id: 'one', room: '401', team: 'Team only', summary: 'One', tomorrow: 'Two' };
const sample = "Her daughter can join by phone after nine. Alex, please call her after rounds and let me know when you've reached her.";

test('An addressed spoken request keeps the timing, context and completion condition', () => {
  assert.deepEqual(draftRequest(sample, 'np'), {
    to: 'md', action: 'Call her after rounds', context: 'Her daughter can join by phone after nine',
    goal: "Let me know when you've reached her"
  });
  assert.equal(draftRequest('Please ask Jordan to check transport.', 'np').action, 'Check transport');
  assert.equal(draftRequest('Dr. Reid, please check with the family.', 'np').to, 'md');
  assert.equal(draftRequest('Maya, do not call before noon.', 'md').action, 'Do not call before noon');
});

test('Missing or conflicting addressees require an explicit choice', () => {
  const s = initialState([patient]);
  for (const text of ['Please call the family.', 'Alex and Jordan, please reply.', 'Maya, call transport.']) {
    const draft = draftRequest(text, 'np');
    assert.equal(draft.to, '');
    assert.equal(newRequest(s, draft), false);
  }
  assert.equal(requestList(s, patient.id).length, 0);
});

test('Only the recipient can advance a request. Recommendations alone never change status', () => {
  const s = initialState([patient]);
  assert.ok(newRequest(s, draftRequest(sample, s.role)));
  const [r] = requestList(s, patient.id);
  assert.equal(report(s, r, 'Seen'), false);
  s.role = 'pa';
  assert.deepEqual(requestList(s, patient.id), []);
  assert.equal(report(s, r, 'Done'), false);
  s.role = 'md';
  assert.ok(report(s, r, 'Seen'));
  const reply = 'I left a voicemail and will retry after lunch.';
  const suggestion = assessReply(r.action + ' ' + r.goal, reply);
  assert.equal(suggestion.status, 'Tried');
  assert.equal(r.state, 'Seen');
  assert.ok(report(s, r, suggestion.status, reply));
  assert.equal(report(s, r, 'Seen'), false);
  s.day = 1;
  s.summaries[1].one = 'Clinical update';
  s.notes[1].one = 'Rounds update';
  const note = progressNote({ ...patient, ...r, summary: s.summaries[1].one, observations: s.notes[1].one });
  assert.doesNotMatch(note, /voicemail|daughter|Team only|after rounds/i);
  assert.match(note, /Rounds update/);
  assert.equal(requestList(s, patient.id)[0].state, 'Tried');
  s.patient = 'other';
  assert.equal(report(s, r, 'Done'), false);
  s.patient = patient.id;
  assert.ok(report(s, r, 'Done', 'Reached her'));
  assert.equal(report(s, r, 'Tried'), false);
  s.role = 'np';
  assert.equal(requestList(s, patient.id)[0].reply, 'Reached her');
});

test('The next morning keeps unfinished work and hides completed requests', () => {
  const s = initialState([patient]);
  newRequest(s, draftRequest(sample, s.role));
  newRequest(s, draftRequest('Alex, please check transport.', s.role));
  s.role = 'md';
  const [first] = requestList(s, patient.id);
  report(s, first, 'Seen');
  report(s, first, 'Done', 'Checked transport.');
  s.day = 1;
  assert.deepEqual(requestList(s, patient.id).map(item => item.state), ['Sent']);
});
