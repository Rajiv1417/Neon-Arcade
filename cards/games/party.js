/* Party games: Bhabhi (Thulla), Teen Patti, Andar Bahar */
(function () {
  const again = (v, title, body, ctx, win) => { if (!ctx.prev?.over) sfx(win ? 'win' : 'lose'); return `<div class="mdl"><h3>${title}</h3><div class="rules">${body}</div><div class="bt">${v.me === 0 ? `<button class="btn pri" ${A({ type: 'rematch' })}>Play Again</button>` : '<span class="mut">Host naya game shuru karega</span>'}</div></div>` };

  /* ================= BHABHI ================= */
  registerGame({
    id: 'bhabhi', name: 'Bhabhi', icon: '😵', cat: 'indian', tag: 'Thulla / Getaway — get rid of your cards. Last one holding cards is the Bhabhi!',
    players: { min: 3, max: 6, def: 4 }, botDelay: 650,
    rules: `<b>3–6 players.</b> All 52 cards are dealt.<ul><li>Whoever holds <b>A♠</b> starts by playing it.</li><li>Everyone must follow the led suit. If all follow, the cards are thrown away and the highest card's owner leads next.</li><li>If someone can't follow, they play any card — a <b>Thulla!</b> The trick stops at once and the player with the highest card of the led suit <b>picks up all the cards</b>, then leads.</li><li>Run out of cards and you escape. The last player left holding cards is the <b>Bhabhi</b>.</li></ul>`,
    setup(cfg) { const st = { losses: Array(cfg.n).fill(0) }; bdeal(st, cfg.n); return st },
    actors(st) { return st.phase === 'play' ? [st.turn] : [] },
    apply(st, p, a) {
      if (st.phase !== 'play' || a.type !== 'play') return 'Invalid';
      const L = blegal(st, p), c = L.find(x => x.id === a.id); if (!c) return st.first ? 'Pehle A♠ chalo' : 'Same suit follow karo';
      removeId(st.hands[p], c.id); st.first = false;
      const led = st.trick.length ? st.trick[0].c.s : c.s;
      st.trick.push({ p, c });
      if (c.s !== led) { st.phase = 'thulla'; st.log = `THULLA! ${st.names[p]} ne ${cardText(c)} maara` ; sfx('lose'); return true }
      const nxt = nextIn(st, p);
      if (nxt === st.trick[0].p || nxt < 0) st.phase = 'clear'; else st.turn = nxt;
      return true;
    },
    auto(st) {
      if (st.phase === 'thulla' || st.phase === 'clear') return {
        delay: st.phase === 'thulla' ? 1500 : 900, run(st) {
          const led = st.trick[0].c.s, hi = st.trick.filter(t => t.c.s === led).sort((a, b) => b.c.r - a.c.r)[0].p;
          if (st.phase === 'thulla') { st.hands[hi] = sortHand(st.hands[hi].concat(st.trick.map(t => t.c))); st.log = `${st.names[hi]} ne ${st.trick.length} cards uthaye 😬` }
          else st.log = 'Sabne follow kiya — cards discard';
          st.trick = []; st.phase = 'play';
          const act = st.hands.map((h, i) => h.length ? i : -1).filter(i => i >= 0);
          st.hands.forEach((h, i) => { if (!h.length && !st.out.includes(i)) st.out.push(i) });
          if (act.length <= 1) { const b = act[0] ?? hi; st.bhabhi = b; st.losses[b]++; st.phase = 'over'; return }
          st.turn = st.hands[hi].length ? hi : nextIn(st, hi);
        }
      };
      return null;
    },
    bot(st, p) {
      const L = blegal(st, p), h = st.hands[p];
      if (L.length === 1) return { type: 'play', id: L[0].id };
      if (!st.trick.length) {
        const cnt = s => h.filter(c => c.s === s).length;
        const s = SUITS.filter(s => cnt(s)).sort((a, b) => cnt(b) - cnt(a))[0];
        return { type: 'play', id: h.filter(c => c.s === s).sort((a, b) => a.r - b.r)[0].id };
      }
      const led = st.trick[0].c.s;
      if (!h.some(c => c.s === led)) return { type: 'play', id: h.slice().sort((a, b) => b.r - a.r)[0].id };
      const hi = Math.max(...st.trick.filter(t => t.c.s === led).map(t => t.c.r));
      const lastToPlay = nextIn(st, p) === st.trick[0].p;
      if (lastToPlay) return { type: 'play', id: L.sort((a, b) => b.r - a.r)[0].id };
      const under = L.filter(c => c.r < hi).sort((a, b) => b.r - a.r);
      return { type: 'play', id: (under[0] || L.sort((a, b) => a.r - b.r)[0]).id };
    },
    fallback(st, p) { return { type: 'play', id: blegal(st, p)[0].id } },
    view(st, p) {
      return { phase: st.phase, hand: sortHand(st.hands[p]), legal: st.phase === 'play' && st.turn === p ? blegal(st, p).map(c => c.id) : null, counts: st.hands.map(h => h.length), turn: st.phase === 'play' ? st.turn : -1, trick: st.trick, out: st.out, bhabhi: st.bhabhi, losses: st.losses, over: st.phase === 'over', log: st.log, thulla: st.phase === 'thulla' };
    },
    render(v, ctx) {
      turnSfx(v, ctx.prev);
      const seats = v.names.map((_, p) => ({ badge: v.out.includes(p) ? `✅ Escaped #${v.out.indexOf(p) + 1}` : `${v.counts[p]} cards`, turn: v.turn === p, out: v.out.includes(p) }));
      const msg = v.thulla ? '💥 ' + esc(v.log) : v.phase === 'play' ? (v.turn === v.me ? (v.legal?.length === v.hand.length && v.trick.length ? 'Suit nahi hai — THULLA maaro!' : 'Aapki baari') : `${esc(v.names[v.turn])} ki baari`) : esc(v.log || '');
      const info = `<span class="pill">Left in game: ${v.counts.filter(c => c).length}</span>`;
      const info2 = `<span class="pill">Bhabhi count: ${v.losses[v.me]}</span>`;
      let overlay = '';
      if (v.over) {
        const order = v.out.map((p, i) => `${i + 1}. ${esc(v.names[p])}`).join('<br>');
        overlay = again(v, `😵 ${esc(v.names[v.bhabhi])} is the BHABHI!`, `<p>Escape order:<br>${order}</p>` + scoreTable(['Player', 'Times Bhabhi'], v.names.map((n, p) => [esc(n), v.losses[p]])), ctx, v.bhabhi !== v.me);
      }
      ctx.el.innerHTML = tableHTML(v, { seats, center: trickHTML(v.trick, v), info, info2, msg, hand: handHTML(v.hand, { ok: v.legal ? new Set(v.legal) : null }), overlay });
    }
  });
  function nextIn(st, p) { for (let i = 1; i <= st.n; i++) { const q = (p + i) % st.n; if (st.hands[q].length || st.trick.some(t => t.p === q) && false) return q } return -1 }
  function blegal(st, p) {
    const h = st.hands[p];
    if (st.first) { const a = h.filter(c => c.s === 'S' && c.r === 14); if (a.length) return a }
    if (!st.trick.length) return h.slice();
    const f = h.filter(c => c.s === st.trick[0].c.s); return f.length ? f : h.slice();
  }
  function bdeal(st, n) {
    st.n = n; const d = makeDeck(); st.hands = Array.from({ length: n }, () => []);
    d.forEach((c, i) => st.hands[i % n].push(c)); st.hands = st.hands.map(h => sortHand(h));
    st.turn = st.hands.findIndex(h => h.some(c => c.s === 'S' && c.r === 14)); st.first = true;
    st.trick = []; st.out = []; st.bhabhi = -1; st.phase = 'play'; st.log = '';
  }
  // trick completion must respect players who ran out mid-trick: nextIn skips empty hands, and the trick ends when we wrap to the leader
  const _apply = GAMES.bhabhi.apply;
  GAMES.bhabhi.apply = function (st, p, a) {
    const r = _apply(st, p, a);
    if (r === true && st.phase === 'play' && st.trick.length) {
      // if everyone still holding cards (plus those who already played) has played, close the trick
      const played = new Set(st.trick.map(t => t.p));
      const pending = st.hands.map((h, i) => i).filter(i => !played.has(i) && st.hands[i].length);
      if (!pending.length) st.phase = 'clear';
      else { let t = p; do { t = (t + 1) % st.n } while (played.has(t) || !st.hands[t].length); st.turn = t }
    }
    return r;
  };

  /* ================= TEEN PATTI ================= */
  const CAT = ['', 'High Card', 'Pair', 'Color', 'Sequence', 'Pure Sequence', 'Trail'];
  function tpValue(cs) {
    const r = cs.map(c => c.r).sort((a, b) => b - a), fl = cs.every(c => c.s === cs[0].s);
    const seq = (r[0] - r[1] === 1 && r[1] - r[2] === 1) || (r[0] === 14 && r[1] === 3 && r[2] === 2);
    const sh = r[0] === 14 && r[1] === 13 ? 15 : (r[0] === 14 && r[1] === 3) ? 14 : r[0];
    if (r[0] === r[2]) return [6, r[0]];
    if (seq && fl) return [5, sh];
    if (seq) return [4, sh];
    if (fl) return [3, ...r];
    if (r[0] === r[1] || r[1] === r[2]) { const pr = r[1], k = r[0] === r[1] ? r[2] : r[0]; return [2, pr, k] }
    return [1, ...r];
  }
  const cmpV = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d } return 0 };
  const strength = cs => { const v = tpValue(cs); return v[0] >= 3 ? .75 + v[0] * .04 : v[0] === 2 ? .45 + v[1] / 60 : (v[1] - 5) / 22 };
  registerGame({
    id: 'teenpatti', name: 'Teen Patti', icon: '🎴', cat: 'indian', tag: 'Fast three-card betting rounds — blind, chaal, show. Virtual chips only.',
    players: { min: 3, max: 6, def: 5 }, botDelay: 900,
    opts: [{ k: 'boot', label: 'Boot amount', ch: [[10, '10'], [50, '50'], [100, '100']], def: 10 }],
    rules: `<b>3–6 players, 3 cards each.</b> Everyone puts the boot in the pot.<ul><li>You start <b>Blind</b>. Blind players bet 1× the stake (or 2× to raise). After you <b>See</b> your cards you bet 2× (or 4× to raise).</li><li><b>Pack</b> to fold. With 2 players left anyone can ask for a <b>Show</b>. A seen player can ask the previous seen player for a <b>Side show</b> — the weaker hand packs.</li><li>Hand ranks: <b>Trail</b> (three of a kind) &gt; <b>Pure Sequence</b> &gt; <b>Sequence</b> &gt; <b>Color</b> &gt; <b>Pair</b> &gt; High card. A-K-Q is the top sequence, then A-2-3.</li><li>Pot limit: when the pot reaches 256× boot, all remaining hands are shown. Chips are virtual; broke players get a free rebuy.</li></ul>`,
    setup(cfg) { const st = { boot: cfg.opts.boot, chips: Array(cfg.n).fill(cfg.opts.boot * 100), dealer: rnd(cfg.n) }; st.n = cfg.n; tpdeal(st); return st },
    anytime(st, p, a) { return a.type === 'see' && st.phase === 'bet' && !st.packed[p] && !st.seen[p] },
    actors(st) { return st.phase === 'bet' ? [st.turn] : st.phase === 'side' ? [st.sideTo] : st.phase === 'end' ? st.waiting : [] },
    apply(st, p, a) {
      if (st.phase === 'end' && a.type === 'ready') { if (gateReady(st, p)) tpdeal(st); return true }
      if (st.phase === 'side') {
        if (a.type !== 'side_ok' && a.type !== 'side_no') return 'Invalid';
        const req = st.sideFrom;
        if (a.type === 'side_no') { st.log = `${st.names[p]} ne side show mana kiya`; st.phase = 'bet'; nextTurn(st, req); return true }
        const c = cmpV(tpValue(st.hands[req]), tpValue(st.hands[p]));
        const loser = c > 0 ? p : req; st.packed[loser] = true; st.shown.push(req, p);
        st.log = `Side show: ${st.names[loser]} pack hua`; st.phase = 'bet'; checkEnd(st) || nextTurn(st, req); return true;
      }
      if (st.phase !== 'bet') return 'Invalid';
      if (a.type === 'see') { if (st.seen[p]) return 'Already seen'; st.seen[p] = true; st.log = `${st.names[p]} ne cards dekhe`; return true }
      if (a.type === 'pack') { st.packed[p] = true; st.log = `${st.names[p]} packed`; checkEnd(st) || nextTurn(st, p); return true }
      const mult = st.seen[p] ? 2 : 1;
      if (a.type === 'chaal' || a.type === 'raise') {
        if (a.type === 'raise') { if (st.stake * 2 > st.boot * 32) return 'Max stake'; st.stake *= 2 }
        pay(st, p, st.stake * mult); st.last[p] = a.type === 'raise' ? 'Raise' : 'Chaal'; st.log = `${st.names[p]}: ${st.last[p]} ${st.stake * mult}`;
        if (st.pot >= st.boot * 256) { showdown(st, actives(st)); return true }
        nextTurn(st, p); return true;
      }
      if (a.type === 'show') {
        const act = actives(st); if (act.length !== 2) return 'Show sirf 2 players bachne par';
        pay(st, p, st.stake * mult); const o = act.find(x => x !== p);
        showdown(st, [p, o], p); return true;
      }
      if (a.type === 'side') {
        const prev = prevActive(st, p); if (!st.seen[p] || prev < 0 || !st.seen[prev] || actives(st).length < 3) return 'Side show possible nahi';
        pay(st, p, st.stake * 2); st.sideFrom = p; st.sideTo = prev; st.phase = 'side'; st.log = `${st.names[p]} ne ${st.names[prev]} se side show maanga`; return true;
      }
      return 'Invalid';
    },
    auto(st) { if (st.phase === 'end' && !st.waiting.length) return { delay: 300, run: tpdeal }; return null },
    bot(st, p) {
      if (st.phase === 'end') return { type: 'ready' };
      const s = strength(st.hands[p]);
      if (st.phase === 'side') return { type: Math.random() < (s > .5 ? .8 : .4) ? 'side_ok' : 'side_no' };
      const act = actives(st), risk = st.stake / st.boot;
      if (!st.seen[p]) {
        if (st.blindRounds[p] < 2 + rnd(3) && risk < 16) { st.blindRounds[p]++; return { type: Math.random() < .2 && risk < 8 ? 'raise' : 'chaal' } }
        return { type: 'see' };
      }
      if (act.length === 2 && (s > .55 || risk >= 8) && Math.random() < .5 + s / 2) return { type: 'show' };
      if (s < .25 && (risk > 2 || Math.random() < .5)) return { type: 'pack' };
      if (s < .45 && risk > 6 && Math.random() < .6) return { type: 'pack' };
      if (s > .78 && risk < 16 && Math.random() < .5) return { type: 'raise' };
      const prev = prevActive(st, p);
      if (act.length >= 3 && prev >= 0 && st.seen[prev] && s > .45 && s < .75 && Math.random() < .2) return { type: 'side' };
      return { type: 'chaal' };
    },
    fallback(st, p) { return st.phase === 'end' ? { type: 'ready' } : st.phase === 'side' ? { type: 'side_no' } : { type: 'pack' } },
    view(st, p) {
      const end = st.phase === 'end', act = actives(st), prev = prevActive(st, p);
      const showOf = q => q === p ? st.seen[p] || end : end && (st.showAll || st.shown.includes(q));
      return {
        phase: st.phase, turn: st.phase === 'bet' ? st.turn : st.phase === 'side' ? st.sideTo : -1, hands: st.hands.map((h, q) => showOf(q) ? h : null),
        mine: st.seen[p] || end ? st.hands[p] : null, seen: st.seen, packed: st.packed, chips: st.chips, pot: st.pot, stake: st.stake, boot: st.boot, last: st.last, dealer: st.dealer,
        canShow: act.length === 2, canSide: act.length >= 3 && st.seen[p] && prev >= 0 && st.seen[prev], sideReq: st.phase === 'side' && st.sideTo === p ? st.sideFrom : -1,
        res: st.res, waiting: st.waiting, log: st.log, cat: st.seen[p] || end ? CAT[tpValue(st.hands[p])[0]] : ''
      };
    },
    render(v, ctx) {
      if (ctx.prev && v.pot > ctx.prev.pot) sfx('chip'); if (v.turn === v.me && ctx.prev?.turn !== v.me) sfx('turn');
      const seats = v.names.map((_, p) => ({ badge: `<span class="coin">⛁ ${v.chips[p]}</span> · ${v.packed[p] ? 'Packed' : v.seen[p] ? 'Seen' : 'Blind'}`, turn: v.turn === p, out: v.packed[p], dealer: v.dealer === p }));
      let center = '';
      for (let p = 0; p < v.n; p++) {
        if (p === v.me) continue;
        const xy = seatXY(p, v), x = Math.max(24, Math.min(76, xy.x)), y = xy.y + 11;
        const shown = !!v.hands[p], sc = shown ? .62 : .5;
        center += `<div style="position:absolute;left:calc(${x}% - var(--tcw)*${shown ? .75 : .55});top:calc(${y}% - var(--tcw)*.35);display:flex">${[0, 1, 2].map(i => `<div style="margin-left:${i ? `calc(var(--tcw)*-${shown ? .3 : .38})` : 0}">${cardHTML(v.hands[p]?.[i], { back: !shown, noid: true, style: `--cw:calc(var(--tcw)*${sc})`, cls: v.packed[p] ? 'dim' : '' })}</div>`).join('')}</div>`;
      }
      center += `<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);text-align:center"><div style="font-size:11px;font-weight:800;color:#ffffffaa;letter-spacing:.1em">POT</div><div class="coin" style="font-size:26px">⛁ ${v.pot}</div><div style="font-size:11px;color:#ffffffaa">Stake ${v.stake}</div></div>`;
      const mine = v.mine ? sortHand(v.mine) : [{ id: 'x1' }, { id: 'x2' }, { id: 'x3' }];
      const hand = `<div class="hand" style="--hcw:${Math.min(84, Math.round(innerWidth / 5))}px;gap:6px">${mine.map(c => cardHTML(v.mine ? c : null, { back: !v.mine, noid: true, cls: v.packed[v.me] ? 'dim' : '' })).join('')}</div>`;
      const my = v.turn === v.me && v.phase === 'bet', mult = v.seen[v.me] ? 2 : 1;
      let bar = '';
      if (v.sideReq >= 0) bar = `<span style="font-weight:800;font-size:13px">${esc(v.names[v.sideReq])} side show maang raha hai</span><button class="btn sm pri" ${A({ type: 'side_ok' })}>Accept</button><button class="btn sm" ${A({ type: 'side_no' })}>Deny</button>`;
      else if (my) bar = [
        !v.seen[v.me] ? `<button class="btn sm gold" ${A({ type: 'see' })}>👀 See</button>` : '',
        `<button class="btn sm red" ${A({ type: 'pack' })}>Pack</button>`,
        `<button class="btn sm pri" ${A({ type: 'chaal' })}>${v.seen[v.me] ? 'Chaal' : 'Blind'} ${v.stake * mult}</button>`,
        v.stake * 2 <= v.boot * 32 ? `<button class="btn sm" ${A({ type: 'raise' })}>Raise ${v.stake * 2 * mult}</button>` : '',
        v.canShow ? `<button class="btn sm gold" ${A({ type: 'show' })}>Show ${v.stake * mult}</button>` : '',
        v.canSide ? `<button class="btn sm" ${A({ type: 'side' })}>Side show</button>` : ''].join('');
      else if (!v.seen[v.me] && !v.packed[v.me] && v.phase === 'bet') bar = `<button class="btn sm gold" ${A({ type: 'see' })}>👀 See cards</button><span class="mut" style="font-size:12px">${esc(v.names[v.turn] || '')} ki baari</span>`;
      const msg = esc(v.log || (v.turn >= 0 ? `${v.names[v.turn]} ki baari` : ''));
      let overlay = '';
      if (v.phase === 'end' && v.res) {
        if (!ctx.prev || ctx.prev.phase !== 'end') sfx(v.res.w === v.me ? 'win' : 'lose');
        const rows = v.res.show.map(p => [esc(v.names[p]) + (p === v.res.w ? ' 🏆' : ''), v.hands[p] ? v.hands[p].map(cardText).join(' ') : '—', CAT[v.res.cats[p]] || '']);
        overlay = readyOverlay(v, `${esc(v.names[v.res.w])} wins ⛁ ${v.res.pot}`, (rows.length ? scoreTable(['Player', 'Cards', 'Hand'], rows) : '<p>Baaki sab ne pack kiya.</p>') + (v.res.rebuy.length ? `<p class="mut">Free rebuy: ${v.res.rebuy.map(p => esc(v.names[p])).join(', ')}</p>` : ''), 'Next Hand');
      }
      ctx.el.innerHTML = tableHTML(v, { seats, center, info: `<span class="pill">Boot ${v.boot}</span>`, info2: `<span class="pill coin">⛁ ${v.chips[v.me]}</span>${v.cat ? `<span class="pill">${v.cat}</span>` : ''}`, msg, hand, bar, overlay });
    }
  });
  const actives = st => st.packed.map((x, i) => x ? -1 : i).filter(i => i >= 0);
  function prevActive(st, p) { for (let i = 1; i < st.n; i++) { const q = (p - i + st.n) % st.n; if (!st.packed[q]) return q === p ? -1 : q } return -1 }
  function nextTurn(st, p) { let t = p; do { t = (t + 1) % st.n } while (st.packed[t]); st.turn = t }
  function pay(st, p, x) { x = Math.min(x, st.chips[p]); st.chips[p] -= x; st.pot += x }
  function checkEnd(st) { const a = actives(st); if (a.length === 1) { finish(st, a[0], []); return true } return false }
  function showdown(st, ps, asker) {
    let best = ps[0];
    for (const q of ps.slice(1)) { const c = cmpV(tpValue(st.hands[q]), tpValue(st.hands[best])); if (c > 0 || (c === 0 && best === asker)) best = q }
    st.showAll = true; finish(st, best, ps);
  }
  function finish(st, w, show) {
    const pot = st.pot; st.chips[w] += pot; st.pot = 0;
    const rebuy = []; st.chips.forEach((c, i) => { if (c < st.boot * 4) { st.chips[i] = st.boot * 100; rebuy.push(i) } });
    st.res = { w, pot, show, cats: st.hands.map(h => tpValue(h)[0]), rebuy }; st.phase = 'end'; st.log = `${st.names[w]} jeeta`; gateOpen(st);
  }
  function tpdeal(st) {
    const d = makeDeck(); st.dealer = (st.dealer + 1) % st.n;
    st.hands = Array.from({ length: st.n }, () => d.splice(0, 3));
    st.seen = Array(st.n).fill(false); st.packed = Array(st.n).fill(false); st.last = Array(st.n).fill(''); st.blindRounds = Array(st.n).fill(0);
    st.pot = 0; st.stake = st.boot; st.shown = []; st.showAll = false; st.res = null;
    for (let i = 0; i < st.n; i++) pay(st, i, st.boot);
    st.phase = 'bet'; st.turn = (st.dealer + 1) % st.n; st.log = 'Boot collected — game shuru';
  }

  /* ================= ANDAR BAHAR ================= */
  registerGame({
    id: 'andarbahar', name: 'Andar Bahar', icon: '🎲', cat: 'indian', tag: 'Quick zero-prep guessing rounds — will the match fall Andar or Bahar?',
    players: { min: 1, max: 6, def: 3 }, botDelay: 500,
    rules: `<ul><li>A <b>Joker card</b> is opened in the middle.</li><li>Everyone bets on <b>Andar</b> (inside) or <b>Bahar</b> (outside).</li><li>Cards are dealt one by one, alternating Andar → Bahar, until a card of the <b>same rank</b> as the Joker appears.</li><li>Andar win pays 0.9 : 1 (it gets the first card); Bahar win pays 1 : 1.</li><li>Chips are virtual; broke players get a free top-up.</li></ul>`,
    setup(cfg) { const st = { chips: Array(cfg.n).fill(1000), hist: [] }; st.n = cfg.n; abnew(st); return st },
    actors(st) { return st.phase === 'bet' ? st.bets.map((b, i) => b ? -1 : i).filter(i => i >= 0) : st.phase === 'end' ? st.waiting : [] },
    apply(st, p, a) {
      if (st.phase === 'end' && a.type === 'ready') { if (gateReady(st, p)) abnew(st); return true }
      if (st.phase === 'bet' && a.type === 'bet') {
        if (!['A', 'B'].includes(a.side) || ![10, 50, 100, 250].includes(a.amt)) return 'Invalid';
        const amt = Math.min(a.amt, st.chips[p]); st.chips[p] -= amt; st.bets[p] = { side: a.side, amt };
        if (st.bets.every(Boolean)) { st.phase = 'deal'; st.next = 'A' }
        return true;
      }
      return 'Invalid';
    },
    auto(st) {
      if (st.phase === 'deal') return {
        delay: st.andar.length + st.bahar.length ? 480 : 900, run(st) {
          const c = st.deck.pop(); (st.next === 'A' ? st.andar : st.bahar).push(c);
          if (c.r === st.joker.r) {
            const w = st.next; st.win = w; st.phase = 'end';
            st.bets.forEach((b, p) => { if (b.side === w) st.chips[p] += b.amt + Math.floor(b.amt * (w === 'A' ? .9 : 1)) ; if (st.chips[p] < 10) st.chips[p] = 1000 });
            st.hist.unshift(w); st.hist = st.hist.slice(0, 12); gateOpen(st);
          } else st.next = st.next === 'A' ? 'B' : 'A';
        }
      };
      if (st.phase === 'end' && !st.waiting.length) return { delay: 300, run: abnew };
      return null;
    },
    bot(st, p) { if (st.phase === 'end') return { type: 'ready' }; return { type: 'bet', side: Math.random() < .5 ? 'A' : 'B', amt: [10, 50, 100][rnd(3)] } },
    fallback() { return { type: 'ready' } },
    view(st, p) { return { phase: st.phase, joker: st.joker, andar: st.andar, bahar: st.bahar, bets: st.bets, chips: st.chips, win: st.win, hist: st.hist, waiting: st.waiting, turn: -1, myBet: st.bets[p] } },
    render(v, ctx) {
      const pl = ctx.prev; if (pl && (v.andar.length + v.bahar.length) > (pl.andar.length + pl.bahar.length)) sfx('deal');
      if (v.phase === 'end' && pl?.phase !== 'end') sfx(v.myBet?.side === v.win ? 'win' : 'lose');
      const sel = S._abAmt || 50;
      const seats = v.names.map((_, p) => ({ badge: `<span class="coin">⛁ ${v.chips[p]}</span>${v.bets[p] ? ` · ${v.bets[p].side === 'A' ? 'Andar' : 'Bahar'} ${v.bets[p].amt}` : ' · betting…'}`, turn: !v.bets[p] && v.phase === 'bet' }));
      const pile = (cs, lab, side) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0"><div class="arc" style="font-size:12px;color:${side === 'A' ? '#7ff' : '#f9c'}">${lab} ${v.win === side ? '🏆' : ''}</div><div style="position:relative;height:calc(var(--tcw)*1.45);width:100%">${cs.slice(-5).map((c, i) => cardHTML(c, { from: 'abdeck', style: `position:absolute;left:${i * 12}%;top:0;--cw:var(--tcw)`, cls: c.r === v.joker.r ? 'hl' : '' })).join('')}</div><div class="mut" style="font-size:11px">${cs.length} card${cs.length === 1 ? '' : 's'}</div></div>`;
      const center = `<div style="position:absolute;left:22%;right:22%;top:30%;bottom:6%;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:14px">
        <div style="display:flex;align-items:flex-end;gap:12px"><div id="abdeck">${cardHTML(null, { back: true, noid: true, style: '--cw:calc(var(--tcw)*.8)' })}</div><div style="text-align:center"><div class="mut arc" style="font-size:10px;margin-bottom:3px">JOKER</div>${cardHTML(v.joker, { style: '--cw:var(--tcw)' })}</div></div>
        <div style="display:flex;width:100%;gap:10px">${pile(v.andar, 'ANDAR', 'A')}${pile(v.bahar, 'BAHAR', 'B')}</div></div>`;
      let bar = '';
      if (v.phase === 'bet' && !v.myBet) bar = [10, 50, 100, 250].map(x => `<button class="chip ${sel === x ? 'on' : ''}" ${A({ local: 'amt', amt: x })}>⛁ ${x}</button>`).join('') + `<button class="btn sm" style="border-color:#00f0ff88" ${A({ type: 'bet', side: 'A', amt: sel })}>ANDAR</button><button class="btn sm" style="border-color:#ff2d9588" ${A({ type: 'bet', side: 'B', amt: sel })}>BAHAR</button>`;
      else if (v.phase === 'bet') bar = '<span class="mut">Dusron ki bet ka wait…</span>';
      let overlay = '';
      if (v.phase === 'end') overlay = readyOverlay(v, `${v.win === 'A' ? 'ANDAR' : 'BAHAR'} WINS`, v.myBet ? (v.myBet.side === v.win ? `<p class="pos"><b>Aap jeete! +${Math.floor(v.myBet.amt * (v.win === 'A' ? .9 : 1))}</b></p>` : `<p class="neg"><b>Aap haare −${v.myBet.amt}</b></p>`) : '', 'Next Round');
      const info = `<span class="pill">History: ${v.hist.map(h => h === 'A' ? '<span style="color:#7ff">A</span>' : '<span style="color:#f9c">B</span>').join(' ') || '—'}</span>`;
      ctx.el.innerHTML = tableHTML(v, { seats, center, info, info2: `<span class="pill coin">⛁ ${v.chips[v.me]}</span>`, msg: v.phase === 'deal' ? 'Dealing…' : v.phase === 'bet' ? 'Andar ya Bahar? Bet lagao' : '', hand: '', bar, overlay });
    },
    local(a) { if (a.local === 'amt') { S._abAmt = a.amt; rerender() } }
  });
  function abnew(st) { st.deck = makeDeck(); st.joker = st.deck.pop(); st.andar = []; st.bahar = []; st.bets = Array(st.n).fill(null); st.win = null; st.phase = 'bet' }
})();
