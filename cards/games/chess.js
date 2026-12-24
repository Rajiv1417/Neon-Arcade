/* Chess — full rules engine + alpha-beta computer player */
const Chess = (() => {
  /* 0x88 board, a1 = 0, h8 = 119. Pieces: 1 P 2 N 3 B 4 R 5 Q 6 K, white > 0, black < 0. t = 1 white / -1 black */
  const KN = [33, 31, 18, 14, -33, -31, -18, -14], KG = [1, -1, 16, -16, 17, 15, -17, -15], DI = [17, 15, -17, -15], OR = [1, -1, 16, -16];
  const VAL = [0, 100, 320, 332, 500, 910, 0];
  function start() {
    const b = Array(128).fill(0), back = [4, 2, 3, 5, 6, 3, 2, 4];
    for (let f = 0; f < 8; f++) { b[f] = back[f]; b[16 + f] = 1; b[96 + f] = -1; b[112 + f] = -back[f] }
    return { b, t: 1, c: 15, ep: -1, h: 0, k: [4, 116] }; // c: 1 WK 2 WQ 4 BK 8 BQ
  }
  function att(p, sq, by) {
    const b = p.b;
    for (const d of [15, 17]) { const s = sq - by * d; if (!(s & 136) && b[s] === by) return true }
    for (const d of KN) { const s = sq + d; if (!(s & 136) && b[s] === 2 * by) return true }
    for (const d of KG) { const s = sq + d; if (!(s & 136) && b[s] === 6 * by) return true }
    for (const d of DI) for (let s = sq + d; !(s & 136); s += d) { const x = b[s]; if (x) { if (x === 3 * by || x === 5 * by) return true; break } }
    for (const d of OR) for (let s = sq + d; !(s & 136); s += d) { const x = b[s]; if (x) { if (x === 4 * by || x === 5 * by) return true; break } }
    return false;
  }
  const inCheck = (p, t = p.t) => att(p, p.k[t > 0 ? 0 : 1], -t);
  /* move = [from, to, promo, flag]  flag 1 ep, 2 castle, 4 double push */
  function pseudo(p, caps) {
    const { b, t } = p, M = [];
    const pw = (f, to, fl) => { const r = to >> 4; if (r === 0 || r === 7) for (const q of caps ? [5] : [5, 4, 3, 2]) M.push([f, to, q, 0]); else M.push([f, to, 0, fl]) };
    for (let s = 0; s < 120; s++) {
      if (s & 136) { s += 7; continue }
      const x = b[s] * t; if (x <= 0) continue;
      if (x === 1) {
        for (const d of [15, 17]) { const n = s + t * d; if (n & 136) continue; if (b[n] * t < 0) pw(s, n, 0); else if (n === p.ep) M.push([s, n, 0, 1]) }
        const n = s + 16 * t;
        if (!(n & 136) && !b[n] && (!caps || (n >> 4) % 7 === 0)) { pw(s, n, 0); if (!caps && (s >> 4) === (t > 0 ? 1 : 6) && !b[n + 16 * t]) M.push([s, n + 16 * t, 0, 4]) }
      } else {
        const D = x === 2 ? KN : x === 3 ? DI : x === 4 ? OR : KG, slide = x > 2 && x < 6;
        for (const d of D) for (let n = s + d; !(n & 136); n += d) { const y = b[n] * t; if (y > 0) break; if (y < 0) { M.push([s, n, 0, 0]); break } if (!caps) M.push([s, n, 0, 0]); if (!slide) break }
        if (x === 6 && !caps) {
          const w = t > 0, K = w ? 4 : 116;
          if (s === K && !att(p, K, -t)) {
            if (p.c & (w ? 1 : 4) && !b[K + 1] && !b[K + 2] && !att(p, K + 1, -t)) M.push([K, K + 2, 0, 2]);
            if (p.c & (w ? 2 : 8) && !b[K - 1] && !b[K - 2] && !b[K - 3] && !att(p, K - 1, -t)) M.push([K, K - 2, 0, 2]);
          }
        }
      }
    }
    return M;
  }
  const CM = Array(128).fill(15); CM[0] = 13; CM[7] = 14; CM[4] = 12; CM[112] = 7; CM[119] = 11; CM[116] = 3;
  function make(p, m) {
    const [f, to, pr, fl] = m, b = p.b, u = [b[f], b[to], p.c, p.ep, p.h, p.k[0], p.k[1]], pc = b[f], t = p.t;
    b[f] = 0; b[to] = pr ? pr * t : pc;
    if (fl === 1) b[to - 16 * t] = 0;
    if (fl === 2) { if (to > f) { b[to - 1] = b[to + 1]; b[to + 1] = 0 } else { b[to + 1] = b[to - 2]; b[to - 2] = 0 } }
    if (pc === 6 * t) p.k[t > 0 ? 0 : 1] = to;
    p.c &= CM[f] & CM[to]; p.ep = fl === 4 ? f + 16 * t : -1; p.h = pc === t || u[1] ? 0 : p.h + 1; p.t = -t;
    return u;
  }
  function undo(p, m, u) {
    const [f, to, , fl] = m, b = p.b; p.t = -p.t; const t = p.t;
    b[f] = u[0]; b[to] = u[1]; p.c = u[2]; p.ep = u[3]; p.h = u[4]; p.k[0] = u[5]; p.k[1] = u[6];
    if (fl === 1) b[to - 16 * t] = -t;
    if (fl === 2) { if (to > f) { b[to + 1] = b[to - 1]; b[to - 1] = 0 } else { b[to - 2] = b[to + 1]; b[to + 1] = 0 } }
  }
  function moves(p) { return pseudo(p).filter(m => { const u = make(p, m), ok = !inCheck(p, -p.t); undo(p, m, u); return ok }) }
  const key = p => p.b.filter((_, i) => !(i & 136)).join('') + p.t + p.c + p.ep;
  const cen = s => 3.5 - Math.max(Math.abs((s & 7) - 3.5), Math.abs((s >> 4) - 3.5));
  function evalP(p) {
    let e = 0, mat = 0; const b = p.b;
    for (let s = 0; s < 120; s++) { if (s & 136) { s += 7; continue } const x = Math.abs(b[s]); if (x > 1 && x < 6) mat += VAL[x] }
    const eg = mat < 2600; let bw = 0, bb = 0;
    for (let s = 0; s < 120; s++) {
      if (s & 136) { s += 7; continue }
      const x = b[s]; if (!x) continue;
      const w = x > 0, a = w ? x : -x, r = w ? s >> 4 : 7 - (s >> 4), f = s & 7; let v = VAL[a];
      if (a === 1) { v += (eg ? 12 : 4) * (r - 1) + (f > 1 && f < 6 ? cen(s) * 7 : 0); if (!eg && r === 1 && (f === 3 || f === 4)) v -= 14 }
      else if (a === 2) v += cen(s) * 11 - (r === 0 ? 14 : 0);
      else if (a === 3) { v += cen(s) * 6 - (r === 0 ? 12 : 0); w ? bw++ : bb++ }
      else if (a === 4) v += (r === 6 ? 18 : 0) + (f === 3 || f === 4 ? 8 : 0);
      else if (a === 5) v += cen(s) * 3;
      else v += eg ? cen(s) * 13 : (r === 0 ? 0 : -24 * r) + (f === 6 || f === 2 ? 28 : f === 3 || f === 4 ? -8 : 0);
      e += w ? v : -v;
    }
    return (e + (bw > 1 ? 28 : 0) - (bb > 1 ? 28 : 0)) * p.t;
  }
  let stop = 0, nodes = 0;
  const ord = (p, M, pv) => { const b = p.b; for (const m of M) m[4] = (pv && pv[0] === m[0] && pv[1] === m[1] ? 1e6 : 0) + (b[m[1]] ? 10 * VAL[Math.abs(b[m[1]])] - VAL[Math.abs(b[m[0]])] + 1e4 : 0) + (m[2] ? 9000 : 0) + cen(m[1]); return M.sort((x, y) => y[4] - x[4]) };
  function qs(p, a, be, d) {
    const e = evalP(p); if (e >= be) return be; if (e > a) a = e; if (d <= 0) return a;
    for (const m of ord(p, pseudo(p, true))) { const u = make(p, m); if (inCheck(p, -p.t)) { undo(p, m, u); continue } const v = -qs(p, -be, -a, d - 1); undo(p, m, u); if (v >= be) return be; if (v > a) a = v }
    return a;
  }
  function ab(p, d, a, be, ply) {
    if ((++nodes & 1023) === 0 && Date.now() > stop) throw 0;
    const chk = inCheck(p); if (chk && ply < 8) d++;
    if (d <= 0) return qs(p, a, be, 6);
    if (p.h >= 100) return 0;
    let n = 0;
    for (const m of ord(p, pseudo(p))) { const u = make(p, m); if (inCheck(p, -p.t)) { undo(p, m, u); continue } n++; let v; try { v = -ab(p, d - 1, -be, -a, ply + 1) } finally { undo(p, m, u) } if (v >= be) return be; if (v > a) a = v }
    return n ? a : chk ? -30000 + ply : 0;
  }
  function best(p0, level, seenKeys) {
    const p = { ...p0, b: p0.b.slice(), k: p0.k.slice() };
    const M = moves(p), noise = [70, 14, 3][level], maxD = [1, 2, 6][level]; let out = M[rnd(M.length)], pv = null;
    stop = Date.now() + [300, 600, 1100][level]; nodes = 0;
    const jit = new Map(M.map(m => [m, Math.random() * noise]));
    try {
      for (let d = 1; d <= maxD; d++) {
        let a = -1e9, bm = null;
        for (const m of ord(p, M.slice(), pv)) {
          const u = make(p, m); let v; try { v = -ab(p, d - 1, -1e9, -(a - noise), 1); if (seenKeys && seenKeys.includes(key(p))) v = Math.min(v, 0) } finally { undo(p, m, u) }
          v += jit.get(m); if (v > a) { a = v; bm = m }
        }
        out = pv = bm; if (a > 29000) break;
      }
    } catch (e) { if (e !== 0) throw e }
    return out.slice(0, 4);
  }
  return { start, moves, make, undo, inCheck, key, best, att };
})();
(function () {
  const L = ['', '', 'N', 'B', 'R', 'Q', 'K'], sq = s => 'abcdefgh'[s & 7] + ((s >> 4) + 1), CH = ['', 'p', 'n', 'b', 'r', 'q', 'k'];
  function san(p, m, all) {
    const [f, t, pr, fl] = m, a = Math.abs(p.b[f]);
    if (fl === 2) return t > f ? 'O-O' : 'O-O-O';
    const cap = p.b[t] || fl === 1;
    if (a === 1) return (cap ? sq(f)[0] + 'x' : '') + sq(t) + (pr ? '=' + L[pr] : '');
    const o = all.filter(x => x[1] === t && x[0] !== f && Math.abs(p.b[x[0]]) === a);
    return L[a] + (o.length ? (o.some(x => (x[0] & 7) === (f & 7)) ? sq(f) : sq(f)[0]) : '') + (cap ? 'x' : '') + sq(t);
  }
  const seatOf = (st, t) => t > 0 ? st.w : 1 - st.w;
  registerGame({
    id: 'chess', name: 'Chess', cat: 'board', tag: 'Shatranj, poore niyam ke saath', players: { min: 2, max: 2, def: 2 }, botDelay: 350, pass: true,
    opts: [{ k: 'level', label: 'Computer level', ch: [[0, 'Easy'], [1, 'Medium'], [2, 'Hard']], def: 1 }, { k: 'col', label: 'Aapka rang', ch: [['w', 'White'], ['b', 'Black'], ['r', 'Random']], def: 'w' }],
    rules: '<ul><li>White pehle chalta hai. Apne piece par tap karo, phir dots wale khaane par.</li><li><b>Castling, en passant</b> aur <b>pawn promotion</b> sab hain.</li><li>Checkmate par jeet. Stalemate, teen baar same position, 50-move rule ya kam pieces par draw.</li><li>Computer ke saath khelte waqt <b>Undo</b> se apni chaal wapas le sakte ho.</li></ul>',
    setup(cfg) {
      const st = { opts: cfg.opts, n: 2, pos: Chess.start(), log: [], keys: [], cap: [[], []], last: null, snaps: [], phase: 'play' };
      st.w = cfg.opts.col === 'b' ? 1 : cfg.opts.col === 'r' ? rnd(2) : 0;
      st.ids = st.pos.b.map((x, i) => x ? 'c' + i : 0); st.keys.push(Chess.key(st.pos)); st.lm = Chess.moves(st.pos); return st;
    },
    actors(st) { return st.phase === 'play' ? [seatOf(st, st.pos.t)] : [] },
    anytime(st, p, a) { return a.type === 'resign' && st.phase === 'play' },
    apply(st, p, a) {
      if (st.phase !== 'play') return 'Game khatam';
      if (a.type === 'resign') { st.phase = 'over'; st.res = { w: 1 - p, why: `${st.names[p]} ne haar maan li` }; return true }
      if (a.type === 'undo') {
        if (st.humans[1 - p] || st.snaps.length < 2) return 'Undo nahi ho sakta';
        st.snaps.pop(); const s = JSON.parse(st.snaps.pop()); Object.assign(st, s); return true;
      }
      const m = st.lm.find(x => x[0] === a.f && x[1] === a.t && x[2] === (a.pr || 0)); if (!m) return 'Ye chaal allowed nahi';
      st.snaps.push(JSON.stringify({ pos: st.pos, ids: st.ids, log: st.log, keys: st.keys, cap: st.cap, last: st.last, lm: st.lm }));
      let s = san(st.pos, m, st.lm); const t = st.pos.t, [f, to, , fl] = m;
      const cp = fl === 1 ? -t : st.pos.b[to]; if (cp) st.cap[t > 0 ? 0 : 1].push(Math.abs(cp));
      st.ids[to] = st.ids[f]; st.ids[f] = 0; if (fl === 1) st.ids[to - 16 * t] = 0;
      if (fl === 2) { const [a1, b1] = to > f ? [to + 1, to - 1] : [to - 2, to + 1]; st.ids[b1] = st.ids[a1]; st.ids[a1] = 0 }
      Chess.make(st.pos, m); st.last = [f, to]; st.lm = Chess.moves(st.pos);
      const k = Chess.key(st.pos); st.keys.push(k); const chk = Chess.inCheck(st.pos);
      if (!st.lm.length) { st.phase = 'over'; st.res = chk ? { w: p, why: 'Checkmate' } : { w: -1, why: 'Stalemate' } }
      else if (st.keys.filter(x => x === k).length >= 3) { st.phase = 'over'; st.res = { w: -1, why: 'Same position 3 baar' } }
      else if (st.pos.h >= 100) { st.phase = 'over'; st.res = { w: -1, why: '50-move rule' } }
      else { const r = st.pos.b.filter(x => x && Math.abs(x) !== 6).map(Math.abs); if (!r.length || (r.length === 1 && (r[0] === 2 || r[0] === 3))) { st.phase = 'over'; st.res = { w: -1, why: 'Mate karne layak pieces nahi bache' } } }
      st.log.push(s + (chk ? (st.lm.length ? '+' : '#') : '')); return true;
    },
    bot(st) { const m = Chess.best(st.pos, st.opts.level, st.keys); return { type: 'mv', f: m[0], t: m[1], pr: m[2] } },
    view(st, p) {
      const my = st.phase === 'play' && seatOf(st, st.pos.t) === p;
      return { b: st.pos.b, ids: st.ids, t: st.pos.t, w: st.w, turn: st.phase === 'play' ? seatOf(st, st.pos.t) : -1, lm: my ? st.lm : [], last: st.last, log: st.log.slice(-6), ln: st.log.length, cap: st.cap, chk: Chess.inCheck(st.pos) ? st.pos.k[st.pos.t > 0 ? 0 : 1] : -1, over: st.phase === 'over', res: st.res, canUndo: my && !st.humans[1 - p] && st.snaps.length >= 2 };
    },
    render(v, ctx) {
      const L = S._ch = S._ch || { sel: -1 }; if (v.turn !== v.me || !(v.b[L.sel] * v.t > 0)) L.sel = -1;
      if (ctx.prev && ctx.prev.ln !== v.ln) sfx(v.over && v.chk >= 0 ? 'gong' : v.chk >= 0 ? 'check' : v.cap.flat().length > ctx.prev.cap.flat().length ? 'take' : 'place');
      const flip = !v.pass && v.me !== v.w, xy = s => { const f = s & 7, r = s >> 4; return flip ? [7 - f, r] : [f, 7 - r] };
      const u = 100 / 8, at = s => { const [x, y] = xy(s); return `left:${x * u}%;top:${y * u}%` };
      const cells = () => { let h = ''; for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) { const s = r * 16 + f, [x, y] = xy(s); h += `<i class="sq ${(r + f) % 2 ? 'lt' : ''}" style="${at(s)}">${y === 7 ? `<u class="fl">${'abcdefgh'[f]}</u>` : ''}${x === 0 ? `<u class="rk">${r + 1}</u>` : ''}</i>` } return `<div class="chb">${h}</div>` };
      const dst = v.lm.filter(m => m[0] === L.sel);
      let d = (v.last || []).map(s => `<i class="hl2" style="${at(s)}"></i>`).join('') + (v.chk >= 0 ? `<i class="hlc" style="${at(v.chk)}"></i>` : '') + (L.sel >= 0 ? `<i class="hls" style="${at(L.sel)}"></i>` : '');
      for (let s = 0; s < 120; s++) { if (s & 136) continue; const x = v.b[s]; if (x) d += `<svg class="cpc" data-id="${v.ids[s]}" style="${at(s)}"><use href="#cp-${x > 0 ? 'w' : 'b'}${CH[Math.abs(x)]}"/></svg>` }
      d += [...new Set(dst.map(m => m[1]))].map(s => `<i class="${v.b[s] ? 'ring' : 'dot'}" style="${at(s)}"></i>`).join('');
      if (v.turn === v.me) for (let s = 0; s < 120; s++) { if (s & 136) continue; if (v.b[s] * v.t > 0 || dst.some(m => m[1] === s)) d += `<i class="tap" style="${at(s)}" ${A({ local: 'sq', s })}></i>` }
      const V = [0, 1, 3, 3, 5, 9, 0], sum = c => v.cap[c].reduce((a, x) => a + V[x], 0);
      const players = [0, 1].map(p => { const c = p === v.w ? 0 : 1, df = sum(c) - sum(1 - c); return { turn: v.turn === p, col: c ? '#342e4d' : '#c08a3a', sub: `${c ? 'Black' : 'White'} <span class="caps">${v.cap[c].slice().sort((a, b) => b - a).map(x => `<svg><use href="#cp-${c ? 'w' : 'b'}${CH[x]}"/></svg>`).join('')}</span>${df > 0 ? '+' + df : ''}` } });
      const n0 = v.ln - v.log.length;
      boardView(v, ctx, {
        k: 'chess', key: 'c' + flip, cls: 'wood chw', static: cells, dyn: `<div class="chb">${d}</div>`, players,
        msg: v.over ? '' : v.turn === v.me ? (v.chk >= 0 ? 'Check! Raja bachao' : (v.pass ? (v.t > 0 ? 'White ki chaal' : 'Black ki chaal') : 'Aapki chaal')) : `${esc(v.names[v.turn] || '')} ki baari`,
        bar: `<span class="mvs">${v.log.map((m, i) => (n0 + i) % 2 === 0 ? `<em>${(n0 + i) / 2 + 1}.</em> ${m}` : m).join(' ')}</span>${v.canUndo ? `<button class="btn sm" ${A({ type: 'undo' })}>Undo</button>` : ''}${v.over ? '' : `<button class="btn sm red" ${A({ local: 'resign' })}>Resign</button>`}`,
        overlay: v.over ? winOverlay(v, ctx, v.res.w < 0 ? 'Draw' : `${esc(v.names[v.res.w])} jeeta!`, `<p>${esc(v.res.why)}</p>`, v.res.w === v.me || (v.pass && v.res.w >= 0)) : ''
      });
    },
    async local(a, v) {
      const L = S._ch;
      if (a.local === 'resign') { if (await modal({ title: 'Haar maan lein?', buttons: [{ label: 'Nahi' }, { label: 'Resign', cls: 'red' }] }) === 1) act({ type: 'resign' }); return }
      const ms = v.lm.filter(m => m[0] === L.sel && m[1] === a.s);
      if (ms.length) {
        let pr = ms[0][2];
        if (ms.length > 1) { const c = v.t > 0 ? 'w' : 'b', i = await modal({ title: 'Pawn ko kya banayein?', close: false, buttons: ['q', 'r', 'b', 'n'].map(k => ({ label: `<svg width="46" height="46"><use href="#cp-${c}${k}"/></svg>` })) }); pr = [5, 4, 3, 2][i] }
        const f = L.sel; L.sel = -1; act({ type: 'mv', f, t: a.s, pr }); return;
      }
      L.sel = L.sel === a.s ? -1 : a.s; rerender();
    }
  });
})();
