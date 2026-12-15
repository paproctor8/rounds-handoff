const test = require('node:test');
const assert = require('node:assert/strict');
const { draftTeamUpdate, newRequest, report, requestList, reopenFollowUp } = require('./requests.js');
const { initialState, progressNote } = require('./rounds.js');
const { assessReply } = require('./reply.js');

const patient = { id: 'one', room: '401', team: 'Team only', summary: 'One', tomorrow: 'Two' };
const sample = 'Can someone please call her daughter after rounds and let me know when you reach her.';

test('A team update suggests only handoff text unless there is a clear action', () => {
  for (const handoff of [
    '', 'The records arrived.', 'She hears better on the right. Stand on her right when speaking.',
    'I left a voicemail. I’ll try again after lunch.', 'I reached her daughter.',
    'Called her daughter after rounds.', 'Call completed this morning.', 'Dr. Lee called back.',
    'The family will call after lunch.', 'No need to call her daughter.', 'Please do not call before nine.',
    'Check was done earlier.', 'Follow up scheduled for Friday.', 'Still waiting for the records.',
    'Call light within reach.', 'When her family arrives, please let us know.',
    'She said please call me later.'
  ]) assert.deepEqual(draftTeamUpdate(handoff), { handoff, followUp: '' }, handoff);
});

test('A new team update separates a stated action without losing timing or the finish line', () => {
  assert.deepEqual(draftTeamUpdate('She hears better on the right. Please call her daughter after nine and make sure you reach her.'), {
    handoff: 'She hears better on the right.', followUp: 'Call her daughter after nine and make sure you reach her.'
  });
  assert.deepEqual(draftTeamUpdate('Family is here. Check with case management after lunch.'), {
    handoff: 'Family is here.', followUp: 'Check with case management after lunch.'
  });
  assert.deepEqual(draftTeamUpdate('Her sister is at the bedside. Please confirm the ride home before noon.'), {
    handoff: 'Her sister is at the bedside.', followUp: 'Confirm the ride home before noon.'
  });
  assert.deepEqual(draftTeamUpdate('Please check with case management. Her son is here. He has questions.'), {
    handoff: 'Her son is here. He has questions.', followUp: 'Check with case management.'
  });
  assert.deepEqual(draftTeamUpdate('Family is here please confirm the pickup time.'), {
    handoff: 'Family is here', followUp: 'Confirm the pickup time.'
  });
});

test('A follow-up alone leaves the handoff untouched', () => {
  const expected = { handoff: '', followUp: 'Call her daughter after rounds and let me know when you reach her.' };
  assert.deepEqual(draftTeamUpdate('Please call her daughter after rounds and let me know when you reach her.'), expected);
  assert.deepEqual(draftTeamUpdate(sample), expected);
  assert.deepEqual(draftTeamUpdate('Call her daughter after rounds. Let us know when you reach her.'), {
    handoff: '', followUp: 'Call her daughter after rounds. Let us know when you reach her.'
  });
});

function suggestedAction(text) {
  return { action: draftTeamUpdate(text).followUp };
}

test('Checking off and reopening a follow-up restores the last attempt on the correct patient', () => {
  const s = initialState([patient]);
  assert.ok(newRequest(s, suggestedAction(sample)));
  const [item] = requestList(s, patient.id);
  assert.ok(report(s, item, 'Tried', 'Voicemail'));
  assert.ok(report(s, item, 'Done'));
  s.patient = 'other';
  assert.equal(reopenFollowUp(s, item), false);
  s.patient = patient.id;
  assert.ok(reopenFollowUp(s, item));
  assert.equal(item.reply, 'Voicemail');
  assert.equal(item.state, 'Tried');
  assert.equal(reopenFollowUp(s, item), false);
});

test('Every NP sees all requests for the patient and can complete their own work', () => {
  const s = initialState([patient]);
  const team = ['np', 'md', 'pa'];
  for (const role of team) {
    s.role = role;
    assert.ok(newRequest(s, suggestedAction('Please check transport.')));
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
  assert.ok(newRequest(s, suggestedAction(sample)));
  s.role = 'pa';
  const [r] = requestList(s, patient.id);
  const reply = 'I left a voicemail and will retry after lunch.';
  const suggestion = assessReply(r.action, reply);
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
  const draft = suggestedAction(sample);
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
  assert.ok(newRequest(s, suggestedAction(sample)));
  assert.ok(newRequest(s, suggestedAction('Please check transport.')));
  s.role = 'md';
  const transport = requestList(s, patient.id).find(r => r.action === 'Check transport.');
  assert.ok(report(s, transport, 'Done', 'Checked transport.'));
  s.role = 'pa';
  s.day = 1;
  assert.deepEqual(requestList(s, patient.id).map(item => item.state), ['Open']);
});
