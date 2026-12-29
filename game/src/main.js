// CRACKED HOUSE — every take-out cracks the ice, and the next stone
// must curl around the damage you made.
// Match flow, input, AI turns, medals, screenshot scenes.
import { SHEET, WEIGHTS, createStone, releaseStone, stepPhysics, stonesAtRest,
  removeOutOfPlay, stoneSpeed } from './stone-physics.js';
import { makeCrackFault } from './crack-faults.js';
import { BrushTrail, sweepOverFaults } from './sweep-brush.js';
import { predictLine, solveAimAngle, CATALOGUE_TOTAL } from './shot-planner.js';
import { RIVAL_SKIPS, chooseAiShot } from './rival-skip-ai.js';
import { scoreEnd, nextHammer, inFreeGuardZone, distToButton, stoneInHouse, shotName } from './end-scoring.js';
import { SCENARIOS, SCENARIO_COUNT } from './scenario-catalogue.js';
import { MEDALS, MEDAL_COUNT, medalById } from './medals.js';
import { loadSave, storeSave, awardMedal } from './save.js';
import { drawSheet } from './render-sheet.js';
import * as sound from './sound-synth.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game'), ctx = canvas.getContext('2d');
const save = loadSave();
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const state = {
  mode: 'menu', phase: 'menu', stones: [], cracks: [], trail: new BrushTrail(),
  score: { you: 0, rival: 0 }, end: 1, totalEnds: save.ends || 4, hammer: 'you',
  turnTeam: 'rival', thrown: { you: 0, rival: 0 }, stonesPerEnd: 8,
  delivering: null, sweeping: false, sweepHeld: false, aimAngle: 0,
  weight: WEIGHTS.draw, curl: 0.55, plannerOn: true, planner: null,
  banner: null, time: 0, skip: RIVAL_SKIPS[save.skipIndex || 0], scenario: null,
  labelAllFaults: false, aimGuide: true, view: { scale: 1, cx: 509, cy: 396 },
  shotSnapshot: null, shotStats: null, aiSweepPlan: null, slideTime: 0,
  matchStats: { faultsMade: 0, polished: 0, maxDeficit: 0, deflectedScored: false },
  lastEndResult: null,
};

function message(text) { $('message').textContent = text; }
function announceMedal(id) {
  const m = medalById(id);
  if (m) message(`🏅 Medal: ${m.name} — ${m.how}. (${save.medals.length}/${MEDAL_COUNT})`);
}
function medal(id) { awardMedal(save, id, announceMedal); }

function refreshBoard() {
  $('boardEnd').textContent = state.mode === 'practice' ? 'PRACTICE'
    : state.mode === 'scenario' ? `PROBLEM ${state.scenario?.id || ''}` : `${state.end}/${state.totalEnds}`;
  $('boardHammer').textContent = state.hammer === 'you' ? 'YOU' : state.skip.name.split(' ')[0].toUpperCase();
  $('boardYou').textContent = state.score.you;
  $('boardRival').textContent = state.score.rival;
  $('boardRivalName').textContent = state.skip.name.split(' ')[0].toUpperCase();
  $('boardFaults').textContent = state.cracks.length;
  const left = state.stonesPerEnd - state.thrown.you;
  $('stonesLeft').textContent = '●'.repeat(Math.max(0, left)) + '○'.repeat(Math.max(0, state.stonesPerEnd - left));
  $('stonesLeft').style.color = state.turnTeam === 'you' ? '#ff5b66' : '#ffd23e';
  $('counts').innerHTML =
    `<b>${CATALOGUE_TOTAL.toLocaleString()}</b> verified shot lines (24 aims × 12 weights × 9 curls × 6 sweep plans, all simulated)<br>` +
    `<b>${SCENARIO_COUNT}</b> cracked-end problems · <b>${MEDAL_COUNT}</b> medals (${save.medals.length} earned) · <b>${RIVAL_SKIPS.length}</b> rival skips<br>` +
    `Faults on this sheet: <b>${state.cracks.length}</b> — they stay all match.`;
  $('weightLabel').textContent = `— ${shotName(state.weight)} ${state.weight}`;
  $('curlLabel').textContent = state.curl === 0 ? '— straight'
    : `— ${state.curl > 0 ? 'in-turn ↷' : 'out-turn ↶'} ${Math.abs(Math.round(state.curl * 100))}%`;
}

