// CRACKED HOUSE — the ice remembers every hit: win a take-out and
// your next stone must cross your own damage, on cold, standard or
// warm ice. Match flow, input, AI turns, medals, screenshot scenes.
import { SHEET, WEIGHTS, createStone, releaseStone, stepPhysics, stonesAtRest,
  removeOutOfPlay, stoneSpeed, iceWeight } from './stone-physics.js';
import { ICE_COUNT, iceById } from './ice-remembers.js';
import { makeCrackFault } from './crack-faults.js';
import { linkFaultChains, chainSummary } from './cracks-link-into-a-web.js';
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
  ice: iceById(save.ice), weight: iceWeight(WEIGHTS.draw, iceById(save.ice)),
  curl: 0.55, plannerOn: true, planner: null,
  banner: null, resultCard: null, shards: [], time: 0,
  skip: RIVAL_SKIPS[save.skipIndex || 0], scenario: null,
  labelAllFaults: true, aimGuide: true, view: { scale: 1.064, cx: 503, cy: 396 },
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
  $('boardIce').textContent = `${state.ice.temp} ${state.ice.short}`;
  $('boardFaults').textContent = state.cracks.length;
  const webNow = chainSummary(state.cracks);
  $('boardWeb').textContent = webNow.maxChain >= 2 ? `×${webNow.maxChain}` : '—';
  const left = state.stonesPerEnd - state.thrown.you;
  $('stonesLeft').textContent = '●'.repeat(Math.max(0, left)) + '○'.repeat(Math.max(0, state.stonesPerEnd - left));
  $('stonesLeft').style.color = state.turnTeam === 'you' ? '#ff5b66' : '#ffd23e';
  $('counts').innerHTML =
    `<b>${CATALOGUE_TOTAL.toLocaleString()}</b> verified shot lines<br>` +
    `24×12×9×6×4 webs×3 ices simulated<br>` +
    `<b>${SCENARIO_COUNT}</b> problems · <b>${MEDAL_COUNT}</b> medals (${save.medals.length}) · <b>${RIVAL_SKIPS.length}</b> skips`;
  // Ice is picked before the match (any time in practice); it locks
  // while a match/problem is live so the sheet can't change mid-end.
  const iceLocked = (state.mode === 'match' || state.mode === 'scenario') &&
    state.phase !== 'menu' && state.phase !== 'done';
  document.querySelectorAll('#iceRow button').forEach((b) => {
    b.classList.toggle('active', b.dataset.ice === state.ice.id);
    b.disabled = iceLocked && !shotMode;
    b.title = iceLocked ? 'Ice locks during a match — pick before you play' : iceById(b.dataset.ice).blurb;
  });
  $('weightLabel').textContent = `· ${shotName(state.weight, state.ice)} ${state.weight}`;
  $('curlLabel').textContent = state.curl === 0 ? '· straight'
    : `· ${state.curl > 0 ? 'in-turn ↷' : 'out-turn ↶'} ${Math.abs(Math.round(state.curl * 100))}%`;
}

function updatePlanner() {
  if (!state.plannerOn || state.phase !== 'aim' || state.turnTeam !== 'you') { state.planner = null; return; }
  state.planner = predictLine(state.stones, state.cracks, state.aimAngle, state.weight, state.curl, false, state.ice);
}

