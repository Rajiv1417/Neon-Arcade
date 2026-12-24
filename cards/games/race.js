/* Ludo + Saanp Seedhi */
(function () {
  /* ================= LUDO ================= */
  const TR = [];
  const seg = (r, c, dr, dc, n) => { for (let i = 0; i < n; i++) TR.push([r + dr * i, c + dc * i]) };
  seg(6, 1, 0, 1, 5); seg(5, 6, -1, 0, 6); TR.push([0, 7]); seg(0, 8, 1, 0, 6); seg(6, 9, 0, 1, 6); TR.push([7, 14]); seg(8, 14, 0, -1, 6); seg(9, 8, 1, 0, 6); TR.push([14, 7]); seg(14, 6, -1, 0, 6); seg(8, 5, 0, -1, 6); TR.push([7, 0]); TR.push([6, 0]);
  const SAFE = [0, 8, 13, 21, 26, 34, 39, 47];
  const HOMEC = [i => [7, 1 + i], i => [1 + i, 7], i => [7, 13 - i], i => [13 - i, 7]];
  const YARD = [[0, 0], [0, 9], [9, 9], [9, 0]];
  const slots = n => n === 2 ? [0, 2] : n === 3 ? [0, 1, 2] : [0, 1, 2, 3];
  const cellOf = (sl, pr, k) => pr < 0 ? [YARD[sl][0] + 1.5 + (k >> 1) * 2, YARD[sl][1] + 1.5 + (k & 1) * 2] : pr <= 50 ? TR[(sl * 13 + pr) % 52] : HOMEC[sl](pr - 51);
  const rotC = ([r, c], k) => { for (let i = 0; i < k; i++) [r, c] = [c, 14 - r]; return [r, c] };
  const movable = (st, p) => st.t[p].map((x, k) => x < 0 ? (st.die === 6 || st.die === 1 && st.opts.quick ? k : -1) : x + st.die <= 56 ? k : -1).filter(k => k >= 0);
  const nextL = st => { st.six = 0; st.turn = (st.turn + 1) % st.n; st.phase = 'roll' };
  registerGame({
    id: 'ludo', name: 'Ludo', cat: 'board', tag: 'Chaar gotiyan, ek daud ghar tak', players: { min: 2, max: 4, def: 4 }, botDelay: 500, pass: true,
    opts: [{ k: 'quick', label: 'Shuruaat', ch: [[1, 'Quick (1 goti bahar)'], [0, 'Classic (6 chahiye)']], def: 1 }, { k: 'goal', label: 'Jeetne ke liye', ch: [[2, '2 goti ghar'], [4, 'Chaaron goti']], def: 2 }],
    rules: '<ul><li>Dice par <b>6</b> aane par goti ghar se nikalti hai. Quick mein <b>1</b> par bhi nikalti hai.</li><li>Dusre ki goti par pahunche toh wo ghar wapas. <b>Star</b> wale khaane safe hain.</li><li>6 aane par, goti kaatne par ya goti ghar pahunchne par <b>ek aur baari</b>. Lagataar teen 6 aaye toh baari gayi.</li><li>Jiski <b>2 gotiyan</b> (ya chaaron, jo aapne chuna) pehle beech mein pahunchi, wo jeeta. Aakhri khaane ke liye sahi number chahiye.</li></ul>',
    setup(cfg) { return { opts: cfg.opts, n: cfg.n, sl: slots(cfg.n), t: Array.from({ length: cfg.n }, () => [cfg.opts.quick ? 0 : -1, -1, -1, -1]), turn: rnd(cfg.n), phase: 'roll', die: 1, rid: 0, six: 0, cuts: Array(cfg.n).fill(0) } },
    actors(st) { return st.phase === 'roll' || st.phase === 'pick' ? [st.turn] : [] },
    apply(st, p, a) {
      if (st.phase === 'roll' && a.type === 'roll') { st.die = 1 + rnd(6); st.rid++; st.phase = 'rolled'; st.log = ''; return true }
      if (st.phase === 'pick' && a.type === 'mv' && movable(st, p).includes(a.k)) { begin(st, a.k); return true }
      return 'Ye goti nahi chal sakti';
    },
    auto(st) {
      if (st.phase === 'rolled') return {
        delay: 780, run(st) {
          if (st.die === 6 && ++st.six === 3) { st.log = 'Teen baar 6 — baari gayi'; nextL(st); return }
          const M = movable(st, st.turn); if (!M.length) { st.phase = 'none'; return }
          if (new Set(M.map(k => st.t[st.turn][k])).size === 1) begin(st, M[0]); else st.phase = 'pick';
        }
      };
      if (st.phase === 'none') return { delay: 450, run(st) { st.die === 6 ? st.phase = 'roll' : nextL(st) } };
      if (st.phase === 'move') return { delay: 150, run: step };
      return null;
    },
    bot(st, p) {
      if (st.phase === 'roll') return { type: 'roll' };
      const abs = (q, x) => (st.sl[q] * 13 + x) % 52, T = st.t[p];
      const danger = x => { if (x < 0 || x > 50 || SAFE.includes(abs(p, x))) return 0; let d = 0; st.t.forEach((O, q) => { if (q !== p) O.forEach(y => { if (y >= 0 && y <= 50) { const g = (abs(p, x) - abs(q, y) + 52) % 52; if (g > 0 && g <= 6 && y + g <= 50) d++ } }) }); return d };
      const sc = k => {
        const x = T[k], y = x < 0 ? 0 : x + st.die; let s = y * .1;
        if (y === 56) s += 60; if (x < 0) s += 35; if (y > 50 && x <= 50) s += 22;
        if (y <= 50 && !SAFE.includes(abs(p, y))) st.t.forEach((O, q) => { if (q !== p) O.forEach(o => { if (o >= 0 && o <= 50 && abs(q, o) === abs(p, y)) s += 50 + o }) });
        return s + danger(x) * (14 + x * .4) - danger(y) * (14 + y * .4);
      };
      return { type: 'mv', k: movable(st, p).sort((a, b) => sc(b) - sc(a))[0] };
    },
    view(st) { return { goal: st.opts.goal || 4, t: st.t, sl: st.sl, turn: st.phase === 'over' ? -1 : st.turn, phase: st.phase, die: st.die, rid: st.rid, can: st.phase === 'pick' ? movable(st, st.turn) : [], over: st.phase === 'over', win: st.win, log: st.log, cuts: st.cuts, toasts: st.toasts } },
    pad(v, mine) {
      const t = v.t[v.me], pick = mine && v.phase === 'pick';
      return {
        sub: `${t.filter(x => x === 56).length}/${v.goal} ghar pahunchi${v.cuts[v.me] ? ` · ${v.cuts[v.me]} kaati` : ''}`, win: v.over ? v.names[v.win] : '', title: pick ? `${v.die} aaya. Kaunsi goti?` : '',
        body: v.log ? `<p class="pdl">${v.log}</p>` : '',
        btns: `<div class="pdk">${t.map((x, j) => `<button style="--c:${PC[v.me]}" class="${pick && v.can.includes(j) ? 'on' : ''}" ${pick && v.can.includes(j) ? A({ type: 'mv', k: j }) : 'disabled'}><svg viewBox="0 0 40 52"><use href="#tok"/><text class="tkn" x="20" y="20">${j + 1}</text></svg><small>${x < 0 ? 'Ghar mein' : x === 56 ? 'Pahunch gayi' : `${56 - x} baaki`}</small></button>`).join('')}</div>${padDice(v, mine, [v.die], v.phase === 'rolled')}`
      };
    },
    render(v, ctx) {
      const pv = ctx.prev; showToasts(v);
      if (pv && v.log && v.log !== pv.log && /^Teen baar/.test(v.log)) sfx('sad');
      if (pv) { if (pv.rid !== v.rid) { sfx('dice'); if (v.die === 6) sfx('six', { d: .68 }) } else { let k = '', mv = 0; v.t.forEach((T, p) => T.forEach((x, j) => { const o = pv.t[p][j]; if (x === o) return; if (x < o) k = 'cut'; else { mv = x; if (o < 0) k = k || 'open'; else if (x === 56) k = k || 'home' } })); if (k) sfx(k); if (k === 'home') sfx('clap', { d: .25, v: .8 }); if (k === 'cut') sfx('boing', { d: .35, v: .7 }); if (!k && mv) sfx('step', { r: .94 + mv % 6 * .045 }) } }
      const k = v.pass ? 3 : (3 - v.sl[v.me] + 4) % 4, u = 100 / 15, mine = v.turn === v.me;
      const stat = () => {
        const R = (r, c, w, h, f, x = '') => `<rect x="${c}" y="${r}" width="${w}" height="${h}" fill="${f}" ${x}/>`, G = 'stroke="#c9b9a0" stroke-width=".035"';
        let s = R(0, 0, 15, 15, '#fffaf0');
        const col = i => { const q = v.sl.indexOf(i); return q < 0 ? '#b9b5cc' : PC[q] };
        [0, 1, 2, 3].forEach(i => { const [yr, yc] = [[0, 0], [0, 9], [9, 9], [9, 0]][(i + k) % 4]; const c = col(i); s += R(yr, yc, 6, 6, c) + R(yr, yc, 6, 6, 'url(#lg)') + `<path d="M${yc + .12} ${yr + 5.88}V${yr + .12}H${yc + 5.88}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width=".1"/>` + R(yr + .98, yc + .9, 4.2, 4.2, '#0003', 'rx=".8"') + R(yr + .9, yc + .9, 4.2, 4.2, '#fffaf0', 'rx=".8"') + [0, 1, 2, 3].map(j => `<circle cx="${yc + 2 + (j & 1) * 2}" cy="${yr + 2 + (j >> 1) * 2}" r=".8" fill="${c}"/><circle cx="${yc + 2 + (j & 1) * 2}" cy="${yr + 2.07 + (j >> 1) * 2}" r=".66" fill="#fffaf0" opacity=".78"/>`).join('') });
        TR.forEach((c, i) => { const [r, q] = rotC(c, k), sl = i / 13; s += R(r, q, 1, 1, i % 13 === 0 ? col(sl) : '#fffaf0', G); if (SAFE.includes(i)) s += `<path transform="translate(${q + .5} ${r + .52}) scale(.036)" d="M0-10l2.900 6.300 6.900.8-5.100 4.700 1.400 6.800L0 5.200l-6.100 3.400 1.400-6.800-5.100-4.700 6.900-.8z" fill="${i % 13 ? '#a89a84' : '#fff'}"/>` });
        [0, 1, 2, 3].forEach(i => { for (let j = 0; j < 5; j++) { const [r, q] = rotC(HOMEC[i](j), k); s += R(r, q, 1, 1, col(i), G) } });
        [['6 6', '6 9'], ['6 6', '9 6'], ['9 6', '9 9'], ['6 9', '9 9']].forEach(([a, b], j) => { s += `<path d="M${a}L${b}L7.500 7.500z" fill="${col((j - k + 4) % 4)}" stroke="#fffaf0" stroke-width=".06"/>` });
        return `<svg viewBox="-.35 -.35 15.700 15.700"><defs><linearGradient id="lg" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".3"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient></defs>${s}<path d="M0 15V0h15" fill="none" stroke="#0005" stroke-width=".16"/></svg>`;
      };
      const by = {}, all = [];
      v.t.forEach((T, p) => T.forEach((x, j) => { const [r, c] = rotC2(cellOf(v.sl[p], x, j), k, x < 0), key = x === 56 ? 'h' + p : r + ',' + c; (by[key] = by[key] || []).push(all.length); all.push({ p, j, r, c, x, key }) }));
      const dyn = all.map((o, i) => { const g = by[o.key], n = g.length, gi = g.indexOf(i), off = n > 1 ? (gi - (n - 1) / 2) * Math.min(.36, .8 / n) : 0, can = (mine || v.tv) && o.p === v.turn && v.can.includes(o.j), z = n > 1 ? .9 : 1.08; const px = (o.c + .5 + off + .35) / 15.7 * 100, py = (o.r + .5 + .35) / 15.7 * 100; return `<svg class="tok ${can ? 'can' : ''}" data-id="l${o.p}${o.j}" ${can && mine ? A({ type: 'mv', k: o.j }) : ''} style="--c:${PC[o.p]};width:${z / 15.7 * 100}%;height:${z * 1.3 / 15.7 * 100}%;left:${px - z / 31.4 * 100}%;top:${py - z * .92 / 15.7 * 100}%;z-index:${Math.round(o.r * 10) + gi + (can ? 200 : 0)}"><use href="#tok"/>${v.tv && o.p === v.turn && v.humans[o.p] ? `<text class="tkn" x="50%" y="37%">${o.j + 1}</text>` : ''}</svg>` }).join('');
      const roll = pv && pv.rid !== v.rid || (v.phase === 'rolled');
      const nm = v.turn >= 0 ? esc(v.names[v.turn]) : '';
      boardView(v, ctx, {
        k: 'ludo', cls: 'framed', key: 'l' + k + v.n, static: stat, dyn,
        players: v.t.map((T, p) => ({ turn: v.turn === p, sub: `${T.filter(x => x === 56).length}/${v.goal} ghar${v.cuts[p] ? ` · ${v.cuts[p]} cut` : ''}` })),
        msg: v.over ? '' : v.log || (mine ? (v.phase === 'roll' ? (v.pass ? `${nm}, dice phenko` : 'Aapki baari') : v.phase === 'pick' ? 'Kaunsi goti chalni hai?' : v.phase === 'none' ? 'Koi chaal nahi' : '') : `${nm} ki baari`),
        bar: `<button class="rollb" ${mine && v.phase === 'roll' ? A({ type: 'roll' }) : 'disabled'} style="--c:${PC[Math.max(0, v.turn)]}">${diceHTML(v.die, roll, 40)}<span>${mine && v.phase === 'roll' ? 'Dice phenko' : v.phase === 'roll' ? '…' : v.die}</span></button>`,
        overlay: v.over ? winOverlay(v, ctx, `${esc(v.names[v.win])} jeeta!`, scoreTable(['Player', 'Ghar pahunchi', 'Kaati'], v.names.map((n, p) => [esc(n), v.t[p].filter(x => x === 56).length, v.cuts[p]])), v.win === v.me || v.pass) : ''
      });
    }
  });
  function rotC2([r, c], k, yard) { return rotC([r, c], k) }
  function begin(st, k) { st.mk = k; st.left = st.t[st.turn][k] < 0 ? 1 : st.die; st.phase = 'move' }
  function step(st) {
    const p = st.turn, T = st.t[p]; T[st.mk]++; if (--st.left > 0) return;
    const x = T[st.mk]; let extra = st.die === 6;
    if (x === 56) { extra = true; if (T.filter(y => y === 56).length >= (st.opts.goal || 4)) { st.win = p; st.phase = 'over'; return } }
    if (x <= 50) { const a = (st.sl[p] * 13 + x) % 52; if (!SAFE.includes(a)) st.t.forEach((O, q) => { if (q !== p) O.forEach((y, j) => { if (y >= 0 && y <= 50 && (st.sl[q] * 13 + y) % 52 === a) { O[j] = -1; st.cuts[p]++; extra = true; toastAll(st, `${st.names[p]} ne ${st.names[q]} ki goti kaat di!`) } }) }) }
    if (extra) st.phase = 'roll'; else nextL(st);
  }

  /* ================= SAANP SEEDHI ================= */
  const LAD = { 3: 24, 9: 31, 19: 42, 28: 76, 37: 56, 52: 73, 62: 83, 71: 92 }, SNK = { 26: 6, 39: 17, 48: 15, 55: 33, 66: 45, 79: 41, 88: 53, 95: 64, 98: 77 };
  const GF = [7, 14, 22, 35, 44, 58, 68, 74, 85, 91];
  const goes = (st, x) => x > 100 ? null : LAD[x] ? 'up' : SNK[x] ? 'down' : GF.includes(x) ? 'gift' : '';
  const dieTip = (v, d) => { const x = v.pos[v.turn] + d, g = goes(v, x); return g === null ? 'Zyada hai' : x === 100 ? 'JEET!' : g === 'up' ? `Seedhi! ${LAD[x]} tak` : g === 'down' ? v.sh[v.turn] ? 'Saanp, par kavach hai' : `Saanp! ${SNK[x]} par` : g === 'gift' ? 'Tohfa!' : `Khaana ${x}` };
  function gift(st) {
    const p = st.turn, nm = st.names[p], F = st.pos.map((x, q) => q).filter(q => q !== p), top = F.slice().sort((a, b) => st.pos[b] - st.pos[a])[0], L = ['run', 'shield', 'again']; if (st.pos[top] > 6) L.push('push'); if (st.pos[top] > st.pos[p] + 4) L.push('swap', 'swap');
    const g = L[rnd(L.length)]; let m;
    if (g === 'run') { st.left = Math.min(5, 100 - st.pos[p]); m = `${nm} ko 5 kadam muft!` }
    else if (g === 'shield') { st.sh[p] = 1; m = `${nm} ko kavach mila! Agla saanp kuch nahi karega` }
    else if (g === 'again') { st.again = 1; m = `${nm} ko ek aur baari!` }
    else if (g === 'push') { st.pos[top] = Math.max(1, st.pos[top] - 6); if (LAD[st.pos[top]] || SNK[st.pos[top]]) st.pos[top]++; m = `${nm} ne ${st.names[top]} ko peeche dhakel diya!` }
    else { const x = st.pos[top]; st.pos[top] = st.pos[p]; st.pos[p] = x; m = `Adla-badli! ${nm} aur ${st.names[top]} ki jagah badal gayi` }
    st.gm = m; st.gk = g; toastAll(st, m); st.phase = g === 'run' ? 'move' : 'gifted';
  }
  const xyS = n => { if (n < 1) return [-.1, 9.5]; const r = Math.floor((n - 1) / 10), c = (n - 1) % 10; return [(r % 2 ? 9 - c : c) + .5, 9.5 - r] };
  const pickBtns = v => `<div class="dpk">${v.d.map(d => { const g = goes(v, v.pos[v.turn] + d); return `<button class="${g === 'up' || g === 'gift' ? 'ok' : g === 'down' && !v.sh[v.turn] ? 'no' : ''}" ${g === null ? 'disabled' : A({ type: 'die', x: d })}>${diceHTML(d, false, 46)}<b>${dieTip(v, d)}</b></button>` }).join('')}</div>`;
  registerGame({
    id: 'snakes', name: 'Saanp Seedhi', cat: 'board', tag: 'Seedhi chadho, saanp se bacho', players: { min: 2, max: 6, def: 3 }, botDelay: 450, pass: true,
    opts: [{ k: 'dh', label: 'Mode', ch: [[1, 'Dhamaka (2 dice, tohfe)'], [0, 'Classic']], def: 1 }],
    rules: '<ul><li>Dice phenko aur 100 tak pahuncho.</li><li><b>Dhamaka:</b> do dice aate hain, <b>ek chuno</b>. Dono same aaye toh ek aur baari. <b>Tohfe</b> wale khaane par kuch bhi ho sakta hai: 5 kadam, kavach, ek aur baari, kisi ko dhakka ya adla-badli!</li><li><b>Seedhi</b> ke neeche ruke toh upar, <b>saanp</b> ke muh par ruke toh neeche.</li><li>Classic mein 6 aane par ek aur baari. 100 ke liye bilkul sahi number chahiye.</li></ul>',
    setup(cfg) { return { n: cfg.n, pos: Array(cfg.n).fill(0), turn: rnd(cfg.n), phase: 'roll', die: 1, rid: 0, dh: cfg.opts?.dh ? 1 : 0, d: [1, 2], sh: Array(cfg.n).fill(0) } },
    actors(st) { return st.phase === 'roll' || st.phase === 'pick' ? [st.turn] : [] },
    apply(st, p, a) { if (st.phase === 'pick') { if (a.type !== 'die' || !st.d.includes(a.x) || st.pos[p] + a.x > 100) return 'Doosra dice chuno'; st.die = st.left = a.x; st.phase = 'move'; return true } if (st.phase !== 'roll' || a.type !== 'roll') return 'Ruko'; st.gm = ''; if (st.dh) { st.d = [1 + rnd(6), 1 + rnd(6)]; st.again = st.d[0] === st.d[1] ? 1 : 0; st.gifted = 0 } st.die = 1 + rnd(6); st.rid++; st.phase = 'rolled'; return true },
    auto(st) {
      const end = st => { if (st.pos[st.turn] === 100) { st.phase = 'over'; st.win = st.turn; return } if (st.dh ? !st.again : st.die !== 6) st.turn = (st.turn + 1) % st.n; st.phase = 'roll' };
      if (st.phase === 'rolled') return { delay: 780, run(st) { if (st.dh) { const F = st.d.filter(x => st.pos[st.turn] + x <= 100); if (!F.length) end(st); else if (F[0] === F[F.length - 1]) { st.die = st.left = F[0]; st.phase = 'move' } else st.phase = 'pick'; return } if (st.pos[st.turn] + st.die > 100) { st.phase = 'roll'; if (st.die !== 6) st.turn = (st.turn + 1) % st.n } else { st.left = st.die; st.phase = 'move' } } };
      if (st.phase === 'move') return { delay: 170, run(st) { st.pos[st.turn]++; if (--st.left <= 0) st.phase = 'land' } };
      if (st.phase === 'land') return { delay: 380, run(st) { const x = st.pos[st.turn], y = LAD[x] || SNK[x]; if (y < x && st.sh[st.turn]) { st.sh[st.turn] = 0; toastAll(st, `Kavach ne ${st.names[st.turn]} ko saanp se bacha liya!`); end(st); return } if (st.dh && !y && !st.gifted && GF.includes(x)) { st.gifted = 1; gift(st); return } if (y) { st.pos[st.turn] = y; st.ev = y > x ? 'up' : 'down'; st.phase = 'slid' } else end(st) } };
      if (st.phase === 'gifted') return { delay: 1100, run: end };
      if (st.phase === 'slid') return { delay: 650, run(st) { st.ev = null; end(st) } };
      return null;
    },
    bot(st, p) { if (st.phase === 'roll') return { type: 'roll' }; const v = x => { const y = st.pos[p] + x, g = goes(st, y); return g === null ? -99 : (LAD[y] || (st.sh[p] ? y : SNK[y]) || y) + (g === 'gift' ? 6 : 0) + (y === 100 ? 99 : 0) }; return { type: 'die', x: st.d.slice().sort((a, b) => v(b) - v(a))[0] } },
    view(st) { return { dh: st.dh, d: st.d, sh: st.sh, gm: st.gm, gk: st.gk, toasts: st.toasts, pos: st.pos, turn: st.phase === 'over' ? -1 : st.turn, phase: st.phase, die: st.die, rid: st.rid, ev: st.ev, over: st.phase === 'over', win: st.win } },
    pad(v, mine) {
      const x = v.pos[v.me];
      const pk = mine && v.phase === 'pick';
      return { sub: (x ? `Khaana ${x} · ${100 - x} baaki` : 'Shuruaat') + (v.sh[v.me] ? ' · kavach' : ''), title: pk ? 'Kaunsa dice chaloge?' : '', win: v.over ? v.names[v.win] : '', body: v.gm ? `<p class="pdl">${esc(v.gm)}</p>` : v.ev && v.turn >= 0 ? `<p class="pdl">${v.ev === 'up' ? 'Seedhi mil gayi!' : 'Saanp ne kaat liya!'}</p>` : '', btns: pk ? pickBtns(v) : padDice(v, mine, v.dh ? v.d : [v.die], v.phase === 'rolled') };
    },
    render(v, ctx) {
      const pv = ctx.prev, mine = v.turn === v.me; showToasts(v); if (pv && v.gm && v.gm !== pv.gm) sfx({ run: 'magic', shield: 'shield', again: 'goal', push: 'boing', swap: 'swap' }[v.gk] || 'kismat');
      if (pv && v.sh.some((x, p) => pv.sh[p] && !x)) sfx('shield');
      if (pv) { if (pv.rid !== v.rid) { sfx('dice'); if (!v.dh && v.die === 6) sfx('six', { d: .68 }) } else if (v.ev && !pv.ev) { sfx(v.ev === 'up' ? 'climb' : 'hiss'); if (v.ev === 'down') sfx('fall', { d: .55 }) } else if (pv.pos + '' !== v.pos + '') sfx('step', { r: .94 + (v.pos[v.turn] || 0) % 6 * .045 }) }
      const stat = () => {
        const C = ['#fff3d6', '#ffd99a', '#d9f2e3', '#cfe4ff', '#ffd9de']; let s = '';
        for (let n = 1; n <= 100; n++) { const [x, y] = xyS(n); s += `<rect x="${x - .5}" y="${y - .5}" width="1" height="1" fill="${n === 100 ? '#ffc83d' : C[(n * 3 + Math.floor((n - 1) / 10)) % 5]}"/><path d="M${x - .47} ${y + .47}V${y - .47}H${x + .47}" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width=".05"/><path d="M${x + .48} ${y - .48}V${y + .48}H${x - .48}" fill="none" stroke="#000" stroke-opacity=".13" stroke-width=".04"/><text x="${x - .43}" y="${y - .2}" font-size=".25" font-weight="700" fill="#4a3f6b">${n}</text>` }
        if (v.dh) GF.forEach(n => { const [x, y] = xyS(n); s += `<g transform="translate(${x - .3} ${y - .24}) scale(.0128)"><rect x="6" y="20" width="36" height="23" rx="4" fill="#e0559a"/><rect x="3" y="13" width="42" height="10" rx="3.500" fill="#f07ab4"/><rect x="20" y="13" width="8" height="30" fill="#ffd34d"/><path d="M24 13c-9 0-12-10-5-10 4 0 5 6 5 10zm0 0c9 0 12-10 5-10-4 0-5 6-5 10z" fill="#ffd34d" stroke="#c98200" stroke-width="1.500"/></g>` });
        for (const a in LAD) { const [x1, y1] = xyS(+a), [x2, y2] = xyS(LAD[a]), L = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / L * .19, ny = (x2 - x1) / L * .19, k = Math.round(L / .42); s += `<g stroke-linecap="round"><path d="M${x1 + nx} ${y1 + ny}L${x2 + nx} ${y2 + ny}M${x1 - nx} ${y1 - ny}L${x2 - nx} ${y2 - ny}" stroke="#6b3a14" stroke-width=".13"/>${Array.from({ length: k }, (_, i) => { const t = (i + .5) / k, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t; return `<path d="M${x + nx} ${y + ny}L${x - nx} ${y - ny}" stroke="#c98a45" stroke-width=".09"/>` }).join('')}</g>` }
        const SC = [['#2f9e5b', '#c9f29a'], ['#c0304a', '#ffc3a0'], ['#6b3fb8', '#e0c8ff'], ['#d9731a', '#ffe08a'], ['#1f7fa8', '#b8f0ff']]; let i = 0;
        for (const a in SNK) {
          const [x1, y1] = xyS(+a), [x2, y2] = xyS(SNK[a]), L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L, w = Math.max(1, Math.round(L / 2.2)), am = .3, [c1, c2] = SC[i++ % 5]; const N = 40, P = [];
          for (let j = 0; j <= N; j++) { const t = j / N, o = Math.sin(t * Math.PI * 2 * w) * am * Math.min(1, t * 5) * (1 - t * .4); P.push([x1 + ux * L * t - uy * o, y1 + uy * L * t + ux * o]) }
          const lft = [], rgt = []; P.forEach(([x, y], j) => { const [ax, ay] = P[Math.max(0, j - 1)], [bx, by] = P[Math.min(N, j + 1)], q = Math.hypot(bx - ax, by - ay), h = .17 * (1 - Math.pow(j / N, 2.2) * .85); lft.push([x - (by - ay) / q * h, y + (bx - ax) / q * h]); rgt.unshift([x + (by - ay) / q * h, y - (bx - ax) / q * h]) });
          const D = a => a.map(([x, y]) => x.toFixed(3) + ' ' + y.toFixed(3)).join('L'), an = Math.atan2(P[0][1] - P[2][1], P[0][0] - P[2][0]) * 180 / Math.PI;
          s += `<path d="M${D(lft)}L${D(rgt)}z" fill="${c1}" stroke="#0006" stroke-width=".04" style="filter:drop-shadow(0 .07px .05px #0007)"/><path d="M${D(lft.map(([x, y], j) => [x + (P[j][0] - x) * .42, y + (P[j][1] - y) * .42]).slice(1, N - 6))}" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width=".05" stroke-linecap="round"/><path d="M${D(P.slice(1, N - 4))}" fill="none" stroke="${c2}" stroke-width=".1" stroke-dasharray=".02 .27" stroke-linecap="round"/><g transform="translate(${x1} ${y1}) rotate(${an})"><path d="M.24 0h.2m-.02 0l.1-.07m-.1.070l.1.070" stroke="#d3173b" stroke-width=".04" fill="none"/><ellipse rx=".29" ry=".22" fill="${c1}" stroke="#0004" stroke-width=".03"/><circle cx=".08" cy="-.1" r=".07" fill="#fff"/><circle cx=".08" cy=".1" r=".07" fill="#fff"/><circle cx=".1" cy="-.1" r=".035"/><circle cx=".1" cy=".1" r=".035"/></g>`;
        }
        return `<svg viewBox="-.22 -.22 10.440 10.440">${s}<path d="M0 10V0h10" fill="none" stroke="#0005" stroke-width=".1"/></svg>`;
      };
      const W = 10.44, dyn = v.pos.map((n, p) => { const g = v.pos.map((x, q) => x === n ? q : -1).filter(q => q >= 0), i = g.indexOf(p), k = g.length; let [x, y] = xyS(n); if (n < 1) { x = .3 + p * .42; y = 9.72 } else if (k > 1) { x += (i - (k - 1) / 2) * .26 } const z = n < 1 ? .55 : .72; return `<svg class="tok" data-id="s${p}" style="--c:${PC[p]};width:${z / W * 100}%;height:${z * 1.3 / W * 100}%;left:${(x + .22 - z / 2) / W * 100}%;top:${(y + .3 - z) / W * 100}%;z-index:${p === v.turn ? 9 : p}"><use href="#tok"/></svg>` }).join('');
      const nm = v.turn >= 0 ? esc(v.names[v.turn]) : '';
      boardView(v, ctx, {
        k: 'snakes', cls: 'framed', key: 's' + v.dh, static: stat, dyn, players: v.pos.map((x, p) => ({ turn: v.turn === p, sub: (x ? 'Khaana ' + x : 'Shuruaat') + (v.sh[p] ? '<i class="bf g">Kavach</i>' : '') })),
        msg: v.over ? '' : v.phase === 'pick' ? (mine ? 'Kaunsa dice chaloge?' : nm + ' dice chun raha hai') : v.ev === 'up' ? 'Seedhi mil gayi!' : v.ev === 'down' ? 'Saanp ne kaat liya!' : mine ? (v.phase === 'roll' ? (v.pass ? nm + ', dice phenko' : 'Aapki baari') : '') : nm + ' ki baari',
        bar: v.phase === 'pick' && mine ? pickBtns(v) : `<button class="rollb" ${mine && v.phase === 'roll' ? A({ type: 'roll' }) : 'disabled'} style="--c:${PC[Math.max(0, v.turn)]}">${(v.dh ? v.d : [v.die]).map(d => diceHTML(d, v.phase === 'rolled', 40)).join('')}<span>${mine && v.phase === 'roll' ? 'Dice phenko' : v.phase === 'roll' ? '…' : v.dh ? '' : v.die}</span></button>`,
        overlay: v.over ? winOverlay(v, ctx, `${esc(v.names[v.win])} jeeta!`, scoreTable(['Player', 'Khaana'], v.names.map((n, p) => [esc(n), v.pos[p]])), v.win === v.me || v.pass) : ''
      });
    }
  });
})();
