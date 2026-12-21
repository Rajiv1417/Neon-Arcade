/* Indian Rummy (13-card, Paplu) with an exact meld solver */
const Rummy = (function () {
  const pts = (c, W) => isWild(c, W) ? 0 : (c.r >= 10 ? 10 : c.r);
  const isWild = (c, W) => c.joker || c.r === W;
  /* returns {score, groups:[[ids]], valid} for a 13-card hand. W = wild rank */
  function solve(hand, W) {
    const jk = hand.filter(c => c.joker), cs = hand.filter(c => !c.joker).sort((a, b) => (SUITS.indexOf(a.s) - SUITS.indexOf(b.s)) || a.r - b.r);
    const N = cs.length, J0 = jk.length;
    const total = Math.min(80, hand.reduce((a, c) => a + pts(c, W), 0));
    const memo = new Map();
    const runs = (i, mask, J, pureOnly) => { // runs containing card i -> [{m, j}]
      const c = cs[i], out = [], av = {}, lim = pureOnly ? 0 : J;
      for (let k = 0; k < N; k++) if (k !== i && (mask >> k & 1) && cs[k].s === c.s && av[cs[k].r] == null) av[cs[k].r] = k;
      const has = r => av[r === 1 ? 14 : r];
      for (const v of (c.r === 14 ? [1, 14] : [c.r])) {
        let jl = 0, ml = 1 << i;
        for (let lo = v; lo >= Math.max(1, v - 12); lo--) {
          if (lo < v) { const k = has(lo); if (k == null) jl++; else ml |= 1 << k; if (jl > lim) break }
          let jh = jl, mh = ml;
          for (let hi = v; hi <= Math.min(14, lo + 12); hi++) {
            if (hi > v) { const k = has(hi); if (k == null) jh++; else mh |= 1 << k; if (jh > lim) break }
            if (hi - lo >= 2 && !(lo === 1 && hi === 14)) out.push({ m: mh, j: jh, run: true });
          }
        }
      }
      return out;
    };
    const sets = (i, mask, J) => {
      const c = cs[i], out = [], others = {};
      for (let k = 0; k < N; k++) if (k !== i && (mask >> k & 1) && cs[k].r === c.r && cs[k].s !== c.s && others[cs[k].s] == null) others[cs[k].s] = k;
      const ks = Object.values(others);
      for (let sub = 0; sub < (1 << ks.length); sub++) {
        let m = 1 << i, cnt = 1; ks.forEach((k, b) => { if (sub >> b & 1) { m |= 1 << k; cnt++ } });
        for (const size of [3, 4]) { const j = size - cnt; if (j >= 0 && j <= J) out.push({ m, j, run: false }) }
      }
      return out;
    };
    function f(mask, J, pure, seq) {
      if (!mask) return (pure && seq >= 2) ? { v: 0 } : { v: 1e9 };
      const k = mask + ',' + J + ',' + pure + ',' + seq; if (memo.has(k)) return memo.get(k);
      const i = 31 - Math.clz32(mask & -mask), c = cs[i], rest = mask & ~(1 << i);
      let best = { v: pts(c, W) + f(rest, J, pure, seq).v, ch: null };
      if (isWild(c, W)) { const r = f(rest, J + 1, pure, seq); if (r.v < best.v) best = { v: r.v, ch: { wildJ: true } } }
      for (const g of runs(i, mask, J, false)) { const r = f(mask & ~g.m, J - g.j, pure || g.j === 0 ? 1 : 0, Math.min(2, seq + 1)); if (r.v < best.v) best = { v: r.v, ch: g } }
      for (const g of sets(i, mask, J)) { const r = f(mask & ~g.m, J - g.j, pure, seq); if (r.v < best.v) best = { v: r.v, ch: g } }
      memo.set(k, best); return best;
    }
    const full = (1 << N) - 1;
    const a = f(full, J0, 0, 0);
    if (a.v < 1e9) {
      // rebuild groups
      const groups = []; let mask = full, J = J0, pure = 0, seq = 0; const jokerPool = jk.map(c => c.id); const wildAsJ = [];
      while (mask) {
        const i = 31 - Math.clz32(mask & -mask), r = f(mask, J, pure, seq), ch = r.ch;
        if (!ch) { mask &= ~(1 << i); continue }
        if (ch.wildJ) { wildAsJ.push(cs[i].id); mask &= ~(1 << i); J++; continue }
        const ids = []; for (let k = 0; k < N; k++) if (ch.m >> k & 1) ids.push(cs[k].id);
        groups.push({ ids, j: ch.j, run: ch.run }); mask &= ~ch.m; J -= ch.j;
        if (ch.run) { pure = pure || ch.j === 0 ? 1 : 0; seq = Math.min(2, seq + 1) }
      }
      const pool = jokerPool.concat(wildAsJ);
      groups.forEach(g => { for (let t = 0; t < g.j; t++) g.ids.push(pool.shift()) });
      if (pool.length && groups.length) groups[groups.length - 1].ids.push(...pool);
      return { score: Math.min(80, a.v), valid: a.v === 0, groups: groups.map(g => g.ids) };
    }
    // no valid arrangement: best pure coverage
    const m2 = new Map();
    function g(mask) {
      if (!mask) return 0; if (m2.has(mask)) return m2.get(mask);
      const i = 31 - Math.clz32(mask & -mask), rest = mask & ~(1 << i);
      let b = g(rest);
      for (const r of runs(i, mask, 0, true)) { let p = 0; for (let k = 0; k < N; k++) if (r.m >> k & 1) p += pts(cs[k], W); b = Math.max(b, p + g(mask & ~r.m)) }
      m2.set(mask, b); return b;
    }
    const cov = g(full);
    let score = total;
    if (cov > 0) score = Math.min(80, hand.reduce((s, c) => s + pts(c, W), 0) - cov);
    return { score, valid: false, groups: [] };
  }
  function bestDiscard(hand, W) {
    let best = null;
    for (const c of hand) {
      if (isWild(c, W) && hand.length > 1) continue;
      const rest = hand.filter(x => x !== c), s = solve(rest, W).score;
      const sc = s * 100 - pts(c, W);
      if (!best || sc < best.sc) best = { c, s, sc };
    }
    return best || { c: hand[0], s: 80 };
  }
  return { solve, bestDiscard, pts, isWild };
})();

