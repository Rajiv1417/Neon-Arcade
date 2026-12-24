/* Neon Arcade — sound player. Files: cards/snd/<name><variant>.mp3 (made by tools/sounds/make.py, credits in cards/snd/CREDITS.md) */
'use strict';
const SND = { dice: 5, step: 4, open: 1, six: 1, hiss: 1, climb: 1, cut: 2, home: 1, place: 3, take: 2, check: 1, strike: 3, hit: 4, wall: 3, pocket: 2, card: 4, deal: 1, flip: 2, sweep: 2, ting: 1, chip: 2, cash: 1, pay: 1, build: 1, jail: 1, kismat: 1, pencil: 2, box: 1, call: 1, line: 1, right: 1, pop: 2, bad: 1, turn: 1, join: 1, tap: 1, win: 1, lose: 1,
  siren: 1, free: 1, train: 1, plane: 1, ship: 1, mela: 1, stamp: 1, magic: 1, shield: 1, steal: 1, grab: 1, goal: 1, blast: 1, reveal: 1, final: 1, sad: 1, clap: 1, fall: 1, boing: 1, swap: 1, whistle: 1, gong: 1, drum: 1, slam: 1, haha: 1, fire: 1, angry: 1, party: 1 };
let AC = null, _bus = null; const _sb = {}, _sl = {}, _sv = ((typeof document !== 'undefined' && document.currentScript?.src) || '').split('?')[1] || '';
function audioUp() {
  if (!AC) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return false; AC = new C({ latencyHint: 'interactive' });
    const c = AC.createDynamicsCompressor(); c.threshold.value = -6; c.knee.value = 6; c.ratio.value = 8; c.attack.value = .002; c.release.value = .08; // only catches overlaps
    _bus = AC.createGain(); _bus.connect(c); c.connect(AC.destination);
  }
  if (AC.state !== 'running') AC.resume().catch(() => { });
  return true;
}
/* loads one file; a failed load is retried on the next use */
function _load(f) {
  return _sb[f] = _sb[f] || fetch(`cards/snd/${f}.mp3${_sv ? '?' + _sv : ''}`).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer() }).then(a => new Promise((y, n) => AC.decodeAudioData(a, y, n))).then(b => _sb[f].b = b).catch(() => { delete _sb[f] });
}
/* o: {v: volume 0..1, r: pitch, d: delay seconds} */
function sfx(k, o = {}) {
  if (typeof R !== 'undefined' && R.tv && R.role === 'guest') { if (k === 'turn') navigator.vibrate?.(70); if (!['turn', 'tap', 'join'].includes(k)) return } // the TV makes the game sounds
  if (!store.get('snd', true) || !SND[k] || document.hidden) return;
  try {
    if (!audioUp()) return;
    let i = Math.floor(Math.random() * SND[k]); if (SND[k] > 1 && i === _sl[k]) i = (i + 1) % SND[k]; _sl[k] = i;
    const t = performance.now(), f = k + i, go = () => {
      const b = _sb[f]?.b, late = (performance.now() - t) / 1000; if (!b || AC.state !== 'running' || late > .4) return;
      const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = b; s.playbackRate.value = (o.r || 1) * (.98 + Math.random() * .04); g.gain.value = (o.v ?? 1) * store.get('vol', 1); s.connect(g); g.connect(_bus); s.start(AC.currentTime + Math.max(0, (o.d || 0) - late));
    };
    if (_sb[f]?.b && AC.state === 'running') go(); else Promise.all([_load(f), AC.state === 'running' ? 0 : AC.resume()]).then(go).catch(() => { });
  } catch (e) { }
}
/* fetch every sound early, so the first siren isn't late */
function sndWarm() {
  if (sndWarm.on || !store.get('snd', true) || !audioUp()) return; sndWarm.on = true;
  const q = Object.keys(SND).flatMap(k => Array.from({ length: SND[k] }, (_, i) => k + i)), n = () => { const f = q.shift(); if (f) _load(f).then(n) }; for (let i = 0; i < 4; i++) n();
}
if (typeof addEventListener === 'function') {
  addEventListener('pointerdown', () => {
    if (store.get('snd', true) && audioUp()) sndWarm();
  }, { capture: true, passive: true });
  addEventListener('click', e => { const t = e.target.closest?.('.btn,.nav button,.gm,.iconbtn,.chip,.seg button,.li,.fpick button,.roomcard'); if (t && !t.closest('#vPlay')) sfx('tap') }, true);
}
