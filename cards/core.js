/* Neon Card Room — shared engine: cards, UI shell, host loop, multiplayer transports */
'use strict';
const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const SUITS = ['S', 'H', 'C', 'D'];
const SYM = { S: '♠', H: '♥', D: '♦', C: '♣', X: '★' };
const SUITNAME = { S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs' };
const isRed = s => s === 'H' || s === 'D';
const rlab = r => (r === 14 || r === 1) ? 'A' : r === 11 ? 'J' : r === 12 ? 'Q' : r === 13 ? 'K' : String(r);
const key = c => c.s + c.r;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rnd = n => Math.floor(Math.random() * n);
const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const A = o => `data-a='${JSON.stringify(o)}'`;
const store = {
  get(k, d) { try { const v = localStorage.getItem('ncr_' + k); return v == null ? d : JSON.parse(v) } catch (e) { return d } },
  set(k, v) { try { localStorage.setItem('ncr_' + k, JSON.stringify(v)) } catch (e) { } }
};

function makeDeck(o = {}) {
  const ranks = o.ranks || [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
  const d = [];
  for (let k = 0; k < (o.decks || 1); k++) {
    for (const s of SUITS) for (const r of ranks) d.push({ id: s + r + (k ? '_' + k : ''), s, r });
    for (let j = 0; j < (o.jokers || 0); j++) d.push({ id: 'JK' + k + '_' + j, s: 'X', r: 0, joker: true });
  }
  return shuffle(d);
}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1);[a[i], a[j]] = [a[j], a[i]] } return a }
function sortHand(h, rk = c => c.r, order = SUITS) {
  return h.slice().sort((a, b) => (order.indexOf(a.s) - order.indexOf(b.s)) || (rk(b) - rk(a)));
}
function removeId(arr, id) { const i = arr.findIndex(c => c.id === id); return i < 0 ? null : arr.splice(i, 1)[0] }

/* ---------- card rendering ---------- */
const PIPS = {
  2: [[50, 0], [50, 100, 1]], 3: [[50, 0], [50, 50], [50, 100, 1]],
  4: [[20, 0], [80, 0], [20, 100, 1], [80, 100, 1]], 5: [[20, 0], [80, 0], [50, 50], [20, 100, 1], [80, 100, 1]],
  6: [[20, 0], [80, 0], [20, 50], [80, 50], [20, 100, 1], [80, 100, 1]],
  7: [[20, 0], [80, 0], [50, 25], [20, 50], [80, 50], [20, 100, 1], [80, 100, 1]],
  8: [[20, 0], [80, 0], [50, 25], [20, 50], [80, 50], [50, 75, 1], [20, 100, 1], [80, 100, 1]],
  9: [[20, 0], [80, 0], [20, 33], [80, 33], [50, 50], [20, 67, 1], [80, 67, 1], [20, 100, 1], [80, 100, 1]],
  10: [[20, 0], [80, 0], [50, 17], [20, 33], [80, 33], [20, 67, 1], [80, 67, 1], [50, 83, 1], [20, 100, 1], [80, 100, 1]]
};
function cardHTML(c, o = {}) {
  const at = (o.attrs || '') + (o.from ? ` data-from="${o.from}"` : '') + (o.style ? ` style="${o.style}"` : '');
  const idA = o.noid ? '' : ` data-id="${o.id || c?.id || ''}"`;
  if (o.back || !c) return `<div class="pc back ${o.cls || ''}"${idA}${at}><i></i></div>`;
  const r = c.r === 1 ? 14 : c.r, L = rlab(r), U = (x, y, w, f) => `<use href="#s-${c.s}" x="${x - w / 2}" y="${y - w / 2}" width="${w}" height="${w}"${f ? ` transform="rotate(180 ${x} ${y})"` : ''}/>`;
  let art;
  if (o.mini) art = `<text x="6" y="45" font-size="${r === 10 ? 44 : 50}" letter-spacing="-3">${L}</text>${U(76, 27, 34)}${U(50, 96, 66)}`;
  else {
    const ix = `<text x="15" y="29" font-size="28" text-anchor="middle" letter-spacing="${r === 10 ? -3 : 0}">${L}</text>${U(15, 43, 19)}`;
    if (r === 14) art = U(50, 71, 52);
    else if (r > 10) art = `<g style="--c1:${isRed(c.s) ? '#c9203f' : '#23307e'};--c2:${isRed(c.s) ? '#23307e' : '#1f8a5b'}"><rect x="27" y="13" width="46" height="116" rx="4" fill="${isRed(c.s) ? '#fff3e0' : '#eef2ff'}" stroke="#c99a2e" stroke-width="1.500"/><svg x="27" y="22" width="46" height="49" viewBox="4 0 52 48" preserveAspectRatio="xMidYMax slice"><use href="#ct-${r}" width="60" height="48"/></svg><g transform="rotate(180 50 71)"><svg x="27" y="22" width="46" height="49" viewBox="4 0 52 48" preserveAspectRatio="xMidYMax slice"><use href="#ct-${r}" width="60" height="48"/></svg></g><path d="M27 71h46" stroke="#c99a2e" stroke-width="1.500"/></g>${U(35, 24, 12)}${U(65, 118, 12, 1)}`;
    else art = PIPS[r].map(([x, y, f]) => U(30 + x * .4, 24 + y * .94, 20, f)).join('');
    art += ix + `<g transform="rotate(180 50 71)">${ix}</g>`;
  }
  return `<div class="pc ${isRed(c.s) ? 'r' : ''} ${o.cls || ''}"${idA}${at}><svg viewBox="0 0 100 142">${art}</svg></div>`;
}
function cardText(c) { return c.joker ? 'Joker' : rlab(c.r) + SYM[c.s] }

