'use strict';

// Three-way text classifier for English demo replies. Train once on fictional
// examples only. User input is never added to the vocabulary or training set.
const predictReply = (() => {
  const samples = {
    Tried: [
      'I tried calling twice', 'tried again but could not reach anyone', 'attempted', 'no luck reaching him',
      'no answer', 'she did not answer', 'I could not get through', 'there was no response',
      'no answer I will try again later', 'I have not reached her yet', 'I can not reach him',
      'I have not been able to speak to him', 'she has not answered', 'got her voicemail',
      'I can not get through', 'I have not spoken to him yet', 'I called and she did not pick up',
      'left a voicemail', 'went straight to voicemail', 'left her a message', 'I called but nobody picked up',
      'unable to reach the family', 'could not speak with her', 'they were unavailable', 'the line was busy',
      'still waiting for a callback', 'waiting to hear back', 'waiting on confirmation', 'tried and will retry',
      'the ride is pending', 'transport is delayed', 'still working on it', 'started but not finished',
      'I sent a request but have not received the records', 'requested records', 'the fax failed',
      'they will callback', 'I am on hold', 'I left a voicemail and will try later', 'no one answered',
      'I placed a call', 'I tried contacting her', 'I am awaiting a reply', 'I tried but will have to callback',
      'they are checking', 'promised to call me back', 'not available yet', 'they have not called back'
    ],
    Done: [
      'done', 'all done', 'completed', 'finished', 'all set', 'taken care of', 'handled it', 'resolved',
      'spoke with him', 'talked to her', 'reached the family', 'got through', 'I got in touch with them',
      'she called back and we spoke', 'contacted his daughter', 'I updated her', 'gave them the update',
      'answered all questions', 'notified the family', 'discussed it', 'told him', 'I let him know',
      'ride is booked', 'we arranged transport', 'pickup confirmed', 'the ambulance is scheduled',
      'verified the time', 'family agreed', 'I checked and confirmed it', 'got the confirmation',
      'I sent the referral', 'I faxed it', 'records received', 'uploaded the report', 'we got the records',
      'I obtained the records', 'the report arrived', 'it is in the chart', 'delivered successfully',
      'transport was confirmed', 'ride set up', 'it is confirmed', 'booked for three', 'they are coming at noon',
      'we have received it', 'we received the records', 'fax came in', 'referral has been sent',
      'I have taken care of it', 'spoke to daughter', 'the call was successful', 'the message was delivered',
      'I got ahold of her', 'I got hold of her', 'she picked up', 'daughter aware',
      'the bed is ready', 'there is a bed available', 'we met', 'they can meet at two', 'they can make it',
      'they will be here at noon', 'they will arrive at three', 'she will pick him up after lunch'
    ],
    '': [
      'okay', 'thanks', 'I saw the request', 'received your message', 'not sure', 'understood',
      'I will do it', 'I will call her after lunch', 'I can do that', 'I will take care of it',
      'I plan to speak to her', 'I am going to check', 'I will try tomorrow', 'let me confirm',
      'I have not started', 'I have not called yet', 'I have not tried', 'I need to contact them',
      'what time', 'did you reach her', 'I am on rounds', 'she is resting', 'he is in his room',
      'the patient had breakfast', 'family at bedside', 'the daughter is available', 'I need more details',
      'got it', 'I will callback', 'I will send a fax', 'thanks for the update', 'his phone number'
    ]
  };
  const labels = Object.keys(samples);
  const weights = new Map();
  function features(text) {
    const words = text.split(' ').filter(w => !/^(i|we|the|a|an|it|he|she|his|her|him|they|them|their|my|and|with|to|is|was|at|on|in|have|has|had|up|for|family|daughter|son|ride|transport|referral)$/.test(w));
    return [...new Set(words.concat(words.slice(1).map((word, i) => words[i] + ' ' + word)))];
  }
  function probabilities(features) {
    const scores = labels.map(() => 0);
    for (const feature of features) {
      const vector = weights.get(feature);
      if (vector) vector.forEach((w, i) => { scores[i] += w; });
    }
    const max = Math.max(...scores);
    const exps = scores.map(s => Math.exp(s - max));
    const sum = exps.reduce((a, b) => a + b);
    return exps.map(e => e / sum);
  }
  // Sparse multinomial logistic regression on words and adjacent word pairs.
  const rows = labels.flatMap((label, target) => samples[label].map(text => {
    const keys = features(text.toLowerCase());
    for (const key of keys) if (!weights.has(key)) weights.set(key, labels.map(() => 0));
    return { keys, target };
  }));
  for (let epoch = 0; epoch < 30; epoch++) {
    for (const { keys, target } of rows) {
      const probs = probabilities(keys);
      for (const key of keys) {
        const vector = weights.get(key);
        probs.forEach((p, i) => { vector[i] += 0.18 * (Number(i === target) - p); });
      }
    }
  }
  return text => {
    const probs = probabilities(features(text));
    const best = Math.max(...probs);
    return best < 0.56 ? '' : labels[probs.indexOf(best)];
  };
})();