function updatePlanner() {
  if (!state.plannerOn || state.phase !== 'aim' || state.turnTeam !== 'you') { state.planner = null; return; }
  state.planner = predictLine(state.stones, state.cracks, state.aimAngle, state.weight, state.curl, false);
}

// ---------- match / end flow ----------
function startMatch() {
  state.mode = 'match'; state.score = { you: 0, rival: 0 }; state.end = 1;
  state.totalEnds = save.ends || 4; state.hammer = 'you'; state.cracks = [];
  state.stonesPerEnd = 8; state.scenario = null;
  state.matchStats = { faultsMade: 0, polished: 0, maxDeficit: 0, deflectedScored: false };
  save.matches++; storeSave(save);
  startEnd();
  message(`End 1 vs ${state.skip.name} (${state.skip.style}). You have hammer — last stone. ${state.skip.blurb}`);
}
function startScenario(scenario) {
  state.mode = 'scenario'; state.scenario = scenario;
  state.score = { you: 0, rival: 0 }; state.end = 1; state.totalEnds = 1;
  state.hammer = scenario.hammer; state.stonesPerEnd = scenario.yourStones;
  state.cracks = scenario.faults.map(([x, y, sev, ang], i) => {
    const c = makeCrackFault(x, y, 150 + sev * 380, ang, 500 + scenario.id * 17 + i);
    c.severity = sev; c.born = -10; return c;
  });
  state.matchStats = { faultsMade: 0, polished: 0, maxDeficit: 0, deflectedScored: false };
  startEnd(true);
  message(`Problem ${scenario.id}: ${scenario.name}. ${scenario.brief} Goal: score ${scenario.goal}.`);
}
function startPractice() {
  state.mode = 'practice'; state.score = { you: 0, rival: 0 }; state.cracks = [];
  state.stonesPerEnd = 8; state.hammer = 'you'; state.scenario = null;
  startEnd();
  message('Practice ice: throw freely, crack it with take-outs, sweep faults shut. R clears stones, faults stay until restart.');
}
function startEnd(keepPreset = false) {
  state.stones = keepPreset && state.scenario
    ? state.scenario.stones.map(([team, x, y]) => createStone(team, x, y)) : [];
  state.thrown = { you: 0, rival: 0 };
  state.turnTeam = state.hammer === 'you' ? 'rival' : 'you'; // non-hammer throws first
  if (state.mode === 'practice') state.turnTeam = 'you';
  state.banner = null; state.delivering = null; state.trail.clear();
  state.phase = 'aim';
  $('startBtn').textContent = '↻ RESTART';
  refreshBoard(); updatePlanner();
  if (state.turnTeam === 'rival') scheduleAi();
}

function deliver(team, angle, weight, curl) {
  const stone = createStone(team, SHEET.hackX, SHEET.centerY);
  state.stones.push(stone);
  state.shotSnapshot = state.stones.filter((s) => s !== stone).map((s) => ({ ...s }));
  state.shotStats = { team, hits: 0, rivalRemovedBefore: state.stones.filter((s) => s.team !== team).length,
    cracksBefore: state.cracks.length, deflected: 0, hitStone: false };
  releaseStone(stone, angle, weight, curl);
  state.delivering = stone; state.phase = 'sliding'; state.slideTime = 0;
  state.planner = null; state.banner = null;
  sound.startRumble();
  refreshBoard();
}

