// Medals & feats: 23 tracked honours, most of them about living with
// the damage you make. Checked after every stone and every end.
export const MEDALS = [
  { id: 'first-crack', name: 'First Fault', how: 'Crack the ice with a take-out' },
  { id: 'shatter', name: 'Shatterpoint', how: 'One hit at 90% fault severity' },
  { id: 'five-faults', name: 'Fault Cartographer', how: 'Finish a match with 5+ faults on the sheet' },
  { id: 'curl-around', name: 'Curl Around the Damage', how: 'Score after your stone deflects off a fault' },
  { id: 'polisher', name: 'Polisher', how: 'Sweep a fault half shut' },
  { id: 'double', name: 'Double Take-out', how: 'Remove two rival stones with one shot' },
  { id: 'blank', name: 'Blank Banker', how: 'Blank an end to keep hammer' },
  { id: 'steal', name: 'The Steal', how: 'Score without hammer' },
  { id: 'three', name: 'Big End', how: 'Score 3+ in one end' },
  { id: 'button', name: 'Button Perfect', how: 'Rest within a stone of the button' },
  { id: 'guard-wall', name: 'Guard Wall', how: 'Two guards up in one end' },
  { id: 'freeze', name: 'Frozen Solid', how: 'Freeze touching a rival stone in the house' },
  { id: 'hammer-win', name: 'Last Stone Wins It', how: 'Win the match with the final stone' },
  { id: 'clean-sheet', name: 'Clean Sheet', how: 'Win a match with zero faults' },
  { id: 'scenario-1', name: 'Problem Solver', how: 'Clear a cracked-end problem' },
  { id: 'scenario-8', name: 'Ice Engineer', how: 'Clear 8 cracked-end problems' },
  { id: 'champion', name: 'Champion of the Cracked House', how: 'Beat Ingrid Halvorsen' },
  { id: 'comeback', name: 'Comeback', how: 'Win after trailing by 3+' },
  { id: 'chain-link', name: 'Link the Web', how: 'Crack the ice so faults link into a web' },
  { id: 'break-web', name: 'Break the Web', how: 'Sweep a linked fault shut until the web snaps' },
  { id: 'cold-reader', name: 'Cold-Ice Reader', how: 'Win a match on cold fast ice (−6°C)' },
  { id: 'warm-reader', name: 'Warm-Ice Reader', how: 'Win a match on warm grippy ice (−1.5°C)' },
  { id: 'three-ices', name: 'Three Ices, One Sheet', how: 'Win matches on all 3 ice conditions' },
];
export const MEDAL_COUNT = MEDALS.length; // 23
export function medalById(id) { return MEDALS.find((m) => m.id === id); }
