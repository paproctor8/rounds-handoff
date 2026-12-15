// Fictional cases. The team field is separate from the clinical observations.
const PATIENTS = [
  {
    id: 'p1', room: '401', name: 'Evelyn Brooks', age: 74, sex: 'F', day: 3,
    reason: 'Pneumonia',
    summary: 'No fever overnight. Still coughing but less short of breath on the walk to the bathroom.',
    update: 'Walked to the nurses’ station and back with one rest stop.',
    tomorrow: 'Cough woke her once overnight. She walked the length of the hall before breakfast.',
    team: 'Hard of hearing. She prefers us to stand on her right when we speak.'
  },
  {
    id: 'p2', room: '403', name: 'Leon Walker', age: 68, sex: 'M', day: 4,
    reason: 'Heart failure',
    summary: 'Slept with two pillows overnight. Ankle swelling is less pronounced than yesterday.',
    update: 'Reports mild breathlessness after a lap around the unit.',
    tomorrow: 'Slept through the night without waking short of breath. Mild ankle swelling remains.',
    team: 'His daughter can join rounds by phone after 9 AM. He would like to call her himself.'
  },
  {
    id: 'p3', room: '406', name: 'Maya Patel', age: 42, sex: 'F', day: 2,
    reason: 'Abdominal pain',
    summary: 'Pain was intermittent overnight. She drank water this morning without nausea.',
    update: 'Finished half of lunch without an increase in pain.',
    tomorrow: 'Reports one brief episode of pain overnight. Appetite is better this morning.',
    team: ''
  },
  {
    id: 'p4', room: '410', seenBy: 'md', name: 'Arthur Cole', age: 81, sex: 'M', day: 5,
    reason: 'Recurrent falls',
    summary: 'No falls overnight. Stood at the bedside with assistance this morning.',
    update: 'Walked 40 feet with a walker during physical therapy.',
    tomorrow: 'No dizziness when standing this morning. He walked to the bathroom with a walker and one staff member.',
    team: 'Case management is waiting for a return call from the rehab coordinator.'
  },
  {
    id: 'p5', room: '412', name: 'Nora Ellis', age: 56, sex: 'F', day: 2,
    reason: 'Cellulitis',
    summary: 'Redness on the left shin remains within the marked border. She reports less pain at rest.',
    update: 'Left shin is still tender when she stands.',
    tomorrow: 'Redness has receded from the marked border. She reports mild soreness while walking.',
    team: 'She keeps a list of questions in the blue notebook on her tray.'
  },
  {
    id: 'p6', room: '415', name: 'Daniel Reyes', age: 63, sex: 'M', day: 3,
    reason: 'Acute kidney injury',
    summary: 'Urine output was 800 mL overnight. Creatinine is down from 2.4 to 1.9 mg/dL.',
    update: 'Drank two cups of water with lunch.',
    tomorrow: 'Creatinine is 1.6 mg/dL this morning. He reports a normal appetite and no nausea.',
    team: ''
  }
];
