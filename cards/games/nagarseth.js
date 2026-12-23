/* Nagar Seth — original Indian property-trading board game */
(function () {
  const C = (n, g, p) => ({ k: 'c', n, g, p, h: Math.round(p * .5 / 100) * 100, r: [1, 3.5, 8, 14, 20].map(m => Math.round(p * .1 * m / 10) * 10) });
  const K = { k: 'q', n: 'Kismat' }, T = n => ({ k: 't', n, p: 2000, r: [250, 750, 1500] });
  const B = [{ k: 's', n: 'Shuruaat' }, C('Ajmer', 0, 600), K, C('Bikaner', 0, 700), { k: 'x', n: 'Income Tax', a: 1000 }, T('Railway'), C('Bhopal', 1, 1000), { k: 'j', n: 'Hawalat' },
  C('Indore', 1, 1100), C('Nagpur', 1, 1200), C('Lucknow', 2, 1400), K, C('Kanpur', 2, 1400), C('Varanasi', 2, 1600), { k: 'f', n: 'Mela' },
  C('Surat', 3, 1800), C('Udaipur', 3, 1900), T('Airport'), C('Jaipur', 3, 2000), C('Kochi', 4, 2200), C('Chennai', 4, 2400), { k: 'g', n: 'Police' },
  C('Hyderabad', 4, 2600), K, T('Bandargah'), C('Delhi', 5, 3500), { k: 'x', n: 'Luxury Tax', a: 1500 }, C('Mumbai', 5, 4000)];
  const GC = ['#9a5b33', '#38a9dc', '#e0559a', '#f08a24', '#2fa866', '#5b4bd1'];
  const GRP = g => B.map((x, i) => x.g === g ? i : -1).filter(i => i >= 0);
  const rs = x => '₹' + Math.round(x).toLocaleString('en-IN');
  const CARDS = [
    ['Shaadi mein shagun mila', s => 1000], ['Diwali bonus aaya', s => 1500], ['Purani FD mature hui', s => 2000], ['Cricket pool jeete', s => 800],
    ['Traffic challan kata', s => -500], ['Ghar ki putai karwayi', s => -900], ['Doctor ki fees', s => -700], ['Bijli ka bill', s => -600],
    ['Janamdin! Har player se ₹300 lo', (st, p) => { alive(st).forEach(q => { if (q !== p) { const x = Math.min(300, st.cash[q]); st.cash[q] -= x; st.cash[p] += x } }); return 0 }],
    ['Har makaan ki marammat ₹300', (st, p) => -300 * st.lv.reduce((a, l, i) => a + (st.own[i] === p ? l : 0), 0)],
    ['Seedha Shuruaat par jao', 'go0'], ['Mumbai ghoomne jao', 'go27'], ['3 khaane peeche jao', 'back'], ['Seedha Hawalat jao', 'jail']
  ];
  const alive = st => st.out.map((o, i) => o ? -1 : i).filter(i => i >= 0);
  const full = (st, p, g) => GRP(g).every(i => st.own[i] === p);
  function rent(st, i) { const x = Math.max(1, 1 + ((st.round || 0) - 25) * .15); return Math.round(rent0(st, i) * x / 10) * 10 }
  function rent0(st, i) { const s = B[i], o = st.own[i]; if (s.k === 't') return s.r[B.filter((x, j) => x.k === 't' && st.own[j] === o).length - 1]; const l = st.lv[i]; return s.r[l] * (l === 0 && full(st, o, s.g) ? 2 : 1) }
  const worth = (st, p) => st.cash[p] + B.reduce((a, s, i) => a + (st.own[i] === p ? s.p + st.lv[i] * (s.h || 0) : 0), 0);
  const canBuild = (st, p, i) => { const s = B[i]; return s.k === 'c' && st.own[i] === p && st.lv[i] < 4 && st.cash[p] >= s.h && (full(st, p, s.g) || (st.pos[p] === i && st.phase === 'build')) };
  function sellOne(st, i) { const p = st.own[i], s = B[i]; if (st.lv[i] > 0) { st.lv[i]--; st.cash[p] += s.h / 2 } else { st.own[i] = -1; st.cash[p] += s.p / 2 } }
  function pay(st, p, amt, to) {
    while (st.cash[p] < amt) { const mine = B.map((s, i) => st.own[i] === p ? i : -1).filter(i => i >= 0).sort((a, b) => (st.lv[b] > 0) - (st.lv[a] > 0) || B[a].p - B[b].p); if (!mine.length) break; const i = mine[0], h = st.lv[i]; sellOne(st, i); toastAll(st, `${st.names[p]} ne ${B[i].n} ${h ? 'ka makaan' : ''} becha`) }
    const x = Math.min(amt, st.cash[p]); st.cash[p] -= x; if (to != null) st.cash[to] += x;
    if (x < amt) { st.out[p] = true; st.cash[p] = 0; B.forEach((_, i) => { if (st.own[i] === p) { st.own[i] = -1; st.lv[i] = 0 } }); toastAll(st, `${st.names[p]} diwaliya ho gaya!`) }
  }
  function finish(st) { const A = alive(st); st.win = A.sort((a, b) => worth(st, b) - worth(st, a))[0]; st.phase = 'over' }
  function endTurn(st) {
    if (alive(st).length < 2) return finish(st);
    const p = st.turn; if (st.dbl && !st.out[p] && !st.jail[p]) { st.phase = 'roll'; return }
    st.dc = 0; let t = p; do { t = (t + 1) % st.n; if (t === st.lead) st.round++ } while (st.out[t]);
    if (st.opts.rounds && st.round > st.opts.rounds) return finish(st);
    st.turn = t; st.phase = 'roll'; st.card = null;
  }
  function toJail(st) { const p = st.turn; st.pos[p] = 7; st.jail[p] = 1; st.dbl = false; st.log = `${st.names[p]} hawalat mein` }
  function land(st) {
    const p = st.turn, i = st.pos[p], s = B[i], nm = st.names[p]; st.phase = 'pause';
    if (s.k === 'c' || s.k === 't') {
      if (st.own[i] < 0) { if (st.cash[p] >= s.p) st.phase = 'buy'; else st.log = `${nm} ke paas ${s.n} ke paise nahi`; return }
      if (st.own[i] === p) { if (s.k === 'c' && st.lv[i] < 4 && st.cash[p] >= s.h) st.phase = 'build'; else st.log = `${nm} apne ${s.n} mein`; return }
      const r = rent(st, i), o = st.own[i]; st.log = `${nm} ne ${st.names[o]} ko ${rs(r)} kiraya diya`; st.fx = { p, a: -r, o }; pay(st, p, r, o); return;
    }
    if (s.k === 'x') { st.log = `${nm} ne ${rs(s.a)} ${s.n} bhara`; st.fx = { p, a: -s.a }; pay(st, p, s.a); return }
    if (s.k === 'g') { toJail(st); return }
    if (s.k === 'q') { if (!st.deck.length) st.deck = shuffle(CARDS.map((_, j) => j)); st.card = st.deck.pop(); st.phase = 'card'; st.log = ''; return }
    st.log = s.k === 'f' ? `${nm} mele mein ghoom raha hai` : s.k === 'j' ? `${nm} hawalat dekhne aaya` : '';
  }
  function useCard(st) {
    const p = st.turn, f = CARDS[st.card][1]; st.card = null; st.phase = 'pause';
    if (f === 'jail') return toJail(st);
    if (f === 'back') { st.left = 3; st.dir = -1; st.phase = 'move'; return }
    if (typeof f === 'string') { st.left = (+f.slice(2) - st.pos[p] + 28) % 28; st.dir = 1; st.phase = 'move'; return }
    const d = f(st, p); if (d < 0) { pay(st, p, -d); st.log = `${st.names[p]} ne ${rs(-d)} diye` } else if (d) { st.cash[p] += d; st.log = `${st.names[p]} ko ${rs(d)} mile` } if (d) st.fx = { p, a: d };
  }
  /* geometry: 8x8 ring, larger corners, clockwise from bottom-left */
  const Q = 1.3, W = 6 + 2 * Q;
  const box = i => { const s = Math.floor(i / 7), k = i % 7, a = k ? Q + k - 1 : 0, w = k ? 1 : Q; return s === 0 ? [0, W - a - w, Q, w] : s === 1 ? [a, 0, w, Q] : s === 2 ? [W - Q, a, Q, w] : [W - a - w, W - Q, w, Q] };
  const pc = x => (x / W * 100).toFixed(3) + '%';
  const deed = (v, i) => { const s = B[i]; return `<div class="deed"><div class="dh" style="background:${s.k === 'c' ? GC[s.g] : '#3b3e6b'}">${s.k === 'c' ? `<svg viewBox="0 0 24 24">${LM[s.n]}</svg>` : ''}${s.n}</div><table>${s.k === 'c' ? ['Khaali zameen', '1 makaan', '2 makaan', '3 makaan', 'Hotel'].map((t, l) => `<tr class="${v && v.own[i] >= 0 && v.lv[i] === l ? 'on' : ''}"><td>${t}</td><td>${rs(s.r[l])}</td></tr>`).join('') : ['1 ho toh', '2 hon toh', 'Teeno hon toh'].map((t, l) => `<tr><td>${t}</td><td>${rs(s.r[l])}</td></tr>`).join('')}</table></div>` };
  registerGame({
    id: 'nagarseth', name: 'Nagar Seth', cat: 'board', tag: 'Shehar khareedo, makaan banao, kiraya kamao', players: { min: 2, max: 6, def: 4 }, botDelay: 750, pass: true,
    opts: [{ k: 'rounds', label: 'Game kitna lamba', ch: [[12, '12 rounds'], [25, '25 rounds'], [0, 'Aakhri tak']], def: 25 }],
    rules: '<ul><li>Sab ₹15,000 se shuru karte hain. Do dice phenko aur board par ghoomo.</li><li>Khaali shehar par ruko toh <b>khareed</b> sakte ho. Dusre ke shehar par ruke toh <b>kiraya</b> do.</li><li>Apne shehar par dobara ruko toh ek <b>makaan</b> bana sakte ho. Ek rang ke saare shehar tumhare hon toh kiraya double, aur apni baari par kahin bhi makaan.</li><li>Shuruaat paar karne par ₹2,000. Same dice aaye toh ek aur baari, teen baar aaye toh <b>Hawalat</b>.</li><li>Hawalat se ₹500 dekar ya same dice laakar niklo.</li><li>Paise kam pade toh property aadhe daam mein apne aap bikti hai. Kisi bhi khaane par tap karke uska kiraya dekho, aur apni baari par makaan banao ya becho.</li><li>25 rounds ke baad har round kiraya 15% badhta hai. Rounds khatam hone par sabse zyada daulat wala, ya aakhri bacha player jeeta.</li></ul>',
    setup(cfg) { const n = cfg.n, lead = rnd(n); return { opts: cfg.opts, n, lead, pos: Array(n).fill(0), cash: Array(n).fill(15000), own: Array(28).fill(-1), lv: Array(28).fill(0), jail: Array(n).fill(0), out: Array(n).fill(false), turn: lead, round: 1, phase: 'roll', d: [3, 4], rid: 0, dbl: false, dc: 0, deck: [], card: null, log: '', dir: 1 } },
    actors(st) { return ['roll', 'buy', 'build'].includes(st.phase) ? [st.turn] : [] },
    apply(st, p, a) {
      if (a.type === 'up' && (st.phase === 'roll' || st.phase === 'build')) { if (!canBuild(st, p, a.i)) return 'Abhi yahan makaan nahi ban sakta'; st.cash[p] -= B[a.i].h; st.lv[a.i]++; st.log = `${st.names[p]} ne ${B[a.i].n} mein ${st.lv[a.i] === 4 ? 'hotel' : 'makaan'} banaya`; if (st.phase === 'build') st.phase = 'pause'; return true }
      if (a.type === 'sell' && st.phase === 'roll') { if (st.own[a.i] !== p) return 'Ye aapka nahi'; sellOne(st, a.i); return true }
      if (st.phase === 'roll' && a.type === 'bail' && st.jail[p]) { if (st.cash[p] < 500) return 'Paise kam hain'; st.cash[p] -= 500; st.jail[p] = 0; st.log = `${st.names[p]} ne zamanat di`; return true }
      if (st.phase === 'roll' && a.type === 'roll') { st.d = [1 + rnd(6), 1 + rnd(6)]; st.rid++; st.phase = 'rolled'; st.log = ''; st.fx = null; return true }
      if (st.phase === 'buy' && a.type === 'buy') { const i = st.pos[p]; st.cash[p] -= B[i].p; st.own[i] = p; st.log = `${st.names[p]} ne ${B[i].n} khareeda`; st.phase = 'pause'; if (B[i].k === 'c' && full(st, p, B[i].g)) toastAll(st, `${st.names[p]} ke paas poora set! Kiraya double`); return true }
      if ((st.phase === 'buy' || st.phase === 'build') && a.type === 'skip') { st.phase = 'pause'; st.log = ''; return true }
      return 'Abhi ye nahi ho sakta';
    },
    auto(st) {
      if (st.phase === 'rolled') return {
        delay: 760, run(st) {
          const p = st.turn; st.dbl = st.d[0] === st.d[1];
          if (st.jail[p]) { if (st.dbl) { st.jail[p] = 0; st.dbl = false } else if (++st.jail[p] > 3) { st.jail[p] = 0; pay(st, p, 500); if (st.out[p]) { st.phase = 'pause'; return } } else { st.log = `${st.names[p]} hawalat mein hi raha`; st.phase = 'pause'; return } }
          else if (st.dbl && ++st.dc === 3) { toJail(st); st.phase = 'pause'; return }
          st.left = st.d[0] + st.d[1]; st.dir = 1; st.phase = 'move';
        }
      };
      if (st.phase === 'move') return { delay: 165, run(st) { const p = st.turn; if (st.left > 0) { st.pos[p] = (st.pos[p] + st.dir + 28) % 28; if (st.pos[p] === 0 && st.dir > 0) { st.cash[p] += 2000; toastAll(st, `${st.names[p]} ko Shuruaat par ₹2,000 mile`) } st.left-- } if (st.left <= 0) land(st) } };
      if (st.phase === 'card') return { delay: 2300, run: useCard };
      if (st.phase === 'pause') return { delay: 700, run: endTurn };
      return null;
    },
    bot(st, p) {
      const c = st.cash[p];
      if (st.phase === 'buy') { const i = st.pos[p], s = B[i], need = s.k === 'c' && GRP(s.g).filter(j => st.own[j] === p).length; return { type: c - s.p >= (need ? 300 : 1200) ? 'buy' : 'skip' } }
      if (st.phase === 'build') return c - B[st.pos[p]].h > 1500 ? { type: 'up', i: st.pos[p] } : { type: 'skip' };
      const u = B.map((_, i) => i).filter(i => canBuild(st, p, i) && c - B[i].h > 2800).sort((a, b) => st.lv[a] - st.lv[b] || B[b].p - B[a].p)[0]; if (u != null) return { type: 'up', i: u };
      if (st.jail[p] && c > 2500 && st.round < 12) return { type: 'bail' };
      return { type: 'roll' };
    },
    view(st) { return { pos: st.pos, cash: st.cash, own: st.own, lv: st.lv, jail: st.jail, out: st.out, turn: st.phase === 'over' ? -1 : st.turn, round: st.round, rounds: st.opts.rounds, phase: st.phase, d: st.d, rid: st.rid, card: st.card, log: st.log, fx: st.fx, dbl: st.dbl, over: st.phase === 'over', win: st.win, worth: st.cash.map((_, p) => st.out[p] ? 0 : worth(st, p)), toasts: st.toasts } },
    render(v, ctx) {
      const pv = ctx.prev, mine = v.turn === v.me; showToasts(v);
      if (pv) { if (pv.rid !== v.rid) sfx('dice'); else if (pv.pos + '' !== v.pos + '') sfx('step', { r: 1 + (v.pos[v.turn] || 0) % 7 * .035 });
        const nf = v.fx && JSON.stringify(v.fx) !== JSON.stringify(pv.fx), D = { d: .1 };
        if (v.out + '' !== pv.out + '') sfx('lose'); else if (v.jail.some((j, p) => j && !pv.jail[p])) sfx('jail', D); else if (v.lv.some((l, i) => l > pv.lv[i])) sfx('build'); else if (v.own.some((o, i) => o >= 0 && o !== pv.own[i])) sfx('cash'); else if (nf) sfx(v.fx.a < 0 ? 'pay' : 'cash', D); else if (v.phase === 'card' && pv.phase !== 'card') sfx('kismat', D); else if (v.pos.some((x, p) => x === 0 && pv.pos[p] === 27)) sfx('cash', D);
        if (v.fx && v.fx.a < 0 && !(pv.fx && pv.rid === v.rid)) setTimeout(() => { const el = $$('.pl', ctx.el), at = p => v.pass ? el[p] : p === v.me ? el[el.length - 1] : el[(p - v.me + v.n) % v.n - 1]; flyCoins($('.pav', at(v.fx.p)), v.fx.o != null ? $('.pav', at(v.fx.o)) : $('.nctr', ctx.el), 5) }, 60) }
      const ICO = { s: '<path d="M4 12h13M11 5l7 7-7 7" fill="none" stroke="#1f9d61" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>', j: '<path d="M4 3h16v18H4z" fill="#d8d6ee"/><path d="M8 3v18M12 3v18M16 3v18" stroke="#4b4f82" stroke-width="2"/>', f: '<circle cx="12" cy="11" r="8" fill="none" stroke="#e0559a" stroke-width="2"/><path d="M12 3v16M4 11h16M6.500 5.500l11 11M17.500 5.500l-11 11" stroke="#f0a020" stroke-width="1.300"/><path d="M12 11l-5 11h10z" fill="none" stroke="#5b4bd1" stroke-width="2"/>', g: '<path d="M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5z" fill="#2f7de1"/><path d="M12 7l1.500 3.200 3.500.4-2.600 2.400.7 3.500-3.100-1.700-3.100 1.700.7-3.500L7 10.600l3.500-.4z" fill="#ffd34d"/>', q: '<path d="M8.500 9a3.600 3.600 0 1 1 5.500 3c-1.300.9-2 1.500-2 3.200" fill="none" stroke="#f0901a" stroke-width="3" stroke-linecap="round"/><circle cx="12" cy="19.500" r="1.900" fill="#f0901a"/>', x: '<path d="M5 3h14v18l-2.500-2-2.200 2-2.300-2-2.300 2-2.200-2L5 21z" fill="#ffe3e6" stroke="#d3173b" stroke-width="1.500"/><path d="M8.500 8h7M8.500 12h7" stroke="#d3173b" stroke-width="1.700"/>', Railway: '<rect x="5" y="3" width="14" height="14" rx="4" fill="#d3483a"/><path d="M8 6.500h8v4H8z" fill="#dff1ff"/><circle cx="8.700" cy="14" r="1.300" fill="#ffd34d"/><circle cx="15.300" cy="14" r="1.300" fill="#ffd34d"/><path d="M7 21l2-3.500h6l2 3.500" fill="none" stroke="#3b3e6b" stroke-width="2"/>', Airport: '<path d="M21 13.500L13.500 10V4.500a1.500 1.500 0 0 0-3 0V10L3 13.500V16l7.500-2v4l-2 1.700V21l3.500-1 3.500 1v-1.300l-2-1.700v-4l7.500 2z" fill="#2f7de1"/>', Bandargah: '<path d="M2 14h20l-3 6H5z" fill="#1f6f8b"/><path d="M6 14V8h5v6zM12 14V5h5v9z" fill="#f08a24"/><path d="M2 22c2-1.500 4-1.500 6 0 2-1.500 4-1.500 6 0 2-1.500 4-1.500 6 0" fill="none" stroke="#38a9dc" stroke-width="1.600"/>' };
      const stat = () => `<div class="nsb">${B.map((s, i) => { const [x, y, w, h] = box(i), sd = Math.floor(i / 7), cn = i % 7 === 0; return `<div class="nc ${cn ? 'cn' : 'sd' + sd}" style="left:${pc(x)};top:${pc(y)};width:${pc(w)};height:${pc(h)};--g:${s.k === 'c' ? GC[s.g] : 'transparent'}">${s.k === 'c' ? `<i class="gs"></i><svg viewBox="0 0 24 24">${LM[s.n]}</svg>` : `<svg viewBox="0 0 24 24">${ICO[s.n] || ICO[s.k]}</svg>`}<b>${s.n}</b>${s.p ? `<small>${s.p / 1000}k</small>` : s.a ? `<small>-${s.a / 1000}k</small>` : ''}</div>` }).join('')}</div>`;
      const cells = B.map((s, i) => { const [x, y, w, h] = box(i), o = v.own[i], l = v.lv[i]; return `<div class="nt sd${Math.floor(i / 7)} ${o >= 0 ? 'own' : ''}" ${A({ local: 'cell', i })} style="left:${pc(x)};top:${pc(y)};width:${pc(w)};height:${pc(h)};${o >= 0 ? `--o:${PC[o]}` : ''}">${o >= 0 ? '<i class="ow"></i>' : ''}${l ? `<span class="hs">${l === 4 ? useSVG('ht') : useSVG('hs').repeat(l)}</span>` : ''}</div>` }).join('');
      const toks = v.pos.map((i, p) => { if (v.out[p]) return ''; const g = v.pos.map((x, q) => x === i && !v.out[q] ? q : -1).filter(q => q >= 0), k = g.indexOf(p), n = g.length, [x, y, w, h] = box(i), z = n > 2 ? .44 : .54; const cx = x + w / 2 + (n > 1 ? ((k % 3) - (Math.min(n, 3) - 1) / 2) * .3 : 0), cy = y + h / 2 + (n > 3 ? (k > 2 ? .26 : -.18) : 0); return `<svg class="tok" data-id="n${p}" style="--c:${PC[p]};width:${pc(z)};height:${pc(z * 1.3)};left:${pc(cx - z / 2)};top:${pc(cy - z * .72)};z-index:${p === v.turn ? 30 : 20 + p};pointer-events:none"><use href="#tok"/></svg>` }).join('');
      const nm = v.turn >= 0 ? esc(v.names[v.turn]) : '', i = v.turn >= 0 ? v.pos[v.turn] : 0;
      const dice = `<div class="nd">${diceHTML(v.d[0], v.phase === 'rolled', 38)}${diceHTML(v.d[1], v.phase === 'rolled', 38)}</div>`;
      const ctr = v.phase === 'buy' || v.phase === 'build' ? deed(v, i) : v.phase === 'card' && v.card != null ? `<div class="kc"><svg viewBox="0 0 24 24">${ICO.q}</svg><b>Kismat</b><p>${CARDS[v.card][0]}</p></div>` : `<div class="nl">Nagar Seth</div>${dice}<div class="nlog">${esc(v.log || '')}</div>`;
      boardView(v, ctx, {
        k: 'ns', key: 'n', cls: 'nsw', static: stat, dyn: [cells, toks, `<div class="nctr">${ctr}</div>`],
        players: v.cash.map((c, p) => ({ turn: v.turn === p, out: v.out[p], sub: v.out[p] ? 'Diwaliya' : rs(c) + (v.jail[p] ? ' · jail' : '') })),
        msg: v.over ? '' : v.phase === 'buy' ? (mine ? `${B[i].n} khareedna hai?` : `${nm} ki baari`) : v.phase === 'build' ? (mine ? `${B[i].n} mein ${v.lv[i] === 3 ? 'hotel' : 'makaan'} banayein?` : `${nm} ki baari`) : `Round ${v.round}${v.rounds ? '/' + v.rounds : ''} · ${mine ? (v.pass ? nm + ' ki baari' : 'Aapki baari') : nm + ' ki baari'}`,
        bar: !mine ? '' : v.phase === 'buy' ? `<button class="btn" ${A({ type: 'skip' })}>Rehne do</button><button class="btn gold" ${A({ type: 'buy' })}>Khareedo ${rs(B[i].p)}</button>` : v.phase === 'build' ? `<button class="btn" ${A({ type: 'skip' })}>Rehne do</button><button class="btn gold" ${A({ type: 'up', i })}>Banao ${rs(B[i].h)}</button>` : v.phase === 'roll' ? `${v.jail[v.me] ? `<button class="btn" ${A({ type: 'bail' })}>Zamanat ₹500</button>` : ''}<button class="btn pri" ${A({ type: 'roll' })}>Dice phenko</button>` : '',
        overlay: v.over ? winOverlay(v, ctx, `${esc(v.names[v.win])} bana Nagar Seth!`, scoreTable(['Player', 'Cash', 'Kul daulat'], v.names.map((n, p) => [p, n]).sort((a, b) => v.worth[b[0]] - v.worth[a[0]]).map(([p, n]) => [esc(n), rs(v.cash[p]), v.out[p] ? 'Diwaliya' : `<b>${rs(v.worth[p])}</b>`])), v.win === v.me || v.pass) : ''
      });
    },
    pad(v, mine) {
      const i = v.turn >= 0 ? v.pos[v.turn] : 0, my = v.own.map((o, j) => o === v.me ? j : -1).filter(j => j >= 0), D = v.d, buy = mine && (v.phase === 'buy' || v.phase === 'build');
      const card = v.phase === 'card' && v.card != null && mine ? `<div class="kc"><b>Kismat</b><p>${CARDS[v.card][0]}</p></div>` : '';
      return {
        sub: v.out[v.me] ? 'Diwaliya' : rs(v.cash[v.me]) + (v.jail[v.me] ? ' · hawalat mein' : ''), win: v.over ? v.names[v.win] : '',
        title: buy ? v.phase === 'buy' ? `${B[i].n} khareedna hai?` : `${B[i].n} mein ${v.lv[i] === 3 ? 'hotel' : 'makaan'} banayein?` : '',
        body: buy ? deed(v, i) : `${card || (v.log ? `<p class="pdl">${esc(v.log)}</p>` : '')}${my.length ? `<div class="pdp"><small>Aapke shehar${mine && v.phase === 'roll' ? ' (tap karke makaan banao ya becho)' : ''}</small><div>${my.map(j => `<button ${A({ local: 'cell', i: j })} style="--g:${B[j].k === 'c' ? GC[B[j].g] : '#3b3e6b'}">${B[j].n}${v.lv[j] ? ` <em>${v.lv[j] === 4 ? 'Hotel' : v.lv[j] + ' ghar'}</em>` : ''}</button>`).join('')}</div></div>` : ''}`,
        btns: buy ? `<button class="btn" ${A({ type: 'skip' })}>Rehne do</button><button class="btn gold" ${v.phase === 'buy' ? A({ type: 'buy' }) + `>Khareedo ${rs(B[i].p)}` : A({ type: 'up', i }) + `>Banao ${rs(B[i].h)}`}</button>`
          : `${mine && v.phase === 'roll' && v.jail[v.me] ? `<button class="btn block" ${A({ type: 'bail' })}>Zamanat ₹500</button>` : ''}${padDice(v, mine, D, v.phase === 'rolled')}`
      };
    },
    async local(a, v) {
      const i = a.i, s = B[i]; if (s.k !== 'c' && s.k !== 't') { const D = { s: 'Yahan se guzarne par ₹2,000 milte hain.', j: 'Sirf ghoomne aaye ho toh kuch nahi hota.', f: 'Aaram karo, kuch nahi dena.', g: 'Yahan ruke toh seedha Hawalat.', q: 'Kismat ka card khulta hai, achha ya bura.', x: `${rs(s.a || 0)} bharna padta hai.` }; modal({ title: s.n, html: D[s.k] }); return }
      const o = v.own[i], my = o === v.me && v.turn === v.me && v.phase === 'roll', b = [{ label: 'Band karo' }], acts = [null];
      if (my) { b.push({ label: `Becho ${rs((v.lv[i] ? s.h : s.p) / 2)}`, cls: 'red' }); acts.push({ type: 'sell', i }); if (s.k === 'c' && v.lv[i] < 4 && GRP(s.g).every(j => v.own[j] === v.me)) { b.push({ label: `Banao ${rs(s.h)}`, cls: 'gold' }); acts.push({ type: 'up', i }) } }
      const r = await modal({ title: s.n, html: `${deed(v, i)}<p>Daam ${rs(s.p)}${s.h ? ` · Makaan ${rs(s.h)}` : ''}<br>Maalik: <b>${o < 0 ? 'Koi nahi' : esc(v.names[o])}</b></p>`, buttons: b }); if (r > 0) act(acts[r]);
    }
  });
})();