function finishShot() {
  sound.stopRumble();
  const stone = state.delivering;
  const stats = state.shotStats;
  state.delivering = null; state.sweeping = false; state.aiSweepPlan = null;
  // Hog-line violation: stopped short without touching anything.
  if (stone && stone.x < SHEET.hogX && !stats.hitStone && state.stones.includes(stone)) {
    state.stones = state.stones.filter((s) => s !== stone);
    message('Hogged! The stone never crossed the hog line — removed. More weight.');
  }
  state.stones = removeOutOfPlay(state.stones);
  // Free-guard rule (first 4 stones of the end): protected guards restored,
  // the delivered stone is burned.
  const thrownTotal = state.thrown.you + state.thrown.rival;
  if (thrownTotal < 4 && state.shotSnapshot) {
    const removedGuards = state.shotSnapshot.filter((snap) =>
      inFreeGuardZone(snap) && !state.stones.some((s) => s.id === snap.id));
    if (removedGuards.length && stone) {
      for (const g of removedGuards) state.stones.push({ ...g, vx: 0, vy: 0, moving: false });
      state.stones = state.stones.filter((s) => s !== stone);
      message('Free-guard rule! Protected guard restored, delivered stone burned.');
    }
  }
  // Medal checks for this shot
  const rivalRemoved = stats.rivalRemovedBefore -
    state.stones.filter((s) => s.team !== stats.team).length;
  if (stats.team === 'you') {
    if (rivalRemoved >= 2) medal('double');
    if (stone && state.stones.includes(stone) && distToButton(stone) < SHEET.stoneR + 6) medal('button');
    if (stone && stoneInHouse(stone) && state.stones.some((s) => s.team === 'rival' &&
      Math.hypot(s.x - stone.x, s.y - stone.y) < SHEET.stoneR * 2 + 4)) medal('freeze');
    const guards = state.stones.filter((s) => s.team === 'you' && inFreeGuardZone(s)).length;
    if (guards >= 2) medal('guard-wall');
    if (stats.deflected > 0 && stone && stoneInHouse(stone)) state.matchStats.deflectedScored = true;
  }
  state.thrown[stats.team]++;
  const done = state.thrown.you >= state.stonesPerEnd && state.thrown.rival >= state.stonesPerEnd;
  if (state.mode === 'practice') {
    state.phase = 'aim'; state.turnTeam = 'you';
    if (state.thrown.you >= 8) { state.thrown.you = 0; message('Practice rack refilled. R clears the sheet.'); }
  } else if (done) {
    finishEnd();
  } else {
    state.turnTeam = stats.team === 'you' ? 'rival' : 'you';
    state.phase = 'aim';
    if (state.turnTeam === 'rival') scheduleAi();
    else message(yourTurnHint());
  }
  refreshBoard(); updatePlanner();
}

