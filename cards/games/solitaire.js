/* Solitaire family: Klondike, FreeCell, Spider — drag & drop + tap-to-move, undo, timer */
(function () {
  const V = c => c.r === 14 ? 1 : c.r;
  const red = c => isRed(c.s);
  function Sol(def) {
    let st, el, board, undo = [], t0 = 0, tick = null, moves = 0, drag = null, won = false;
    const P = id => st.piles[id];
    const snap = () => undo.push(JSON.stringify({ piles: st.piles, extra: st.extra, moves })), restore = s => { const o = JSON.parse(s); st.piles = o.piles; st.extra = o.extra; moves = o.moves };
    function newGame() {
      st = def.deal(store.get(def.id + '_opt', def.optDef)); undo = []; moves = 0; won = false; t0 = Date.now();
      clearInterval(tick); tick = setInterval(() => { const e = $('#solT'); if (e && !won) e.textContent = fmtT() }, 1000);
      draw(); sfx('deal');
    }
    const fmtT = () => { const s = Math.floor((Date.now() - t0) / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') };
    /* ----- layout ----- */
    let L = {};
    function layout() {
      const bw = board.clientWidth, bh = board.clientHeight;
      const W = Math.min(bw, 1000), H = bh;
      const side = def.id === 'spider' && H < 380 && W >= H * 1.9;
      const slots = side ? def.cols + 2 : def.cols;
      const gap = Math.max(3, Math.min(8, Math.round(W * .009)));
      const cwW = Math.floor((W - gap * (slots + 1)) / slots);
      const cwH = side
        ? Math.floor((H - gap * 2 - 8) / (1.42 * 2.15))
        : Math.floor((H - gap * 4 - 8) / (1.42 * 2.85));
      const cw = Math.max(24, Math.min(cwW, cwH)), ch = cw * 1.42;
      const usedW = cw * slots + gap * (slots + 1);
      const x0 = Math.max(0, (bw - usedW) / 2);
      L = {
        W: usedW, H, gap, cw, ch, x0, side,
        col: i => x0 + gap + i * (cw + gap),
        top: gap,
        tabY: side ? gap : gap * 2 + ch + gap
      };
    }
    function pilePos(id) { return def.pos(id, L) }
    function draw() {
      layout();
      const { cw, ch } = L, mini = cw < 54;
      let html = '';
      for (const id in st.piles) {
        const p = P(id), pos = pilePos(id); if (!pos) continue;
        html += `<div class="pc slot" data-slot="${id}" style="position:absolute;left:${pos.x}px;top:${pos.y}px;--cw:${cw}px">${pos.label || ''}</div>`;
        const offs = offsets(id);
        p.forEach((o, i) => {
          if (pos.fanLast && i < p.length - pos.fanLast) { if (i < p.length - 1 && i !== p.length - pos.fanLast - 1) return }
          const [dx, dy] = offs[i];
          html += cardHTML(o.c, { back: !o.up, id: o.c.id, mini, attrs: ` data-pile="${id}" data-i="${i}"`, style: `position:absolute;left:${pos.x + dx}px;top:${pos.y + dy}px;--cw:${cw}px;z-index:${i + 2};touch-action:none` });
        });
      }
      flipRender(board, () => { board.innerHTML = html });
      $('#solM').textContent = moves;
      const auto = def.canAuto?.(st);
      $('#solAuto').style.display = auto ? '' : 'none';
      $('#solU').disabled = !undo.length;
      if (!won && def.won(st)) { won = true; clearInterval(tick); setTimeout(winFx, 400) }
    }
    function offsets(id) {
      const p = P(id), pos = pilePos(id), out = [];
      if (pos.fan === 'down') {
        const avail = Math.max(0, L.H - pos.y - L.ch - 6);
        let down = L.ch * .11, up = L.ch * .27;
        const nd = p.filter(o => !o.up).length, nu = p.length - nd - 1;
        const need = nd * down + Math.max(0, nu) * up;
        if (need > avail && need > 0) { const k = avail / need; down *= k; up *= k }
        let y = 0; p.forEach((o, i) => { out.push([0, y]); y += o.up ? up : down });
      } else if (pos.fanLast) {
        const n = p.length, k = Math.min(pos.fanLast, n);
        p.forEach((o, i) => { const j = i - (n - k); out.push([j > 0 ? j * L.cw * .3 : 0, 0]) });
      } else p.forEach(() => out.push([0, 0]));
      return out;
    }
    /* ----- moves ----- */
    function move(from, i, to) {
      snap();
      const seq = P(from).splice(i);
      P(to).push(...seq); moves++;
      def.after?.(st, from, to);
      sfx(to[0] === 'f' ? 'ting' : 'card'); draw();
    }
    function tryMove(from, i, to) {
      if (from === to) return false;
      const seq = P(from).slice(i);
      if (!def.canDrop(st, seq, to, from)) return false;
      move(from, i, to); return true;
    }
    function tap(from, i) {
      if (def.onTap && def.onTap(st, from, i, { snap, draw, inc: () => moves++ })) return;
      if (!def.canPick(st, from, i)) return;
      const seq = P(from).slice(i);
      const order = def.targets(st, seq, from);
      for (const to of order) if (tryMove(from, i, to)) return;
      shake(from, i);
    }
    function shake(from, i) { const e = $(`[data-pile="${from}"][data-i="${i}"]`, board); if (e) { e.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }], { duration: 220 }) } }
    /* ----- pointer drag ----- */
    function down(e) {
      const t = e.target.closest('[data-pile]') || e.target.closest('[data-slot]'); if (!t) return;
      if (t.dataset.slot) { const id = t.dataset.slot; if (def.onTap && def.onTap(st, id, -1, { snap, draw, inc: () => moves++ })) return; return }
      const from = t.dataset.pile, i = +t.dataset.i;
      drag = { from, i, x: e.clientX, y: e.clientY, moved: false, els: null };
      t.setPointerCapture?.(e.pointerId);
    }
    function mv(e) {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 7) return;
      if (!drag.moved) {
        if (!def.canPick(st, drag.from, drag.i)) { drag = null; return }
        drag.moved = true;
        drag.els = $$(`[data-pile="${drag.from}"]`, board).filter(x => +x.dataset.i >= drag.i);
        drag.els.forEach(x => { x.style.zIndex = 500 + +x.dataset.i; x.style.transition = 'none' });
      }
      drag.els.forEach(x => x.style.transform = `translate(${dx}px,${dy}px) scale(1.04)`);
    }
    function up(e) {
      if (!drag) return;
      const d = drag; drag = null;
      if (!d.moved) { tap(d.from, d.i); return }
      const r = d.els[0].getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 3;
      const br = board.getBoundingClientRect();
      let best = null, bd = 1e9;
      for (const id in st.piles) {
        const pos = pilePos(id); if (!pos || id === d.from) continue;
        const offs = offsets(id), last = offs[offs.length - 1] || [0, 0];
        const px = br.left + pos.x + L.cw / 2, py = br.top + pos.y + last[1] + L.ch / 3;
        const dist = Math.hypot(px - cx, py - cy);
        if (dist < bd && Math.abs(px - cx) < L.cw * 1.1 && Math.abs(py - cy) < L.ch * 1.3) { bd = dist; best = id }
      }
      if (best && tryMove(d.from, d.i, best)) return;
      draw();
    }
    function winFx() {
      sfx('win'); store.set(def.id + '_wins', store.get(def.id + '_wins', 0) + 1);
      modal({ title: 'Jeet gaye!', html: `<p>${def.name} solved in <b>${moves}</b> moves and <b>${fmtT()}</b>.</p><p class="mut">Total wins: ${store.get(def.id + '_wins', 0)}</p>`, buttons: [{ label: 'New Game', pri: true }] }).then(newGame);
    }
    return {
      id: def.id, name: def.name, icon: def.icon, cat: 'sol', tag: def.tag, solo: true, rules: def.rules,
      mount(root) {
        el = root;
        const opt = store.get(def.id + '_opt', def.optDef);
        root.innerHTML = `<div class="game"><div class="solbar">
          <button class="btn sm pri" id="solN">New</button><button class="btn sm" id="solU">Undo</button><button class="btn sm gold" id="solAuto">Auto-finish</button>
          ${def.opts ? def.opts.map(([v, l]) => `<button class="chip ${JSON.stringify(opt) === JSON.stringify(v) ? 'on' : ''}" data-so='${JSON.stringify(v)}'>${l}</button>`).join('') : ''}
          <span class="mut"><span id="solT">0:00</span> · Moves <span id="solM">0</span></span></div>
          <div id="solB" class="solb" style="flex:1;position:relative;margin:0 4px 6px;touch-action:none"></div></div>`;
        board = $('#solB');
        $('#solN').onclick = newGame;
        $('#solU').onclick = () => { if (undo.length) { restore(undo.pop()); draw() } };
        $('#solAuto').onclick = async () => { let g = 0; while (def.autoStep(st, (f, i, t) => move(f, i, t)) && g++ < 120) await sleep(90 * spd()) };
        $$('[data-so]', root).forEach(b => b.onclick = () => { store.set(def.id + '_opt', JSON.parse(b.dataset.so)); this.mount(root) });
        board.addEventListener('pointerdown', down); board.addEventListener('pointermove', mv); board.addEventListener('pointerup', up); board.addEventListener('pointercancel', () => { drag = null; draw() });
        if (this._rs) removeEventListener('resize', this._rs); this._rs = () => draw(); addEventListener('resize', this._rs);
        requestAnimationFrame(newGame);
      },
      unmount() { clearInterval(tick); removeEventListener('resize', this._rs) }
    };
  }

  /* ---------- KLONDIKE ---------- */
  const kl = {
    id: 'klondike', name: 'Solitaire', icon: '🂡', cols: 7, tag: 'Classic Klondike — build the four suits from Ace to King.',
    opts: [[1, 'Draw 1'], [3, 'Draw 3']], optDef: 1,
    rules: `<ul><li>Move all cards to the four <b>foundations</b> (top right), Ace to King in each suit.</li><li>On the tableau, build down in <b>alternating colours</b> (red 9 on black 10). Only a King can go into an empty column.</li><li>Tap the deck to draw (1 or 3 cards). When it runs out, tap again to recycle.</li><li><b>Tap</b> any card to send it to the best spot, or <b>drag</b> it. Undo anytime.</li></ul>`,
    deal(opt) {
      const d = makeDeck(), piles = { stock: [], waste: [], f0: [], f1: [], f2: [], f3: [] };
      for (let i = 0; i < 7; i++) { piles['t' + i] = d.splice(0, i + 1).map((c, j) => ({ c, up: j === i })) }
      piles.stock = d.map(c => ({ c, up: false }));
      return { piles, extra: { draw: opt } };
    },
    pos(id, L) {
      if (id === 'stock') return { x: L.col(0), y: L.top, label: '↻' };
      if (id === 'waste') return { x: L.col(1), y: L.top, fanLast: 3 };
      if (id[0] === 'f') return { x: L.col(3 + +id[1]), y: L.top, label: 'A' };
      return { x: L.col(+id[1]), y: L.tabY, fan: 'down' };
    },
    canPick(st, id, i) {
      const p = st.piles[id]; if (!p[i]?.up || id === 'stock') return false;
      if (id === 'waste' || id[0] === 'f') return i === p.length - 1;
      return true;
    },
    canDrop(st, seq, to) {
      const p = st.piles[to], c = seq[0].c, top = p[p.length - 1];
      if (to[0] === 'f') { if (seq.length > 1) return false; return top ? top.c.s === c.s && V(c) === V(top.c) + 1 : V(c) === 1 }
      if (to[0] === 't') { if (!top) return V(c) === 13; return top.up && red(top.c) !== red(c) && V(top.c) === V(c) + 1 }
      return false;
    },
    targets(st, seq, from) {
      const f = ['f0', 'f1', 'f2', 'f3'], t = [0, 1, 2, 3, 4, 5, 6].map(i => 't' + i);
      const ne = t.filter(x => st.piles[x].length), em = t.filter(x => !st.piles[x].length);
      return (seq.length === 1 ? f : []).concat(ne, em);
    },
    after(st, from) { const p = st.piles[from]; if (from[0] === 't' && p.length && !p[p.length - 1].up) p[p.length - 1].up = true },
    onTap(st, id, i, h) {
      if (id !== 'stock') return false;
      h.snap();
      if (st.piles.stock.length) { const n = Math.min(st.extra.draw, st.piles.stock.length); for (let k = 0; k < n; k++) { const o = st.piles.stock.pop(); o.up = true; st.piles.waste.push(o) } }
      else { st.piles.stock = st.piles.waste.reverse().map(o => ({ c: o.c, up: false })); st.piles.waste = [] }
      h.inc(); sfx('deal'); h.draw(); return true;
    },
    won: st => ['f0', 'f1', 'f2', 'f3'].every(f => st.piles[f].length === 13),
    canAuto: st => !st.piles.stock.length && !st.piles.waste.length && Object.keys(st.piles).filter(k => k[0] === 't').every(k => st.piles[k].every(o => o.up)) && !kl.won(st),
    autoStep(st, mv) {
      const src = ['waste', 't0', 't1', 't2', 't3', 't4', 't5', 't6'];
      let best = null;
      for (const s of src) { const p = st.piles[s]; if (!p.length) continue; const top = p[p.length - 1]; if (!top.up) continue; for (const f of ['f0', 'f1', 'f2', 'f3']) if (kl.canDrop(st, [top], f)) { if (!best || V(top.c) < best.v) best = { s, i: p.length - 1, f, v: V(top.c) } } }
      if (best) { mv(best.s, best.i, best.f); return true } return false;
    }
  };
  /* ---------- FREECELL ---------- */
  const isSeq = seq => seq.every((o, k) => !k || (red(o.c) !== red(seq[k - 1].c) && V(seq[k - 1].c) === V(o.c) + 1));
  const fc = {
    id: 'freecell', name: 'FreeCell', icon: '🗃️', cols: 8, tag: 'Every card face up — pure skill. Four free cells to plan with.',
    rules: `<ul><li>All cards are dealt face up into 8 columns. Move them all to the <b>foundations</b> (Ace to King by suit).</li><li>Build columns down in <b>alternating colours</b>. Any card can go into an empty column.</li><li>The 4 <b>free cells</b> (top left) each hold one card.</li><li>You can move a run of cards at once if there are enough free cells/empty columns to do it one by one.</li><li>Safe cards go to the foundations automatically.</li></ul>`,
    deal() {
      const d = makeDeck(), piles = { c0: [], c1: [], c2: [], c3: [], f0: [], f1: [], f2: [], f3: [] };
      for (let i = 0; i < 8; i++) piles['t' + i] = [];
      d.forEach((c, k) => piles['t' + (k % 8)].push({ c, up: true }));
      return { piles, extra: {} };
    },
    pos(id, L) { if (id[0] === 'c') return { x: L.col(+id[1]), y: L.top }; if (id[0] === 'f') return { x: L.col(4 + +id[1]), y: L.top, label: 'A' }; return { x: L.col(+id[1]), y: L.tabY, fan: 'down' } },
    canPick(st, id, i) { const p = st.piles[id]; if (id[0] !== 't') return i === p.length - 1 && id[0] === 'c'; return isSeq(p.slice(i)) },
    maxRun(st, to) { const fcN = ['c0', 'c1', 'c2', 'c3'].filter(c => !st.piles[c].length).length; let ec = [0, 1, 2, 3, 4, 5, 6, 7].filter(i => !st.piles['t' + i].length && 't' + i !== to).length; return (fcN + 1) * Math.pow(2, ec) },
    canDrop(st, seq, to) {
      const p = st.piles[to], c = seq[0].c, top = p[p.length - 1];
      if (to[0] === 'c') return seq.length === 1 && !p.length;
      if (to[0] === 'f') return seq.length === 1 && (top ? top.c.s === c.s && V(c) === V(top.c) + 1 : V(c) === 1);
      if (seq.length > fc.maxRun(st, to)) return false;
      if (!top) return true; return red(top.c) !== red(c) && V(top.c) === V(c) + 1;
    },
    targets(st, seq, from) {
      const t = [0, 1, 2, 3, 4, 5, 6, 7].map(i => 't' + i), ne = t.filter(x => st.piles[x].length), em = t.filter(x => !st.piles[x].length);
      return (seq.length === 1 ? ['f0', 'f1', 'f2', 'f3'] : []).concat(ne, seq.length === 1 && from[0] === 't' ? ['c0', 'c1', 'c2', 'c3'] : [], em);
    },
    after(st) {
      // auto-move safe cards
      let moved = true;
      while (moved) {
        moved = false;
        const fv = s => { for (const f of ['f0', 'f1', 'f2', 'f3']) { const p = st.piles[f]; if (p.length && p[0].c.s === s) return p.length } return 0 };
        for (const id of Object.keys(st.piles).filter(k => k[0] === 't' || k[0] === 'c')) {
          const p = st.piles[id]; if (!p.length) continue; const o = p[p.length - 1], v = V(o.c);
          const opp = isRed(o.c.s) ? ['S', 'C'] : ['H', 'D'];
          if (v <= 2 || opp.every(s => fv(s) >= v - 1)) {
            const f = ['f0', 'f1', 'f2', 'f3'].find(f => fc.canDrop(st, [o], f));
            if (f) { st.piles[f].push(p.pop()); moved = true }
          }
        }
      }
    },
    won: st => ['f0', 'f1', 'f2', 'f3'].every(f => st.piles[f].length === 13),
    canAuto: st => !fc.won(st) && Object.keys(st.piles).filter(k => k[0] === 't').every(k => isSeq(st.piles[k]) && st.piles[k].every((o, i, a) => !i || V(a[i - 1].c) >= V(o.c))),
    autoStep(st, mv) {
      let best = null;
      for (const s of Object.keys(st.piles).filter(k => k[0] === 't' || k[0] === 'c')) { const p = st.piles[s]; if (!p.length) continue; const top = p[p.length - 1]; for (const f of ['f0', 'f1', 'f2', 'f3']) if (fc.canDrop(st, [top], f) && (!best || V(top.c) < best.v)) best = { s, i: p.length - 1, f, v: V(top.c) } }
      if (best) { mv(best.s, best.i, best.f); return true } return false;
    }
  };
  /* ---------- SPIDER ---------- */
  const spSeq = seq => seq.every((o, k) => o.up && (!k || (o.c.s === seq[k - 1].c.s && V(seq[k - 1].c) === V(o.c) + 1)));
  const sp = {
    id: 'spider', name: 'Spider', icon: '🕷️', cols: 10, tag: 'Two decks, ten columns — clear runs from King down to Ace.',
    opts: [[1, '1 suit'], [2, '2 suits'], [4, '4 suits']], optDef: 1,
    rules: `<ul><li>Two decks in 10 columns. Build down by rank in <b>any suit</b>, but only a run of the <b>same suit</b> can be moved together.</li><li>A full King-to-Ace run of one suit is removed automatically. Remove all 8 to win.</li><li>Tap the deck (top right) to deal one card onto every column — all columns must have a card.</li><li>Start with 1 suit if you're new; 4 suits is very hard.</li></ul>`,
    deal(opt) {
      const suits = opt === 1 ? ['S'] : opt === 2 ? ['S', 'H'] : SUITS, d = [];
      let k = 0; for (let rep = 0; rep < 8 / suits.length * 1; rep++) for (const s of suits) for (let r = 2; r <= 14; r++) d.push({ id: 'p' + (k++), s, r });
      shuffle(d);
      const piles = { stock: [], done: [] };
      for (let i = 0; i < 10; i++) { const n = i < 4 ? 6 : 5; piles['t' + i] = d.splice(0, n).map((c, j) => ({ c, up: j === n - 1 })) }
      piles.stock = d.map(c => ({ c, up: false }));
      return { piles, extra: { done: 0 } };
    },
    pos(id, L) {
      if (L.side) {
        if (id === 'done') return { x: L.col(0), y: L.top, label: '♛' };
        if (id === 'stock') return { x: L.col(11), y: L.top, label: '＋' };
        return { x: L.col(1 + +id[1]), y: L.tabY, fan: 'down' };
      }
      if (id === 'stock') return { x: L.col(9), y: L.top, label: '＋' };
      if (id === 'done') return { x: L.col(0), y: L.top, label: '♛' };
      return { x: L.col(+id[1]), y: L.tabY, fan: 'down' };
    },
    canPick(st, id, i) { if (id[0] !== 't') return false; return spSeq(st.piles[id].slice(i)) },
    canDrop(st, seq, to) { if (to[0] !== 't') return false; const p = st.piles[to], top = p[p.length - 1]; if (!top) return true; return top.up && V(top.c) === V(seq[0].c) + 1 },
    targets(st, seq) {
      const t = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => 't' + i);
      const same = t.filter(x => { const p = st.piles[x]; return p.length && p[p.length - 1].c.s === seq[0].c.s });
      return same.concat(t.filter(x => st.piles[x].length && !same.includes(x)), t.filter(x => !st.piles[x].length));
    },
    after(st, from, to) {
      for (const id of [from, to]) {
        const p = st.piles[id]; if (!p || id[0] !== 't') continue;
        if (p.length >= 13) { const run = p.slice(-13); if (V(run[0].c) === 13 && spSeq(run)) { p.splice(-13); st.piles.done.push(...run.slice(-1)); st.extra.done++; sfx('line') } }
        if (p.length && !p[p.length - 1].up) p[p.length - 1].up = true;
      }
    },
    onTap(st, id, i, h) {
      if (id !== 'stock') return false;
      if (!st.piles.stock.length) return true;
      if ([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].some(k => !st.piles['t' + k].length)) { toast('Har column mein kam se kam ek card hona chahiye'); return true }
      h.snap();
      for (let k = 0; k < 10; k++) { const o = st.piles.stock.pop(); o.up = true; st.piles['t' + k].push(o) }
      for (let k = 0; k < 10; k++) sp.after(st, 't' + k, 't' + k);
      h.inc(); sfx('deal'); h.draw(); return true;
    },
    won: st => st.extra.done >= 8,
    canAuto: () => false, autoStep: () => false
  };
  // stock in spider shows stacks of remaining deals
  sp.pos = ((orig) => (id, L) => { const p = orig(id, L); if (id === 'stock' || id === 'done') p.fanLast = 1; return p })(sp.pos);

  registerGame(Sol(kl)); registerGame(Sol(fc)); registerGame(Sol(sp));
})();
