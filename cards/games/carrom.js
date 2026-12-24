/* Carrom — deterministic physics: every phone replays the same shot from the same numbers */
const Carrom = (() => {
  const RC = 2.55, RS = 3.4, PK = [[4, 4], [96, 4], [4, 96], [96, 96]], PR = 4.3, DT = 1 / 300, FR = 62;
  const rot = (x, y, k) => { for (let i = 0; i < k; i++) [x, y] = [100 - y, x]; return [x, y] };
  /* discs [{c,x,y,vx,vy,on}] — only + - * / sqrt, so results match on all devices */
  function step(D, ev) {
    let mv = false;
    for (const d of D) {
      if (!d.on) continue;
      const v = Math.sqrt(d.vx * d.vx + d.vy * d.vy);
      if (v > 0) {
        const n = v - FR * DT; if (n <= 0) d.vx = d.vy = 0; else { d.vx *= n / v; d.vy *= n / v; mv = true }
        d.x += d.vx * DT; d.y += d.vy * DT;
        const r = d.c === 's' ? RS : RC;
        if (d.x < r) { d.x = r; d.vx *= -.72; ev && ev(1, v) } else if (d.x > 100 - r) { d.x = 100 - r; d.vx *= -.72; ev && ev(1, v) }
        if (d.y < r) { d.y = r; d.vy *= -.72; ev && ev(1, v) } else if (d.y > 100 - r) { d.y = 100 - r; d.vy *= -.72; ev && ev(1, v) }
        for (const [px, py] of PK) { const dx = d.x - px, dy = d.y - py; if (dx * dx + dy * dy < PR * PR * .8) { d.on = 0; d.px = px; d.py = py; d.vx = d.vy = 0; ev && ev(2, v); break } }
      }
    }
    for (let i = 0; i < D.length; i++) {
      const a = D[i]; if (!a.on) continue;
      for (let j = i + 1; j < D.length; j++) {
        const b = D[j]; if (!b.on) continue;
        const dx = b.x - a.x, dy = b.y - a.y, R = (a.c === 's' ? RS : RC) + (b.c === 's' ? RS : RC); if (dx > R || dx < -R || dy > R || dy < -R) continue;
        const q = dx * dx + dy * dy; if (q >= R * R || q === 0) continue;
        const l = Math.sqrt(q), nx = dx / l, ny = dy / l, ma = a.c === 's' ? 2.4 : 1, mb = b.c === 's' ? 2.4 : 1, ov = R - l;
        a.x -= nx * ov * mb / (ma + mb); a.y -= ny * ov * mb / (ma + mb); b.x += nx * ov * ma / (ma + mb); b.y += ny * ov * ma / (ma + mb);
        const rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (rv <= 0) continue;
        const J = 1.9 * rv / (1 / ma + 1 / mb); a.vx -= J * nx / ma; a.vy -= J * ny / ma; b.vx += J * nx / mb; b.vy += J * ny / mb; ev && ev(0, rv);
      }
    }
    return mv;
  }
  const load = (discs, s) => discs.map(d => ({ c: d[0], x: d[1], y: d[2], vx: 0, vy: 0, on: 1 })).concat([{ c: 's', x: s[0], y: s[1], vx: s[2], vy: s[3], on: 1 }]);
  function run(discs, s) { const D = load(discs, s); let t = 0; while (step(D) && t < 3000) t++; return { D, t } }
  const r3 = x => Math.round(x * 1000) / 1000;
  return { RC, RS, PK, PR, DT, rot, step, load, run, r3, BASE: 83.5, X0: 24, X1: 76, VM: 285 };
})();
(function () {
  const K = Carrom, r3 = K.r3, side = (n, p) => n === 2 ? p * 2 : p, PTS = { b: 10, w: 20, q: 50 };
  const setupD = () => { const o = [['q', 50, 50]]; [0, 1, 2, 3, 4, 5].forEach(i => { const a = i * Math.PI / 3; o.push([i % 2 ? 'b' : 'w', r3(50 + 5.2 * Math.cos(a)), r3(50 + 5.2 * Math.sin(a))]) }); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, R = i % 2 ? 9.05 : 10.4; o.push([i % 2 ? 'b' : (i % 4 ? 'w' : 'w'), r3(50 + R * Math.cos(a)), r3(50 + R * Math.sin(a))]) } return o };
  const free = (D, x, y, r) => D.every(d => Math.hypot(d[1] - x, d[2] - y) > r + K.RC + .05);
  function putBack(st, c) { for (let R = 0; R < 30; R += 1.2) for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, x = r3(50 + R * Math.cos(a)), y = r3(50 + R * Math.sin(a)); if (free(st.D, x, y, K.RC)) { st.D.push([c, x, y]); return } } }
  registerGame({
    id: 'carrom', name: 'Carrom', cat: 'board', tag: 'Striker kheencho aur goti dalo', players: { min: 2, max: 4, def: 2 }, botDelay: 800, pass: true,
    opts: [{ k: 'level', label: 'Computer level', ch: [[0, 'Easy'], [1, 'Medium'], [2, 'Hard']], def: 1 }],
    rules: '<ul><li>Neeche ke slider se striker ki jagah set karo. Phir board par ungli rakhkar <b>peeche kheencho</b> aur chhodo. Jitna kheenchoge utna tez shot.</li><li>White goti <b>20</b>, black <b>10</b>, laal rani <b>50</b> points.</li><li>Goti dali toh ek aur baari. <b>Rani</b> ko cover chahiye: usi shot mein ya agle shot mein ek aur goti dalo, warna rani wapas beech mein.</li><li>Striker pocket mein gaya toh <b>-10</b>, us shot ki gotiyan wapas aur baari khatam.</li><li>Board khaali hone par sabse zyada points wala jeeta.</li></ul>',
    setup(cfg) { return { opts: cfg.opts, n: cfg.n, D: setupD(), sc: Array(cfg.n).fill(0), got: Array.from({ length: cfg.n }, () => ({ w: 0, b: 0, q: 0 })), turn: 0, phase: 'aim', sid: 0, q: -1, shots: 0 } },
    actors(st) { return st.phase === 'aim' ? [st.turn] : [] },
    apply(st, p, a) {
      if (st.phase !== 'aim' || a.type !== 'shot') return 'Ruko';
      let { x, vx, vy } = a; if (![x, vx, vy].every(Number.isFinite)) return 'Invalid';
      x = Math.max(K.X0, Math.min(K.X1, x)); const l = Math.hypot(vx, vy); if (l < 8) return 'Thoda zyada kheencho'; if (l > K.VM) { vx *= K.VM / l; vy *= K.VM / l }
      const k = side(st.n, p), [sx, sy] = K.rot(x, K.BASE, k); if (!free(st.D, sx, sy, K.RS)) return 'Striker kisi goti par hai, jagah badlo';
      const [ex, ey] = K.rot(50 + vx, 50 + vy, k); st.shot = [r3(sx), r3(sy), r3(ex - 50), r3(ey - 50)]; st.sid++; st.log = '';
      const r = K.run(st.D, st.shot); st.dur = r.t * K.DT; st.end = r.D; st.phase = 'anim'; return true;
    },
    auto(st) { if (st.phase === 'anim') return { delay: (st.dur * 1000 + 450) / spd(), run: settle }; return null },
    bot(st, p) {
      const k = side(st.n, p), un = (4 - k) % 4, D = st.D.map(d => { const [x, y] = K.rot(d[1], d[2], un); return [d[0], r3(x), r3(y)] }), C = [];
      for (let sx = K.X0; sx <= K.X1; sx += 6.5) {
        if (!free(D, sx, K.BASE, K.RS)) continue;
        for (const d of D) for (const [px, py] of K.PK) {
          const dx = px - d[1], dy = py - d[2], l = Math.hypot(dx, dy), gx = d[1] - dx / l * (K.RC + K.RS), gy = d[2] - dy / l * (K.RC + K.RS), ax = gx - sx, ay = gy - K.BASE, al = Math.hypot(ax, ay), cut = (ax * dx + ay * dy) / (al * l);
          if (cut < .35 || ay > -3) continue; const v = Math.min(K.VM, Math.sqrt(2 * 62 * (al + l * 1.6 / cut)) * 1.35 + 25); C.push([cut * 60 - l * .4 - al * .15 + PTS[d[0]] * .3, sx, ax / al * v, ay / al * v]);
        }
      }
      C.sort((a, b) => b[0] - a[0]); let best = null;
      for (const [, x, vx, vy] of C.slice(0, [14, 34, 70][st.opts.level ?? 1])) { const r = K.run(D, [x, K.BASE, vx, vy]); let s = 0; r.D.forEach(d => { if (!d.on) s += d.c === 's' ? -60 : PTS[d.c] }); if (!best || s > best[0]) best = [s, x, vx, vy]; if (s >= 20 && best[0] === s && Math.random() < .35) break }
      if (!best) { let x = 50; for (let i = 0; i < 40 && !free(D, x, K.BASE, K.RS); i++) x = K.X0 + Math.random() * (K.X1 - K.X0); const d = D[rnd(D.length)], ax = d[1] - x, ay = Math.min(-6, d[2] - K.BASE), l = Math.hypot(ax, ay); best = [0, x, ax / l * 190, ay / l * 190] }
      const e = (Math.random() - .5) * [.085, .034, .009][st.opts.level ?? 1], c = Math.cos(e), s = Math.sin(e); return { type: 'shot', x: best[1], vx: best[2] * c - best[3] * s, vy: best[2] * s + best[3] * c };
    },
    fallback(st) { return { type: 'shot', x: K.X0 + Math.random() * (K.X1 - K.X0), vx: 20 - Math.random() * 40, vy: -150 } },
    view(st) { return { D: st.D, sc: st.sc, got: st.got, turn: st.phase === 'over' ? -1 : st.turn, phase: st.phase, sid: st.sid, shot: st.phase === 'anim' ? st.shot : null, q: st.q, log: st.log, over: st.phase === 'over', win: st.win } },
    /* a controller is aiming: draw its striker and line on the TV */
    onAim(p, m) {
      const L = S._cm, st = S.st; if (!L || st.phase !== 'aim' || st.turn !== p || !Number.isFinite(m.x)) return;
      L.x = Math.max(K.X0, Math.min(K.X1, m.x)); L.d = Array.isArray(m.d) && m.d.length === 2 && m.d.every(Number.isFinite) ? m.d : null; draw();
    },
    pad(v, mine) {
      const g = v.got[v.me], on = mine && v.phase === 'aim';
      return {
        sub: `<b class="pt">${v.sc[v.me]}</b> points · <i class="cd w"></i>${g.w} <i class="cd b"></i>${g.b}${g.q ? ' <i class="cd q"></i>' : ''}`, win: v.over ? v.names[v.win] : '', title: v.phase === 'anim' ? 'Shot!' : '',
        body: on ? '<div class="aimp" data-pad="aim"><i class="aar"></i><b class="apw"></b><p>Yahan ungli rakho, <b>peeche kheencho</b> aur chhodo</p></div>' : v.log ? `<p class="pdl">${esc(v.log)}</p>` : '',
        btns: on ? '<label class="strk"><small>Striker ki jagah</small><input type="range" class="crs" min="24" max="76" step=".25" value="50"></label>' : ''
      };
    },
    padReady(v, mine, root) {
      const a = $('.aimp', root), sl = $('.crs', root); if (!a || a._b) return; a._b = 1; let from = null, d = null, last = 0, tm = 0;
      const tell = now => { clearTimeout(tm); const w = 70 - (Date.now() - last); if (!now && w > 0) { tm = setTimeout(() => tell(true), w); return } last = Date.now(); S.net?.send({ t: 'aim', x: +sl.value, d: d && d.map(x => Math.round(x * 10) / 10) }) };
      const show = () => { const p = d ? aim(d) : null, k = p ? p[2] / K.VM : 0; a.classList.toggle('on', !!p); $('.aar', a).style.cssText = p ? `width:${30 + k * 34}%;transform:rotate(${Math.atan2(p[1], p[0])}rad);background:hsl(${120 - k * 115} 80% 45%)` : ''; $('.apw', a).textContent = p ? Math.round(k * 100) + '%' : '' };
      a.onpointerdown = e => { from = [e.clientX, e.clientY]; d = null; try { a.setPointerCapture(e.pointerId) } catch (x) { } };
      a.onpointermove = e => { if (!from) return; const x = (from[0] - e.clientX) / 3.3, y = (from[1] - e.clientY) / 3.3; d = Math.hypot(x, y) > 2 ? [x, y] : null; show(); tell() };
      a.onpointerup = () => { const s = d && aim(d); from = d = null; show(); clearTimeout(tm); if (s && s[2] > 12) act({ type: 'shot', x: +sl.value, vx: s[0] * s[2], vy: s[1] * s[2] }); else tell(true) };
      a.onpointercancel = () => { from = d = null; show(); tell(true) };
      sl.oninput = () => tell();
    },
    render(v, ctx) {
      const mine = v.turn === v.me && v.phase === 'aim', L = S._cm = S._cm || { x: 50, sid: -1 };
      const root = boardView(v, ctx, {
        k: 'carrom', key: 'c', cls: 'crw', static: () => '<canvas class="crc"></canvas>',
        players: v.sc.map((s, p) => ({ turn: v.turn === p, sub: `<b class="pt">${s}</b> <i class="cd w"></i>${v.got[p].w} <i class="cd b"></i>${v.got[p].b}${v.got[p].q ? ' <i class="cd q"></i>' : ''}` })),
        msg: v.over ? '' : v.log ? esc(v.log) : mine ? (v.pass ? `${esc(v.names[v.turn])}: ` : '') + 'Peeche kheencho aur chhodo' : v.phase === 'aim' ? `${esc(v.names[v.turn])} ka nishana` : '',
        bar: mine ? '<input type="range" id="crS" class="crs" min="24" max="76" step=".25" aria-label="Striker ki jagah">' : '',
        overlay: v.over ? winOverlay(v, ctx, `${esc(v.names[v.win])} jeeta!`, scoreTable(['Player', 'White', 'Black', 'Rani', 'Points'], v.names.map((n, p) => [esc(n), v.got[p].w, v.got[p].b, v.got[p].q, `<b>${v.sc[p]}</b>`])), v.win === v.me || v.pass) : ''
      });
      if (ctx.prev && v.log && v.log !== ctx.prev.log) { if (/^Foul|nahi mila/.test(v.log)) sfx('whistle'); else if (/rani jeeti/.test(v.log)) { sfx('home'); sfx('clap', { d: .3, v: .8 }) } }
      L.v = v; L.mine = mine; L.k = (4 - side(v.n, v.pass && v.turn >= 0 ? v.turn : v.me)) % 4; if (v.phase === 'anim' && v.pass) L.k = (4 - side(v.n, v.turn)) % 4;
      if (v.tv) { const k = v.turn + '/' + v.sid + v.phase; if (L.gk !== k) { L.gk = k; L.x = 50; L.d = null; L.ghost = v.phase === 'aim' && v.turn >= 0 && v.humans[v.turn] } }
      const sl = $('#crS', root); if (sl) { if (!sl._b) { sl._b = 1; sl.value = L.x; sl.oninput = () => { L.x = +sl.value; draw() } } }
      mount($('.crc', root), L);
      if (v.shot && L.sid !== v.sid) { L.sid = v.sid; L.sim = K.load(v.D, v.shot); L.t0 = performance.now(); L.n = 0; L.sunk = []; L.ls = 0; sfx('strike', { v: Math.min(1, .45 + Math.hypot(v.shot[2], v.shot[3]) / 400) }) }
      if (!v.shot) L.sim = null;
      draw();
    }
  });
  function settle(st) {
    const p = st.turn, sunk = st.end.filter(d => !d.on && d.c !== 's').map(d => d.c), foul = !st.end[st.end.length - 1].on;
    st.D = st.end.filter(d => d.on && d.c !== 's').map(d => [d.c, r3(d.x), r3(d.y)]); st.phase = 'aim'; st.shots++;
    const nq = sunk.filter(c => c !== 'q'), nm = st.names[p]; let again = false, pend = st.q === p;
    if (foul) { sunk.forEach(c => putBack(st, c)); if (pend) putBack(st, 'q'); st.q = -1; st.sc[p] -= 10; st.log = `Foul! ${nm} -10` }
    else {
      nq.forEach(c => { st.sc[p] += PTS[c]; st.got[p][c]++ }); again = sunk.length > 0;
      const cov = () => { st.sc[p] += 50; st.got[p].q = 1; st.q = -1; st.log = `${nm} ne rani jeeti! +50` };
      if (nq.length) st.log = `${nm} +${nq.reduce((a, c) => a + PTS[c], 0)}`;
      if (sunk.includes('q')) { if (nq.length || !st.D.length) cov(); else { st.q = p; st.log = 'Rani gayi! Ab cover dalo' } }
      else if (pend) { if (nq.length) cov(); else { putBack(st, 'q'); st.q = -1; st.log = 'Cover nahi mila, rani wapas' } }
    }
    if (!st.D.length || st.shots > 400) { st.win = st.sc.indexOf(Math.max(...st.sc)); st.phase = 'over'; return }
    if (!again) st.turn = (p + 1) % st.n;
  }
  /* ---- canvas ---- */
  let cv = null, L = null, raf = 0, bgc = null;
  const P = (x, y) => K.rot(x, y, L.k);
  function mount(c, l) {
    L = l; if (c === cv) return; cv = c; bgc = null;
    const r = c.getBoundingClientRect(), dp = Math.min(3, devicePixelRatio || 1); c.width = c.height = Math.round(r.width * dp);
    const pt = e => { const b = c.getBoundingClientRect(), z = b.width / 112; return [(e.clientX - b.left) / z - 6, (e.clientY - b.top) / z - 6] };
    c.onpointerdown = e => { if (!L.mine) return; L.a = pt(e); L.mode = Math.hypot(L.a[0] - L.x, L.a[1] - K.BASE) > 9 && Math.abs(L.a[1] - K.BASE) < 5 ? 'x' : 'a'; L.d = null; try { c.setPointerCapture(e.pointerId) } catch (x) { } };
    c.onpointermove = e => { if (!L.a) return; const q = pt(e); if (L.mode === 'x') { L.x = Math.max(K.X0, Math.min(K.X1, q[0])); const s = $('#crS'); if (s) s.value = L.x } else L.d = [L.a[0] - q[0], L.a[1] - q[1]]; draw() };
    c.onpointerup = () => { const d = L.d; L.a = L.d = null; if (d && L.mine) { const s = aim(d); if (s[2] > 12) act({ type: 'shot', x: L.x, vx: s[0] * s[2], vy: s[1] * s[2] }) } draw() };
    c.onpointercancel = () => { L.a = L.d = null; draw() };
  }
  const aim = d => { const l = Math.hypot(d[0], d[1]) || 1; return [d[0] / l, d[1] / l, Math.min(1, l / 42) * K.VM] };
  function board(z, n) {
    const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.scale(z, z);
    const w = g.createLinearGradient(0, 0, 112, 112); w.addColorStop(0, '#8a4a22'); w.addColorStop(.5, '#5f2d10'); w.addColorStop(1, '#7a3f1c'); g.fillStyle = w; g.beginPath(); g.roundRect(0, 0, 112, 112, 6); g.fill();
    g.strokeStyle = '#d9a34a'; g.lineWidth = .5; g.beginPath(); g.roundRect(4.6, 4.6, 102.8, 102.8, 1.5); g.stroke();
    g.translate(6, 6); const f = g.createRadialGradient(50, 46, 10, 50, 50, 75); f.addColorStop(0, '#fbe7bd'); f.addColorStop(1, '#e6c083'); g.fillStyle = f; g.fillRect(0, 0, 100, 100);
    g.save(); g.beginPath(); g.rect(0, 0, 100, 100); g.clip(); g.globalAlpha = .11; g.strokeStyle = '#8a4a16'; g.lineWidth = .35; for (let i = 0; i < 46; i++) { g.beginPath(); const y = i * 2.2 + Math.sin(i * 7) * .8; g.moveTo(0, y); g.bezierCurveTo(30, y + Math.sin(i) * 2.2, 70, y - Math.cos(i * 2) * 2.2, 100, y + .6); g.stroke() } g.restore();
    for (const [x, y] of K.PK) { const s = g.createRadialGradient(x, y, 1, x, y, K.PR); s.addColorStop(0, '#000'); s.addColorStop(.8, '#1b0d05'); s.addColorStop(1, '#3d1f0d'); g.fillStyle = s; g.beginPath(); g.arc(x, y, K.PR, 0, 7); g.fill() }
    g.strokeStyle = '#3a1c10'; g.lineWidth = .35; const R = '#c0342b';
    for (let k = 0; k < 4; k++) { g.save(); g.translate(50, 50); g.rotate(k * Math.PI / 2); g.translate(-50, -50); g.beginPath(); g.moveTo(22, 81.4); g.lineTo(78, 81.4); g.moveTo(22, 85.6); g.lineTo(78, 85.6); g.stroke(); for (const x of [22, 78]) { g.beginPath(); g.arc(x, 83.5, 2.1, 0, 7); g.fillStyle = R; g.fill(); g.stroke() } g.beginPath(); g.moveTo(14, 86); g.lineTo(30, 70); g.stroke(); g.beginPath(); g.arc(28, 72, 3, -2.4, 1); g.stroke(); g.restore() }
    g.beginPath(); g.arc(50, 50, 14.5, 0, 7); g.lineWidth = .5; g.stroke(); g.beginPath(); g.arc(50, 50, 13.6, 0, 7); g.lineWidth = .2; g.stroke();
    g.fillStyle = '#c0342b55'; for (let i = 0; i < 8; i++) { g.save(); g.translate(50, 50); g.rotate(i * Math.PI / 4); g.beginPath(); g.moveTo(0, -13); g.quadraticCurveTo(3, -6, 0, -2.6); g.quadraticCurveTo(-3, -6, 0, -13); g.fill(); g.restore() }
    return c;
  }
  const COL = { w: ['#fffdf4', '#e6d2a6', '#a58a55'], b: ['#5a5268', '#231d30', '#0d0a14'], q: ['#ff6b80', '#cf1f3e', '#7d0f22'], s: ['#bfe0ff', '#3f8cff', '#1c4fae'] };
  function disc(g, c, x, y, r, sc = 1) {
    const [a, b, d] = COL[c]; r *= sc; g.fillStyle = '#0004'; g.beginPath(); g.ellipse(x + .5, y + .8, r, r, 0, 0, 7); g.fill();
    const f = g.createRadialGradient(x - r * .4, y - r * .45, r * .1, x, y, r); f.addColorStop(0, a); f.addColorStop(1, b); g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = d; g.lineWidth = .3; g.stroke();
    g.beginPath(); g.arc(x, y, r * .66, 0, 7); g.strokeStyle = d + '99'; g.lineWidth = .22; g.stroke(); g.beginPath(); g.arc(x, y, r * .34, 0, 7); g.stroke();
  }
  function draw() { if (!raf) raf = requestAnimationFrame(frame) }
  function frame(now) {
    raf = 0; if (!cv || !cv.isConnected || !L?.v) { cv = null; return }
    const n = cv.width, z = n / 112, g = cv.getContext('2d'), v = L.v; if (!bgc) bgc = board(z, n);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bgc, 0, 0); g.setTransform(z, 0, 0, z, 6 * z, 6 * z);
    if (L.sim) {
      const want = Math.min(4000, Math.floor((now - L.t0) / 1000 / K.DT)); let mv = true;
      while (L.n < want && mv) { mv = K.step(L.sim, (t, s) => { if (t === 2) sfx('pocket'); else if (s > 14 && now - L.ls > 45) { L.ls = now; sfx(t ? 'wall' : 'hit', { v: Math.min(1, .25 + s / 130) }) } }); L.n++ }
      for (const d of L.sim) if (!d.on && !d.g) { d.g = now }
      for (const d of L.sim) { const r = d.c === 's' ? K.RS : K.RC; if (d.on) { const [x, y] = P(d.x, d.y); disc(g, d.c, x, y, r) } else { const t = (now - d.g) / 220; if (t < 1) { const [x, y] = P(d.px, d.py); g.globalAlpha = 1 - t; disc(g, d.c, x, y, r, 1 - t * .5); g.globalAlpha = 1 } } }
      draw(); return;
    }
    v.D.forEach(d => { const [x, y] = P(d[1], d[2]); disc(g, d[0], x, y, K.RC) });
    if (L.mine || L.ghost) {
      const D = v.D.map(d => [d[0], ...P(d[1], d[2])]), ok = free(D, L.x, K.BASE, K.RS);
      if (L.d) {
        const [ux, uy, pw] = aim(L.d); let T = 200, hit = null;
        for (const d of D) { const dx = d[1] - L.x, dy = d[2] - K.BASE, b = dx * ux + dy * uy, q = dx * dx + dy * dy - b * b, R = K.RC + K.RS; if (b > 0 && q < R * R) { const t = b - Math.sqrt(R * R - q); if (t < T) { T = t; hit = d } } }
        if (ux) T = Math.min(T, ux > 0 ? (100 - K.RS - L.x) / ux : (K.RS - L.x) / ux); if (uy) T = Math.min(T, uy > 0 ? (100 - K.RS - K.BASE) / uy : (K.RS - K.BASE) / uy);
        const ex = L.x + ux * T, ey = K.BASE + uy * T; g.setLineDash([1.6, 1.4]); g.lineWidth = .7; g.strokeStyle = '#1b1f63'; g.beginPath(); g.moveTo(L.x, K.BASE); g.lineTo(ex, ey); g.stroke(); g.setLineDash([]);
        g.lineWidth = .4; g.beginPath(); g.arc(ex, ey, K.RS, 0, 7); g.stroke();
        if (hit) { const hx = hit[1] - ex, hy = hit[2] - ey, l = Math.hypot(hx, hy); g.strokeStyle = '#c0342b'; g.lineWidth = .7; g.beginPath(); g.moveTo(hit[1], hit[2]); g.lineTo(hit[1] + hx / l * 15, hit[2] + hy / l * 15); g.stroke() }
        const p = pw / K.VM; g.lineWidth = 1.5; g.strokeStyle = `hsl(${120 - p * 115} 80% 45%)`; g.beginPath(); g.arc(L.x, K.BASE, K.RS + 2, -Math.PI / 2, -Math.PI / 2 + p * 2 * Math.PI); g.stroke();
      } else { g.strokeStyle = ok ? '#1f9d61' : '#d3173b'; g.lineWidth = .6; g.beginPath(); g.arc(L.x, K.BASE, K.RS + 1.2, 0, 7); g.stroke() }
      disc(g, 's', L.x, K.BASE, K.RS);
    } else if (v.turn >= 0 && v.phase === 'aim') { const [x, y] = P(...K.rot(50, K.BASE, side(v.n, v.turn))); disc(g, 's', x, y, K.RS) }
  }
})();
