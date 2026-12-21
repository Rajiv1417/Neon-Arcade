/* Seep (Sweep): table-capture fishing game, 2 players or 4 in teams */
(function () {
  const val = c => c.r === 14 ? 1 : c.r;
  const pt = c => c.s === 'S' ? val(c) : c.r === 14 ? 1 : (c.s === 'D' && c.r === 10) ? 6 : 0;
  const side = (st, p) => st.n === 4 ? p % 2 : p;
  const itemVal = it => it.house ? it.v : val(it.c);
  const itemCards = it => it.house ? it.cards : [it.c];
  let hid = 0;
  /* can loose cards be split into groups each summing to v? */
  function partition(vals, v) {
    if (!vals.length) return true;
    const [f, ...rest] = vals; if (f > v) return false;
    const go = (need, arr, start) => {
      if (need === 0) return partition(arr, v);
      for (let i = start; i < arr.length; i++) if (arr[i] <= need) { const nx = arr.slice(0, i).concat(arr.slice(i + 1)); if (go(need - arr[i], nx, i)) return true }
      return false;
    };
    return go(v - f, rest, 0);
  }
  function check(st, p, a) {
    const h = st.hands[p], c = h.find(x => x.id === a.card); if (!c) return { err: 'Haath se ek card chuno' };
    const items = (a.items || []).map(id => st.floor.find(it => it.id === id)); if (items.some(x => !x)) return { err: 'Floor item missing' };
    const cv = val(c), loose = items.filter(i => !i.house), houses = items.filter(i => i.house);
    const holds = V => h.some(x => x !== c && val(x) === V);
    const first = st.bidPending && p === st.bidder;
    if (a.kind === 'throw') {
      if (items.length) return { err: 'Throw ke liye floor se kuch select mat karo' };
      if (first && cv !== st.bid) return { err: `Pehli chaal mein bid (${st.bid}) wala card use karo` };
      if (st.floor.some(i => i.house && i.owner === side(st, p) && h.some(x => val(x) === i.v)) && h.length > 1) return { err: 'Aapka ghar floor par hai — throw nahi, capture ya build karo' };
      return { ok: true, c };
    }
    if (a.kind === 'capture') {
      if (!items.length) return { err: 'Capture ke liye floor cards select karo' };
      if (houses.some(x => x.v !== cv)) return { err: 'Ghar ki value card ke barabar honi chahiye' };
      if (!partition(loose.map(x => val(x.c)).sort((a, b) => b - a), cv)) return { err: `Selected cards ka jod ${cv} ke groups mein nahi banta` };
      if (first && cv !== st.bid) return { err: `Pehli chaal mein ${st.bid} ka capture/ghar banao` };
      return { ok: true, c, items };
    }
    if (a.kind === 'build') {
      if (houses.length > 1) return { err: 'Ek hi ghar select karo' };
      const H = houses[0], ls = loose.reduce((s, x) => s + val(x.c), 0);
      if (!H && !loose.length) return { err: 'Ghar banane ke liye floor cards select karo' };
      let V, cem = false;
      if (H) {
        if (cv + ls === H.v) { V = H.v; cem = true }
        else { if (H.cem) return { err: 'Pakka ghar raise nahi ho sakta' }; V = H.v + cv + ls; if (H.owner === side(st, p) && !st.allowRaiseOwn) { } }
      } else V = cv + ls;
      if (V < 9 || V > 13) return { err: 'Ghar ki value 9 se 13 ke beech honi chahiye' };
      if (!holds(V)) return { err: `Ghar ${V} ka hai — aapke paas ${V} ka card hona chahiye` };
      if (first && V !== st.bid) return { err: `Pehli chaal mein ${st.bid} ka ghar banao` };
      if (!H && st.floor.some(i => i.house && i.v === V)) return { err: `${V} ka ghar pehle se hai — usme jodo` };
      return { ok: true, c, items, V, H, cem };
    }
    return { err: 'Invalid' };
  }
  function doMove(st, p, a, r) {
    const c = removeId(st.hands[p], r.c.id); st.bidPending = st.bidPending && p !== st.bidder;
    const sd = side(st, p);
    if (a.kind === 'throw') { st.floor.push({ id: 'f' + (hid++), c }); st.log = `${st.names[p]} ne ${cardText(c)} phenka` }
    else if (a.kind === 'capture') {
      const got = [c]; r.items.forEach(it => { got.push(...itemCards(it)); st.floor = st.floor.filter(x => x !== it) });
      st.cap[sd].push(...got); st.lastCap = p;
      const lastMove = !st.deck.length && st.hands.every(h => !h.length);
      if (!st.floor.length && !lastMove) { st.seeps[sd]++; st.log = `🧹 SEEP! ${st.names[p]} ne floor saaf kiya (+50)`; toastAll(st, `SEEP by ${st.names[p]}! +50`) }
      else st.log = `${st.names[p]} ne ${got.length - 1} cards uthaye`;
    } else {
      const cards = [c]; r.items.filter(i => !i.house).forEach(it => { cards.push(it.c); st.floor = st.floor.filter(x => x !== it) });
      if (r.H) { r.H.cards.push(...cards); r.H.v = r.V; r.H.owner = sd; r.H.cem = r.H.cem || r.cem; st.log = `${st.names[p]}: ghar ${r.V} ${r.cem ? 'pakka kiya' : 'banaya'}` }
      else { st.floor.push({ id: 'h' + (hid++), house: true, v: r.V, cards, owner: sd, cem: false }); st.log = `${st.names[p]} ne ${r.V} ka ghar banaya` }
    }
    // next turn / deal / end
    if (st.hands.every(h => !h.length)) {
      if (st.deck.length) { for (let i = 0; i < st.n; i++) st.hands[(st.bidder + i) % st.n] = sortHand(st.deck.splice(0, 12), val) }
      else { endGame(st); return }
    }
    let t = p; do { t = (t + 1) % st.n } while (!st.hands[t].length); st.turn = t;
  }
  function endGame(st) {
    if (st.floor.length && st.lastCap >= 0) { const sd = side(st, st.lastCap); st.floor.forEach(it => st.cap[sd].push(...itemCards(it))); st.floor = [] }
    const sides = st.n === 4 ? 2 : st.n;
    const sc = Array.from({ length: sides }, (_, s) => st.cap[s].reduce((a, c) => a + pt(c), 0) + st.seeps[s] * 50);
    sc.forEach((x, s) => st.totals[s] += x); st.res = { sc, seeps: st.seeps.slice() };
    st.games++; st.phase = st.games >= st.opts.games ? 'over' : 'end'; if (st.phase === 'end') gateOpen(st);
  }
  function sdeal(st) {
    hid = 0; st.dealer = (st.dealer + 1) % st.n; st.bidder = (st.dealer + 1) % st.n;
    let d; do { d = makeDeck() } while (!d.slice(0, 4).some(c => val(c) >= 9));
    st.deck = d; st.hands = Array.from({ length: st.n }, () => []);
    st.hands[st.bidder] = sortHand(st.deck.splice(0, 4), val);
    st.floor = []; st.cap = [[], [], [], []]; st.seeps = [0, 0, 0, 0]; st.lastCap = -1; st.res = null; st.bid = 0; st.bidPending = true;
    st.phase = 'bid'; st.turn = st.bidder; st.log = '';
  }
  function afterBid(st) {
    st.floor = st.deck.splice(0, 4).map(c => ({ id: 'f' + (hid++), c }));
    st.hands[st.bidder] = sortHand(st.hands[st.bidder].concat(st.deck.splice(0, 8)), val);
    for (let i = 1; i < st.n; i++) st.hands[(st.bidder + i) % st.n] = sortHand(st.deck.splice(0, 12), val);
    st.phase = 'play'; st.turn = st.bidder;
  }
  /* ---- bot ---- */
  function subsetsSum(loose, v) {
    const out = [], n = loose.length;
    for (let m = 1; m < (1 << n) && m < 4096; m++) { let s = 0; for (let k = 0; k < n; k++) if (m >> k & 1) s += val(loose[k].c); if (s === v) out.push(m) }
    return out;
  }
  function bestCapture(st, c) {
    const v = val(c), loose = st.floor.filter(i => !i.house), houses = st.floor.filter(i => i.house && i.v === v);
    const subs = subsetsSum(loose.slice(0, 12), v);
    let best = 0; const pick = (i, used) => { if (i === subs.length) { best = Math.max(best, used) ; return } if (!(subs[i] & used)) pick(i + 1, used | subs[i]); pick(i + 1, used) };
    if (subs.length < 18) pick(0, 0); else subs.forEach(m => best = Math.max(best, m));
    const items = houses.concat(loose.filter((_, k) => best >> k & 1));
    return items;
  }
  function botMove(st, p) {
    const h = st.hands[p], first = st.bidPending && p === st.bidder, sd = side(st, p);
    let best = null; const consider = (a, sc) => { const r = check(st, p, a); if (r.ok && (!best || sc > best.sc)) best = { a, sc } };
    for (const c of h) {
      const items = bestCapture(st, c);
      if (items.length) {
        const cards = items.flatMap(itemCards).concat([c]);
        const seep = items.length === st.floor.length ? 50 : 0;
        consider({ kind: 'capture', card: c.id, items: items.map(i => i.id) }, 10 + cards.reduce((a, x) => a + pt(x), 0) + seep + cards.length * .5);
      }
      // builds
      const loose = st.floor.filter(i => !i.house);
      for (let V = 9; V <= 13; V++) {
        if (!h.some(x => x !== c && val(x) === V)) continue;
        const need = V - val(c);
        if (need > 0) subsetsSum(loose.slice(0, 10), need).slice(0, 6).forEach(m => { const it = loose.filter((_, k) => m >> k & 1); consider({ kind: 'build', card: c.id, items: it.map(i => i.id) }, 6 + it.reduce((a, x) => a + pt(x.c), 0) + pt(c)) });
        st.floor.filter(i => i.house).forEach(H => {
          if (H.v === V && val(c) <= V) { if (val(c) === V) consider({ kind: 'build', card: c.id, items: [H.id] }, 5 + pt(c)); subsetsSum(loose.slice(0, 10), V - val(c)).slice(0, 4).forEach(m => consider({ kind: 'build', card: c.id, items: [H.id, ...loose.filter((_, k) => m >> k & 1).map(i => i.id)] }, 5)) }
          if (!H.cem && H.v + val(c) === V && H.owner !== sd) consider({ kind: 'build', card: c.id, items: [H.id] }, 7 + H.cards.reduce((a, x) => a + pt(x), 0));
        });
      }
    }
    // throws: least valuable, avoid easy combos
    for (const c of h) {
      const risk = st.floor.filter(i => !i.house).some(i => val(i.c) + val(c) <= 13) ? 1 : 0;
      consider({ kind: 'throw', card: c.id, items: [] }, -pt(c) * 2 - risk - (val(c) >= 9 ? 1 : 0));
    }
    if (!best && first) { const c = h.find(x => val(x) === st.bid); return { type: 'move', kind: 'throw', card: c.id, items: [] } }
    if (!best) { const c = h[0]; return { type: 'move', kind: st.floor.length ? 'throw' : 'throw', card: c.id, items: [] } }
    return { type: 'move', ...best.a };
  }

  registerGame({
    id: 'seep', name: 'Seep', icon: '🧹', cat: 'indian', tag: 'Sweep — table-capture maths. Build houses, grab the spades, clear the floor!',
    players: { min: 2, max: 4, def: 2, only: [2, 4] }, botDelay: 1000,
    opts: [{ k: 'games', label: 'Games', ch: [[1, '1'], [3, '3']], def: 1 }],
    rules: `<b>2 players, or 4 in teams</b> (partners opposite). Card values: A = 1 … J = 11, Q = 12, K = 13.<ul><li>The first player sees 4 cards and <b>bids</b> a house value 9–13 (they must hold that card). 4 cards go face up on the floor.</li><li>On your turn play one card to: <b>Capture</b> floor cards that add up to its value (several groups at once is fine) and any house of that value; <b>Build</b> a house (9–13) by adding your card to floor cards — you must keep a card of that value; or <b>Throw</b> it loose.</li><li>Adding to a house at the same value makes it <b>pakka</b> (cemented) — it can't be raised any more.</li><li>The bidder's first move must use the bid value.</li><li>Points: every ♠ = its value, other Aces = 1, 10♦ = 6 (100 total). Clearing the whole floor is a <b>Seep</b>: +50.</li></ul><p class="mut">How to play: tap floor cards to select them, tap a card in your hand, then press Capture / Build / Throw.</p>`,
    setup(cfg) { const st = { opts: cfg.opts, n: cfg.n, dealer: rnd(cfg.n), totals: [0, 0, 0, 0], games: 0 }; sdeal(st); return st },
    actors(st) { return st.phase === 'bid' || st.phase === 'play' ? [st.turn] : st.phase === 'end' ? st.waiting : [] },
    apply(st, p, a) {
      if (st.phase === 'end' && a.type === 'ready') { if (gateReady(st, p)) sdeal(st); return true }
      if (st.phase === 'bid' && a.type === 'bid') { if (!(a.v >= 9 && a.v <= 13 && st.hands[p].some(c => val(c) === a.v))) return 'Is value ka card aapke paas nahi'; st.bid = a.v; st.log = `${st.names[p]} ne ${a.v} bola`; afterBid(st); return true }
      if (st.phase === 'play' && a.type === 'move') { const r = check(st, p, a); if (!r.ok) return r.err; doMove(st, p, a, r); return true }
      return 'Invalid';
    },
    auto(st) { if (st.phase === 'end' && !st.waiting.length) return { delay: 300, run: sdeal }; return null },
    bot(st, p) {
      if (st.phase === 'end') return { type: 'ready' };
      if (st.phase === 'bid') { const vs = st.hands[p].map(val).filter(x => x >= 9); return { type: 'bid', v: Math.max(...vs) } }
      return botMove(st, p);
    },
    fallback(st, p) { if (st.phase === 'bid') return { type: 'bid', v: Math.max(...st.hands[p].map(val).filter(x => x >= 9)) }; if (st.phase === 'end') return { type: 'ready' }; const c = st.hands[p].find(x => check(st, p, { kind: 'throw', card: x.id, items: [] }).ok) || st.hands[p][0]; return { type: 'move', kind: 'throw', card: c.id, items: [] } },
    view(st, p) {
      const sides = st.n === 4 ? 2 : st.n;
      return {
        phase: st.phase, hand: st.hands[p], counts: st.hands.map(h => h.length), turn: st.phase === 'bid' || st.phase === 'play' ? st.turn : -1,
        floor: st.floor, bid: st.bid, bidder: st.bidder, bidPending: st.bidPending, deckN: st.deck.length,
        pts: Array.from({ length: sides }, (_, s) => st.cap[s].reduce((a, c) => a + pt(c), 0)), seeps: st.seeps.slice(0, sides), capN: st.cap.slice(0, sides).map(x => x.length),
        totals: st.totals.slice(0, sides), res: st.res, waiting: st.waiting, over: st.phase === 'over', log: st.log, toasts: st.toasts, team: st.n === 4,
        bidOps: st.phase === 'bid' && st.turn === p ? [...new Set(st.hands[p].map(val).filter(x => x >= 9))].sort((a, b) => a - b) : null
      };
    },
    render(v, ctx) {
      turnSfx(v, ctx.prev); showToasts(v);
      const L = S._sp = S._sp || { card: null, items: [] };
      if (L.card && !v.hand.some(c => c.id === L.card)) L.card = null;
      L.items = L.items.filter(id => v.floor.some(i => i.id === id));
      const my = v.turn === v.me && v.phase === 'play'; if (!my) { L.items = []; L.card = null }
      const sd = v.team ? v.me % 2 : v.me;
      const seats = v.names.map((_, p) => ({ badge: v.team ? (p % 2 === sd ? 'Partner' : 'Opponent') : `${v.pts[p]} pts · ${v.seeps[p]} seep`, turn: v.turn === p, count: v.counts[p], team: v.team ? p % 2 + 1 : 0 }));
      const fw = Math.min(innerWidth, 980), cw = Math.round(Math.max(40, Math.min(62, fw / 8.5)));
      const floor = v.floor.map(it => {
        const sel = L.items.includes(it.id);
        if (!it.house) return `<div ${A({ local: 'item', id: it.id })} style="cursor:pointer">${cardHTML(it.c, { cls: sel ? 'sel' : '', style: `--cw:${cw}px` })}</div>`;
        const own = v.team ? (it.owner === sd ? 'Our' : 'Their') : (it.owner === v.me ? 'Your' : esc(v.names[it.owner]) + "'s");
        return `<div ${A({ local: 'item', id: it.id })} style="cursor:pointer;position:relative;display:flex;${sel ? 'outline:2px solid var(--gold);border-radius:10px' : ''}">${it.cards.slice(0, 4).map((c, i) => `<div style="margin-left:${i ? -cw * .62 : 0}px">${cardHTML(c, { style: `--cw:${cw}px` })}</div>`).join('')}<span style="position:absolute;top:-9px;left:50%;transform:translateX(-50%);background:${it.cem ? 'var(--gold)' : '#a855f7'};color:#111;font-weight:900;font-size:11px;border-radius:99px;padding:1px 7px;white-space:nowrap">🏠 ${it.v}${it.cem ? ' pakka' : ''}</span><span style="position:absolute;bottom:-14px;left:0;right:0;text-align:center;font-size:9px;font-weight:800">${own}</span></div>`;
      }).join('');
      const center = `<div style="position:absolute;inset:16% 4% 12%;display:flex;flex-wrap:wrap;gap:12px 8px;align-content:center;justify-content:center;pointer-events:auto">${floor || '<span class="mut">Floor khaali</span>'}</div>`;
      const info = `<span class="pill">Bid ${v.bid || '–'} (${esc(v.names[v.bidder])})</span><span class="pill">Deck ${v.deckN}</span>`;
      const my2 = v.team ? `Us ${v.pts[sd]} · Them ${v.pts[1 - sd]}` : `You ${v.pts[v.me]} pts`;
      const info2 = `<span class="pill">${my2}</span><span class="pill">Seeps ${v.team ? v.seeps[sd] + ':' + v.seeps[1 - sd] : v.seeps[v.me]}</span>`;
      let bar = '', msg = '';
      if (v.bidOps) { bar = `<span class="mut" style="font-size:12px;font-weight:800">BID:</span>` + v.bidOps.map(b => `<button class="btn sm" ${A({ type: 'bid', v: b })}>${b}</button>`).join(''); msg = 'Ghar ki value bolo (9–13)' }
      else if (my) {
        const mv = kind => A({ type: 'move', kind, card: L.card, items: L.items });
        const dis = L.card ? '' : 'disabled';
        bar = `<button class="btn sm pri" ${L.card && L.items.length ? mv('capture') : 'disabled'}>Capture</button><button class="btn sm gold" ${L.card && L.items.length ? mv('build') : 'disabled'}>Build 🏠</button><button class="btn sm" ${L.card && !L.items.length ? mv('throw') : dis + ' disabled'}>Throw</button>`;
        msg = L.card ? (L.items.length ? 'Capture ya Build?' : 'Floor cards chuno, ya Throw') : 'Haath se card chuno' + (v.bidPending && v.bidder === v.me ? ` (bid ${v.bid} use karo)` : '');
      } else msg = v.turn >= 0 ? `${esc(v.names[v.turn])} ki baari` : esc(v.log || '');
      if (!my && v.log && v.turn >= 0) msg = esc(v.log) + ' · ' + msg;
      const hand = handHTML(sortHand(v.hand, val), { tap: 'card', sel: new Set(L.card ? [L.card] : []) });
      let overlay = '';
      if (v.res) {
        const lab = s => v.team ? (s === sd ? 'Us' : 'Them') + ` (${esc(v.names[s])} & ${esc(v.names[s + 2])})` : esc(v.names[s]);
        const rows = v.res.sc.map((x, s) => [lab(s), v.res.seeps[s], x, `<b>${v.totals[s]}</b>`]);
        const body = scoreTable(['Side', 'Seeps', 'Game', 'Total'], rows);
        if (v.over) { const mx = Math.max(...v.totals); const w = v.totals.indexOf(mx); if (!ctx.prev?.over) sfx(w === sd ? 'win' : 'lose'); overlay = `<div class="mdl"><h3>🏆 ${lab(w)} WINS</h3><div class="rules">${body}</div><div class="bt">${v.me === 0 ? `<button class="btn pri" ${A({ type: 'rematch' })}>Play Again</button>` : ''}</div></div>` }
        else overlay = readyOverlay(v, 'GAME RESULT', body, 'Next Game');
      }
      ctx.el.innerHTML = tableHTML(v, { seats, center, info, info2, msg, hand, bar, overlay });
    },
    local(a) {
      const L = S._sp = S._sp || { card: null, items: [] };
      if (a.local === 'card') L.card = L.card === a.id ? null : a.id;
      if (a.local === 'item') L.items = L.items.includes(a.id) ? L.items.filter(x => x !== a.id) : L.items.concat(a.id);
      rerender();
    }
  });
  GAMES.seep._check = check;
})();