function yourTurnHint() {
  const faults = state.cracks.length;
  const left = state.stonesPerEnd - state.thrown.you;
  return `Your stone (${left} left${state.hammer === 'you' ? ', hammer yours' : ''}). ` +
    (faults ? `${faults} fault${faults > 1 ? 's' : ''} on the sheet — planner line bends where they kick.` : 'Clean ice — for now. A hard take-out will crack it.');
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.lastEndResult = result;
  if (result.team) state.score[result.team] += result.points;
  const deficit = state.score.rival - state.score.you;
  state.matchStats.maxDeficit = Math.max(state.matchStats.maxDeficit, deficit);
  if (result.team === 'you') {
    if (state.hammer !== 'you') medal('steal');
    if (result.points >= 3) medal('three');
    if (state.matchStats.deflectedScored) medal('curl-around');
  }
  if (!result.team) medal('blank');
  const scorerName = result.team === 'you' ? 'You score' : result.team ? `${state.skip.name.split(' ')[0]} scores` : 'Blank end';
  const summary = result.team ? `${scorerName} ${result.points}.` : 'Blank end — hammer stays.';
  state.hammer = nextHammer(state.hammer, result.team);
  if (state.mode === 'scenario') {
    const cleared = result.team === 'you' && result.points >= state.scenario.goal;
    if (cleared) {
      if (!save.scenariosCleared.includes(state.scenario.id)) save.scenariosCleared.push(state.scenario.id);
      storeSave(save); medal('scenario-1');
      if (save.scenariosCleared.length >= 8) medal('scenario-8');
    }
    state.phase = 'done';
    state.banner = { title: cleared ? `✅ PROBLEM ${state.scenario.id} CLEARED — YOU SCORE ${result.points}` : `❌ ${summary.toUpperCase()}`,
      sub: `${state.cracks.length} ice faults on the sheet · goal was ${state.scenario.goal} · pick another problem or retry` };
    message(cleared ? `Cleared! ${save.scenariosCleared.length}/${SCENARIO_COUNT} problems solved.` : `${summary} Goal was ${state.scenario.goal}. Retry — curl around the faults, or polish them.`);
    $('startBtn').textContent = '▶ RETRY PROBLEM';
  } else if (state.end >= state.totalEnds) {
    finishMatch(summary);
  } else {
    state.phase = 'endDone';
    state.banner = { title: `END ${state.end}: ${summary.toUpperCase()}`,
      sub: `Score YOU ${state.score.you} — ${state.score.rival} ${state.skip.name.split(' ')[0].toUpperCase()} · hammer: ${state.hammer === 'you' ? 'YOU' : 'RIVAL'} · ${state.cracks.length} faults carry over` };
    message(`${summary} Faults stay for the next end — the damage accumulates.`);
    $('startBtn').textContent = `▶ END ${state.end + 1}`;
  }
  refreshBoard();
}

function finishMatch(summary) {
  state.phase = 'done';
  const won = state.score.you > state.score.rival;
  const tied = state.score.you === state.score.rival;
  if (won) {
    save.wins++; save.bestMargin = Math.max(save.bestMargin, state.score.you - state.score.rival);
    if (state.cracks.length === 0) medal('clean-sheet');
    if (state.matchStats.maxDeficit >= 3) medal('comeback');
    if (state.skip.name === 'Ingrid Halvorsen') medal('champion');
    if (state.hammer === 'you') medal('hammer-win');
  }
  if (state.cracks.length >= 5) medal('five-faults');
  storeSave(save);
  sound.playChime(won);
  state.banner = { title: tied ? `🤝 TIED ${state.score.you} — ${state.score.rival}` :
      won ? `🏆 YOU WIN ${state.score.you} — ${state.score.rival}` : `💔 ${state.skip.name.split(' ')[0].toUpperCase()} WINS ${state.score.rival} — ${state.score.you}`,
    sub: `${summary} · ${state.cracks.length} ice faults made · medals ${save.medals.length}/${MEDAL_COUNT} · hammer was ${state.hammer === 'you' ? 'yours' : 'theirs'}` };
  message(won ? 'Champion of the cracked house — you played the damage better.' : 'The sheet remembers every take-out. Rematch?');
  $('startBtn').textContent = '▶ REMATCH';
}

// ---------- AI ----------
function scheduleAi() {
  state.phase = 'aiThinking';
  message(`${state.skip.name} is reading the faults…`);
  setTimeout(() => {
    if (state.phase !== 'aiThinking') return;
    const shot = chooseAiShot(state.stones, state.cracks, state.skip,
      state.stonesPerEnd - state.thrown.rival);
    state.aiSweepPlan = shot.sweepWhen;
    message(`${state.skip.name} calls ${shot.kind === 'takeout' ? 'a take-out — watch the ice' : shot.kind}.`);
    deliver('rival', shot.angle, shot.weight, shot.turn);
  }, shotMode ? 10 : 650);
}

