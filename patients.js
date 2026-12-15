// Fictional cases. The team field is separate from the clinical observations.
const OAK_HILL = 'Oak Hill Hospital';
const VALLEY = 'Valley Medical Center';
const PATIENTS = [
  {
    id: 'p1', hospital: OAK_HILL, room: '401', name: 'Evelyn Brooks', age: 74, sex: 'F', day: 3,
    reason: 'Pneumonia',
    summary: 'No fever overnight. Still coughing but less short of breath on the walk to the bathroom.',
    update: 'Walked to the nurses’ station and back with one rest stop.',
    tomorrow: 'Cough woke her once overnight. She walked the length of the hall before breakfast.',
    team: 'Hard of hearing. Stand on her right when speaking.',
    preview: 'Speak on her right', followUp: 'Call her daughter after 9 AM.'
  },
  {
    id: 'p2', hospital: OAK_HILL, room: '403', seenBy: 'np', name: 'Leon Walker', age: 68, sex: 'M', day: 4,
    reason: 'Heart failure',
    summary: 'Slept with two pillows overnight. Ankle swelling is less pronounced than yesterday.',
    update: 'Reports mild breathlessness after a lap around the unit.',
    tomorrow: 'Slept through the night without waking short of breath. Mild ankle swelling remains.',
    team: 'Family joining by phone'
  },
  {
    id: 'p3', hospital: OAK_HILL, room: '406', name: 'Maya Patel', age: 42, sex: 'F', day: 2,
    reason: 'Abdominal pain',
    summary: 'Pain was intermittent overnight. She drank water this morning without nausea.',
    update: 'Finished half of lunch without an increase in pain.',
    tomorrow: 'Reports one brief episode of pain overnight. Appetite is better this morning.',
    team: 'Waiting on records'
  },
  {
    id: 'p4', hospital: OAK_HILL, room: '410', seenBy: 'md', name: 'Arthur Cole', age: 81, sex: 'M', day: 5,
    reason: 'Recurrent falls',
    summary: 'No falls overnight. Stood at the bedside with assistance this morning.',
    update: 'Walked 40 feet with a walker during physical therapy.',
    tomorrow: 'No dizziness when standing this morning. He walked to the bathroom with a walker and one staff member.',
    team: 'Rehab bed confirmed'
  },
  {
    id: 'p5', hospital: OAK_HILL, room: '412', name: 'Nora Ellis', age: 56, sex: 'F', day: 2,
    reason: 'Cellulitis',
    summary: 'Redness on the left shin remains within the marked border. She reports less pain at rest.',
    update: 'Left shin is still tender when she stands.',
    tomorrow: 'Redness has receded from the marked border. She reports mild soreness while walking.',
    team: 'Questions in blue notebook'
  },
  {
    id: 'p6', hospital: OAK_HILL, room: '415', name: 'Daniel Reyes', age: 63, sex: 'M', day: 3,
    reason: 'Acute kidney injury',
    summary: 'Urine output was 800 mL overnight. Creatinine is down from 2.4 to 1.9 mg/dL.',
    update: 'Drank two cups of water with lunch.',
    tomorrow: 'Creatinine is 1.6 mg/dL this morning. He reports a normal appetite and no nausea.',
    team: 'Ride home at noon'
  },
  {
    id: 'p7', hospital: VALLEY, room: '401', name: 'Grace Turner', age: 71, sex: 'F', day: 2,
    reason: 'Dizziness',
    summary: 'Slept well. No dizziness at rest this morning.',
    update: 'Walked in the hall with assistance.',
    tomorrow: 'No dizziness reported on the morning walk.',
    team: 'Son joining rounds at 10 AM'
  },
  {
    id: 'p8', hospital: VALLEY, room: '404', seenBy: 'pa', name: 'Owen Nash', age: 62, sex: 'M', day: 5,
    reason: 'Pneumonia',
    summary: 'No fever overnight. Occasional cough.',
    update: 'Sat up for breakfast and spoke with family.',
    tomorrow: 'Reports less coughing this morning.',
    team: 'Waiting on transportation', followUp: 'Confirm pickup time with the unit clerk.'
  },
  {
    id: 'p9', hospital: VALLEY, room: '426', name: 'Elena Rivera', age: 57, sex: 'F', day: 3,
    reason: 'Abdominal pain',
    summary: 'Tolerated dinner. No pain overnight.',
    update: 'Ate breakfast without discomfort.',
    tomorrow: 'Slept through the night and reports a good appetite.',
    team: 'Prefers written instructions'
  }
];