/* FLIP animation: re-render and slide matching data-id elements from their old spot */
function flipRender(root, fn) {
  const prev = {};
  $$('[data-id]', root).forEach(e => { if (e.dataset.id) prev[e.dataset.id] = e.getBoundingClientRect() });
  const seatRects = {};
  $$('[id^="st-"]', root).forEach(e => seatRects[e.id] = e.getBoundingClientRect());
  fn();
  if (store.get('fast', false) && store.get('noanim', false)) return;
  $$('[data-id]', root).forEach(e => {
    let r = prev[e.dataset.id];
    if (!r && e.dataset.from) r = seatRects[e.dataset.from] || $('#' + e.dataset.from, root)?.getBoundingClientRect();
    if (!r) return;
    const n = e.getBoundingClientRect();
    if (!n.width) return;
    const dx = r.left - n.left, dy = r.top - n.top, sc = r.width ? r.width / n.width : 1;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sc - 1) < .02) return;
    e.style.transition = 'none'; e.style.transformOrigin = '0 0';
    e.style.transform = `translate(${dx}px,${dy}px) scale(${sc})`;
    e.getBoundingClientRect();
    e.style.transition = 'transform .34s cubic-bezier(.2,.8,.2,1)';
    e.style.transform = '';
    e.addEventListener('transitionend', () => { e.style.transition = ''; e.style.transformOrigin = '' }, { once: true });
  });
}

