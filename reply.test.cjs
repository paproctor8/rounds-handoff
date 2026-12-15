const test = require('node:test');
const assert = require('node:assert/strict');
const { assessReply } = require('./reply.js');

const call = 'Call her daughter after rounds. Let me know when you reach her.';

function check(request, status, ...examples) {
  for (const text of examples) {
    const result = assessReply(request, text);
    assert.equal(result.status, status, text);
    assert.ok(result.reason.length > 0 && result.reason.length < 100);
  }
}

test('Voice transcription variants and declined or unanswered calls stay open', () => {
  check(call, 'Tried',
    "I left a voicemail. I'll try again after lunch.",
    'left a voice mail ill try again after lunch', 'I called and left a voice male.',
    'I called her twice, but she didn’t answer.', "I haven't reached her yet.",
    "I tried and couldn't get through.", 'No answer. I’ll try again after rounds.');
});

test('A message means different things depending on the requested outcome', () => {
  const voicemail = 'I left a voice mail for her daughter.';
  check(call, 'Tried', voicemail);
  check('Leave a voicemail for the daughter.', 'Done', voicemail);
  check('Leave a voicemail if she does not answer. Let me know when you reach her.', 'Tried', voicemail);
});

test('Positive contact and explicit completion', () => {
  check(call, 'Done',
    'I spoke with her daughter and answered her questions.',
    'I spoke to the daughter and updated her.',
    'I reached her daughter and gave her the update.',
    'She called me back and we talked. All done.', 'Done.');
});

test('Acknowledgment, future intention, unrelated information and uncertain speech need review', () => {
  check(call, '', '', 'Got it', 'I will call her back.', 'I have not called yet.',
    "I'll do that after lunch.", 'I am planning to call her daughter.', 'I never left a message.',
    'I spoke with his brother.', 'The patient had breakfast.', 'Transport was booked.',
    'Did you reach her?', 'Maybe she spoke to someone.');
});

test('Confirmed transport can be in the future, pending arrangements stay open', () => {
  const ride = 'Confirm his ride home. Tell me when they will arrive.';
  check(ride, 'Done', 'Transport confirmed for 4 PM.', 'She will pick him up at three.',
    'I got the ride confirmed.', 'Ride is all set. They will arrive at noon.');
  check(ride, 'Tried', 'I spoke to case management and they are still waiting.',
    'I tried but no one answered.', 'They promised to call me back by noon.');
});

test('Contacting the clerk is insufficient for a records receipt request', () => {
  const records = 'Check on the outside referral records. Tell me when they arrive.';
  check(records, 'Tried', 'They will fax them soon.', 'The records are on their way.',
    'I reached the records department but the fax has not arrived yet.');
  check(records, '', 'I spoke with the unit clerk.');
  check(records, 'Done', 'The unit clerk confirmed the records are in the chart.',
    'Records have been received and scanned.', 'I got the outside records this morning.');
});