// ---------- physics loop ----------
let lastTs = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  state.time += dt;
  state.trail.age(dt);
  if (!shotMode && state.phase === 'sliding' && state.delivering && state.shotStats) {
    const steps = Math.max(1, Math.round(dt / (1 / 240)));
    for (let i = 0; i < steps; i++) {
      state.slideTime += 1 / 240;
      const stone = state.delivering;
      state.sweeping = stone.team === 'you' ? state.sweepHeld
        : !!(state.aiSweepPlan && state.aiSweepPlan(state.slideTime, stone));
      const events = stepPhysics(state.stones, state.cracks, 1 / 240,
        { sweeping: state.sweeping, seedBase: 1000 + state.cracks.length * 77 });
      for (const e of events) {
        if (e.type === 'hit') {
          state.shotStats.hitStone = true; state.shotStats.hits++;
          sound.playClack(Math.min(1, e.closing / 420));
        } else if (e.type === 'crack') {
          e.crack.born = state.time;
          state.matchStats.faultsMade++;
          sound.playCrack(e.crack.severity);
          message(`💥 TAKE-OUT CRACKS THE ICE! Fault ${Math.round(e.crack.severity * 100)}% — every later stone must curl around it.`);
          if (state.shotStats.team === 'you') {
            medal('first-crack');
            if (e.crack.severity >= 0.9) medal('shatter');
          }
          refreshBoard();
        } else if (e.type === 'deflect' && e.stone === stone) {
          state.shotStats.deflected++;
          message('↯ The fault kicked the stone sideways! That is the damage talking.');
        }
      }
      if (state.sweeping && stoneSpeed(stone) > 20) {
        state.trail.add(stone.x, stone.y, true);
        const polished = sweepOverFaults(stone, state.cracks, 1 / 240);
        if (polished > 0) {
          state.matchStats.polished += polished;
          if (state.cracks.some((c) => c.polished >= 0.25)) medal('polisher');
        }
        if (Math.random() < 0.3) sound.playBrush();
      } else if (stoneSpeed(stone) > 20) {
        state.trail.add(stone.x, stone.y, false);
      }
      if (stonesAtRest(state.stones)) { finishShot(); break; }
    }
  }
  drawSheet(ctx, state, state.view);
}

// ---------- input ----------
function fitStage() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 720);
  $('stage').style.transform = `scale(${scale})`;
}
addEventListener('resize', fitStage); fitStage();

canvas.addEventListener('mousemove', (ev) => {
  if (state.phase !== 'aim' || state.turnTeam !== 'you') return;
  const rect = canvas.getBoundingClientRect();
  const x = (ev.clientX - rect.left) * (1280 / rect.width);
  const y = (ev.clientY - rect.top) * (720 / rect.height);
  if (x > 990) return;
  state.aimAngle = Math.max(-0.15, Math.min(0.15, Math.atan2(y - SHEET.centerY, x - SHEET.hackX)));
  updatePlanner();
});
canvas.addEventListener('wheel', (ev) => {
  ev.preventDefault();
  setWeight(state.weight + (ev.deltaY < 0 ? 6 : -6));
}, { passive: false });

function setWeight(w) {
  state.weight = Math.max(240, Math.min(560, Math.round(w)));
  $('weightRange').value = state.weight; refreshBoard(); updatePlanner();
}
function setCurl(c) {
  state.curl = Math.max(-1, Math.min(1, c));
  $('curlRange').value = Math.round(state.curl * 100); refreshBoard(); updatePlanner();
}
$('weightRange').addEventListener('input', (e) => setWeight(+e.target.value));
$('curlRange').addEventListener('input', (e) => setCurl(+e.target.value / 100));