/* ---------- UI helpers ---------- */
function toast(m) { let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t) } const d = document.createElement('div'); d.className = 'tst'; d.textContent = m; t.appendChild(d); setTimeout(() => d.remove(), 2500) }
function modal({ title, html, buttons = [{ label: 'OK', pri: true }], close = true }) {
  return new Promise(res => {
    const ov = document.createElement('div'); ov.className = 'ov';
    ov.innerHTML = `<div class="mdl"><h3>${title || ''}</h3><div class="rules">${html || ''}</div><div class="bt">${buttons.map((b, i) => `<button class="btn ${b.pri ? 'pri' : ''} ${b.cls || ''}" data-i="${i}">${b.label}</button>`).join('')}</div></div>`;
    ov.addEventListener('click', e => {
      const b = e.target.closest('[data-i]');
      if (b) { ov.remove(); res(+b.dataset.i) } else if (close && e.target === ov) { ov.remove(); res(-1) }
    });
    document.body.appendChild(ov);
  });
}
async function askName(force) {
  let n = store.get('name', '');
  if (n && !force) return n;
  return new Promise(res => {
    const ov = document.createElement('div'); ov.className = 'ov';
    ov.innerHTML = `<div class="mdl"><h3>Aapka naam</h3><p class="mut" style="font-size:13px">Dusre players ko yahi naam dikhega.</p><input id="nmIn" maxlength="12" style="width:100%" value="${esc(n)}" placeholder="e.g. Rajeev"><div class="bt"><button class="btn pri" id="nmOk">Save</button></div></div>`;
    document.body.appendChild(ov);
    const ok = () => { const v = $('#nmIn').value.trim().slice(0, 12) || 'Player'; store.set('name', v); ov.remove(); res(v) };
    $('#nmOk').onclick = ok; $('#nmIn').onkeydown = e => { if (e.key === 'Enter') ok() }; $('#nmIn').focus();
  });
}

/* ---------- sound ---------- */
let AC = null;
function sfx(kind) {
  if (!store.get('snd', true)) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
    const P = { card: [520, .05, 'triangle', .06], deal: [380, .04, 'triangle', .05], win: [660, .25, 'sine', .09], lose: [180, .3, 'sawtooth', .05], turn: [880, .08, 'sine', .05], chip: [1200, .04, 'square', .03], move: [300, .05, 'triangle', .09], hit: [900, .025, 'triangle', .07], dice: [160, .09, 'square', .04], bad: [150, .16, 'sawtooth', .04], good: [990, .13, 'sine', .07] }[kind] || [440, .05, 'sine', .05];
    o.type = P[2]; o.frequency.setValueAtTime(P[0], t);
    if (kind === 'win') o.frequency.exponentialRampToValueAtTime(1320, t + .22);
    if (kind === 'lose') o.frequency.exponentialRampToValueAtTime(90, t + .3);
    g.gain.setValueAtTime(P[3], t); g.gain.exponentialRampToValueAtTime(.0001, t + P[1] + .05);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + P[1] + .06);
  } catch (e) { }
}
const spd = () => store.get('fast', false) ? .45 : 1;

