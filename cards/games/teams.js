/* Team trick-taking: Court Piece (Rang), Mendikot (Dehla Pakad), 29 */
(function () {
  const team = p => p % 2, partner = p => (p + 2) % 4;
  const TN = ['Team A', 'Team B'];
  const teamName = (v, t) => `${TN[t]} (${esc(v.names[t])} & ${esc(v.names[t + 2])})`;
  const follow = (h, trick) => { if (!trick.length) return h.slice(); const f = h.filter(c => c.s === trick[0].c.s); return f.length ? f : h.slice() };
  const overEnd = (v, ctx, title, body, myWin) => {
    if (!ctx.prev?.over) sfx(myWin ? 'win' : 'lose');
    return `<div class="mdl"><h3>${title}</h3><div class="rules">${body}</div><div class="bt">${v.me === 0 ? `<button class="btn pri" ${A({ type: 'rematch' })}>Play Again</button>` : '<span class="mut">Host naya game shuru karega</span>'}</div></div>`;
  };
  const suitPicker = (cards, label = 'Choose trump') => `<span class="mut" style="font-size:12px;font-weight:800">${label}:</span>` + SUITS.map(s => `<button class="btn sm" ${A({ type: 'trump', s })} style="font-size:18px;padding:4px 12px;${isRed(s) ? 'color:#ff5a7a' : ''}">${SYM[s]}</button>`).join('');
  const bestSuit = (h, val = c => c.r) => SUITS.map(s => ({ s, v: h.filter(c => c.s === s).reduce((a, c) => a + 10 + val(c), 0) })).sort((a, b) => b.v - a.v)[0].s;
  const trumpPill = (t, hidden) => hidden ? '<span class="pill">Trump: 🂠 hidden</span>' : t ? `<span class="pill">Trump <span class="trump ${isRed(t) ? 'r' : ''}">${SYM[t]}</span></span>` : '<span class="pill">Trump: not set</span>';
  const seatT = (v, p, badge, extra = {}) => ({ badge, team: team(p) + 1, turn: v.turn === p, count: v.counts[p], dealer: v.dealer === p, ...extra });

  /* ================= COURT PIECE ================= */
  registerGame({
    id: 'courtpiece', name: 'Court Piece', icon: '👑', cat: 'indian', tag: 'Rang / Coat Piece — fixed partners race to 7 tricks with a trump suit.',
    players: { min: 4, max: 4, def: 4 }, opts: [{ k: 'target', label: 'Match to', ch: [[3, '3 hands'], [5, '5 hands'], [7, '7 hands']], def: 5 }],
    rules: `<b>4 players in 2 fixed teams</b> (partners sit opposite).<ul><li>The player after the dealer sees 5 cards and <b>calls trump</b>. Then everyone gets 13 cards.</li><li>Trump caller leads. Follow suit if you can, otherwise play anything — highest trump wins.</li><li>First team to <b>7 tricks</b> wins the hand (+1). Winning all of the first 7 tricks is a <b>Court/Kot</b> (+2).</li><li>First team to the target wins the match.</li></ul>`,
    setup(cfg) { const st = { opts: cfg.opts, dealer: rnd(4), score: [0, 0], hands: [], hist: [] }; deal(st); return st },
    actors(st) { return st.phase === 'trump' ? [st.caller] : st.phase === 'play' ? [st.turn] : st.phase === 'handEnd' ? st.waiting : [] },
    apply(st, p, a) {
      if (st.phase === 'trump' && a.type === 'trump' && SUITS.includes(a.s)) {
        st.trump = a.s; st.log = `${st.names[p]} ne trump chuna ${SYM[a.s]}`;
        for (let i = 0; i < 4; i++) st.hands[i] = sortHand(st.hands[i].concat(st.rest.splice(0, 8)));
        st.phase = 'play'; st.turn = st.caller; return true;
      }
      if (st.phase === 'play' && a.type === 'play') {
        const c = follow(st.hands[p], st.trick).find(x => x.id === a.id); if (!c) return 'Same suit follow karo';
        removeId(st.hands[p], c.id); st.trick.push({ p, c }); st.seen.push(key(c));
        if (st.trick.length === 4) st.phase = 'trickEnd'; else st.turn = (p + 1) % 4; return true;
      }
      if (st.phase === 'handEnd' && a.type === 'ready') { if (gateReady(st, p)) deal(st); return true }
      return 'Invalid';
    },
    auto(st) {
      if (st.phase === 'trickEnd') return {
        delay: 1000, run(st) {
          const w = trickWinner(st.trick, st.trump).p; st.tricks[team(w)]++; st.order.push(team(w)); st.trick = []; st.turn = w; st.phase = 'play';
          const t = st.tricks[0] >= 7 ? 0 : st.tricks[1] >= 7 ? 1 : -1;
          if (t >= 0) {
            const kot = st.tricks[1 - t] === 0; const pts = kot ? 2 : 1; st.score[t] += pts;
            st.res = { t, kot, pts, tricks: st.tricks.slice() }; st.hist.push(st.res);
            st.phase = st.score[t] >= st.opts.target ? 'over' : 'handEnd'; if (st.phase === 'handEnd') gateOpen(st);
          }
        }
      };
      if (st.phase === 'handEnd' && !st.waiting.length) return { delay: 200, run: deal };
      return null;
    },
    bot(st, p) {
      if (st.phase === 'handEnd') return { type: 'ready' };
      if (st.phase === 'trump') return { type: 'trump', s: bestSuit(st.hands[p]) };
      const c = botTrick({ hand: st.hands[p], legal: follow(st.hands[p], st.trick), trick: st.trick, trump: st.trump, n: 4, partner: partner(p), seen: st.seen });
      return { type: 'play', id: c.id };
    },
    fallback(st, p) { return st.phase === 'trump' ? { type: 'trump', s: 'S' } : st.phase === 'handEnd' ? { type: 'ready' } : { type: 'play', id: follow(st.hands[p], st.trick)[0].id } },
    view(st, p) {
      return {
        phase: st.phase, hand: sortHand(st.hands[p]), legal: st.phase === 'play' && st.turn === p ? follow(st.hands[p], st.trick).map(c => c.id) : null,
        counts: st.hands.map(h => h.length), turn: st.phase === 'trump' ? st.caller : st.phase === 'trickEnd' ? -1 : st.turn, dealer: st.dealer, caller: st.caller,
        trick: st.trick, win: st.phase === 'trickEnd' ? trickWinner(st.trick, st.trump).c.id : null, trump: st.trump, tricks: st.tricks, score: st.score, res: st.res,
        waiting: st.waiting, over: st.phase === 'over', log: st.log, target: st.opts.target
      };
    },
    render(v, ctx) {
      turnSfx(v, ctx.prev);
      const mt = team(v.me);
      const seats = v.names.map((_, p) => seatT(v, p, p === v.caller ? 'Trump caller' : (team(p) === mt ? 'Partner' : 'Opponent')));
      seats[v.me].badge = 'Tricks ' + v.tricks[mt];
      const info = `${trumpPill(v.trump)}<span class="pill">Hands — Us ${v.score[mt]} : ${v.score[1 - mt]} Them (to ${v.target})</span>`;
      const info2 = `<span class="pill" style="color:#7ff">Us ${v.tricks[mt]} tricks</span><span class="pill" style="color:#f9c">Them ${v.tricks[1 - mt]}</span>`;
      let msg = v.phase === 'trump' ? (v.caller === v.me ? 'Pehle 5 cards dekh ke trump chuno' : `${esc(v.names[v.caller])} trump chun raha hai…`) : v.phase === 'play' ? (v.turn === v.me ? 'Aapki baari' : `${esc(v.names[v.turn])} ki baari`) : esc(v.log || '');
      const bar = v.phase === 'trump' && v.caller === v.me ? suitPicker() : '';
      let overlay = '';
      if (v.res && (v.phase === 'handEnd' || v.over)) {
        const r = v.res, body = `<p><b>${teamName(v, r.t)}</b> won the hand ${r.tricks[r.t]}–${r.tricks[1 - r.t]}${r.kot ? ' — <b style="color:var(--gold)">COURT! (+2)</b>' : ' (+1)'}.</p>` + scoreTable(['Team', 'Hands'], [[teamName(v, 0), v.score[0]], [teamName(v, 1), v.score[1]]]);
        overlay = v.over ? overEnd(v, ctx, `🏆 ${TN[r.t]} WINS THE MATCH`, body, r.t === mt) : readyOverlay(v, 'HAND RESULT', body, 'Next Hand');
      }
      ctx.el.innerHTML = tableHTML(v, { seats, center: trickHTML(v.trick, v, { win: v.win }), info, info2, msg, hand: handHTML(v.hand, { ok: v.legal ? new Set(v.legal) : null }), bar, overlay });
    }
  });
  function deal(st) {
    const d = makeDeck();
    st.dealer = (st.dealer + 1) % 4; st.caller = (st.dealer + 1) % 4;
    st.hands = [0, 1, 2, 3].map(() => sortHand(d.splice(0, 5))); st.rest = d;
    st.trump = null; st.trick = []; st.seen = []; st.tricks = [0, 0]; st.order = []; st.res = null; st.phase = 'trump'; st.log = '';
  }

  /* ================= MENDIKOT ================= */
  registerGame({
    id: 'mendikot', name: 'Mendikot', icon: '🔟', cat: 'indian', tag: 'Dehla Pakad — team trick-taking where capturing the 10s is everything.',
    players: { min: 4, max: 4, def: 4 }, opts: [{ k: 'target', label: 'Match to', ch: [[3, '3 points'], [5, '5 points'], [10, '10 points']], def: 5 }],
    rules: `<b>4 players, 2 teams</b> (partners opposite), 13 cards each.<ul><li><b>Cut hukum:</b> there is no trump at first. The first time a player cannot follow suit, the suit of the card they play becomes trump for the hand.</li><li>Follow suit if you can. Highest trump wins, otherwise highest card of the led suit.</li><li>The team that captures <b>3 or 4 tens</b> wins the hand. With 2–2 tens, the team with more tricks (7+) wins.</li><li>Scoring: win +1, <b>Mendikot</b> (all four 10s) +3, <b>Whitewash</b> (all 13 tricks) +5.</li></ul>`,
    setup(cfg) { const st = { opts: cfg.opts, dealer: rnd(4), score: [0, 0] }; mdeal(st); return st },
    actors(st) { return st.phase === 'play' ? [st.turn] : st.phase === 'handEnd' ? st.waiting : [] },
    apply(st, p, a) {
      if (st.phase === 'play' && a.type === 'play') {
        const c = follow(st.hands[p], st.trick).find(x => x.id === a.id); if (!c) return 'Same suit follow karo';
        if (!st.trump && st.trick.length && c.s !== st.trick[0].c.s) { st.trump = c.s; st.log = `${st.names[p]} ne cut kiya — trump ${SYM[c.s]}`; toastAll(st, `Hukum set: ${SUITNAME[c.s]} ${SYM[c.s]}`) }
        removeId(st.hands[p], c.id); st.trick.push({ p, c }); st.seen.push(key(c));
        if (st.trick.length === 4) st.phase = 'trickEnd'; else st.turn = (p + 1) % 4; return true;
      }
      if (st.phase === 'handEnd' && a.type === 'ready') { if (gateReady(st, p)) mdeal(st); return true }
      return 'Invalid';
    },
    auto(st) {
      if (st.phase === 'trickEnd') return {
        delay: 1000, run(st) {
          const w = trickWinner(st.trick, st.trump).p, t = team(w);
          st.tricks[t]++; st.tens[t] += st.trick.filter(x => x.c.r === 10).length; st.trick = []; st.turn = w; st.phase = 'play';
          if (st.hands[w].length === 0) {
            let win = st.tens[0] >= 3 ? 0 : st.tens[1] >= 3 ? 1 : st.tricks[0] > st.tricks[1] ? 0 : 1;
            const wash = st.tricks[win] === 13, mk = st.tens[win] === 4, pts = wash ? 5 : mk ? 3 : 1;
            st.score[win] += pts; st.res = { t: win, pts, wash, mk, tens: st.tens.slice(), tricks: st.tricks.slice() };
            st.phase = st.score[win] >= st.opts.target ? 'over' : 'handEnd'; if (st.phase === 'handEnd') gateOpen(st);
          }
        }
      };
      if (st.phase === 'handEnd' && !st.waiting.length) return { delay: 200, run: mdeal };
      return null;
    },
    bot(st, p) {
      if (st.phase === 'handEnd') return { type: 'ready' };
      const h = st.hands[p], L = follow(h, st.trick);
      if (!st.trump && st.trick.length && !h.some(c => c.s === st.trick[0].c.s)) {
        const cur = trickWinner(st.trick, null);
        const s = bestSuit(h); const cs = h.filter(c => c.s === s).sort((a, b) => a.r - b.r);
        if (cur.p === partner(p) && st.trick.length === 3) { const d = L.filter(c => c.r === 10)[0] || L.slice().sort((a, b) => a.r - b.r)[0]; return { type: 'play', id: d.id } }
        return { type: 'play', id: (cs.find(c => c.r !== 10) || cs[0]).id };
      }
      const c = botTrick({ hand: h, legal: L, trick: st.trick, trump: st.trump, n: 4, partner: partner(p), seen: st.seen, pts: c => c.r === 10 ? 10 : 0 });
      return { type: 'play', id: c.id };
    },
    fallback(st, p) { return st.phase === 'handEnd' ? { type: 'ready' } : { type: 'play', id: follow(st.hands[p], st.trick)[0].id } },
    view(st, p) {
      return {
        phase: st.phase, hand: sortHand(st.hands[p]), legal: st.phase === 'play' && st.turn === p ? follow(st.hands[p], st.trick).map(c => c.id) : null,
        counts: st.hands.map(h => h.length), turn: st.phase === 'trickEnd' ? -1 : st.turn, dealer: st.dealer, trick: st.trick,
        win: st.phase === 'trickEnd' ? trickWinner(st.trick, st.trump).c.id : null, trump: st.trump, tricks: st.tricks, tens: st.tens, score: st.score, res: st.res,
        waiting: st.waiting, over: st.phase === 'over', log: st.log, target: st.opts.target, toasts: st.toasts
      };
    },
    render(v, ctx) {
      turnSfx(v, ctx.prev); showToasts(v, ctx);
      const mt = team(v.me);
      const seats = v.names.map((_, p) => seatT(v, p, team(p) === mt ? 'Partner' : 'Opponent'));
      seats[v.me].badge = `Us: ${v.tens[mt]}×10 · ${v.tricks[mt]} tricks`;
      const info = `${trumpPill(v.trump)}<span class="pill">Points Us ${v.score[mt]} : ${v.score[1 - mt]} Them (to ${v.target})</span>`;
      const info2 = `<span class="pill" style="color:#7ff">Us 🔟×${v.tens[mt]} · ${v.tricks[mt]}T</span><span class="pill" style="color:#f9c">Them 🔟×${v.tens[1 - mt]} · ${v.tricks[1 - mt]}T</span>`;
      const msg = v.phase === 'play' ? (v.turn === v.me ? 'Aapki baari' : `${esc(v.names[v.turn])} ki baari`) : esc(v.log || '');
      let overlay = '';
      if (v.res && (v.phase === 'handEnd' || v.over)) {
        const r = v.res, tag = r.wash ? 'WHITEWASH! (+5)' : r.mk ? 'MENDIKOT! (+3)' : '(+1)';
        const body = `<p><b>${teamName(v, r.t)}</b> won with ${r.tens[r.t]} tens and ${r.tricks[r.t]} tricks — <b style="color:var(--gold)">${tag}</b></p>` + scoreTable(['Team', 'Points'], [[teamName(v, 0), v.score[0]], [teamName(v, 1), v.score[1]]]);
        overlay = v.over ? overEnd(v, ctx, `🏆 ${TN[r.t]} WINS THE MATCH`, body, r.t === mt) : readyOverlay(v, 'HAND RESULT', body, 'Next Hand');
      }
      ctx.el.innerHTML = tableHTML(v, { seats, center: trickHTML(v.trick, v, { win: v.win }), info, info2, msg, hand: handHTML(v.hand, { ok: v.legal ? new Set(v.legal) : null }), overlay });
    }
  });
  function mdeal(st) {
    const d = makeDeck(); st.dealer = (st.dealer + 1) % 4;
    st.hands = [0, 1, 2, 3].map(() => sortHand(d.splice(0, 13)));
    st.trump = null; st.trick = []; st.seen = []; st.tricks = [0, 0]; st.tens = [0, 0]; st.res = null; st.phase = 'play'; st.turn = (st.dealer + 1) % 4; st.log = ''; st.toasts = [];
  }

  /* ================= 29 ================= */
  const ORD = [7, 8, 12, 13, 10, 14, 9, 11];
  const rk29 = c => ORD.indexOf(c.r), pt29 = c => ({ 11: 3, 9: 2, 14: 1, 10: 1 }[c.r] || 0);
  const sort29 = h => sortHand(h, rk29);
  registerGame({
    id: 'twentynine', name: '29', icon: '🃏', cat: 'indian', tag: 'Twenty-Nine — bidding plus point-card tricks. Jacks and 9s rule.',
    players: { min: 4, max: 4, def: 4 }, opts: [{ k: 'target', label: 'Match to', ch: [[4, '±4'], [6, '±6']], def: 6 }],
    rules: `<b>4 players, 2 teams, 32 cards</b> (7 to A). Card order: <b>J &gt; 9 &gt; A &gt; 10 &gt; K &gt; Q &gt; 8 &gt; 7</b>.<ul><li>Points: J = 3, 9 = 2, A = 1, 10 = 1 (28 in total).</li><li>After 4 cards each, players bid (16–28) how many points their team will win. The highest bidder secretly picks trump; then 4 more cards each.</li><li>Follow suit if you can. If you can't, you may <b>reveal trump</b> — then you must play a trump if you have one. Before the reveal, trumps don't win.</li><li><b>Pair:</b> the player holding K+Q of trump when it is revealed changes the bid by 4 (−4 if on the bidding team, +4 if against).</li><li>Bidding team makes the bid: +1 game point, otherwise −1. First team to the target (or the opponents to −target) wins.</li></ul>`,
    setup(cfg) { const st = { opts: cfg.opts, dealer: rnd(4), gp: [0, 0] }; tdeal(st); return st },
    actors(st) { return ['bid', 'trump', 'play'].includes(st.phase) ? [st.turn] : st.phase === 'handEnd' ? st.waiting : [] },
    apply(st, p, a) {
      if (st.phase === 'bid') {
        if (a.type === 'pass') { st.passed[p] = true; st.log = `${st.names[p]} passed` }
        else if (a.type === 'bid') { if (!(a.v > st.hb && a.v >= 16 && a.v <= 28)) return 'Bid zyada honi chahiye'; st.hb = a.v; st.hbp = p; st.log = `${st.names[p]} bid ${a.v}` }
        else return 'Invalid';
        const active = [0, 1, 2, 3].filter(i => !st.passed[i]);
        if (st.hbp < 0 && active.length === 0) { st.hb = 16; st.hbp = st.dealer; st.log = `Sabne pass kiya — ${st.names[st.dealer]} (dealer) ko 16 lena pada` }
        if (st.hbp >= 0 && (active.length === 0 || (active.length === 1 && active[0] === st.hbp))) { st.phase = 'trump'; st.turn = st.hbp; return true }
        let t = p; do { t = (t + 1) % 4 } while (st.passed[t]); st.turn = t; return true;
      }
      if (st.phase === 'trump' && a.type === 'trump' && SUITS.includes(a.s)) {
        st.trump = a.s; st.bidder = p; st.bid = st.hb;
        for (let i = 0; i < 4; i++) st.hands[i] = sort29(st.hands[i].concat(st.rest.splice(0, 4)));
        st.phase = 'play'; st.turn = (st.dealer + 1) % 4; st.log = `${st.names[p]} ne ${st.hb} ki bid jeeti`; return true;
      }
      if (st.phase === 'play' && a.type === 'reveal') {
        if (st.revealed || !canReveal(st, p)) return 'Abhi reveal nahi kar sakte';
        reveal(st, p); return true;
      }
      if (st.phase === 'play' && a.type === 'play') {
        const L = legal29(st, p), c = L.find(x => x.id === a.id); if (!c) return 'Ye card nahi chal sakte';
        removeId(st.hands[p], c.id); st.trick.push({ p, c }); st.seen.push(key(c)); st.mustTrump = -1;
        if (st.trick.length === 4) st.phase = 'trickEnd'; else st.turn = (p + 1) % 4; return true;
      }
      if (st.phase === 'handEnd' && a.type === 'ready') { if (gateReady(st, p)) tdeal(st); return true }
      return 'Invalid';
    },
    auto(st) {
      if (st.phase === 'trickEnd') return {
        delay: 1100, run(st) {
          const w = trickWinner(st.trick, st.revealed ? st.trump : null, rk29).p;
          st.pts[team(w)] += st.trick.reduce((a, t) => a + pt29(t.c), 0); st.tricks[team(w)]++;
          st.trick = []; st.turn = w; st.phase = 'play';
          if (st.hands[w].length === 0) {
            const bt = team(st.bidder), made = st.pts[bt] >= st.bid;
            st.gp[bt] += made ? 1 : -1;
            st.res = { bt, made, pts: st.pts.slice(), bid: st.bid, bidder: st.bidder };
            const T = st.opts.target; st.phase = st.gp.some(g => Math.abs(g) >= T) ? 'over' : 'handEnd'; if (st.phase === 'handEnd') gateOpen(st);
          }
        }
      };
      if (st.phase === 'handEnd' && !st.waiting.length) return { delay: 200, run: tdeal };
      return null;
    },
    bot(st, p) {
      if (st.phase === 'handEnd') return { type: 'ready' };
      const h = st.hands[p];
      if (st.phase === 'bid') {
        const s = bestSuit(h, c => pt29(c) * 3 + rk29(c));
        const est = 13 + h.reduce((a, c) => a + pt29(c), 0) * 1.3 + h.filter(c => c.s === s).length * 1.6 + (h.some(c => c.r === 11) ? 1 : 0);
        const mx = Math.min(24, Math.round(est)), pv = st.hb;
        const partnerHolds = st.hbp === partner(p);
        if (!partnerHolds && pv + 1 <= mx && pv + 1 >= 16) return { type: 'bid', v: Math.max(16, pv + 1) };
        return { type: 'pass' };
      }
      if (st.phase === 'trump') return { type: 'trump', s: bestSuit(h, c => pt29(c) * 3 + rk29(c)) };
      if (!st.revealed && canReveal(st, p)) {
        const cur = trickWinner(st.trick, null, rk29);
        if (!(cur.p === partner(p) && st.trick.length === 3)) return { type: 'reveal' };
      }
      const L = legal29(st, p);
      const c = botTrick({ hand: h, legal: L, trick: st.trick, trump: st.revealed ? st.trump : null, n: 4, partner: partner(p), seen: st.seen, rk: rk29, pts: pt29, ranks: ORD });
      return { type: 'play', id: c.id };
    },
    fallback(st, p) { return st.phase === 'bid' ? { type: 'pass' } : st.phase === 'trump' ? { type: 'trump', s: 'S' } : st.phase === 'handEnd' ? { type: 'ready' } : { type: 'play', id: legal29(st, p)[0].id } },
    view(st, p) {
      const myTurn = st.turn === p;
      return {
        phase: st.phase, hand: sort29(st.hands[p]), legal: st.phase === 'play' && myTurn ? legal29(st, p).map(c => c.id) : null,
        canReveal: st.phase === 'play' && myTurn && !st.revealed && canReveal(st, p), counts: st.hands.map(h => h.length),
        turn: st.phase === 'trickEnd' ? -1 : st.turn, dealer: st.dealer, trick: st.trick,
        win: st.phase === 'trickEnd' ? trickWinner(st.trick, st.revealed ? st.trump : null, rk29).c.id : null,
        trump: (st.revealed || p === st.bidder) ? st.trump : null, revealed: st.revealed, bidder: st.bidder, bid: st.bid, hb: st.hb, hbp: st.hbp, passed: st.passed,
        pts: st.pts, gp: st.gp, res: st.res, waiting: st.waiting, over: st.phase === 'over', log: st.log, target: st.opts.target, toasts: st.toasts, pair: st.pair
      };
    },
    render(v, ctx) {
      turnSfx(v, ctx.prev); showToasts(v, ctx);
      const mt = team(v.me);
      const seats = v.names.map((_, p) => seatT(v, p, v.phase === 'bid' ? (v.passed[p] ? 'Pass' : v.hbp === p ? 'Bid ' + v.hb : '…') : p === v.bidder ? `Bidder ${v.bid}` : (team(p) === mt ? 'Partner' : 'Opponent')));
      seats[v.me].badge = v.phase === 'bid' ? (v.passed[v.me] ? 'Passed' : v.hbp === v.me ? 'Bid ' + v.hb : '') : `Us ${v.pts[mt]} pts`;
      const tp = v.phase === 'bid' ? '<span class="pill">Bidding…</span>' : v.revealed ? trumpPill(v.trump) : v.trump ? `<span class="pill">Trump (secret) <span class="trump ${isRed(v.trump) ? 'r' : ''}">${SYM[v.trump]}</span></span>` : trumpPill(null, true);
      const info = `${tp}<span class="pill">Game Us ${v.gp[mt]} : ${v.gp[1 - mt]} Them</span>`;
      const info2 = v.bid ? `<span class="pill">Bid ${v.bid} by ${esc(v.names[v.bidder])}</span><span class="pill" style="color:#7ff">Us ${v.pts[mt]}</span><span class="pill" style="color:#f9c">Them ${v.pts[1 - mt]}</span>` : '';
      let msg = v.phase === 'bid' ? (v.turn === v.me ? 'Bid karo ya pass' : `${esc(v.names[v.turn])} soch raha hai…`) : v.phase === 'trump' ? (v.turn === v.me ? 'Secret trump chuno' : `${esc(v.names[v.turn])} trump chun raha hai…`) : v.phase === 'play' ? (v.turn === v.me ? (v.canReveal ? 'Suit nahi hai — card chalo ya trump reveal karo' : 'Aapki baari') : `${esc(v.names[v.turn])} ki baari`) : esc(v.log || '');
      let bar = '';
      if (v.phase === 'bid' && v.turn === v.me) {
        const opts = []; for (let b = Math.max(16, v.hb + 1); b <= 28 && opts.length < 7; b++) opts.push(b);
        bar = `<button class="btn sm red" ${A({ type: 'pass' })}>Pass</button>` + opts.map(b => `<button class="btn sm" ${A({ type: 'bid', v: b })}>${b}</button>`).join('');
      } else if (v.phase === 'trump' && v.turn === v.me) bar = suitPicker(v.hand, 'Secret trump');
      else if (v.canReveal) bar = `<button class="btn gold sm" ${A({ type: 'reveal' })}>🔓 Reveal Trump</button>`;
      let overlay = '';
      if (v.res && (v.phase === 'handEnd' || v.over)) {
        const r = v.res;
        const body = `<p>${esc(v.names[r.bidder])} (${TN[r.bt]}) bid <b>${r.bid}</b> and scored <b>${r.pts[r.bt]}</b> — ${r.made ? '<b class="pos">MADE IT (+1)</b>' : '<b class="neg">FAILED (−1)</b>'}</p>` + scoreTable(['Team', 'Points', 'Game'], [[teamName(v, 0), v.res.pts[0], v.gp[0]], [teamName(v, 1), v.res.pts[1], v.gp[1]]]);
        const wt = v.gp[0] >= v.target || v.gp[1] <= -v.target ? 0 : 1;
        overlay = v.over ? overEnd(v, ctx, `🏆 ${TN[wt]} WINS THE MATCH`, body, wt === mt) : readyOverlay(v, 'HAND RESULT', body, 'Next Hand');
      }
      ctx.el.innerHTML = tableHTML(v, { seats, center: trickHTML(v.trick, v, { win: v.win }), info, info2, msg, hand: handHTML(v.hand, { ok: v.legal ? new Set(v.legal) : null }), bar, overlay });
    }
  });
  function canReveal(st, p) { return st.trick.length > 0 && !st.hands[p].some(c => c.s === st.trick[0].c.s) }
  function reveal(st, p) {
    st.revealed = true; st.mustTrump = p;
    let msg = `${st.names[p]} ne trump reveal kiya: ${SUITNAME[st.trump]} ${SYM[st.trump]}`;
    for (let i = 0; i < 4; i++) {
      const h = st.hands[i];
      if (h.some(c => c.s === st.trump && c.r === 13) && h.some(c => c.s === st.trump && c.r === 12)) {
        const same = team(i) === team(st.bidder); st.bid = Math.max(16, Math.min(28, st.bid + (same ? -4 : 4)));
        st.pair = i; msg += ` · ${st.names[i]} ke paas PAIR (K+Q) — bid ab ${st.bid}`;
      }
    }
    st.log = msg; toastAll(st, msg);
  }
  function legal29(st, p) {
    const h = st.hands[p]; if (!st.trick.length) return h.slice();
    const f = h.filter(c => c.s === st.trick[0].c.s); if (f.length) return f;
    if (st.mustTrump === p) { const t = h.filter(c => c.s === st.trump); if (t.length) return t }
    return h.slice();
  }
  function tdeal(st) {
    const d = makeDeck({ ranks: [7, 8, 9, 10, 11, 12, 13, 14] }); st.dealer = (st.dealer + 1) % 4;
    st.hands = [0, 1, 2, 3].map(() => sort29(d.splice(0, 4))); st.rest = d;
    st.trump = null; st.revealed = false; st.bidder = -1; st.bid = 0; st.hb = 15; st.hbp = -1; st.passed = [false, false, false, false]; st.mustTrump = -1; st.pair = -1;
    st.trick = []; st.seen = []; st.pts = [0, 0]; st.tricks = [0, 0]; st.res = null; st.phase = 'bid'; st.turn = (st.dealer + 1) % 4; st.log = ''; st.toasts = [];
  }
})();

/* host-side toasts shown on every device (stamped so each is shown once) */
function toastAll(st, m) { st.toasts = (st.toasts || []).slice(-3); st.toasts.push({ k: Date.now() + Math.random(), m }) }
const _seenToasts = new Set();
function showToasts(v) { (v.toasts || []).forEach(t => { if (!_seenToasts.has(t.k)) { _seenToasts.add(t.k); toast(t.m) } }) }