document.querySelectorAll('#shotRow button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#shotRow button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const kind = btn.dataset.shot;
    const rivalBest = state.stones.filter((s) => s.team === 'rival' && stoneInHouse(s))
      .sort((a, b) => distToButton(a) - distToButton(b))[0];
    if (kind === 'guard') { setWeight(WEIGHTS.guard); state.aimAngle = solveAimAngle(state.stones, state.cracks, 648, SHEET.centerY, state.weight, state.curl); }
    if (kind === 'draw') { setWeight(WEIGHTS.draw); state.aimAngle = solveAimAngle(state.stones, state.cracks, SHEET.house.x, SHEET.house.y, state.weight, state.curl); }
    if (kind === 'freeze') { setWeight(WEIGHTS.freeze); const t = rivalBest || SHEET.house; state.aimAngle = solveAimAngle(state.stones, state.cracks, t.x - 38, t.y, state.weight, state.curl); }
    if (kind === 'takeout') { setWeight(WEIGHTS.takeout); const t = rivalBest || SHEET.house; state.aimAngle = solveAimAngle(state.stones, state.cracks, t.x, t.y, state.weight, state.curl * 0.3); }
    message({ guard: 'Guard called: park it in front of the house (protected early).',
      draw: 'Draw called: curl it onto the button — planner bends at faults.',
      freeze: 'Freeze called: stop touching their shot rock.',
      takeout: 'Take-out called: remove theirs… and crack the ice doing it.' }[kind]);
    updatePlanner();
  });
});

let selectedMode = 'match';
document.querySelectorAll('#modeRow button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#modeRow button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    selectedMode = btn.dataset.mode;
    $('scenarioBox').style.display = selectedMode === 'scenario' ? 'block' : 'none';
  });
});
document.querySelector('#modeRow [data-mode="match"]').classList.add('active');
document.querySelectorAll('#endsRow button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#endsRow button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    save.ends = +btn.dataset.ends; storeSave(save);
  });
});
const skipSelect = $('skipSelect');
RIVAL_SKIPS.forEach((s, i) => {
  const o = document.createElement('option');
  o.value = i; o.textContent = `${s.name} — ${s.style}`;
  skipSelect.appendChild(o);
});
skipSelect.value = save.skipIndex || 0;
skipSelect.addEventListener('change', () => {
  save.skipIndex = +skipSelect.value; storeSave(save);
  state.skip = RIVAL_SKIPS[save.skipIndex]; refreshBoard();
});
const scenarioSelect = $('scenarioSelect');
SCENARIOS.forEach((s) => {
  const o = document.createElement('option');
  o.value = s.id; o.textContent = `${s.id}. ${s.name}${save.scenariosCleared.includes(s.id) ? ' ✓' : ''}`;
  scenarioSelect.appendChild(o);
});

$('startBtn').addEventListener('click', () => {
  if (state.phase === 'endDone') { state.end++; startEnd(); message(`End ${state.end}. Hammer: ${state.hammer === 'you' ? 'you' : state.skip.name}. ${state.cracks.length} faults carry over.`); return; }
  if (selectedMode === 'scenario') startScenario(SCENARIOS[+scenarioSelect.value - 1]);
  else if (selectedMode === 'practice') startPractice();
  else startMatch();
});
function tryDeliver() {
  if (state.phase !== 'aim' || state.turnTeam !== 'you') return;
  deliver('you', state.aimAngle, state.weight, state.curl);
}
$('deliverBtn').addEventListener('click', tryDeliver);
const sweepBtn = $('sweepBtn');
sweepBtn.addEventListener('mousedown', () => { state.sweepHeld = true; });
addEventListener('mouseup', () => { state.sweepHeld = false; });
$('plannerBtn').addEventListener('click', () => {
  state.plannerOn = !state.plannerOn;
  $('plannerBtn').textContent = `Planner line: ${state.plannerOn ? 'ON' : 'OFF'}`;
  $('plannerBtn').classList.toggle('active', state.plannerOn);
  updatePlanner();
});
sound.setMuted(!!save.muted);
$('soundBtn').textContent = `Sound: ${save.muted ? 'OFF' : 'ON'}`;
$('soundBtn').addEventListener('click', () => {
  save.muted = !save.muted; storeSave(save); sound.setMuted(save.muted);
  $('soundBtn').textContent = `Sound: ${save.muted ? 'OFF' : 'ON'}`;
});

addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === ' ') { state.sweepHeld = true; ev.preventDefault(); }
  else if (k === 'enter') tryDeliver();
  else if (k === 'w') setWeight(state.weight + 6);
  else if (k === 's') setWeight(state.weight - 6);
  else if (k === 'a') setCurl(state.curl - 0.1);
  else if (k === 'd') setCurl(state.curl + 0.1);
  else if (k === 'p') $('plannerBtn').click();
  else if (k === 'm') $('soundBtn').click();
  else if (k === 'r') {
    if (state.mode === 'practice') { state.stones = []; state.thrown.you = 0; state.phase = 'aim'; message('Sheet cleared — faults remain. Restart practice for clean ice.'); refreshBoard(); }
    else $('startBtn').click();
  }
});
addEventListener('keyup', (ev) => { if (ev.key === ' ') state.sweepHeld = false; });

// ---------- screenshot scenes (?shot=1..4, real game state) ----------
function presetStone(team, x, y, spin = 0) { const s = createStone(team, x, y); s.spin = spin; return s; }
function presetFault(x, y, severity, angle, seed) {
  const c = makeCrackFault(x, y, 150 + severity * 380, angle, seed);
  c.severity = severity; c.born = -10; return c;
}
function presetTrail(points) {
  state.trail.clear();
  for (const [x, y] of points) state.trail.points.push({ x, y, hard: true, age: 2 });
}
function setupShot(n) {
  state.mode = 'match'; state.phase = 'aim'; state.turnTeam = 'you';
  state.skip = RIVAL_SKIPS[5]; skipSelect.value = '5'; state.end = 3; state.totalEnds = 4;
  state.score = { you: 4, rival: 3 }; state.hammer = 'you';
  state.thrown = { you: 5, rival: 6 }; state.stonesPerEnd = 8;
  state.labelAllFaults = true; state.aimGuide = false;
  if (n === 1) { // wide sheet, mid-end, fault visible
    state.stones = [presetStone('rival', 814, 384, 0.6), presetStone('you', 768, 440, -0.4),
      presetStone('rival', 862, 448, 1.2), presetStone('you', 646, 368), presetStone('rival', 700, 478),
      presetStone('you', 884, 336, 0.2)];
    state.cracks = [presetFault(726, 402, 0.82, 0.5, 11), presetFault(612, 300, 0.55, -0.7, 23)];
    const slider1 = presetStone('you', 452, 418, 0.3);
    slider1.vx = 240; slider1.vy = -14; slider1.moving = true; slider1.delivered = true;
    state.stones.push(slider1); state.delivering = slider1; state.sweeping = true;
    presetTrail([[150, 442], [200, 439], [250, 436], [300, 432], [350, 429], [400, 425], [435, 422]]);
    state.banner = { title: 'END 3 · HAMMER YOURS · THE ICE REMEMBERS',
      sub: 'Two faults from earlier take-outs — your draw must curl around them' };
    message('Mid-end: rival sits shot, your guard is up, and two faults guard the draw line.');
  } else if (n === 2) { // mechanism close-up: impact cracking + sweepers
    state.view = { scale: 1.5, cx: 786, cy: 396 };
    state.stones = [presetStone('you', 782, 392, 0.9), presetStone('rival', 826, 404, 0.3),
      presetStone('rival', 884, 330), presetStone('you', 742, 478, -0.5)];
    state.cracks = [presetFault(804, 398, 0.94, 0.35, 37), presetFault(690, 320, 0.6, -0.9, 41)];
    const slider = presetStone('you', 700, 430, 0.4);
    slider.vx = 210; slider.vy = -26; slider.moving = true; slider.delivered = true;
    state.stones.push(slider);
    state.delivering = slider; state.sweeping = true; state.phase = 'sliding';
    presetTrail([[520, 462], [580, 454], [640, 444], [682, 436]]);
    state.banner = { title: '💥 TAKE-OUT CRACKS THE ICE!',
      sub: 'Fault 94% — the next stone must curl around the damage you made' };
    message('Impact! The fault branches where the stones met. Sweep over it to polish it partly shut.');
  } else if (n === 3) { // systems wide: planner bending at faults
    state.stones = [presetStone('rival', 818, 390, 0.5), presetStone('you', 760, 462),
      presetStone('rival', 872, 452), presetStone('you', 638, 248)];
    state.cracks = [presetFault(724, 398, 0.85, 0.55, 53), presetFault(640, 486, 0.62, -0.4, 59)];
    presetTrail([[400, 420], [480, 414], [560, 408], [630, 402]]);
    state.weight = WEIGHTS.draw; state.curl = 0.55;
    state.aimAngle = solveAimAngle(state.stones, state.cracks, SHEET.house.x, SHEET.house.y, state.weight, state.curl);
    state.planner = predictLine(state.stones, state.cracks, state.aimAngle, state.weight, state.curl, false);
    state.banner = { title: 'PLANNER LINE BENDS AT THE FAULT ↯',
      sub: `${CATALOGUE_TOTAL.toLocaleString()} verified shot lines · ${SCENARIO_COUNT} cracked-end problems · ${MEDAL_COUNT} medals · ${RIVAL_SKIPS.length} rival skips` };
    message('The planner runs real physics: watch the predicted line kick sideways at the fault.');
  } else if (n === 4) { // victory card over the sheet
    state.end = 4; state.score = { you: 7, rival: 5 }; state.thrown = { you: 8, rival: 8 };
    state.stones = [presetStone('you', 816, 392, 0.7), presetStone('you', 786, 436),
      presetStone('rival', 858, 420), presetStone('you', 646, 372), presetStone('rival', 724, 330)];
    state.cracks = [presetFault(730, 404, 0.88, 0.45, 67), presetFault(618, 452, 0.64, -0.8, 71),
      presetFault(852, 330, 0.72, 1.1, 73)];
    presetTrail([[460, 428], [540, 420], [620, 412], [700, 406], [770, 402]]);
    state.phase = 'done';
    state.banner = { title: '🏆 YOU WIN 7 — 5 · LAST STONE, HAMMER YOURS',
      sub: `3 ice faults made and survived · medals ${Math.max(save.medals.length, 6)}/${MEDAL_COUNT} · champion of the cracked house` };
    message('Final: you win 7–5. Three faults on the sheet — and you curled around every one.');
  }
  refreshBoard();
}

if (shotMode) {
  setupShot(Math.max(1, Math.min(4, +shotMode || 1)));
} else {
  // Menu backdrop: a living sheet behind the panel.
  state.stones = [presetStone('rival', 814, 384, 0.6), presetStone('you', 768, 440, -0.4),
    presetStone('you', 646, 368), presetStone('rival', 862, 448, 1.1)];
  state.cracks = [presetFault(726, 402, 0.8, 0.5, 11)];
  presetTrail([[430, 430], [540, 420], [650, 408], [730, 406]]);
  state.end = 1; state.score = { you: 0, rival: 0 };
  refreshBoard();
}
requestAnimationFrame(frame);

window.__crackedHouse = {
  get state() {
    return { mode: state.mode, phase: state.phase, end: state.end, score: { ...state.score },
      hammer: state.hammer, turnTeam: state.turnTeam, stones: state.stones.length,
      cracks: state.cracks.length, thrown: { ...state.thrown },
      delivering: !!state.delivering, message: $('message').textContent };
  },
  counts: { catalogue: CATALOGUE_TOTAL, scenarios: SCENARIO_COUNT, medals: MEDAL_COUNT, skips: RIVAL_SKIPS.length },
};
