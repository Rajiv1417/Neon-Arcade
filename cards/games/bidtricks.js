/* Call Break + Judgement (Kachuful): solo trick-bidding games */
(function () {
  function estimate(hand, trump) {
    let e = 0;
    const tl = trump ? hand.filter(c => c.s === trump).length : 0;
    for (const s of SUITS) {
      const cs = hand.filter(c => c.s === s), L = cs.length, has = r => cs.some(c => c.r === r);
      if (s === trump) { if (has(14)) e += 1; if (has(13)) e += L >= 2 ? .9 : .4; if (has(12)) e += L >= 3 ? .6 : .2; if (L > 3) e += (L - 3) * .75 }
      else { if (has(14)) e += .9; if (has(13)) e += L >= 2 && L <= 5 ? .6 : .2; if (has(12)) e += L >= 3 && L <= 4 ? .25 : 0; if (trump && tl >= 2 && L === 0) e += .8; if (trump && tl >= 2 && L === 1) e += .4 }
    }
    return e;
  }
  function make(K) {
    const G = {
      id: K.id, name: K.name, icon: K.icon, cat: 'indian', tag: K.tag, players: K.players, opts: K.opts, rules: K.rules,
      setup(cfg) { const st = { opts: cfg.opts, n: cfg.n, round: 0, dealer: rnd(cfg.n), scores: Array(cfg.n).fill(0), hist: [] }; st.plan = K.plan(st); deal(st); return st },
      actors(st) { if (st.phase === 'bid' || st.phase === 'play') return [st.turn]; if (st.phase === 'roundEnd') return st.waiting; return [] },
      apply(st, p, a) {
        if (st.phase === 'bid' && a.type === 'bid') {
          const ok = bidOptions(st, p); if (!ok.includes(a.v)) return 'Ye bid allowed nahi hai';
          st.bids[p] = a.v; st.log = `${st.names[p]} bid ${a.v}`;
          if (st.bids.every(b => b != null)) { st.phase = 'play'; st.turn = (st.dealer + 1) % st.n } else st.turn = (p + 1) % st.n;
          return true;
        }
        if (st.phase === 'play' && a.type === 'play') {
          const L = legal(st, p); const c = L.find(x => x.id === a.id); if (!c) return 'Ye card nahi chal sakte';
          removeId(st.hands[p], c.id); st.trick.push({ p, c }); st.seen.push(key(c));
          if (st.trick.length === st.n) st.phase = 'trickEnd'; else st.turn = (p + 1) % st.n;
          return true;
        }
        if (st.phase === 'roundEnd' && a.type === 'ready') { if (gateReady(st, p)) next(st); return true }
        return 'Invalid';
      },
      auto(st) {
        if (st.phase === 'trickEnd') return {
          delay: 1000, run(st) {
            const w = trickWinner(st.trick, st.trump).p; st.won[w]++; st.last = st.trick; st.trick = []; st.turn = w; st.log = `${st.names[w]} ne trick jeeta`;
            if (st.hands[w].length === 0) endRound(st); else st.phase = 'play';
          }
        };
        if (st.phase === 'roundEnd' && st.waiting.length === 0) return { delay: 300, run: next };
        return null;
      },
      bot(st, p) {
        if (st.phase === 'roundEnd') return { type: 'ready' };
        if (st.phase === 'bid') {
          const ops = bidOptions(st, p);
          let e = Math.round(estimate(st.hands[p], st.trump) * (K.id === 'callbreak' ? 1 : .95));
          e = Math.max(ops[0], Math.min(ops[ops.length - 1], e));
          if (!ops.includes(e)) e = ops.reduce((b, x) => Math.abs(x - e) < Math.abs(b - e) ? x : b, ops[0]);
          return { type: 'bid', v: e };
        }
        const want = K.id === 'callbreak' ? true : st.won[p] < st.bids[p];
        const c = botTrick({ hand: st.hands[p], legal: legal(st, p), trick: st.trick, trump: st.trump, n: st.n, seen: st.seen, want });
        return { type: 'play', id: c.id };
      },
      view(st, p) {
        return {
          phase: st.phase, hand: sortHand(st.hands[p]), legal: st.phase === 'play' && st.turn === p ? legal(st, p).map(c => c.id) : null,
          counts: st.hands.map(h => h.length), bids: st.bids, won: st.won, turn: st.phase === 'trickEnd' ? -1 : st.turn, dealer: st.dealer, trick: st.trick,
          win: st.phase === 'trickEnd' ? trickWinner(st.trick, st.trump).c.id : null, trump: st.trump, scores: st.scores, round: st.round, rounds: st.plan.length,
          cards: st.plan[st.round - 1], bidOps: st.phase === 'bid' && st.turn === p ? bidOptions(st, p) : null, hist: st.hist, waiting: st.waiting, over: st.phase === 'over', log: st.log
        };
      },
      render(v, ctx) {
        turnSfx(v, ctx.prev);
        const f = x => K.fmt(x);
        const seats = v.names.map((_, p) => ({ badge: `Bid ${v.bids[p] ?? '–'} · Won ${v.won[p]}`, turn: v.turn === p, count: v.counts[p], dealer: v.dealer === p }));
        const tr = v.trump ? `<span class="pill">Trump <span class="trump ${isRed(v.trump) ? 'r' : ''}">${SYM[v.trump]}</span></span>` : '<span class="pill">No trump</span>';
        const info = `<span class="pill">Round ${v.round}/${v.rounds} · ${v.cards} cards</span>${tr}`;
        const tot = v.bids.reduce((a, b) => a + (b || 0), 0);
        const info2 = `<span class="pill">Score ${f(v.scores[v.me])}</span>${K.id === 'judgement' ? `<span class="pill">Bids ${tot}/${v.cards}</span>` : ''}`;
        let msg = v.phase === 'bid' ? (v.turn === v.me ? 'Apni bid chuno' : `${esc(v.names[v.turn])} bid kar raha hai…`) : v.phase === 'play' ? (v.turn === v.me ? 'Aapki baari — card chalo' : `${esc(v.names[v.turn])} ki baari`) : (v.log ? esc(v.log) : '');
        let bar = '';
        if (v.bidOps) bar = `<span class="mut" style="font-size:12px;font-weight:800">BID:</span>` + Array.from({ length: K.maxBid(v) - K.minBid + 1 }, (_, i) => i + K.minBid).map(b => `<button class="btn sm ${v.bidOps.includes(b) ? '' : ''}" ${v.bidOps.includes(b) ? A({ type: 'bid', v: b }) : 'disabled'}>${b}</button>`).join('');
        let overlay = '';
        if (v.phase === 'roundEnd' || v.over) {
          const h = v.hist[v.hist.length - 1];
          const rows = v.names.map((nm, p) => [esc(nm), h.bids[p], h.won[p], sgn(+f(h.d[p])), `<b>${f(v.scores[p])}</b>`]);
          const body = scoreTable(['Player', 'Bid', 'Won', 'Round', 'Total'], rows);
          if (v.over) {
            const best = Math.max(...v.scores), w = v.names.filter((_, p) => v.scores[p] === best);
            overlay = `<div class="mdl"><h3>🏆 ${esc(w.join(' & '))} WINS!</h3><div class="rules">${body}</div><div class="bt">${v.me === 0 ? `<button class="btn pri" ${A({ type: 'rematch' })}>Play Again</button>` : '<span class="mut">Host naya game shuru karega</span>'}</div></div>`;
            if (!ctx.prev?.over) sfx(v.scores[v.me] === best ? 'win' : 'lose');
          } else overlay = readyOverlay(v, `ROUND ${v.round} RESULT`, body);
        }
        ctx.el.innerHTML = tableHTML(v, { seats, center: trickHTML(v.trick, v, { win: v.win }), info, info2, msg, hand: handHTML(v.hand, { ok: v.legal ? new Set(v.legal) : null, dim: !!v.legal }), bar, overlay });
      }
    };
    function deal(st) {
      st.round++;
      const nc = st.plan[st.round - 1];
      const d = makeDeck();
      st.hands = Array.from({ length: st.n }, () => sortHand(d.splice(0, nc)));
      st.trump = K.trump(st);
      st.bids = Array(st.n).fill(null); st.won = Array(st.n).fill(0); st.trick = []; st.seen = []; st.last = null;
      st.dealer = (st.dealer + 1) % st.n; st.turn = (st.dealer + 1) % st.n; st.phase = 'bid'; st.log = '';
    }
    function bidOptions(st, p) {
      const nc = st.plan[st.round - 1], ops = [];
      for (let b = K.minBid; b <= Math.min(K.maxBidN(nc), nc); b++) ops.push(b);
      if (K.hook && p === st.dealer) { const s = st.bids.reduce((a, b) => a + (b || 0), 0); return ops.filter(b => s + b !== nc) }
      return ops;
    }
    function legal(st, p) {
      const h = st.hands[p]; if (!st.trick.length) return h.slice();
      const led = st.trick[0].c.s, fol = h.filter(c => c.s === led);
      if (K.id !== 'callbreak') return fol.length ? fol : h.slice();
      const T = 'S';
      if (fol.length) {
        const trumped = led !== T && st.trick.some(t => t.c.s === T);
        const hi = Math.max(...st.trick.filter(t => t.c.s === led).map(t => t.c.r));
        const higher = fol.filter(c => c.r > hi);
        return !trumped && higher.length ? higher : fol;
      }
      const sp = h.filter(c => c.s === T);
      if (sp.length) { const hs = Math.max(0, ...st.trick.filter(t => t.c.s === T).map(t => t.c.r)); const over = sp.filter(c => c.r > hs); return over.length ? over : h.slice() }
      return h.slice();
    }
    function endRound(st) {
      const d = st.bids.map((b, p) => K.score(b, st.won[p]));
      d.forEach((x, p) => st.scores[p] += x);
      st.hist.push({ bids: st.bids.slice(), won: st.won.slice(), d });
      st.phase = st.round >= st.plan.length ? 'over' : 'roundEnd';
      if (st.phase === 'roundEnd') gateOpen(st);
    }
    function next(st) { if (st.phase === 'roundEnd') deal(st) }
    G.fallback = (st, p) => st.phase === 'bid' ? { type: 'bid', v: bidOptions(st, p)[0] } : st.phase === 'roundEnd' ? { type: 'ready' } : { type: 'play', id: legal(st, p)[0].id };
    G._legal = legal;
    return G;
  }

  registerGame(make({
    id: 'callbreak', name: 'Call Break', icon: '♠️', tag: 'Solo trick-bidding — spades are always trump. Make your call!',
    players: { min: 4, max: 4, def: 4 }, opts: [{ k: 'rounds', label: 'Rounds', ch: [[3, '3'], [5, '5'], [7, '7']], def: 5 }],
    plan: st => Array(st.opts.rounds).fill(13), trump: () => 'S', minBid: 1, maxBidN: () => 8, maxBid: () => 8, hook: false,
    score: (b, w) => w >= b ? b * 10 + (w - b) : -b * 10, fmt: x => (x / 10).toFixed(1),
    rules: `<b>4 players, 13 cards each.</b> Spades (♠) are always trump.<ul><li>Each player calls (bids) 1–8 tricks they will win.</li><li>Follow the led suit and <b>beat the highest card</b> of that suit if you can. If you have none, you must play a spade (and over-trump if you can); otherwise play anything.</li><li>Make your call: +bid points, plus 0.1 for each extra trick. Miss it: −bid.</li><li>Highest total after the last round wins.</li></ul>`
  }));
  registerGame(make({
    id: 'judgement', name: 'Judgement', icon: '⚖️', tag: 'Kachuful — bid the exact tricks you will take. Easy to overthink!',
    players: { min: 3, max: 7, def: 4 }, opts: [{ k: 'start', label: 'Start with', ch: [[5, '5 cards'], [7, '7 cards'], [0, 'Max cards']], def: 7 }, { k: 'up', label: 'Rounds', ch: [[false, 'Down to 1'], [true, 'Down & back up']], def: false }],
    plan: st => { const mx = Math.floor(52 / st.n), s = st.opts.start ? Math.min(st.opts.start, mx) : Math.min(mx, 10); const down = []; for (let i = s; i >= 1; i--) down.push(i); return st.opts.up ? down.concat(down.slice(0, -1).reverse()) : down },
    trump: st => ['S', 'D', 'C', 'H'][(st.round - 1) % 4], minBid: 0, maxBidN: nc => nc, maxBid: v => v.cards, hook: true,
    score: (b, w) => w === b ? 10 + b : 0, fmt: x => String(x),
    rules: `<b>3–7 players.</b> Cards per round go down (e.g. 7, 6 … 1). Trump rotates ♠ → ♦ → ♣ → ♥.<ul><li>Everyone bids the <b>exact</b> number of tricks they'll win (0 allowed).</li><li>The dealer bids last and <b>cannot</b> make the total bids equal the number of cards — so someone must fail.</li><li>Follow suit if you can; otherwise play anything (trump wins).</li><li>Exact bid = 10 + bid points. Anything else = 0.</li></ul>`
  }));
})();
