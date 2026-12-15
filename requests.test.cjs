const test = require('node:test');
const assert = require('node:assert/strict');
const { draftRequest, newRequest, report, requestList } = require('./requests.js');
const { initialState, progressNote } = require('./rounds.js');
const { assessReply } = require('./reply.js');

const patient = { id: 'one', room: '401', team: 'Team only', summary: 'One', tomorrow: 'Two' };
const sample = 'Can someone please call her daughter after rounds and let me know when you reach her.';

test('Team dictation keeps the action, context and goal without choosing a recipient', () => {
  assert.deepEqual(draftRequest(sample), {
    action: 'Call her daughter after rounds', context: '', goal: 'Let me know when you reach her'
  });
  assert.deepEqual(draftRequest('Please call her daughter after rounds and let the team know when you reach her.'), {
    action: 'Call her daughter after rounds', context: '', goal: 'Let the team know when you reach her'
  });
  assert.deepEqual(draftRequest("Her daughter can join by phone after nine. Please call her after rounds and let me know when you've reached her."), {
    action: 'Call her after rounds', context: 'Her daughter can join by phone after nine',
    goal: "Let me know when you've reached her"
  });
  assert.equal(draftRequest('Please do not call before noon.').action, 'Do not call before noon');
});

test('Every NP sees all requests for the patient and can complete their own work', () => {
  const s = initialState([patient]);
  const team = ['np', 'md', 'pa'];
  for (const role of team) {
    s.role = role;
    assert.ok(newRequest(s, draftRequest('Please check transport.')));
  }
  for (const role of team) {
    s.role = role;
    const requests = requestList(s, patient.id);
    assert.deepEqual(requests.map(r => r.from).sort(), [...team].sort());
    const own = requests.find(r => r.from === role);
    assert.equal(own.state, 'Open');
    assert.equal('to' in own, false);
    assert.ok(report(s, own, 'Done', 'Confirmed.'));
    assert.equal(own.updatedBy, role);
  }
});

test('One NP posts, a second tries and a third finishes the next day. Suggestions alone never update the list', () => {
  const s = initialState([patient]);
  assert.ok(newRequest(s, draftRequest(sample)));
  s.role = 'pa';
  const [r] = requestList(s, patient.id);
  const reply = 'I left a voicemail and will retry after lunch.';
  const suggestion = assessReply(r.action + ' ' + r.goal, reply);
  assert.equal(suggestion.status, 'Tried');
  assert.equal(r.state, 'Open');
  assert.ok(report(s, r, suggestion.status, reply));
  assert.equal(r.updatedBy, 'pa');
  s.role = 'md';
  s.day = 1;
  s.summaries[1].one = 'Clinical update';
  s.notes[1].one = 'Rounds update';
  const note = progressNote({ ...patient, ...r, summary: s.summaries[1].one, observations: s.notes[1].one });
  assert.doesNotMatch(note, /voicemail|daughter|Team only|after rounds/i);
  assert.match(note, /Rounds update/);
  const [pending] = requestList(s, patient.id);
  assert.equal(pending.state, 'Tried');
  assert.equal(pending.reply, reply);
  assert.ok(report(s, r, 'Done', 'Reached her'));
  s.role = 'np';
  const [finished] = requestList(s, patient.id);
  assert.equal(finished.state, 'Done');
  assert.equal(finished.reply, 'Reached her');
  assert.equal(finished.from, 'np');
  assert.equal(finished.updatedBy, 'md');
  assert.deepEqual(finished.history, [{ author: 'pa', text: reply, day: 0 }]);
});

test('Reject blank actions, unknown actors, wrong-patient updates and invalid status changes', () => {
  const s = initialState([patient]);
  const draft = draftRequest(sample);
  assert.equal(newRequest(s, { ...draft, action: '   ' }), false);
  assert.ok(newRequest(s, draft));
  const [r] = requestList(s, patient.id);
  s.role = 'unknown';
  assert.equal(newRequest(s, draft), false);
  assert.equal(report(s, r, 'Done'), false);
  s.role = 'md';
  s.patient = 'other';
  assert.deepEqual(requestList(s, s.patient), []);
  assert.equal(report(s, r, 'Done'), false);
  s.patient = patient.id;
  assert.equal(report(s, r, 'Seen'), false);
  assert.equal(r.state, 'Open');
  assert.ok(report(s, r, 'Done', 'Reached her'));
  s.role = 'pa';
  assert.equal(report(s, r, 'Tried'), false);
  assert.equal(r.state, 'Done');
  assert.equal(r.reply, 'Reached her');
});

test('The next morning keeps unfinished work and hides completed requests', () => {
  const s = initialState([patient]);
  assert.ok(newRequest(s, draftRequest(sample)));
  assert.ok(newRequest(s, draftRequest('Please check transport.')));
  s.role = 'md';
  const transport = requestList(s, patient.id).find(r => r.action === 'Check transport');
  assert.ok(report(s, transport, 'Done', 'Checked transport.'));
  s.role = 'pa';
  s.day = 1;
  assert.deepEqual(requestList(s, patient.id).map(item => item.state), ['Open']);
});