(function () {
  const W = st => st.wild;
  registerGame({
    id: 'rummy', name: 'Indian Rummy', icon: '🀄', cat: 'indian', tag: 'Paplu — 13 cards, melds & sequences, one pure run required.',
    players: { min: 2, max: 6, def: 3 }, botDelay: 900,
    opts: [{ k: 'deals', label: 'Deals', ch: [[1, '1'], [3, '3'], [5, '5']], def: 3 }],
    rules: `<b>13-card Indian Rummy</b> with 2 decks and 2 printed jokers.<ul><li>A random card is the <b>Wild Joker</b> — every card of that rank (any suit) works as a joker, as do printed jokers. Wild cards show a ★.</li><li>On your turn <b>draw</b> from the closed deck or the open pile, then <b>discard</b> one card.</li><li>To <b>declare</b>, arrange all 13 cards into sequences/sets with <b>at least 2 sequences, one of them pure</b> (no joker). Sets are 3–4 cards of one rank in different suits.</li><li>Losers score their unmatched cards (A K Q J 10 = 10, others face value, jokers 0, max 80). If you have no pure sequence everything counts. Wrong declaration = 80.</li><li><b>Drop</b> before drawing: 20 (first turn) or 40 (later). Lowest total after all deals wins.</li><li>Tap <b>Auto-group</b> to arrange your cards into the best melds.</li></ul>`,
    setup(cfg) { const st = { opts: cfg.opts, n: cfg.n, deal: 0, totals: Array(cfg.n).fill(0), dealer: rnd(cfg.n), hist: [] }; rdeal(st); return st },
    actors(st) { return (st.phase === 'draw' || st.phase === 'discard') ? [st.turn] : st.phase === 'end' ? st.waiting : [] },
    apply(st, p, a) {
      if (st.phase === 'end' && a.type === 'ready') { if (gateReady(st, p)) { if (st.deal >= st.opts.deals) st.phase = 'over'; else rdeal(st) } return true }
      if (st.phase === 'draw') {
        if (a.type === 'drop') { const pen = st.drew[p] ? 40 : 20; st.out[p] = pen; st.log = `${st.names[p]} dropped (${pen})`; afterOut(st, p); return true }
        if (a.type === 'stock') { if (!st.stock.length) refill(st); st.hands[p].push(st.stock.pop()); st.lastDraw = { p, src: 'stock' } }
        else if (a.type === 'open') { if (!st.open.length) return 'Open pile khaali'; st.hands[p].push(st.open.pop()); st.lastDraw = { p, src: 'open', id: st.hands[p][st.hands[p].length - 1].id } }
        else return 'Pehle card uthao';
        st.drew[p] = true; st.phase = 'discard'; return true;
      }
      if (st.phase === 'discard' && (a.type === 'discard' || a.type === 'declare')) {
        const c = st.hands[p].find(x => x.id === a.id); if (!c) return 'Card select karo';
        if (a.type === 'discard' && st.lastDraw?.src === 'open' && st.lastDraw.id === c.id && st.lastDraw.p === p) return 'Open pile se uthaya card wapas nahi phenk sakte';
        removeId(st.hands[p], c.id); st.open.push(c);
        if (a.type === 'declare') {
          const r = Rummy.solve(st.hands[p], W(st));
          if (r.valid) { st.winner = p; st.groups = r.groups; endDeal(st); sfx('win'); return true }
          st.out[p] = 80; st.log = `${st.names[p]} ka declaration galat — 80 points`; afterOut(st, p); return true;
        }
        st.log = `${st.names[p]} ne ${cardText(c)} phenka`;
        nextP(st, p); return true;
      }
      return 'Invalid';
    },
    auto(st) { if (st.phase === 'end' && !st.waiting.length) return { delay: 300, run(st) { if (st.deal >= st.opts.deals) st.phase = 'over'; else rdeal(st) } }; return null },
    bot(st, p) {
      if (st.phase === 'end') return { type: 'ready' };
      const h = st.hands[p], w = W(st);
      if (st.phase === 'draw') {
        const top = st.open[st.open.length - 1];
        if (top) {
          const cur = Rummy.solve(h, w).score;
          if (Rummy.isWild(top, w)) return { type: 'open' };
          const withTop = h.concat([top]);
          let best = 1e9; for (const c of h) { if (Rummy.isWild(c, w)) continue; best = Math.min(best, Rummy.solve(withTop.filter(x => x !== c), w).score) }
          if (best < cur - 1 || best === 0) return { type: 'open' };
        }
        return { type: 'stock' };
      }
      const cand = st.lastDraw?.src === 'open' ? h.filter(c => c.id !== st.lastDraw.id) : h;
      let bd = Rummy.bestDiscard(cand.length < h.length ? h : h, w);
      if (st.lastDraw?.src === 'open' && bd.c.id === st.lastDraw.id) {
        let best = null; for (const c of cand) { if (Rummy.isWild(c, w)) continue; const s = Rummy.solve(h.filter(x => x !== c), w).score; if (!best || s < best.s) best = { c, s } }
        bd = best || { c: cand[0], s: 80 };
      }
      return { type: bd.s === 0 ? 'declare' : 'discard', id: bd.c.id };
    },
    fallback(st, p) { return st.phase === 'draw' ? { type: 'stock' } : st.phase === 'end' ? { type: 'ready' } : { type: 'discard', id: st.hands[p].find(c => c.id !== st.lastDraw?.id).id } },
    view(st, p) {
      const end = st.phase === 'end' || st.phase === 'over';
      return {
        phase: st.phase, hand: st.hands[p], counts: st.hands.map(h => h.length), turn: st.phase === 'draw' || st.phase === 'discard' ? st.turn : -1,
        open: st.open.slice(-1), stockN: st.stock.length, wild: st.wild, wildCard: st.wildCard, out: st.out, totals: st.totals, deal: st.deal, deals: st.opts.deals,
        res: end ? { winner: st.winner, groups: st.groups, scores: st.dealScores, hands: st.hands } : null, waiting: st.waiting, over: st.phase === 'over', log: st.log,
        lastDrawId: st.lastDraw?.p === p && st.lastDraw.src === 'open' ? st.lastDraw.id : null, drew: st.drew[p], hist: st.hist
      };
    },
    render(v, ctx) {
      turnSfx(v, ctx.prev);
      if (ctx.prev && ctx.prev.open?.[0]?.id !== v.open?.[0]?.id) sfx('card');
      const w = v.wild, wf = c => Rummy.isWild(c, w);
      S._rm = S._rm || { sel: null, group: true };
      const L = S._rm;
      if (L.sel && !v.hand.some(c => c.id === L.sel)) L.sel = null;
      let cards = sortHand(v.hand, c => c.r), gap = new Set();
      if (L.group && v.hand.length >= 13) {
        const solved = Rummy.solve(v.hand.length === 14 ? v.hand.filter(c => c.id !== (L.sel || Rummy.bestDiscard(v.hand, w).c.id)) : v.hand, w);
        if (solved.groups.length) {
          const used = new Set(solved.groups.flat()), order = [];
          solved.groups.forEach(g => { if (order.length) gap.add(order.length); const gc = g.map(id => v.hand.find(c => c.id === id)).filter(Boolean); const nat = gc.filter(c => !wf(c)).sort((a, b) => a.r - b.r); order.push(...nat, ...gc.filter(wf)) });
          const rest = cards.filter(c => !used.has(c.id)); if (rest.length) gap.add(order.length); order.push(...rest); cards = order;
        }
        L.score = solved.score;
      } else L.score = v.hand.length === 13 ? Rummy.solve(v.hand, w).score : null;
      const my = v.turn === v.me;
      const okIds = new Set(v.hand.map(c => c.id));
      const hand = handHTML(cards, { ok: null, tap: 'sel', sel: new Set(L.sel ? [L.sel] : []), wild: wf, gap });
      const seats = v.names.map((_, p) => ({ badge: v.out[p] != null ? `Out (${v.out[p]})` : `Total ${v.totals[p]}`, turn: v.turn === p, count: v.counts[p], out: v.out[p] != null }));
      const top = v.open[0];
      const pileOk = my && v.phase === 'draw';
      const center = `<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;gap:14px;align-items:flex-end;pointer-events:auto">
        <div style="text-align:center"><div class="mut arc" style="font-size:9px">DECK ${v.stockN}</div><div ${pileOk ? A({ type: 'stock' }) : ''} style="${pileOk ? 'cursor:pointer' : ''}">${cardHTML(null, { back: true, noid: true, style: '--cw:var(--tcw)', cls: pileOk ? 'hl' : '' })}</div></div>
        <div style="text-align:center"><div class="mut arc" style="font-size:9px">OPEN</div><div ${pileOk && top ? A({ type: 'open' }) : ''} style="cursor:pointer">${top ? cardHTML(top, { style: '--cw:var(--tcw)', cls: (pileOk ? 'hl ' : '') + (wf(top) ? 'wild' : ''), from: 'st-' + ((v.turn - 1 + v.n) % v.n) }) : '<div class="pc slot" style="--cw:var(--tcw)"></div>'}</div></div>
        <div style="text-align:center"><div class="mut arc" style="font-size:9px">WILD</div>${v.wildCard ? cardHTML(v.wildCard, { noid: true, style: '--cw:calc(var(--tcw)*.8)', cls: 'wild' }) : ''}</div></div>`;
      const info = `<span class="pill">Deal ${v.deal}/${v.deals}</span><span class="pill">Wild: ${v.wild === 14 ? 'A' : rlab(v.wild)} ★</span>`;
      const info2 = `<span class="pill">Your total ${v.totals[v.me]}</span>${L.score != null ? `<span class="pill">Hand: ${L.score === 0 ? '✅ ready' : L.score + ' pts'}</span>` : ''}`;
      const msg = my ? (v.phase === 'draw' ? 'Deck ya Open pile se card uthao' : (L.sel ? 'Discard ya Declare' : 'Phenkne ke liye ek card chuno')) : v.turn >= 0 ? `${esc(v.names[v.turn])} ki baari` : esc(v.log || '');
      let bar = `<button class="btn sm" ${A({ local: 'group' })}>${L.group ? '↺ Sort by suit' : '✨ Auto-group'}</button>`;
      if (my && v.phase === 'draw') bar += `<button class="btn sm red" ${A({ type: 'drop' })}>Drop (${v.drew ? 40 : 20})</button>`;
      if (my && v.phase === 'discard') {
        const can = L.sel && L.sel !== v.lastDrawId;
        bar += `<button class="btn sm pri" ${can ? A({ type: 'discard', id: L.sel }) : 'disabled'}>Discard</button><button class="btn sm gold" ${L.sel ? A({ type: 'declare', id: L.sel }) : 'disabled'}>Declare ✓</button>`;
      }
      let overlay = '';
      if (v.res) {
        const r = v.res;
        const rows = v.names.map((n, p) => [esc(n) + (p === r.winner ? ' 🏆' : ''), p === r.winner ? '0' : (v.out[p] != null ? v.out[p] + ' (out)' : r.scores?.[p] ?? ''), `<b>${v.totals[p]}</b>`]);
        const wg = r.winner >= 0 && r.groups ? `<div style="display:flex;flex-wrap:wrap;gap:8px;margin:6px 0">${r.groups.map(g => `<div style="display:flex">${g.map((id, i) => { const c = r.hands[r.winner].find(x => x.id === id); return c ? `<div style="margin-left:${i ? -20 : 0}px">${cardHTML(c, { noid: true, style: '--cw:38px', cls: wf(c) ? 'wild' : '' })}</div>` : '' }).join('')}</div>`).join('')}</div>` : '';
        const body = `${r.winner >= 0 ? `<p><b>${esc(v.names[r.winner])}</b> declared!</p>${wg}` : '<p>Baaki sab out ho gaye.</p>'}${scoreTable(['Player', 'This deal', 'Total'], rows)}`;
        if (v.over) { const mn = Math.min(...v.totals); overlay = `<div class="mdl"><h3>🏆 ${esc(v.names.filter((_, p) => v.totals[p] === mn).join(' & '))} WINS</h3><div class="rules">${body}<p class="mut">Lowest total wins.</p></div><div class="bt">${v.me === 0 ? `<button class="btn pri" ${A({ type: 'rematch' })}>Play Again</button>` : ''}</div></div>` }
        else overlay = readyOverlay(v, `DEAL ${v.deal} RESULT`, body, 'Next Deal');
      }
      ctx.el.innerHTML = tableHTML(v, { seats, center, info, info2, msg, hand, bar, overlay });
    },
    local(a, v) {
      const L = S._rm = S._rm || { sel: null, group: true };
      if (a.local === 'sel') { if (S.view.phase !== 'discard' || S.view.turn !== S.view.me) { L.sel = L.sel === a.id ? null : a.id } else L.sel = L.sel === a.id ? null : a.id }
      if (a.local === 'group') L.group = !L.group;
      rerender();
    }
  });
  function rdeal(st) {
    st.deal++; st.dealer = (st.dealer + 1) % st.n;
    const d = makeDeck({ decks: 2, jokers: 1 });
    st.hands = Array.from({ length: st.n }, () => d.splice(0, 13));
    let wc = d.pop(); st.wildCard = wc; st.wild = wc.joker ? 14 : wc.r;
    st.open = [d.pop()]; st.stock = d; st.out = Array(st.n).fill(null); st.drew = Array(st.n).fill(false);
    st.winner = -1; st.groups = null; st.dealScores = null; st.lastDraw = null; S._rm && (S._rm.sel = null);
    st.turn = (st.dealer + 1) % st.n; st.phase = 'draw'; st.log = '';
  }
  function refill(st) { const top = st.open.pop(); st.stock = shuffle(st.open); st.open = [top] }
  function nextP(st, p) { let t = p; do { t = (t + 1) % st.n } while (st.out[t] != null); st.turn = t; st.phase = 'draw'; st.lastDraw = null }
  function afterOut(st, p) {
    const alive = st.out.map((o, i) => o == null ? i : -1).filter(i => i >= 0);
    if (alive.length === 1) { st.winner = alive[0]; endDeal(st); return }
    nextP(st, p);
  }
  function endDeal(st) {
    st.dealScores = st.hands.map((h, p) => p === st.winner ? 0 : st.out[p] != null ? st.out[p] : Rummy.solve(h.length === 14 ? h.slice(0, 13) : h, st.wild).score);
    st.dealScores.forEach((s, p) => st.totals[p] += s);
    st.hist.push(st.dealScores.slice()); st.phase = 'end'; st.turn = -1; gateOpen(st);
  }
})();