/* ---------- trick-taking helpers ---------- */
function trickWinner(trick, trump, rk = c => c.r) {
  const led = trick[0].c.s; let best = trick[0];
  for (const t of trick.slice(1)) {
    const bt = best.c.s === trump, ct = t.c.s === trump;
    if (ct && !bt) best = t;
    else if (ct === bt && t.c.s === best.c.s && rk(t.c) > rk(best.c)) best = t;
    else if (!ct && !bt && t.c.s === led && best.c.s !== led) best = t;
  }
  return best;
}
function beats(c, cur, led, trump, rk) {
  if (c.s === cur.s) return rk(c) > rk(cur);
  if (c.s === trump) return true;
  return false;
}
/* Generic trick bot. o: {hand, legal, trick, trump, n, partner, rk, pts, seen(keys[]), ranks(ascending strength), want(bool, default true)} */
function botTrick(o) {
  const rk = o.rk || (c => c.r), pts = o.pts || (() => 0), trump = o.trump, want = o.want !== false;
  const ranks = o.ranks || [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
  const seen = new Set(o.seen || []), mine = new Set(o.hand.map(key));
  const isTop = c => ranks.filter(r => rk({ s: c.s, r }) > rk(c)).every(r => seen.has(c.s + r) || mine.has(c.s + r));
  const byLow = a => a.slice().sort((x, y) => (pts(x) - pts(y)) || (rk(x) - rk(y)) || ((x.s === trump) - (y.s === trump)));
  const byLowR = a => a.slice().sort((x, y) => ((x.s === trump) - (y.s === trump)) || (rk(x) - rk(y)) || (pts(x) - pts(y)));
  const L = o.legal;
  if (L.length === 1) return L[0];
  const cnt = s => o.hand.filter(c => c.s === s).length;
  if (!o.trick.length) {
    if (want) {
      const tops = L.filter(c => c.s !== trump && isTop(c));
      if (tops.length) return tops.sort((a, b) => rk(b) - rk(a))[0];
      const tt = L.filter(c => c.s === trump && isTop(c));
      if (tt.length && cnt(trump) >= 3) return tt[0];
    }
    const non = L.filter(c => c.s !== trump);
    const pool = non.length ? non : L;
    const longest = pool.slice().sort((a, b) => cnt(b.s) - cnt(a.s))[0].s;
    const ls = byLow(pool.filter(c => c.s === longest));
    return want ? ls[0] : pool.slice().sort((a, b) => rk(a) - rk(b))[0];
  }
  const led = o.trick[0].c.s, cur = trickWinner(o.trick, trump, rk);
  const last = o.trick.length === o.n - 1;
  const partnerWin = o.partner != null && cur.p === o.partner;
  const win = L.filter(c => beats(c, cur.c, led, trump, rk));
  if (!want) {
    const lose = L.filter(c => !win.includes(c));
    if (lose.length) return lose.sort((a, b) => rk(b) - rk(a))[0];
    return L.slice().sort((a, b) => rk(b) - rk(a))[0];
  }
  if (partnerWin) {
    const secure = last || (cur.c.s !== trump && isTop(cur.c) && o.trick.length >= o.n - 2) || cur.c.s === trump;
    if (secure) {
      const give = L.filter(c => c.s !== trump && pts(c) > 0).sort((a, b) => pts(b) - pts(a));
      if (give.length) return give[0];
      return byLow(L.filter(c => c.s !== trump).length ? L.filter(c => c.s !== trump) : L)[0];
    }
  }
  if (win.length) {
    const trickPts = o.trick.reduce((a, t) => a + pts(t.c), 0);
    if (last) return byLowR(win)[0];
    const sec = win.filter(c => c.s === led ? isTop(c) : true);
    if (sec.length) return byLowR(sec)[0];
    if (trickPts > 0 || !o.pts) return byLowR(win)[0];
  }
  return byLow(L)[0];
}

/* ---------- registry ---------- */
const GAMES = {};
function registerGame(g) { g.botDelay = g.botDelay || 700; GAMES[g.id] = g }

/* ---------- session / host loop ---------- */
const S = { mode: null, G: null, st: null, me: 0, net: null, cids: {}, timer: null, view: null, prev: null, roomSeats: null, cfg: null };

function hostStep() {
  clearTimeout(S.timer);
  const G = S.G, st = S.st;
  broadcast();
  if (G.auto) {
    const au = G.auto(st);
    if (au) { S.timer = setTimeout(() => { au.run(st); hostStep() }, au.delay * spd()); return }
  }
  const acts = G.actors(st);
  const bots = acts.filter(p => !st.humans[p]);
  if (bots.length) {
    const p = bots[0];
    S.timer = setTimeout(() => {
      let a;
      try { a = G.bot(st, p) } catch (e) { console.error(e) }
      const r = a ? G.apply(st, p, a) : 'no action';
      if (r !== true) { console.warn('bot illegal', G.id, p, a, r); if (G.fallback) G.apply(st, p, G.fallback(st, p)) }
      hostStep();
    }, (G.botDelay + rnd(250)) * spd());
  }
}
function broadcast() {
  const G = S.G, st = S.st;
  for (const cid in S.cids) {
    const seat = S.cids[cid];
    if (st.humans[seat]) S.net.send(cid, { t: 'view', v: decorate(G.view(st, seat), seat) });
  }
  if (S.mode === 'pass') S.me = G.actors(st)[0] ?? 0;
  if (S.mode !== 'guest') showView(decorate(G.view(st, S.me), S.me));
}
function decorate(v, seat) { v.me = seat; v.names = S.st.names; v.n = S.st.n; v.humans = S.st.humans; if (S.mode === 'pass') v.pass = true; return v }
function hostAct(seat, a) {
  const G = S.G, st = S.st;
  if (!G.actors(st).includes(seat) && !(G.anytime && G.anytime(st, seat, a))) return 'Abhi aapki baari nahi hai';
  const r = G.apply(st, seat, a);
  if (r === true) hostStep();
  return r;
}
function act(a) {
  if (S.mode === 'guest') { S.net.send({ t: 'act', a }); return }
  const r = hostAct(S.me, a);
  if (r !== true && r) toast(r);
}
function showView(v) {
  S.prev = S.view; S.view = v;
  const el = $('#vPlay');
  flipRender(el, () => S.G.render(v, { el, prev: S.prev }));
}

function rerender() { const el = $('#vPlay'); flipRender(el, () => S.G.render(S.view, { el, prev: S.prev })) }
function turnSfx(v, prev) {
  if (!prev) { sfx('deal'); return }
  const tl = v.trick?.length || 0, pl = prev.trick?.length || 0;
  if (tl > pl) sfx('card');
  if (v.turn === v.me && prev.turn !== v.me && !v.over) sfx('turn');
}
/* ---------- table layout helpers ---------- */
function seatXY(p, v) {
  const n = v.n, dp = (p - v.me + n) % n;
  if (dp === 0) return { x: 50, y: 100, ang: 270 };
  const ang = n === 2 ? 90 : 180 - (dp - 1) * 180 / (n - 2);
  const rad = ang * Math.PI / 180;
  return { x: 50 + (innerWidth < 560 ? 36 : 41) * Math.cos(rad), y: 56 - 36 * Math.sin(rad) - (n > 4 ? 0 : 0), ang };
}
function initials(n) { const m = /^Player (\d)$/.exec(n || ''); if (m) return 'P' + m[1]; return esc((n || '?').trim().slice(0, 2).toUpperCase()) }
/* o: {seats:[{badge,turn,out,count,dealer,team}], center, info, info2, msg, hand, bar, overlay} */
function tableHTML(v, o) {
  const fw = Math.min(innerWidth, 980);
  const tcw = Math.round(Math.max(42, Math.min(68, fw / 7)));
  let seats = '';
  for (let p = 0; p < v.n; p++) {
    if (p === v.me) continue;
    const s = o.seats?.[p] || {}, xy = seatXY(p, v);
    seats += `<div class="seat ${s.turn ? 'turn' : ''} ${s.out ? 'out' : ''}" id="st-${p}" style="left:${xy.x}%;top:${xy.y}%">
     <div class="av" style="background:${PC[p % 6]}">${initials(v.names[p])}${s.count != null ? `<span class="cnt">${s.count}</span>` : ''}${s.dealer ? '<span class="dl">D</span>' : ''}</div>
     <div class="nm ${s.team ? 't' + s.team : ''}">${esc(v.names[p])}</div>${s.badge ? `<div class="bd">${s.badge}</div>` : ''}</div>`;
  }
  const me = o.seats?.[v.me] || {};
  return `<div class="game"><div class="felt" style="--tcw:${tcw}px">${seats}<div class="center">${o.center || ''}</div>
   ${o.info ? `<div class="info">${o.info}</div>` : ''}${o.info2 ? `<div class="info2">${o.info2}</div>` : ''}
   ${o.msg ? `<div class="msg">${o.msg}</div>` : ''}<div id="st-${v.me}" style="position:absolute;left:50%;bottom:-40px;width:1px;height:1px"></div></div>
   ${o.hand != null ? `<div class="mybd ${me.turn ? '' : 'mut'}">${esc(v.names[v.me])}${me.badge ? ' · ' + me.badge : ''}</div>${o.hand}` : ''}
   <div class="bar">${o.bar || ''}</div>${o.overlay ? `<div class="ovl">${o.overlay}</div>` : ''}</div>`;
}
/* trick cards placed toward the seat that played them */
function trickHTML(trick, v, o = {}) {
  return trick.map((t, i) => {
    const xy = seatXY(t.p, v), rad = xy.ang * Math.PI / 180;
    const x = 50 + 17 * Math.cos(rad), y = 53 - 15 * Math.sin(rad);
    const cls = o.win && o.win === t.c.id ? 'hl' : '';
    return cardHTML(t.c, { cls, from: 'st-' + t.p, style: `left:calc(${x}% - var(--tcw)/2);top:calc(${y}% - var(--tcw)*.71);z-index:${i + 1}` });
  }).join('');
}
/* my hand; ok: Set of playable ids or null (none); sel: Set of selected ids */
function handHTML(cards, o = {}) {
  const W = Math.min(innerWidth, 980) - 20;
  const cw = Math.round(Math.max(46, Math.min(76, W / 7.3)));
  const n = cards.length;
  const step = n > 1 ? Math.min(cw * .74, (W - cw) / (n - 1)) : 0;
  const html = cards.map((c, i) => {
    const ok = o.ok ? o.ok.has(c.id) : false;
    const cls = [ok ? 'ok' : '', o.ok && !ok && o.dim !== false ? 'dim' : '', o.sel?.has(c.id) ? 'sel' : '', o.wild && o.wild(c) ? 'wild' : '', o.gap?.has(i) ? '' : ''].join(' ');
    const ml = i ? `margin-left:${Math.round(step - cw + (o.gap?.has(i) ? 8 : 0))}px` : '';
    const act = ok ? ' ' + A({ type: o.act || 'play', id: c.id }) : (o.tap ? ' ' + A({ local: o.tap, id: c.id }) : '');
    return cardHTML(c, { cls, attrs: act, style: ml });
  }).join('');
  return `<div class="hand" style="--hcw:${cw}px">${html}</div>`;
}
function scoreTable(head, rows) {
  return `<table class="sc"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
}
const sgn = x => x > 0 ? `<span class="pos">+${x}</span>` : x < 0 ? `<span class="neg">${x}</span>` : '0';
function readyOverlay(v, title, body, label = 'Next Round') {
  const waiting = (v.waiting || []).filter(p => p !== v.me).map(p => esc(v.names[p]));
  const iReady = !(v.waiting || []).includes(v.me);
  return `<div class="mdl"><h3>${title}</h3><div class="rules">${body}</div><div class="bt">
   ${iReady ? `<span class="mut" style="font-size:12px">Waiting for ${waiting.join(', ') || '...'}</span>` : `<button class="btn pri" ${A({ type: 'ready' })}>${label}</button>`}</div></div>`;
}
/* ready gate helpers for round-end screens */
function gateOpen(st) { st.waiting = st.humans.map((h, i) => h ? i : -1).filter(i => i >= 0) }
function gateReady(st, p) { st.waiting = (st.waiting || []).filter(x => x !== p); return st.waiting.length === 0 }

/* ---------- board games: static board layer stays, only changed parts are redrawn ---------- */
/* o: {k, key, size, frame, static, dyn, players:[{sub,turn,out,col}], msg, bar, overlay} */
function boardView(v, ctx, o) {
  const el = ctx.el;
  let root = $('.bg', el);
  const order = Array.from({ length: v.n }, (_, i) => v.pass ? i : (v.me + i) % v.n);
  const strip = order.map(p => { const x = o.players[p]; return `<div class="pl ${x.turn ? 'turn' : ''} ${x.out ? 'out' : ''}" style="--c:${x.col || PC[p]}"><span class="pav">${initials(v.names[p])}</span><span class="pin"><b>${esc(v.names[p])}${p === v.me && !v.pass && (v.n === 2 || v.n === 4) ? ' <em>you</em>' : ''}</b><small>${x.sub ?? ''}</small></span></div>` }).join('');
  if (!root || root.dataset.k !== o.k) {
    el.innerHTML = `<div class="game bg" data-k="${o.k}"><div class="strip"></div><div class="bmid"><div class="bwrap ${o.cls || ''}"><div class="bst"></div><div class="bdy"></div></div></div><div class="bmsg"></div><div class="bar"></div><div class="bov"></div></div>`;
    root = $('.bg', el); root._c = {};
  }
  const put = (sel, html) => { if (root._c[sel] !== html) { root._c[sel] = html; $(sel, root).innerHTML = html } };
  $('.strip', root).dataset.n = v.n;
  put('.strip', strip); put('.bmsg', o.msg || ''); put('.bar', o.bar || '');
  const mid = $('.bmid', root), size = Math.floor(Math.min(mid.clientWidth - 12, mid.clientHeight - 8, 640));
  const w = $('.bwrap', root); w.style.width = w.style.height = size + 'px'; w.style.setProperty('--bs', size + 'px');
  const stat = typeof o.static === 'function' ? null : o.static;
  if (root._sk !== o.key + size) { root._sk = o.key + size; $('.bst', root).innerHTML = stat ?? o.static(size) }
  put('.bdy', typeof o.dyn === 'function' ? o.dyn(size) : o.dyn || '');
  put('.bov', o.overlay ? `<div class="ovl">${o.overlay}</div>` : '');
  return root;
}
function winOverlay(v, ctx, title, body, iWon) {
  if (!ctx.prev?.over) sfx(iWon ? 'win' : 'lose');
  const conf = iWon ? `<div class="conf">${Array.from({ length: 26 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${PC[i % 6]};animation-delay:${(i % 9) * .13}s"></i>`).join('')}</div>` : '';
  return `${conf}<div class="mdl win"><h3>${title}</h3><div class="rules">${body || ''}</div><div class="bt">${v.me === 0 || v.pass ? `<button class="btn pri block" ${A({ type: 'rematch' })}>Play again</button>` : '<span class="mut">Host naya game shuru karega</span>'}</div></div>`;
}
/* host-side toasts shown once on every device */
function toastAll(st, m) { st.toasts = (st.toasts || []).slice(-3); st.toasts.push({ k: Date.now() + Math.random(), m }) }
const _seenToasts = new Set();
function showToasts(v) { (v.toasts || []).forEach(t => { if (!_seenToasts.has(t.k)) { _seenToasts.add(t.k); toast(t.m) } }) }

/* ---------- transports ---------- */
function loadPeer() {
  return new Promise(res => {
    if (window.Peer) return res(true);
    const s = document.createElement('script'); s.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
    s.onload = () => res(!!window.Peer); s.onerror = () => res(false); document.head.appendChild(s);
    setTimeout(() => res(!!window.Peer), 9000);
  });
}
const PEER_OPTS = { config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] } };
const Online = {
  label: 'Online',
  async host(code, h) {
    if (!await loadPeer()) { h.onError('Internet nahi hai ya PeerJS load nahi hua'); return null }
    const conns = {};
    const peer = new Peer('neoncards-' + code, PEER_OPTS);
    peer.on('open', () => h.onReady({ code }));
    peer.on('error', e => h.onError(e.type === 'unavailable-id' ? 'retry' : (e.type || 'error')));
    peer.on('connection', conn => {
      const cid = conn.peer;
      conn.on('open', () => { conns[cid] = conn; h.onJoin(cid) });
      conn.on('data', d => h.onMsg(cid, typeof d === 'string' ? JSON.parse(d) : d));
      conn.on('close', () => { if (conns[cid]) { delete conns[cid]; h.onLeave(cid) } });
    });
    return { send(cid, m) { try { conns[cid]?.send(JSON.stringify(m)) } catch (e) { } }, close() { try { peer.destroy() } catch (e) { } } };
  },
  async join(code, h) {
    if (!await loadPeer()) { h.onError('Internet nahi hai ya PeerJS load nahi hua'); return null }
    let conn = null, opened = false;
    const peer = new Peer(PEER_OPTS);
    peer.on('open', () => {
      conn = peer.connect('neoncards-' + code.toUpperCase(), { reliable: true });
      conn.on('open', () => { opened = true; h.onOpen() });
      conn.on('data', d => h.onMsg(typeof d === 'string' ? JSON.parse(d) : d));
      conn.on('close', () => h.onClose());
    });
    peer.on('error', e => h.onError(e.type === 'peer-unavailable' ? 'Room nahi mila — code check karo' : (e.type || 'error')));
    setTimeout(() => { if (!opened) h.onError('Connect nahi ho paya (timeout)') }, 15000);
    return { send(m) { try { conn?.send(JSON.stringify(m)) } catch (e) { } }, close() { try { peer.destroy() } catch (e) { } } };
  }
};
/* Offline LAN via native APK plugin (TCP server + UDP discovery) */
let _lan = null;
const LanPlugin = () => {
  const C = window.Capacitor; if (!C || !(C.isNativePlatform ? C.isNativePlatform() : C.platform === 'android')) return null;
  if (!_lan) _lan = C.registerPlugin ? C.registerPlugin('NeonLan') : C.Plugins?.NeonLan;
  return _lan;
};
const LAN_PORT = 47821;
const Lan = {
  label: 'WiFi/Hotspot',
  avail: () => !!LanPlugin(),
  subs: [],
  off() { this.subs.forEach(s => { try { s.remove() } catch (e) { } }); this.subs = [] },
  async on(ev, fn) { const s = await LanPlugin().addListener(ev, fn); this.subs.push(s) },
  async host(code, h) {
    const P = LanPlugin(); this.off();
    await this.on('lanJoin', e => h.onJoin(e.id));
    await this.on('lanMsg', e => { try { h.onMsg(e.id, JSON.parse(e.data)) } catch (x) { } });
    await this.on('lanLeave', e => h.onLeave(e.id));
    try {
      const r = await P.startHost({ port: LAN_PORT, code, name: store.get('name', 'Host'), game: S.G?.name || '' });
      h.onReady({ code, ips: r.ips || [] });
    } catch (e) { h.onError('Hotspot/WiFi server start nahi hua: ' + (e.message || e)) }
    return { send: (cid, m) => P.send({ id: cid, data: JSON.stringify(m) }), close: () => { P.stopHost(); this.off() } };
  },
  async join(ip, h) {
    const P = LanPlugin(); this.off();
    await this.on('lanData', e => { try { h.onMsg(JSON.parse(e.data)) } catch (x) { } });
    await this.on('lanClosed', () => h.onClose());
    try { await P.connect({ ip, port: LAN_PORT }); h.onOpen() } catch (e) { h.onError('Host se connect nahi hua: ' + (e.message || e)) }
    return { send: m => P.sendHost({ data: JSON.stringify(m) }), close: () => { P.disconnect(); this.off() } };
  }
};
/* Dev transport: same browser, different tabs (BroadcastChannel) — used for testing */
const Dev = {
  label: 'Dev',
  async host(code, h) {
    const bc = new BroadcastChannel('ncr-' + code);
    bc.onmessage = e => { const { from, to, m } = e.data; if (to !== 'host') return; if (m.t === '_open') { h.onJoin(from); bc.postMessage({ to: from, m: { t: '_ok' } }) } else if (m.t === '_close') h.onLeave(from); else h.onMsg(from, m) };
    setTimeout(() => h.onReady({ code }), 50);
    return { send: (cid, m) => bc.postMessage({ to: cid, m }), close: () => bc.close() };
  },
  async join(code, h) {
    const bc = new BroadcastChannel('ncr-' + code), me = 'g' + Math.random().toString(36).slice(2, 8);
    bc.onmessage = e => { const { to, m } = e.data; if (to !== me) return; if (m.t === '_ok') h.onOpen(); else h.onMsg(m) };
    bc.postMessage({ from: me, to: 'host', m: { t: '_open' } });
    addEventListener('beforeunload', () => bc.postMessage({ from: me, to: 'host', m: { t: '_close' } }));
    return { send: m => bc.postMessage({ from: me, to: 'host', m }), close: () => { bc.postMessage({ from: me, to: 'host', m: { t: '_close' } }); bc.close() } };
  }
};