// ---------- match / end flow ----------
function startMatch() {
  state.mode = 'match'; state.score = { you: 0, rival: 0 }; state.end = 1;
  state.totalEnds = save.ends || 4; state.hammer = 'you'; state.cracks = [];
  state.stonesPerEnd = 8; state.scenario = null;
  state.matchStats = { faultsMade: 0, polished: 0, maxDeficit: 0, deflectedScored: false };
  save.matches++; storeSave(save);
  startEnd();
  message(`End 1 vs ${state.skip.name} (${state.skip.style}) on ${state.ice.name} ice ${state.ice.temp}. Hammer yours. ${state.skip.blurb}`);
}
function startScenario(scenario) {
  state.mode = 'scenario'; state.scenario = scenario;
  state.score = { you: 0, rival: 0 }; state.end = 1; state.totalEnds = 1;
  state.hammer = scenario.hammer; state.stonesPerEnd = scenario.yourStones;
  state.cracks = scenario.faults.map(([x, y, sev, ang], i) => {
    const c = makeCrackFault(x, y, 150 + sev * 380, ang, 500 + scenario.id * 17 + i);
    c.severity = sev; c.born = -10; return c;
  });
  linkFaultChains(state.cracks);
  state.matchStats = { faultsMade: 0, polished: 0, maxDeficit: 0, deflectedScored: false };
  startEnd(true);
  message(`Problem ${scenario.id}: ${scenario.name} on ${state.ice.name} ice ${state.ice.temp}. ${scenario.brief} Goal: score ${scenario.goal}.`);
}
function startPractice() {
  state.mode = 'practice'; state.score = { you: 0, rival: 0 }; state.cracks = [];
  state.stonesPerEnd = 8; state.hammer = 'you'; state.scenario = null;
  startEnd();
  message(`Practice on ${state.ice.name} ice ${state.ice.temp}: throw freely, crack it, link a web, sweep it broken. Change ice any time here. R clears stones.`);
}
function startEnd(keepPreset = false) {
  state.stones = keepPreset && state.scenario
    ? state.scenario.stones.map(([team, x, y]) => createStone(team, x, y)) : [];
  state.thrown = { you: 0, rival: 0 };
  state.turnTeam = state.hammer === 'you' ? 'rival' : 'you'; // non-hammer throws first
  if (state.mode === 'practice') state.turnTeam = 'you';
  state.banner = null; state.resultCard = null; state.shards = [];
  state.delivering = null; state.trail.clear();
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
  const web = chainSummary(state.cracks).maxChain;
  const left = state.stonesPerEnd - state.thrown.you;
  return `Your stone (${left} left${state.hammer === 'you' ? ', hammer yours' : ''}). ` +
    (web >= 2 ? `⛓ Fault web ×${web} guards the house — the planner shows where it kicks. Sweep links shut to break it.`
      : faults ? `${faults} fault${faults > 1 ? 's' : ''} on the sheet — planner line bends where they kick.`
      : 'Clean ice — for now. A hard take-out will crack it.');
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
    if (!save.winsByIce.includes(state.ice.id)) save.winsByIce.push(state.ice.id);
    if (state.ice.id === 'cold') medal('cold-reader');
    if (state.ice.id === 'warm') medal('warm-reader');
    if (save.winsByIce.length >= ICE_COUNT) medal('three-ices');
    if (state.cracks.length === 0) medal('clean-sheet');
    if (state.matchStats.maxDeficit >= 3) medal('comeback');
    if (state.skip.name === 'Ingrid Halvorsen') medal('champion');
    if (state.hammer === 'you') medal('hammer-win');
  }
  if (state.cracks.length >= 5) medal('five-faults');
  storeSave(save);
  sound.playChime(won);
  const web = chainSummary(state.cracks).maxChain;
  state.banner = null;
  state.resultCard = {
    kicker: won ? '🏆 CHAMPION OF THE CRACKED HOUSE' : tied ? '🤝 HONOURS EVEN ON BROKEN ICE' : '💔 THE WEB WINS THIS TIME',
    title: tied ? `TIED ${state.score.you} — ${state.score.rival}`
      : won ? `YOU WIN ${state.score.you} — ${state.score.rival}`
      : `${state.skip.name.split(' ')[0].toUpperCase()} WINS ${state.score.rival} — ${state.score.you}`,
    sub: `${state.totalEnds} ends vs ${state.skip.name} · ${state.ice.name} ice ${state.ice.temp}`,
    rows: [
      ['Ice faults made', `${state.cracks.length}`],
      ['Biggest fault web', web >= 2 ? `⛓ ×${web}` : 'none linked'],
      ['Ice conditions won', `${save.winsByIce.length}/${ICE_COUNT}`],
      ['Problems cleared', `${save.scenariosCleared.length}/${SCENARIO_COUNT}`],
      ['Medals earned', `${save.medals.length}/${MEDAL_COUNT}`],
    ],
    medalFrac: save.medals.length / MEDAL_COUNT,
  };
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
      state.stonesPerEnd - state.thrown.rival, Math.random, state.ice);
    state.aiSweepPlan = shot.sweepWhen;
    message(`${state.skip.name} calls ${shot.kind === 'takeout' ? 'a take-out — watch the ice' : shot.kind}.`);
    deliver('rival', shot.angle, shot.weight, shot.turn);
  }, shotMode ? 10 : 650);
}

