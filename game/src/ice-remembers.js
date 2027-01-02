// The ice remembers every hit. Win a take-out and your next stone must
// cross your own damage — and the sheet itself comes in three
// temperatures. Cold pebble is fast and barely curls; warm ice grips,
// steals weight and bends late and hard. The condition is picked
// before the match (or any time in practice) and the exact same
// friction/curl multipliers feed the player's physics, the planner
// ghost line, the rival AI and the verified shot-line catalogue.
export const ICE_CONDITIONS = [
  { id: 'cold', name: 'Cold · Fast', short: 'COLD FAST', temp: '−6°C',
    frictionMult: 0.82, curlMult: 0.78,
    blurb: 'Cold fast ice: stones run long and curl late — draw weight drops.' },
  { id: 'standard', name: 'Standard', short: 'STANDARD', temp: '−3.5°C',
    frictionMult: 1, curlMult: 1,
    blurb: 'Standard championship ice: the weights on the shot calls are true.' },
  { id: 'warm', name: 'Warm · Grippy', short: 'WARM GRIPPY', temp: '−1.5°C',
    frictionMult: 1.22, curlMult: 1.35,
    blurb: 'Warm grippy ice: stones die early and curl hard — add weight.' },
];
export const ICE_COUNT = ICE_CONDITIONS.length; // 3
export function iceById(id) {
  return ICE_CONDITIONS.find((c) => c.id === id) || ICE_CONDITIONS[1];
}
