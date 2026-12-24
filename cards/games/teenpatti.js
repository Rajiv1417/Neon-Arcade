/* Teen Patti */
(function () {
  const chipStack = (pot, boot) => { const n = Math.min(24, Math.max(3, Math.round(Math.sqrt(pot / boot) * 2.2))), C = ['#e5484d', '#2f7de1', '#1f9d61', '#1b1f63']; let h = ''; for (let i = 0; i < n; i++) { const k = i % 4, y = Math.floor(i / 4), x = 13 + k * 25; h += `<g transform="translate(${x} ${46 - y * 5 - (k === 1 || k === 2 ? 0 : 3)})"><ellipse cy="3.500" rx="12" ry="6" fill="#0005"/><path d="M-12 0v3.500a12 6 0 0 0 24 0V0z" fill="${C[k]}"/><path d="M-7 4.500v3.600M0 5.800v3.700M7 4.500v3.600" stroke="#fff" stroke-width="3"/><ellipse rx="12" ry="6" fill="${C[k]}"/><ellipse rx="12" ry="6" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="5 5"/><ellipse rx="7" ry="3.400" fill="#fff" opacity=".9"/></g>` } return `<svg viewBox="0 0 101 58" width="92">${h}</svg>` };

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
        mine: st.hands[p] && (st.seen[p] || end) ? st.hands[p] : null, seen: st.seen, packed: st.packed, chips: st.chips, pot: st.pot, stake: st.stake, boot: st.boot, last: st.last, dealer: st.dealer,
        canShow: act.length === 2, canSide: act.length >= 3 && st.seen[p] && prev >= 0 && st.seen[prev], sideReq: st.phase === 'side' && st.sideTo === p ? st.sideFrom : -1,
        res: st.res, waiting: st.waiting, log: st.log, cat: st.hands[p] && (st.seen[p] || end) ? CAT[tpValue(st.hands[p])[0]] : ''
      };
    },
    render(v, ctx) {
      if (ctx.prev && v.mine && !ctx.prev.mine && v.phase !== 'end') sfx('flip'); else if (ctx.prev && v.packed.some((x, i) => x && !ctx.prev.packed[i])) sfx('sweep'); if (!ctx.prev || ctx.prev.phase === 'end' && v.phase === 'bet') sfx('deal'); else if (v.pot > ctx.prev.pot) { sfx('chip'); const q = v.chips.findIndex((c, i) => c < ctx.prev.chips[i]); if (q >= 0) setTimeout(() => flyCoins(q === v.me ? $('.mybd .av', ctx.el) : $(`#st-${q} .av`, ctx.el), $('.potc', ctx.el)), 20) } if (v.turn === v.me && ctx.prev?.turn !== v.me) sfx('turn');
      const seats = v.names.map((_, p) => ({ badge: `<span class="coin"><i class="coi"></i>${v.chips[p]}</span> · ${v.packed[p] ? 'Packed' : v.seen[p] ? 'Seen' : 'Blind'}`, turn: v.turn === p, out: v.packed[p], dealer: v.dealer === p }));
      let center = '';
      for (let p = 0; p < v.n; p++) {
        if (p === v.me) continue;
        const xy = seatXY(p, v), x = xy.x, y = xy.y + (v.tv ? 16.5 : innerWidth < 560 ? 15 : 12);
        const shown = !!v.hands[p], sc = shown ? .62 : .5;
        center += `<div style="position:absolute;left:${x}%;transform:translateX(-50%);top:calc(${y}% - var(--tcw)*.35);display:flex">${[0, 1, 2].map(i => `<div style="margin-left:${i ? `calc(var(--tcw)*-${shown ? .3 : .38})` : 0}">${cardHTML(v.hands[p]?.[i], { back: !shown, noid: true, style: `--cw:calc(var(--tcw)*${sc})`, cls: v.packed[p] ? 'dim' : '' })}</div>`).join('')}</div>`;
      }
      center += `<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)${v.tv ? ` scale(${innerHeight / 400})` : ''};text-align:center"><div style="font-size:11px;font-weight:800;color:#ffffffaa;letter-spacing:.1em">POT</div><div class="potc">${chipStack(v.pot, v.boot)}</div><div class="coin" style="font-size:25px;line-height:1.1">${v.pot}</div><div style="font-size:11px;color:#ffffffaa">Stake ${v.stake}</div></div>`;
      const mine = v.mine ? sortHand(v.mine) : [{ id: 'x1' }, { id: 'x2' }, { id: 'x3' }];
      const hand = `<div class="hand" style="--hcw:${Math.min(84, Math.round(innerWidth / 5))}px;gap:6px">${mine.map(c => cardHTML(v.mine ? c : null, { back: !v.mine, noid: true, cls: (v.packed[v.me] ? 'dim' : '') + (v.mine && ctx.prev && !ctx.prev.mine ? ' flip' : '') })).join('')}</div>`;
      const my = v.turn === v.me && v.phase === 'bet', mult = v.seen[v.me] ? 2 : 1;
      let bar = '';
      if (v.sideReq >= 0) bar = `<span style="font-weight:800;font-size:13px">${esc(v.names[v.sideReq])} side show maang raha hai</span><button class="btn sm pri" ${A({ type: 'side_ok' })}>Accept</button><button class="btn sm" ${A({ type: 'side_no' })}>Deny</button>`;
      else if (my) bar = [
        !v.seen[v.me] ? `<button class="btn sm gold" ${A({ type: 'see' })}>See</button>` : '',
        `<button class="btn sm red" ${A({ type: 'pack' })}>Pack</button>`,
        `<button class="btn sm pri" ${A({ type: 'chaal' })}>${v.seen[v.me] ? 'Chaal' : 'Blind'} ${v.stake * mult}</button>`,
        v.stake * 2 <= v.boot * 32 ? `<button class="btn sm" ${A({ type: 'raise' })}>Raise ${v.stake * 2 * mult}</button>` : '',
        v.canShow ? `<button class="btn sm gold" ${A({ type: 'show' })}>Show ${v.stake * mult}</button>` : '',
        v.canSide ? `<button class="btn sm" ${A({ type: 'side' })}>Side show</button>` : ''].join('');
      else if (!v.seen[v.me] && !v.packed[v.me] && v.phase === 'bet') bar = `<button class="btn sm gold" ${A({ type: 'see' })}>See cards</button><span class="mut" style="font-size:12px">${esc(v.names[v.turn] || '')} ki baari</span>`;
      const msg = esc(v.log || (v.turn >= 0 ? `${v.names[v.turn]} ki baari` : ''));
      let overlay = '';
      if (v.phase === 'end' && v.res) {
        if (!ctx.prev || ctx.prev.phase !== 'end') { sfx('drum'); sfx(v.res.w === v.me || v.tv ? 'win' : 'lose', { d: .75 }) };
        const rows = v.res.show.map(p => [esc(v.names[p]) + (p === v.res.w ? '' : ''), v.hands[p] ? v.hands[p].map(cardText).join(' ') : '—', CAT[v.res.cats[p]] || '']);
        overlay = readyOverlay(v, `${esc(v.names[v.res.w])} wins <i class="coi"></i>${v.res.pot}`, (rows.length ? scoreTable(['Player', 'Cards', 'Hand'], rows) : '<p>Baaki sab ne pack kiya.</p>') + (v.res.rebuy.length ? `<p class="mut">Free rebuy: ${v.res.rebuy.map(p => esc(v.names[p])).join(', ')}</p>` : ''), 'Next Hand');
      }
      ctx.el.innerHTML = tableHTML(v, { seats, center, info: `<span class="pill">Boot ${v.boot}</span>`, info2: `<span class="pill coin"><i class="coi"></i>${v.chips[v.me]}</span>${v.cat ? `<span class="pill">${v.cat}</span>` : ''}`, msg, hand, bar, overlay });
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

})();
