'use strict';

// Role labels for a small, offline, extractive classifier. It ranks spoken clauses,
// leaving the actual action, conditions and timing in the speaker's own words.
const requestExamples = {
  ask: [
    'Call her daughter after rounds', 'Check with the floor nurse before lunch',
    'Please arrange a ride home', 'Get the outside records', 'Confirm the pickup time',
    'Ask the family about their schedule', 'Follow up on the transport request',
    'Update his wife this morning', 'Can you speak with the family today',
    'Make sure he gets a copy', 'Would you reach out to the case manager',
    'Find out whether the bed is ready', 'Track down the report',
    'Please bring the paperwork to the room', 'Touch base with the family',
    'Check that the records arrived', 'Let the nurse know we are on the way',
    'Coordinate the meeting with social work', 'Will you see him before noon',
    'Could you give his son a call', 'I need you to confirm what time they can come'
  ],
  outcome: [
    'Let us know when you reach her', 'Let the team know when you reach her', 'Let me know when you reach her', 'Tell me when you are finished',
    'Report back once he has the form', 'Send me an update when you hear back',
    'Let me know what time they will arrive', 'Confirm back once you have spoken to her',
    'I need to know she got the message', 'Message me once it is confirmed',
    'Get back to me with the answer', 'Let me know if you have trouble',
    'Please tell me what you find out', 'I want to know whether it was received'
  ],
  context: [
    'His son will be here after lunch', 'She can talk after nine',
    'He has been asking about the ride', 'We are still waiting for an answer',
    'The family wants an update', 'Her family is available by phone now',
    'I just finished seeing her', 'Case management called this morning',
    'She has questions about discharge', 'They were here yesterday',
    'Her daughter is available after nine', 'The report is still pending',
    'He needs help getting home', 'They have already signed the forms'
  ]
};

function requestFeatures(text) {
  const words = text.toLowerCase().match(/[a-z']+/g) || [];
  const features = {};
  for (const [i, word] of words.entries()) {
    features[word] = 1;
    if (!i) features['^' + word] = 2.4;
    if (i) features[words[i - 1] + ' ' + word] = 1.8;
  }
  const length = Math.hypot(...Object.values(features)) || 1;
  for (const key in features) features[key] /= length;
  return features;
}

const exemplars = Object.entries(requestExamples).flatMap(([role, examples]) =>
  examples.map(text => ({ role, vector: requestFeatures(text) })));

function scoreClause(text) {
  const target = Object.entries(requestFeatures(text));
  const score = { ask: 0, outcome: 0, context: 0 };
  for (const { role, vector } of exemplars) {
    const similarity = target.reduce((sum, [word, weight]) => sum + (vector[word] || 0) * weight, 0);
    score[role] = Math.max(score[role], similarity);
  }
  return score;
}

function draftRequest(raw) {
  const text = raw.trim().replace(/\s+/g, ' ');
  const clauses = [];
  // Keep the request and its completion condition in the speaker's own words.
  const parts = text.replace(/\bDr\.\s+/gi, 'Dr ')
    .split(/(?<=[.!?])\s+|[,;]?\s+(?:and\s+)?(?=(?:please )?(?:let (?:me|us|the team) know|tell me when|report back|message me when|get back to me|send me an update)\b)/i);
  for (let part of parts) {
    part = part.replace(/^(?:(?:hi|hey|team|um|uh|okay|so|well|actually|thanks|thank you)[, ]+)+/i, '').trim();
    if (!part || /^(?:hi|hey|thank you|thanks|please|um|uh|okay|and)[.!?]*$/i.test(part)) continue;
    const score = scoreClause(part);
    const clean = part.replace(/^(?:(?:please|kindly|just)\s+|(?:can|could|will|would) (?:you|we|someone|somebody|anyone|one of us)\s+|I (?:want|need) you to\s+)+/i, '')
      .replace(/[.,!?; ]+$/, '').trim() || part;
    clauses.push({ text: clean[0].toUpperCase() + clean.slice(1),
      rank: score.ask - Math.max(score.context, score.outcome),
      outcome: score.outcome > .33 && score.outcome > Math.max(score.ask, score.context) });
  }
  const action = [...clauses].sort((a, b) => b.rank - a.rank)[0];
  const other = clauses.filter(c => c !== action);
  const join = list => list.map(c => c.text).join('. ');
  return {
    action: action?.text || '', context: join(other.filter(c => !c.outcome)),
    goal: join(other.filter(c => c.outcome))
  };
}

function requestExamplesFor(patient) {
  const samples = {
    p1: 'please call her daughter after rounds and let the team know when you reach her.',
    p2: 'please ask his family when they can join rounds. Let us know what time works.',
    p3: 'could you check with the unit clerk for the outside records? Let the team know when they arrive.',
    p4: 'please call case management and confirm the rehab bed is ready.',
    p5: 'please check with the nurse about a family meeting this afternoon.',
    p6: 'please confirm his ride home. Let us know what time they will arrive.'
  };
  const text = samples[patient.id];
  return text[0].toUpperCase() + text.slice(1);
}

function requestList(state, id) {
  return state.requests.filter(r => r.patient === id &&
    r.day <= state.day &&
    (r.state !== 'Done' || r.updatedDay === state.day));
}
function newRequest(state, { action, context = '', goal = '' }) {
  if (!Object.hasOwn(state.drafts, state.role) || !action.trim()) return false;
  state.requests.unshift({
    patient: state.patient, from: state.role, action: action.trim(),
    context: context.trim(), goal: goal.trim(), state: 'Open',
    day: state.day, updatedDay: state.day, reply: '', history: []
  });
  return true;
}
function report(state, item, status, reply = '') {
  if (!Object.hasOwn(state.drafts, state.role) || !requestList(state, state.patient).includes(item) ||
      item.state === 'Done' || !['Tried', 'Done'].includes(status)) return false;
  if (item.updatedBy) {
    item.history.push({ author: item.updatedBy, text: item.reply, day: item.updatedDay });
  }
  item.state = status;
  item.reply = reply.trim();
  item.updatedBy = state.role;
  item.updatedDay = state.day;
  return true;
}
if (typeof module !== 'undefined') {
  module.exports = { draftRequest, requestList, newRequest, report };
}
