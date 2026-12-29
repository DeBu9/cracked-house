// Cracked-end problems: 24 preset ends (6 house layouts x 4 fault
// patterns) where the ice is already damaged and you must score anyway.
// Every layout is real stones + real faults fed into the same physics.
import { SHEET } from './stone-physics.js';

const LAYOUTS = [
  { name: 'Buried shot rock', stones: [['rival', 812, 388], ['rival', 852, 430], ['you', 764, 452]], goal: 2, brief: 'Rival sits shot behind cover. Score 2.' },
  { name: 'Guard wall', stones: [['you', 646, 372], ['rival', 820, 396], ['rival', 788, 350]], goal: 1, brief: 'Your guard is up. Steal 1 with hammer gone.' },
  { name: 'Open house, late end', stones: [['you', 846, 368], ['rival', 790, 438]], goal: 3, brief: 'Open house. Build a three.' },
  { name: 'Freeze or die', stones: [['rival', 818, 398], ['you', 884, 404], ['rival', 752, 330]], goal: 1, brief: 'Freeze to shot rock or lose the end.' },
  { name: 'Corner guards', stones: [['rival', 668, 300], ['rival', 668, 492], ['you', 828, 470]], goal: 2, brief: 'Corner guards both sides. Score 2 inside.' },
  { name: 'The blank trap', stones: [['you', 820, 396], ['rival', 862, 356], ['rival', 780, 448]], goal: 2, brief: 'You sit shot. Do not let them blank you.' },
];
const FAULT_PATTERNS = [
  { name: 'fault on the draw line', faults: [[726, 396, 0.8, 0.4]] },
  { name: 'twin faults at the hog', faults: [[612, 340, 0.6, -0.5], [618, 452, 0.7, 0.9]] },
  { name: 'shattered four-foot', faults: [[806, 380, 0.95, 1.2], [848, 424, 0.7, -0.3]] },
  { name: 'polished lane, wild edges', faults: [[700, 300, 0.9, 0.2], [706, 496, 0.85, -1.1], [760, 396, 0.25, 0.6]] },
];

export const SCENARIOS = [];
for (let l = 0; l < LAYOUTS.length; l++) {
  for (let f = 0; f < FAULT_PATTERNS.length; f++) {
    SCENARIOS.push({
      id: l * 4 + f + 1,
      name: `${LAYOUTS[l].name} — ${FAULT_PATTERNS[f].name}`,
      brief: LAYOUTS[l].brief, goal: LAYOUTS[l].goal,
      stones: LAYOUTS[l].stones, faults: FAULT_PATTERNS[f].faults,
      yourStones: 4, rivalStones: 4, hammer: f % 2 ? 'rival' : 'you',
    });
  }
}
export const SCENARIO_COUNT = SCENARIOS.length; // 24
export { SHEET };
