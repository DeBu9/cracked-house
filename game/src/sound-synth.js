// Synthesized WebAudio: granite rumble, stone clack, ice crack, brush
// scrub, score chime. No audio files. M toggles mute.
let ctx = null, muted = false, rumble = null;
export function setMuted(m) { muted = m; if (m) stopRumble(); }
export function isMuted() { return muted; }
function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function noiseBuffer(c, seconds) {
  const buf = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}
function burst(freq, q, gain, dur, type = 'bandpass') {
  if (muted) return;
  try {
    const c = ac(), src = c.createBufferSource();
    src.buffer = noiseBuffer(c, dur + 0.05);
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    src.connect(f).connect(g).connect(c.destination); src.start();
  } catch { /* audio is garnish */ }
}
export function playClack(strength = 0.5) { burst(1900, 6, 0.12 + strength * 0.3, 0.09); burst(700, 3, 0.1, 0.06); }
export function playCrack(severity = 0.7) { // branching ice: staggered snaps
  for (let i = 0; i < 5; i++) setTimeout(() => burst(2600 - i * 380, 9, 0.16 * severity + 0.05, 0.07), i * 55);
}
export function playBrush() { burst(3400, 1.2, 0.05, 0.16, 'highpass'); }
export function playChime(win = true) {
  if (muted) return;
  try {
    const c = ac();
    (win ? [523, 659, 784] : [392, 330, 262]).forEach((freq, i) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.12, c.currentTime + i * 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + i * 0.14 + 0.5);
      o.connect(g).connect(c.destination); o.start(c.currentTime + i * 0.14); o.stop(c.currentTime + i * 0.14 + 0.55);
    });
  } catch { /* ignore */ }
}
export function startRumble() {
  if (muted || rumble) return;
  try {
    const c = ac(), src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 2); src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 240;
    const g = c.createGain(); g.gain.value = 0.05;
    src.connect(f).connect(g).connect(c.destination); src.start();
    rumble = { src, g };
  } catch { /* ignore */ }
}
export function stopRumble() {
  if (!rumble) return;
  try { rumble.g.gain.value = 0; rumble.src.stop(); } catch { /* ignore */ }
  rumble = null;
}
