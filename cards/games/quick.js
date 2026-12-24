/* Quick games: Tic-Tac-Toe, Dots & Boxes, Bingo, Word Guess */
(function () {
  /* ================= TIC-TAC-TOE ================= */
  const LN = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const w3 = b => LN.find(l => b[l[0]] >= 0 && b[l[0]] === b[l[1]] && b[l[0]] === b[l[2]]);
  const place = (s, p, i, inf) => { const b = s.b.slice(), m = s.m.map(x => x.slice()); b[i] = p; m[p].push(i); if (inf && m[p].length > 3) b[m[p].shift()] = -1; return { b, m } };
  function mm(s, p, me, inf, d) { const w = w3(s.b); if (w) return s.b[w[0]] === me ? 20 - d : d - 20; const F = s.b.map((x, i) => x < 0 ? i : -1).filter(i => i >= 0); if (!F.length || d >= (inf ? 6 : 9)) return 0; let r = p === me ? -99 : 99; for (const i of F) { const v = mm(place(s, p, i, inf), 1 - p, me, inf, d + 1); r = p === me ? Math.max(r, v) : Math.min(r, v) } return r }
  registerGame({
    id: 'ttt', name: 'Tic-Tac-Toe', cat: 'quick', tag: 'Teen ek line mein', players: { min: 2, max: 2, def: 2 }, botDelay: 550, pass: true,
    opts: [{ k: 'inf', label: 'Mode', ch: [[0, 'Classic'], [1, 'Infinity (4th par pehla gayab)']], def: 1 }, { k: 'to', label: 'Kitni jeet tak', ch: [[1, '1'], [3, '3'], [5, '5']], def: 3 }, { k: 'level', label: 'Computer level', ch: [[0, 'Easy'], [1, 'Hard']], def: 0 }],
    rules: '<ul><li>Apne teen nishaan ek line mein lao: seedhi, khadi ya tirchhi.</li><li><b>Infinity mode</b> mein har player ke sirf 3 nishaan rehte hain. Chautha lagate hi sabse purana gayab, isliye draw hota hi nahi.</li></ul>',
    setup(cfg) { return { opts: cfg.opts, n: 2, b: Array(9).fill(-1), m: [[], []], sc: [0, 0], first: 0, turn: 0, phase: 'play' } },
    actors(st) { return st.phase === 'play' ? [st.turn] : [] },
    apply(st, p, a) { if (st.phase !== 'play' || a.type !== 'put' || st.b[a.i] !== -1) return 'Khaana bhara hai'; Object.assign(st, place(st, p, a.i, st.opts.inf)); st.w = w3(st.b); if (st.w) { st.sc[p]++; st.phase = 'end' } else if (st.b.every(x => x >= 0)) st.phase = 'end'; else st.turn = 1 - p; return true },
    auto(st) { if (st.phase === 'end') return { delay: 1500, run(st) { if (Math.max(...st.sc) >= st.opts.to) { st.phase = 'over'; return } st.first = 1 - st.first; st.turn = st.first; st.b = Array(9).fill(-1); st.m = [[], []]; st.w = null; st.phase = 'play' } }; return null },
    bot(st, p) { const F = st.b.map((x, i) => x < 0 ? i : -1).filter(i => i >= 0); if (Math.random() < (st.opts.level ? 0 : .4) || F.length === 9) return { type: 'put', i: F[rnd(F.length)] }; const s = F.map(i => [mm(place(st, p, i, st.opts.inf), 1 - p, p, st.opts.inf, 1) + Math.random(), i]).sort((a, b) => b[0] - a[0]); return { type: 'put', i: s[0][1] } },
    view(st) { return { b: st.b, m: st.m, w: st.w, sc: st.sc, turn: st.phase === 'play' ? st.turn : -1, phase: st.phase, inf: st.opts.inf, to: st.opts.to, over: st.phase === 'over' } },
    render(v, ctx) {
      if (ctx.prev && ctx.prev.b + '' !== v.b + '') { sfx('place', { r: v.turn === 1 || v.w && v.b[v.w[0]] === 0 ? 1.12 : .94 }); if (v.w) sfx('line', { d: .12 }); else if (v.phase === 'end') sfx('sad', { d: .15 }) } const mine = v.turn === v.me, nw = v.b.findIndex((x, i) => x >= 0 && ctx.prev && ctx.prev.b[i] < 0);
      const mk = (x, i) => `<svg viewBox="0 0 100 100" class="${i === nw ? 'pop' : ''} ${v.inf && v.m[x].length === 3 && v.m[x][0] === i && v.turn === x ? 'old' : ''}">${x ? `<circle cx="50" cy="50" r="27" fill="none" stroke="${PCD[1]}" stroke-width="17" transform="translate(0 4)"/><circle cx="50" cy="50" r="27" fill="none" stroke="${PC[1]}" stroke-width="17"/>` : `<g stroke-width="18" stroke-linecap="round"><path d="M27 31l46 46M73 31L27 77" stroke="${PCD[0]}"/><path d="M27 27l46 46M73 27L27 73" stroke="${PC[0]}"/></g>`}</svg>`;
      boardView(v, ctx, { k: 'ttt', key: 't', cls: 'ttw', static: '', dyn: `<div class="ttg">${v.b.map((x, i) => `<div class="ttc ${v.w && v.w.includes(i) ? 'win' : ''}" ${mine && x < 0 ? A({ type: 'put', i }) : ''}>${x >= 0 ? mk(x, i) : ''}</div>`).join('')}</div>`, players: [0, 1].map(p => ({ turn: v.turn === p, sub: `${v.sc[p]} jeet` })), msg: v.over ? '' : v.phase === 'end' ? (v.w ? `${esc(v.names[v.b[v.w[0]]])} ne round jeeta!` : 'Draw') : mine ? (v.pass ? `${esc(v.names[v.turn])} ki baari` : 'Aapki baari') : `${esc(v.names[v.turn])} ki baari`, overlay: v.over ? winOverlay(v, ctx, `${esc(v.names[v.sc[0] > v.sc[1] ? 0 : 1])} jeeta!`, `<p style="font:800 30px var(--disp)">${v.sc[0]} – ${v.sc[1]}</p>`, v.pass || v.sc[v.me] > v.sc[1 - v.me]) : '' });
    }
  });

  /* ================= DOTS & BOXES ================= */
  /* edge ids: 'h r c' above box (r,c), 'v r c' left of box (r,c) */
  const E4 = (r, c) => [`h${r},${c}`, `h${r + 1},${c}`, `v${r},${c}`, `v${r},${c + 1}`];
  const boxesOf = (e, N) => { const [r, c] = e.slice(1).split(',').map(Number); return (e[0] === 'h' ? [[r - 1, c], [r, c]] : [[r, c - 1], [r, c]]).filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N) };
  const allE = N => { const o = []; for (let r = 0; r <= N; r++) for (let c = 0; c < N; c++) o.push(`h${r},${c}`, `v${c},${r}`); return o };
  const cnt = (E, r, c) => E4(r, c).filter(e => e in E).length;
  registerGame({
    id: 'dots', name: 'Dots & Boxes', cat: 'quick', tag: 'Line kheencho, dabba banao', players: { min: 2, max: 4, def: 2 }, botDelay: 450, pass: true,
    opts: [{ k: 'N', label: 'Board', ch: [[4, '4 × 4'], [5, '5 × 5'], [6, '6 × 6']], def: 5 }],
    rules: '<ul><li>Do dots ke beech tap karke line kheencho.</li><li>Jo dabbe ki chauthi line kheenche, dabba uska aur <b>ek aur baari</b>.</li><li>Saare dabbe bharne par sabse zyada dabbe wala jeeta.</li></ul>',
    setup(cfg) { return { opts: cfg.opts, n: cfg.n, E: {}, O: {}, sc: Array(cfg.n).fill(0), turn: 0, phase: 'play', last: null } },
    actors(st) { return st.phase === 'play' ? [st.turn] : [] },
    apply(st, p, a) { const N = st.opts.N; if (a.type !== 'line' || a.e in st.E || !allE(N).includes(a.e)) return 'Ye line ho chuki'; st.E[a.e] = p; st.last = a.e; let g = 0; for (const [r, c] of boxesOf(a.e, N)) if (cnt(st.E, r, c) === 4) { st.O[r + ',' + c] = p; st.sc[p]++; g++ } if (st.sc.reduce((x, y) => x + y, 0) === N * N) st.phase = 'over'; else if (!g) st.turn = (p + 1) % st.n; return true },
    bot(st) {
      const N = st.opts.N, F = shuffle(allE(N).filter(e => !(e in st.E))), take = F.find(e => boxesOf(e, N).some(([r, c]) => cnt(st.E, r, c) === 3)); if (take) return { type: 'line', e: take };
      const safe = F.find(e => boxesOf(e, N).every(([r, c]) => cnt(st.E, r, c) < 2)); if (safe) return { type: 'line', e: safe };
      const cost = e => { const X = { ...st.E, [e]: 1 }; let k = 0, go = true; while (go) { go = false; for (const f of F) if (!(f in X) && boxesOf(f, N).some(([r, c]) => cnt(X, r, c) === 3)) { k += boxesOf(f, N).filter(([r, c]) => cnt(X, r, c) === 3).length; X[f] = 1; go = true } } return k };
      return { type: 'line', e: F.map(e => [cost(e), e]).sort((a, b) => a[0] - b[0])[0][1] };
    },
    view(st) { return { N: st.opts.N, E: st.E, O: st.O, sc: st.sc, turn: st.phase === 'play' ? st.turn : -1, last: st.last, over: st.phase === 'over' } },
    render(v, ctx) {
      const N = v.N, mine = v.turn === v.me, pn = ctx.prev ? Object.keys(ctx.prev.O).length : 0; if (ctx.prev && ctx.prev.last !== v.last) sfx(Object.keys(v.O).length > pn ? 'box' : 'pencil');
      const xy = e => { const [r, c] = e.slice(1).split(',').map(Number); return e[0] === 'h' ? [c, r, c + 1, r] : [c, r, c, r + 1] }; let s = '';
      for (const k in v.O) { const [r, c] = k.split(',').map(Number), p = v.O[k]; s += `<rect x="${c}" y="${r}" width="1" height="1" fill="${PC[p]}" opacity=".85"/><text x="${c + .5}" y="${r + .63}" text-anchor="middle" font-size=".36" font-weight="800" fill="#fff" font-family="Baloo,Inter">${initials(v.names[p])}</text>` }
      for (const e of allE(N)) { const [a, b, c, d] = xy(e), on = e in v.E; s += `<path d="M${a} ${b}L${c} ${d}" stroke="${on ? PC[v.E[e]] : '#dcdaf4'}" stroke-width="${on ? .13 : .07}" stroke-linecap="round" ${e === v.last ? 'class="ln"' : ''}/>`; if (!on && mine) { const mx = (a + c) / 2, my = (b + d) / 2; s += `<path d="M${mx - .5} ${my}L${mx} ${my - .5}L${mx + .5} ${my}L${mx} ${my + .5}z" fill="transparent" style="cursor:pointer" ${A({ type: 'line', e })}/>` } }
      for (let r = 0; r <= N; r++) for (let c = 0; c <= N; c++) s += `<circle cx="${c}" cy="${r}" r=".115" fill="#1b1f63"/>`;
      const mx = Math.max(...v.sc), W = v.names.filter((_, p) => v.sc[p] === mx);
      boardView(v, ctx, { k: 'dots', key: 'd', cls: 'paper', static: '', dyn: `<svg class="full" viewBox="-.45 -.45 ${N + .9} ${N + .9}">${s}</svg>`, players: v.sc.map((x, p) => ({ turn: v.turn === p, sub: `${x} dabbe` })), msg: v.over ? '' : mine ? (v.pass ? `${esc(v.names[v.turn])} ki baari` : 'Aapki baari, ek line kheencho') : `${esc(v.names[v.turn])} ki baari`, overlay: v.over ? winOverlay(v, ctx, W.length > 1 ? 'Barabari!' : `${esc(W[0])} jeeta!`, scoreTable(['Player', 'Dabbe'], v.names.map((n, p) => [esc(n), v.sc[p]])), v.pass || v.sc[v.me] === mx) : '' });
    }
  });

  /* ================= BINGO ================= */
  const BL = []; for (let i = 0; i < 5; i++) { BL.push([0, 1, 2, 3, 4].map(j => i * 5 + j)); BL.push([0, 1, 2, 3, 4].map(j => j * 5 + i)) } BL.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
  const lines = (b, C) => BL.filter(l => l.every(i => C.includes(b[i])));
  registerGame({
    id: 'bingo', name: 'Bingo', cat: 'quick', tag: '1 se 25, paanch line kaato', players: { min: 2, max: 6, def: 3 }, botDelay: 900,
    rules: '<ul><li>Sabke paas 1 se 25 tak ke number alag-alag jagah par hain.</li><li>Apni baari par ek number bolo. Wo sabke board par kat jata hai.</li><li>Poori line (seedhi, khadi ya tirchhi) katne par <b>B-I-N-G-O</b> ka ek akshar milta hai. Pehle paanch akshar wala jeeta.</li></ul>',
    setup(cfg) { return { n: cfg.n, b: Array.from({ length: cfg.n }, () => shuffle(Array.from({ length: 25 }, (_, i) => i + 1))), C: [], turn: rnd(cfg.n), phase: 'play' } },
    actors(st) { return st.phase === 'play' ? [st.turn] : [] },
    apply(st, p, a) { if (a.type !== 'call' || st.C.includes(a.x) || !(a.x >= 1 && a.x <= 25)) return 'Ye number ho chuka'; st.C.push(a.x); st.by = p; const W = st.b.map(b => lines(b, st.C).length >= 5); if (W.some(Boolean)) { st.phase = 'over'; st.win = W.map((w, i) => w ? i : -1).filter(i => i >= 0) } else st.turn = (p + 1) % st.n; return true },
    bot(st, p) { const b = st.b[p]; let best = [-1, 0]; for (const x of b) if (!st.C.includes(x)) { const i = b.indexOf(x), s = BL.filter(l => l.includes(i)).reduce((a, l) => a + Math.pow(4, l.filter(j => st.C.includes(b[j])).length), 0) + Math.random(); if (s > best[0]) best = [s, x] } return { type: 'call', x: best[1] } },
    view(st, p) { return { b: st.b[p] || null, C: st.C, by: st.by, ln: st.b.map(b => Math.min(5, lines(b, st.C).length)), turn: st.phase === 'play' ? st.turn : -1, over: st.phase === 'over', win: st.win } },
    render(v, ctx) {
      const mine = v.turn === v.me, last = v.C[v.C.length - 1], ml = v.b ? lines(v.b, v.C) : [], done = new Set(ml.flat()), top = x => v.tv ? Math.max(...x.ln) : x.ln[v.me], my = top(v), nums = v.b || Array.from({ length: 25 }, (_, i) => i + 1); if (ctx.prev && ctx.prev.C.length !== v.C.length) sfx(my > top(ctx.prev) ? 'line' : 'call');
      const bg = k => 'BINGO'.split('').map((c, i) => `<u class="${i < k ? 'on' : ''}">${c}</u>`).join('');
      boardView(v, ctx, { k: 'bingo', key: 'b', cls: 'paper', static: '', dyn: `<div class="bgh">${'BINGO'.split('').map((c, i) => `<b class="${i < my ? 'on' : ''}" style="--c:${PC[i]}">${c}</b>`).join('')}</div><div class="bgg">${nums.map((x, i) => { const on = v.C.includes(x); return `<div class="bgc ${on ? 'on' : ''} ${done.has(i) ? 'dn' : ''} ${x === last ? 'lst' : ''}" ${mine && !on ? A({ type: 'call', x }) : ''}>${x}</div>` }).join('')}</div>`, players: v.names.map((_, p) => ({ turn: v.turn === p, sub: `<span class="bgl">${bg(v.ln[p])}</span>` })), msg: v.over ? '' : `${last ? `${esc(v.names[v.by])} ne <b class="call">${last}</b> bola · ` : ''}${mine ? 'Aapki baari, number chuno' : `${esc(v.names[v.turn])} ki baari`}`, overlay: v.over ? winOverlay(v, ctx, `BINGO! ${esc(v.win.map(p => v.names[p]).join(' aur '))}`, `<p>${v.C.length} number bole gaye</p>`, v.tv || v.win.includes(v.me)) : '' });
    }
  });

  /* ================= WORD GUESS ================= */
  const WORDS = {
    'Shehar': 'JAIPUR,UDAIPUR,MUMBAI,KOLKATA,LUCKNOW,VARANASI,AMRITSAR,HYDERABAD,BENGALURU,CHENNAI,INDORE,BHOPAL,MYSURU,SHIMLA,RISHIKESH,GUWAHATI,NAGPUR,SURAT,KOCHI,GWALIOR',
    'Khaana': 'SAMOSA,BIRYANI,DHOKLA,KACHORI,JALEBI,PARATHA,GULAB JAMUN,PANEER TIKKA,MASALA DOSA,RASGULLA,PAV BHAJI,KHICHDI,GHEVAR,DAL BAATI,CHOLE BHATURE,LASSI,KULFI,POHA,VADA PAV,RAJMA',
    'Jaanwar': 'ELEPHANT,PEACOCK,CROCODILE,LEOPARD,RABBIT,GIRAFFE,KANGAROO,SQUIRREL,TORTOISE,DOLPHIN,PENGUIN,CAMEL,BUFFALO,MONKEY,CHEETAH,HEDGEHOG,OSTRICH,PANTHER,ZEBRA,MONGOOSE',
    'Ghar ki cheez': 'PRESSURE COOKER,CEILING FAN,TELEVISION,PILLOW,MIRROR,UMBRELLA,CURTAIN,BLANKET,SCISSORS,TOOTHBRUSH,CANDLE,BUCKET,LADDER,KETTLE,CALENDAR,DOORBELL,KEYBOARD,CUPBOARD,MATCHBOX,BROOM',
    'Desh': 'INDIA,NEPAL,JAPAN,BRAZIL,EGYPT,FRANCE,GERMANY,AUSTRALIA,SINGAPORE,THAILAND,ARGENTINA,SRI LANKA,SWITZERLAND,PORTUGAL,VIETNAM,KENYA,CANADA,NORWAY,MEXICO,BHUTAN'
  };
  const KEYS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
  const mask = st => st.word.split('').map(c => c === ' ' ? ' ' : st.G.includes(c) ? c : '_').join('');
  function newWord(st) { const cs = Object.keys(WORDS); st.cat = cs[rnd(cs.length)]; const L = WORDS[st.cat].split(',').filter(w => !st.used.includes(w)); st.word = L[rnd(L.length)]; st.used.push(st.word); st.G = []; st.life = 6; st.phase = 'play'; st.ok = null }
  registerGame({
    id: 'word', name: 'Word Guess', cat: 'quick', tag: 'Gubbare bachao, shabd pehchano', players: { min: 1, max: 6, def: 2 }, botDelay: 950, pass: true,
    opts: [{ k: 'r', label: 'Rounds', ch: [[3, '3'], [5, '5'], [8, '8']], def: 5 }],
    rules: '<ul><li>Category dekho aur ek-ek akshar se chhupa shabd pehchano.</li><li>Sahi akshar par <b>10 points</b> (jitni baar aaye utne guna) aur ek aur baari.</li><li>Galat akshar par ek gubbara phoot jata hai aur agle player ki baari. Chhe gubbare phoote toh shabd gaya.</li><li>Shabd poora karne wale ko <b>+20</b>.</li></ul>',
    setup(cfg) { const st = { opts: cfg.opts, n: cfg.n, sc: Array(cfg.n).fill(0), turn: 0, rd: 1, used: [] }; newWord(st); return st },
    actors(st) { return st.phase === 'play' ? [st.turn] : [] },
    apply(st, p, a) { const c = a.c; if (a.type !== 'g' || !/^[A-Z]$/.test(c) || st.G.includes(c)) return 'Ye akshar ho chuka'; st.G.push(c); const k = st.word.split(c).length - 1; st.hit = k > 0; if (k) { st.sc[p] += 10 * k; if (!mask(st).includes('_')) { st.sc[p] += 20; st.ok = p; st.phase = 'end' } } else { st.life--; if (!st.life) { st.ok = -1; st.phase = 'end' } st.turn = (p + 1) % st.n } return true },
    auto(st) { if (st.phase === 'end') return { delay: 2300 / spd(), run(st) { if (st.rd >= st.opts.r) { st.phase = 'over'; return } st.rd++; newWord(st) } }; return null },
    bot(st) { const m = mask(st), bad = st.G.filter(c => !st.word.includes(c)), F = 'EAIRNTOLSUHDPCMGKBYWVJFXQZ'.split('').filter(c => !st.G.includes(c)); if (Math.random() < .25) return { type: 'g', c: F[rnd(Math.min(9, F.length))] }; const W = WORDS[st.cat].split(',').filter(w => w.length === m.length && w.split('').every((c, i) => m[i] === '_' ? !st.G.includes(c) : m[i] === c) && !bad.some(b => w.includes(b))), s = F.map(c => [W.filter(w => w.includes(c)).length, c]).sort((a, b) => b[0] - a[0]); return { type: 'g', c: s[0][1] } },
    view(st) { const e = st.phase !== 'play'; return { m: e ? st.word : mask(st), G: st.G, g0: st.G.map(c => st.word.includes(c) ? 1 : 0), life: st.life, cat: st.cat, sc: st.sc, rd: st.rd, r: st.opts.r, ok: st.ok, end: st.phase === 'end', turn: st.phase === 'play' ? st.turn : -1, over: st.phase === 'over' } },
    pad(v, mine) {
      const mx = Math.max(...v.sc);
      return { sub: `${v.sc[v.me]} points`, win: v.names[v.sc.indexOf(mx)], title: v.end ? (v.ok >= 0 ? `${esc(v.names[v.ok])} ne pehchan liya!` : `Shabd tha: ${v.m}`) : '', body: `<div class="wc">${v.cat}</div><p class="pdw">${v.m.split(' ').map(w => `<span>${w.split('').join(' ')}</span>`).join('')}</p>`,
        btns: `<div class="kb">${KEYS.map(r => `<div>${r.split('').map(c => { const i = v.G.indexOf(c); return `<button class="${i < 0 ? '' : v.g0[i] ? 'ok' : 'no'}" ${i < 0 && mine ? A({ type: 'g', c }) : 'disabled'}>${c}</button>` }).join('')}</div>`).join('')}</div>` };
    },
    render(v, ctx) {
      const mine = v.turn === v.me, pv = ctx.prev; if (pv && pv.G.length < v.G.length) sfx(v.g0[v.G.length - 1] ? 'right' : 'pop'); if (pv && v.end && !pv.end && v.ok >= 0) { sfx('line', { d: .2 }); sfx('clap', { d: .35, v: .8 }) } else if (pv && v.end && !pv.end) sfx('sad', { d: .3 });
      const pops = pv && pv.life > v.life && pv.rd === v.rd, bal = Array.from({ length: 6 }, (_, i) => { const x = 25 + i * 30, y = 38 + (i % 2) * 9, a = i < v.life, pop = pops && i === v.life; return a ? `<g class="bal" style="animation-delay:${-i * .5}s"><path d="M${x} ${y + 19}Q${x + (100 - x) * .3} ${y + 45} 100 112" fill="none" stroke="#8d90b8" stroke-width=".8"/><path d="M${x - 3} ${y + 22}h6l-3-5z" fill="${PCD[i]}"/><ellipse cx="${x}" cy="${y}" rx="14.500" ry="18" fill="${PC[i]}"/><ellipse cx="${x - 5}" cy="${y - 7}" rx="3.500" ry="5.500" fill="#fff" opacity=".55" transform="rotate(20 ${x - 5} ${y - 7})"/></g>` : pop ? `<g class="burst" style="transform-origin:${x}px ${y}px" stroke="${PC[i]}" stroke-width="3" stroke-linecap="round">${[0, 60, 120, 180, 240, 300].map(d => `<path d="M${x} ${y}m${Math.cos(d * .0175) * 8} ${Math.sin(d * .0175) * 8}l${Math.cos(d * .0175) * 9} ${Math.sin(d * .0175) * 9}"/>`).join('')}</g>` : '' }).join('');
      const words = v.m.split(' ').map(w => `<span>${w.split('').map(c => `<i class="${c === '_' ? '' : 'on'}">${c === '_' ? '' : c}</i>`).join('')}</span>`).join('');
      const kb = KEYS.map(r => `<div>${r.split('').map(c => { const i = v.G.indexOf(c); return `<button class="${i < 0 ? '' : v.g0[i] ? 'ok' : 'no'}" ${i < 0 && mine ? A({ type: 'g', c }) : 'disabled'}>${c}</button>` }).join('')}</div>`).join(''), mx = Math.max(...v.sc);
      boardView(v, ctx, { k: 'word', key: 'w', cls: 'wdw', static: '', dyn: `<div class="wd"><svg viewBox="0 0 200 128"><g>${bal}</g><path d="M86 108h28l-4 17a4 4 0 0 1-4 3H94a4 4 0 0 1-4-3z" fill="#c98a45"/><path d="M85 107h30" stroke="#8a5320" stroke-width="4" stroke-linecap="round"/></svg><div class="wc">${v.cat}</div><div class="ww">${words}</div></div>`, players: v.sc.map((x, p) => ({ turn: v.turn === p, sub: `${x} points` })), msg: v.over ? '' : v.end ? (v.ok >= 0 ? `${esc(v.names[v.ok])} ne pehchan liya!` : `Shabd tha: ${v.m}`) : `Shabd ${v.rd}/${v.r} · ${mine ? (v.pass && v.n > 1 ? esc(v.names[v.turn]) + ' ki baari' : 'Akshar chuno') : esc(v.names[v.turn]) + ' ki baari'}`, bar: `<div class="kb">${kb}</div>`, overlay: v.over ? winOverlay(v, ctx, v.n === 1 ? `${v.sc[0]} points!` : `${esc(v.names[v.sc.indexOf(mx)])} jeeta!`, scoreTable(['Player', 'Points'], v.names.map((n, p) => [esc(n), v.sc[p]])), v.pass || v.sc[v.me] === mx) : '' });
    }
  });
})();
