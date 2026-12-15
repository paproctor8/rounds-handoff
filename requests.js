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
    'Could you give his son a call', 'I need you to confirm what time they can come',
    'Check with case management', 'Confirm the ride home', 'Contact the family',
    'Arrange transportation', 'Schedule a family meeting', 'Speak with the nurse',
    'Notify the family', 'Verify the appointment', 'Send the records',
    'Bring the forms', 'Give his son a call', 'Remind them about the meeting',
    'Follow up with case management', 'Speak to his wife'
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
    'He needs help getting home', 'They have already signed the forms',
    'The records arrived', 'She hears better on the right', 'Family at the bedside',
    'Follow up appointment scheduled', 'Follow up visit completed'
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

function suggestedFollowUp(part) {
  const action = part.replace(/^(?:(?:please|kindly)\s+|(?:can|could|will|would) (?:you|we|someone|somebody|anyone|one of us)\s+|I (?:want|need) you to\s+)+/i, '');
  // "Called her daughter" can score almost like "Call her daughter".
  // Require a request form and exclude reports of completed work.
  if (!/^(?:call|check|confirm|ask|contact|arrange|schedule|follow up|reach out|speak (?:with|to)|notify|verify|send|bring|give|remind|coordinate|update|make sure|find out|track down|touch base|get|let|tell|report back)\s+/i.test(action)) return '';
  if (/^call (?:bell|light|button)\b/i.test(action) ||
      /^(?:call|follow up|check|update) (?:from|was|is|has|already|completed?|scheduled|done|received|cancell?ed|pending)\b/i.test(action)) return '';
  const score = scoreClause(action);
  return Math.max(score.ask, score.outcome) > score.context ? action[0].toUpperCase() + action.slice(1) : '';
}

// Unlike an explicit request, a new team dictation may have no action at all.
function draftTeamUpdate(raw) {
  const handoff = [], followUp = [];
  const text = raw.trim().replace(/\s+/g, ' ');
  const sentences = text.split(/(?<!\b(?:Dr|Mr|Mrs|Ms|St)\.)(?<=[.!?])\s+/i);
  for (const sentence of sentences) {
    const action = suggestedFollowUp(sentence);
    if (action) {
      followUp.push(action);
      continue;
    }
    // Speech recognition can omit a period before "please". Avoid separating
    // a conditional instruction from the timing or conditions it depends on.
    const mixed = sentence.match(/^(.+?)(?:[,;]\s+|\s+(?:and\s+)?(?=please\s+))(.+)$/i);
    const next = mixed && !/\b(?:if|when|once|after|before|unless|until|said|says|asked|not|never)\b/i.test(mixed[1])
      && suggestedFollowUp(mixed[2]);
    if (next) {
      handoff.push(mixed[1]);
      followUp.push(next);
    } else if (sentence) handoff.push(sentence);
  }
  return { handoff: handoff.join(' '), followUp: followUp.join(' ') };
}

function requestList(state, id) {
  return state.requests.filter(r => r.patient === id &&
    r.day <= state.day &&
    (r.state !== 'Done' || r.updatedDay === state.day));
}
function newRequest(state, { action }) {
  if (!Object.hasOwn(state.drafts, state.role) || !action.trim()) return false;
  state.requests.unshift({
    patient: state.patient, from: state.role, action: action.trim(),
    state: 'Open',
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
function reopenFollowUp(state, item) {
  if (!Object.hasOwn(state.drafts, state.role) || item.state !== 'Done' ||
      !requestList(state, state.patient).includes(item)) return false;
  const last = item.history.pop();
  item.state = last ? 'Tried' : 'Open';
  item.reply = last?.text || '';
  item.updatedDay = last?.day ?? item.day;
  item.updatedBy = last?.author;
  return true;
}

if (typeof module !== 'undefined') {
  module.exports = { draftTeamUpdate, requestList, newRequest, report, reopenFollowUp };
}