function assessReply(requestText, replyText) {
  const clean = text => String(text ?? '').toLowerCase().replace(/\b(i|we|he|she|they)['’]ll\b/g, '$1 will')
    .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
    .replace(/\bvoice (mail|male)\b/g, 'voicemail').replace(/\bcall back\b/g, 'callback')
    .replace(/\b(did|do|does|could|would|have|has|was|were|is|are|had)nt\b/g, '$1 not')
    .replace(/\b(cant|cannot)\b/g, 'can not').replace(/\b(ill|theyll)\b/g, 'will')
    .replace(/\bno (more|further) questions\b/g, 'all questions answered');
  const request = clean(requestText);
  const reply = clean(replyText);
  const unsure = { status: '', reason: 'Choose the status that fits this update.' };
  if (!request || !reply || /\?\s*$/.test(replyText)) return unsure;
  // Abstain if the speaker names a different person or an unrelated task.
  const relative = /\b(daughter|son|mother|father|sister|brother|husband|wife)\b/;
  const who = request.match(relative)?.[0];
  if (who && relative.test(reply) && !reply.split(' ').includes(who)) return unsure;
  const topics = [/\b(transport|transportation|ride|pickup|ambulance)\b/, /\b(records|fax|faxed|referral)\b/];
  if (topics.some(topic => topic.test(reply) && !topic.test(request))) return unsure;
  if (/^(please|can you|will you|did you|did anyone|let me|callback)\b/.test(reply)
    || /\b(never|not) (even )?(tried|attempted|started|left|called|get a chance)\b/.test(reply)
    || /^(i |we )?(am |are )?(will|can(?! not)|going to|planning|plan to|need to)\b/.test(reply)) return unsure;
  const status = predictReply(reply);
  const pending = /\b(no answer|pending|waiting|awaiting|no luck|was busy|not able|not done|not finished|not confirmed|no response|unable|try again|retry|will callback|still trying|checking|call me back|not .*yet|not available)\b/.test(reply);
  const leftMessage = /\b(left|recorded)\b.{0,36}\b(voicemail|message)\b/.test(reply);
  const directContact = /\b(reached|spoke|talked|updated|notified|answered (her |his |their )?questions|got through|got in touch)\b/.test(reply);
  if (leftMessage && !directContact) {
    const leaveOnly = /\b(leave|record)\b.{0,36}\b(voicemail|message)\b/.test(request)
      && !/\b(reach|reached|speak|spoken|talk|talked|contact|until|if|unless)\b/.test(request);
    if (leaveOnly && !pending && !/\b(not|never|no)\b/.test(reply)) {
      return { status: 'Done', reason: 'Leaving a message was the requested action.' };
    }
    return { status: 'Tried', reason: 'A message was left. Contact is still unconfirmed.' };
  }
  // Confirming a pickup is different from reporting a delivery. Keep a
  // request for records open until the reply actually describes receipt.
  const needsRecords = topics[1].test(request) && /\b(arrive|arrived|received|get|obtain|receive|here|in the chart)\b/.test(request);
  const intermediate = needsRecords && /\b(requested|sent a request|checking|on (their|the|its) way|will send|will fax|theyd fax)\b/.test(reply);
  if (status === 'Tried' || intermediate || (pending && (status || directContact))) {
    return { status: 'Tried', reason: 'The update describes an attempt or a pending step.' };
  }
  // A message, promise or uncertain answer is insufficient for completion.
  if (!status || /\b(not|no|never|going to|hope|might|maybe|should|plan to|need to|trying|unsure|almost|probably|if|yet|voicemail|would)\b/.test(reply)) return unsure;
  if (needsRecords && !/\b(ready|arrived|received|got|obtained|here|in the chart|uploaded|came in|come in|scanned)\b/.test(reply)) return unsure;
  if (/\bwill\b/.test(reply) && !(/\b(ride|transport|pickup|join|meet|meeting)\b/.test(request)
    && /\b(confirmed|arranged|all set|booked|scheduled|will (arrive|pick|be here|be there|come))\b/.test(reply))) return unsure;
  return { status: 'Done', reason: 'The update describes a completed action.' };
}

if (typeof module !== 'undefined') module.exports = { assessReply };