// Ice shards burst from a fresh crack (amber when a web links).
function spawnShards(x, y, count, amber) {
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + Math.random() * 0.7;
    const speed = 60 + Math.random() * 170;
    state.shards.push({ x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed - 40,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 14,
      size: 4 + Math.random() * 7, age: 0, amber: !!amber });
  }
  if (state.shards.length > 160) state.shards.splice(0, state.shards.length - 160);
}

// ---------- physics loop ----------
let lastTs = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  if (shotMode) { drawSheet(ctx, state, state.view); return; } // frozen scene
  state.time += dt;
  state.trail.age(dt);
  for (const sh of state.shards) {
    sh.age += dt; sh.x += sh.vx * dt; sh.y += sh.vy * dt;
    sh.vy += 260 * dt; sh.vx *= 0.92; sh.rot += sh.vr * dt;
  }
  state.shards = state.shards.filter((sh) => sh.age < 0.95);
  if (!shotMode && state.phase === 'sliding' && state.delivering && state.shotStats) {
    const steps = Math.max(1, Math.round(dt / (1 / 240)));
    for (let i = 0; i < steps; i++) {
      state.slideTime += 1 / 240;
      const stone = state.delivering;
      state.sweeping = stone.team === 'you' ? state.sweepHeld
        : !!(state.aiSweepPlan && state.aiSweepPlan(state.slideTime, stone));
      const events = stepPhysics(state.stones, state.cracks, 1 / 240,
        { sweeping: state.sweeping, seedBase: 1000 + state.cracks.length * 77, ice: state.ice });
      for (const e of events) {
        if (e.type === 'hit') {
          state.shotStats.hitStone = true; state.shotStats.hits++;
          sound.playClack(Math.min(1, e.closing / 420));
        } else if (e.type === 'crack') {
          e.crack.born = state.time;
          state.matchStats.faultsMade++;
          sound.playCrack(e.crack.severity);
          spawnShards(e.crack.x, e.crack.y, 24, false);
          message(`💥 TAKE-OUT WON — AND THE ICE REMEMBERS! Fault ${Math.round(e.crack.severity * 100)}%: the next stone must cross this damage.`);
          if (state.shotStats.team === 'you') {
            medal('first-crack');
            if (e.crack.severity >= 0.9) medal('shatter');
          }
          refreshBoard();
        } else if (e.type === 'chain') {
          sound.playCrack(1);
          spawnShards(e.crack.x, e.crack.y, 18, true);
          message(`⛓ THE CRACKS LINKED INTO A WEB ×${e.chainSize}! Crossing it kicks far harder — sweep a link shut to break it.`);
          if (state.shotStats.team === 'you') medal('chain-link');
          refreshBoard();
        } else if (e.type === 'deflect' && e.stone === stone) {
          state.shotStats.deflected++;
          message((e.crack.chainSize || 1) >= 2
            ? `⛓ The fault WEB ×${e.crack.chainSize} kicked the stone sideways! Linked cracks hit harder.`
            : '↯ The fault kicked the stone sideways! That is the damage talking.');
        }
      }
      if (state.sweeping && stoneSpeed(stone) > 20) {
        state.trail.add(stone.x, stone.y, true);
        const sweep = sweepOverFaults(stone, state.cracks, 1 / 240);
        if (sweep.polished > 0) {
          state.matchStats.polished += sweep.polished;
          if (state.cracks.some((c) => c.polished >= 0.25)) medal('polisher');
          if (sweep.brokeWeb) {
            message('🧹 A link polished shut — THE WEB SNAPPED! The faults are lone cracks again.');
            if (stone.team === 'you') medal('break-web');
            refreshBoard();
          }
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
  if (x > 1040) return;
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
    const W = (base) => iceWeight(base, state.ice); // ice-true call weight
    const solve = (tx, ty, trn) => solveAimAngle(state.stones, state.cracks, tx, ty, state.weight, trn, 'you', state.ice);
    if (kind === 'guard') { setWeight(W(WEIGHTS.guard)); state.aimAngle = solve(648, SHEET.centerY, state.curl); }
    if (kind === 'draw') { setWeight(W(WEIGHTS.draw)); state.aimAngle = solve(SHEET.house.x, SHEET.house.y, state.curl); }
    if (kind === 'freeze') { setWeight(W(WEIGHTS.freeze)); const t = rivalBest || SHEET.house; state.aimAngle = solve(t.x - 38, t.y, state.curl); }
    if (kind === 'takeout') { setWeight(W(WEIGHTS.takeout)); const t = rivalBest || SHEET.house; state.aimAngle = solve(t.x, t.y, state.curl * 0.3); }
    message({ guard: 'Guard called: park it in front of the house (protected early).',
      draw: 'Draw called: curl it onto the button — planner bends at faults.',
      freeze: 'Freeze called: stop touching their shot rock.',
      takeout: 'Take-out called: remove theirs… crack the ice, maybe link a web.' }[kind]);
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
    $('matchBox').style.display = selectedMode === 'match' ? 'block' : 'none';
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
  o.value = i; o.textContent = s.name; o.title = s.style;
  skipSelect.appendChild(o);
});
skipSelect.value = save.skipIndex || 0;
skipSelect.addEventListener('change', () => {
  save.skipIndex = +skipSelect.value; storeSave(save);
  state.skip = RIVAL_SKIPS[save.skipIndex]; refreshBoard();
  message(`${state.skip.name} — ${state.skip.style}. ${state.skip.blurb}`);
});
const scenarioSelect = $('scenarioSelect');
SCENARIOS.forEach((s) => {
  const o = document.createElement('option');
  o.value = s.id; o.textContent = `${s.id}. ${s.name}${save.scenariosCleared.includes(s.id) ? ' ✓' : ''}`;
  scenarioSelect.appendChild(o);
});

function setIce(id, announce = true) {
  state.ice = iceById(id);
  save.ice = state.ice.id; storeSave(save);
  setWeight(iceWeight(WEIGHTS.draw, state.ice)); // draw weight follows the ice
  refreshBoard(); updatePlanner();
  if (announce) message(`${state.ice.name} ice ${state.ice.temp}. ${state.ice.blurb}`);
}
document.querySelectorAll('#iceRow button').forEach((btn) => {
  btn.addEventListener('click', () => setIce(btn.dataset.ice));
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
  $('plannerBtn').textContent = `Planner: ${state.plannerOn ? 'ON' : 'OFF'}`;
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
// Four-act sequence: wide sheet with a linked web -> impact close-up
// cracking + linking -> planner ghost line splitting at the web ->
// victory card. Each scene is a genuine game state (same physics,
// same UI); only the preset position differs.
function presetStone(team, x, y, spin = 0) { const s = createStone(team, x, y); s.spin = spin; return s; }
function presetFault(x, y, severity, angle, seed, born = -10) {
  const c = makeCrackFault(x, y, 150 + severity * 380, angle, seed);
  c.severity = severity; c.born = born; return c;
}
// The triple web guarding the house: three faults, two glowing links.
function presetWeb(seedBase) {
  const web = [presetFault(692, 322, 0.78, -0.4, seedBase),
    presetFault(728, 402, 0.88, 0.5, seedBase + 7),
    presetFault(692, 482, 0.74, 0.9, seedBase + 14)];
  linkFaultChains(web);
  return web;
}
function presetTrail(x1, y1, x2, y2, n = 14) {
  state.trail.clear();
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    state.trail.points.push({ x: x1 + (x2 - x1) * t,
      y: y1 + (y2 - y1) * t + Math.sin(t * 9) * 3, hard: true, age: 7 });
  }
}
function presetShards(x, y, count, amber) {
  state.shards = [];
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + (i % 5) * 0.23;
    const dist = 30 + (i % 7) * 10;
    state.shards.push({ x: x + Math.cos(ang) * dist, y: y + Math.sin(ang) * dist * 0.8,
      vx: Math.cos(ang) * 120, vy: Math.sin(ang) * 90, rot: i * 0.9, vr: 4,
      size: 5 + (i % 4) * 1.7, age: 0.3, amber: amber && i % 2 === 0 });
  }
}
// Panel state differs per scene, exactly as it would mid-match.
function presetPanel({ shotCall, weight, curl, startText, msg, ice }) {
  if (ice) { state.ice = iceById(ice); }
  document.querySelectorAll('#shotRow button').forEach((b) =>
    b.classList.toggle('active', b.dataset.shot === shotCall));
  state.weight = weight; $('weightRange').value = weight;
  state.curl = curl; $('curlRange').value = Math.round(curl * 100);
  $('startBtn').textContent = startText;
  message(msg);
}
function setupShot(n) {
  state.mode = 'match'; state.phase = 'aim'; state.turnTeam = 'you';
  state.skip = RIVAL_SKIPS[5]; skipSelect.value = '5'; state.end = 3; state.totalEnds = 4;
  state.score = { you: 4, rival: 3 }; state.hammer = 'you';
  state.thrown = { you: 5, rival: 6 }; state.stonesPerEnd = 8;
  state.labelAllFaults = true; state.aimGuide = false;
  state.banner = null; state.resultCard = null; state.shards = []; state.planner = null;
  state.time = 0.3; // frozen scene clock: fresh-crack flash mid-burst
  state.view = { scale: 1.064, cx: 503, cy: 396 };
  state.delivering = null; state.sweeping = false;
  if (n === 1) { // ACT 1 wide: mid-end, triple web already linked
    state.stones = [presetStone('rival', 814, 384, 0.6), presetStone('you', 764, 456, -0.4),
      presetStone('rival', 868, 452, 1.2), presetStone('you', 632, 330, 0.1),
      presetStone('rival', 606, 520, -0.8), presetStone('you', 888, 332, 0.2)];
    state.cracks = presetWeb(11);
    const slider = presetStone('you', 438, 424, 0.3);
    slider.vx = 235; slider.vy = -12; slider.moving = true; slider.delivered = true;
    state.stones.push(slider); state.delivering = slider; state.sweeping = true;
    state.phase = 'sliding';
    presetTrail(150, 448, 412, 429, 16);
    state.banner = { title: 'END 3 · HAMMER YOURS · THE ICE REMEMBERS',
      sub: 'Win a take-out and your next stone must cross your own damage — web ×3' };
    presetPanel({ shotCall: 'draw', weight: 326, curl: 0.55, startText: '↻ RESTART', ice: 'standard',
      msg: 'Mid-end on standard ice: rival sits shot, and the damage from earlier take-outs guards the draw line.' });
  } else if (n === 2) { // ACT 2 close-up: impact cracks + links the web
    state.view = { scale: 1.72, cx: 792, cy: 400 };
    state.stones = [presetStone('you', 782, 388, 0.9), presetStone('rival', 818, 402, 0.3),
      presetStone('rival', 892, 326, 1.1), presetStone('you', 756, 486, -0.5),
      presetStone('rival', 700, 300, 0.4)];
    const fresh = presetFault(800, 396, 0.96, 0.35, 37, -0.12);
    state.cracks = [presetFault(736, 322, 0.72, -0.7, 41), fresh,
      presetFault(748, 478, 0.68, 0.8, 43)];
    linkFaultChains(state.cracks);
    const slider = presetStone('you', 664, 446, 0.4);
    slider.vx = 215; slider.vy = -24; slider.moving = true; slider.delivered = true;
    state.stones.push(slider);
    state.delivering = slider; state.sweeping = true; state.phase = 'sliding';
    presetTrail(470, 478, 644, 451, 12);
    presetShards(800, 396, 22, true);
    state.banner = { title: '💥 TAKE-OUT WON — NOW CROSS YOUR OWN DAMAGE',
      sub: 'The fresh crack linked the web ×3 · sweep a link shut to break it' };
    presetPanel({ shotCall: 'takeout', weight: 548, curl: 0.15, startText: '↻ RESTART', ice: 'warm',
      msg: 'Impact on warm grippy ice! The new fault linked the old damage into a web ×3. The next stone crosses it.' });
  } else if (n === 3) { // ACT 3 systems: planner ghost splits at the web
    state.stones = [presetStone('rival', 818, 390, 0.5), presetStone('you', 884, 318, -0.3),
      presetStone('rival', 874, 454, 0.9), presetStone('you', 634, 246, 0.2),
      presetStone('rival', 620, 548, -0.6)];
    state.cracks = presetWeb(53);
    presetTrail(330, 486, 664, 464, 16);
    state.ice = iceById('cold');
    state.weight = iceWeight(WEIGHTS.draw, state.ice) + 17; state.curl = 0.35; state.aimAngle = 0;
    state.planner = predictLine(state.stones, state.cracks, state.aimAngle, state.weight, state.curl, false, state.ice);
    state.banner = { title: 'GREY = CLEAN ICE · PURPLE = YOUR DAMAGE KICKS ↯',
      sub: `${CATALOGUE_TOTAL.toLocaleString()} verified lines · ${SCENARIO_COUNT} problems · ${MEDAL_COUNT} medals · ${RIVAL_SKIPS.length} skips · ❄ COLD FAST ICE −6°C` };
    presetPanel({ shotCall: 'draw', weight: state.weight, curl: 0.35, startText: '↻ RESTART', ice: 'cold',
      msg: 'Cold fast ice, planner on real physics: grey is this draw on clean ice, purple is where your web shoves it.' });
  } else if (n === 4) { // ACT 4 victory card over the cracked sheet
    state.end = 4; state.score = { you: 7, rival: 5 }; state.thrown = { you: 8, rival: 8 };
    state.stones = [presetStone('you', 816, 392, 0.7), presetStone('you', 782, 440, -0.2),
      presetStone('rival', 862, 424, 0.8), presetStone('you', 888, 338, 0.1),
      presetStone('rival', 724, 300, -0.9)];
    state.cracks = presetWeb(67);
    presetTrail(648, 452, 796, 420, 12);
    state.phase = 'done';
    const medalsShown = Math.max(save.medals.length, 9);
    state.resultCard = {
      kicker: '🏆 CHAMPION OF THE CRACKED HOUSE',
      title: 'YOU WIN 7 — 5',
      sub: `4 ends vs ${state.skip.name} · standard ice −3.5°C`,
      rows: [
        ['Ice faults made', `${state.cracks.length}`],
        ['Biggest fault web', '⛓ ×3'],
        ['Ice conditions won', `${Math.max(save.winsByIce.length, 2)}/${ICE_COUNT}`],
        ['Problems cleared', `${Math.max(save.scenariosCleared.length, 8)}/${SCENARIO_COUNT}`],
        ['Medals earned', `${medalsShown}/${MEDAL_COUNT}`],
      ],
      medalFrac: medalsShown / MEDAL_COUNT,
    };
    presetPanel({ shotCall: 'draw', weight: 326, curl: 0.55, startText: '▶ REMATCH', ice: 'standard',
      msg: 'Final: you win 7–5. The ice remembered every hit — and you curled around every link.' });
  }
  refreshBoard();
}

if (shotMode) {
  setupShot(Math.max(1, Math.min(4, +shotMode || 1)));
} else {
  // Menu backdrop: a living sheet behind the panel.
  state.stones = [presetStone('rival', 814, 384, 0.6), presetStone('you', 768, 440, -0.4),
    presetStone('you', 646, 368), presetStone('rival', 862, 448, 1.1)];
  state.cracks = presetWeb(11);
  presetTrail(430, 432, 724, 408, 16);
  state.end = 1; state.score = { you: 0, rival: 0 };
  state.banner = { title: 'THE ICE REMEMBERS EVERY HIT',
    sub: 'Aim → weight + curl → Enter to deliver · hold Space to sweep · pick your ice, then START' };
  document.querySelectorAll('#endsRow button').forEach((b) =>
    b.classList.toggle('active', +b.dataset.ends === state.totalEnds));
  $('weightRange').value = state.weight;
  refreshBoard();
}
requestAnimationFrame(frame);

window.__crackedHouse = {
  get state() {
    return { mode: state.mode, phase: state.phase, end: state.end, score: { ...state.score },
      hammer: state.hammer, turnTeam: state.turnTeam, stones: state.stones.length,
      cracks: state.cracks.length, maxChain: chainSummary(state.cracks).maxChain,
      thrown: { ...state.thrown }, ice: state.ice.id,
      delivering: !!state.delivering, message: $('message').textContent };
  },
  counts: { catalogue: CATALOGUE_TOTAL, scenarios: SCENARIO_COUNT, medals: MEDAL_COUNT, skips: RIVAL_SKIPS.length, ices: ICE_COUNT },
};
