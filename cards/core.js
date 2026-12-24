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
/* TV mode (?tv): this screen hosts the room and shows the table; phones are the players */
const TV = typeof location !== 'undefined' && new URLSearchParams(location.search).has('tv');
const TV_SEAT = -9;
/* CouchBox mode (?cb=1): these games opened from the CouchBox apps, or by a guest from its QR. No menus of our own:
   the TV gives the room code and the game, the phones follow. CouchBoxApp is the bridge both apps add to the page. */
const CBQ = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new Map();
const CB = CBQ.has('cb');
const cbApp = () => window.CouchBoxApp || null;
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
  /* read every position first, then write: one layout pass instead of one per piece */
  const mv = [];
  $$('[data-id]', root).forEach(e => {
    let r = prev[e.dataset.id];
    if (!r && e.dataset.from) r = seatRects[e.dataset.from] || $('#' + e.dataset.from, root)?.getBoundingClientRect();
    if (!r) return;
    const n = e.getBoundingClientRect(); if (!n.width) return;
    const dx = r.left - n.left, dy = r.top - n.top, sc = r.width ? r.width / n.width : 1;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sc - 1) < .02) return;
    // a token walking cell by cell moves evenly and arrives before the next step
    mv.push([e, dx, dy, sc, !e.classList.contains('tok') ? '.34s cubic-bezier(.2,.8,.2,1)' : Math.hypot(dx, dy) < n.width * 3.4 ? '.15s linear' : '.5s ease-in-out']);
  });
  if (!mv.length) return;
  for (const [e, dx, dy, sc] of mv) { e.style.transition = 'none'; e.style.transformOrigin = '0 0'; e.style.transform = `translate(${dx}px,${dy}px) scale(${sc})` }
  root.getBoundingClientRect();
  for (const [e, , , , t] of mv) {
    e.style.transition = 'transform ' + t; e.style.transform = '';
    e.addEventListener('transitionend', () => { e.style.transition = ''; e.style.transformOrigin = '' }, { once: true });
  }
}

/* update el to match html, touching only what changed (rebuilding a whole board on every step made TVs lag) */
function morph(el, html) { const t = document.createElement('template'); t.innerHTML = html; _sync(el, t.content) }
function _sync(a, b) {
  const L = [...b.childNodes], id = n => n?.dataset?.id;
  L.forEach((n, i) => {
    let o = a.childNodes[i];
    if (id(n) && id(o) !== id(n)) { const k = [...a.childNodes].find((x, j) => j > i && id(x) === id(n)); if (k) { a.insertBefore(k, o); o = k } }
    if (!o) { a.appendChild(n); return }
    if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName || id(o) !== id(n)) { if (id(o)) a.insertBefore(n, o); else a.replaceChild(n, o); return }
    if (o.nodeType !== 1) { if (o.data !== n.data) o.data = n.data; return }
    if (o.isEqualNode(n)) return;
    for (const { name, value } of n.attributes) if (o.getAttribute(name) !== value) o.setAttribute(name, value);
    for (const { name } of [...o.attributes]) if (!n.hasAttribute(name)) o.removeAttribute(name);
    _sync(o, n);
  });
  while (a.childNodes.length > L.length) a.lastChild.remove();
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
  if (TV) return 'TV';
  let n = store.get('name', '');
  if (n && !force) return n;
  if (!n && CB) n = (CBQ.get('name') || '').slice(0, 12);
  return new Promise(res => {
    const ov = document.createElement('div'); ov.className = 'ov';
    ov.innerHTML = `<div class="mdl"><h3>Aapka naam</h3><p class="mut" style="font-size:13px">Dusre players ko yahi naam dikhega.</p><input id="nmIn" maxlength="12" style="width:100%" value="${esc(n)}" placeholder="e.g. Rajeev"><p class="mut" style="font-size:13px;margin:14px 0 8px">Apna chehra chuno</p><div class="fpick">${FACES.map((_, i) => `<button data-fc="${i}" class="${i === myFace() ? 'on' : ''}" aria-label="Chehra ${i + 1}">${faceSVG(i, PC[i % 6])}</button>`).join('')}</div><div class="bt"><button class="btn pri" id="nmOk">Save</button></div></div>`;
    document.body.appendChild(ov);
    var ok = () => { const v = $('#nmIn').value.trim().slice(0, 12) || 'Player'; store.set('name', v); try { cbApp()?.setName(v) } catch (e) { } if (fc != null) store.set('face', fc); ov.remove(); res(v) };
    let fc = store.get('face', null); $$('[data-fc]', ov).forEach(b => b.onclick = () => { fc = +b.dataset.fc; $$('[data-fc]', ov).forEach(x => x.classList.toggle('on', x === b)) });
    $('#nmOk').onclick = ok; $('#nmIn').onkeydown = e => { if (e.key === 'Enter') ok() }; $('#nmIn').focus();
  });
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
    if (R.tv && G.pad && st.phase === 'move') break; // controllers don't need every step, only the TV does
    const seat = S.cids[cid];
    if (st.humans[seat]) S.net.send(cid, { t: 'view', v: decorate(G.view(st, seat), seat) });
  }
  if (S.mode === 'pass') S.me = G.actors(st)[0] ?? 0;
  if (S.mode !== 'guest') showView(decorate(G.view(st, S.me), S.me));
}
function decorate(v, seat) { v.me = seat; v.names = S.st.names; v.n = S.st.n; v.humans = S.st.humans; v.faces = S.st.faces; if (S.mode === 'pass') v.pass = true; if (typeof R !== 'undefined' && R.tv) v.tvr = true; if (seat === TV_SEAT) v.tv = v.pass = true; return v }
function hostAct(seat, a) {
  const G = S.G, st = S.st;
  if (!G.actors(st).includes(seat) && !(G.anytime && G.anytime(st, seat, a))) return 'Abhi aapki baari nahi hai';
  const r = G.apply(st, seat, a);
  if (r === true) hostStep();
  return r;
}
function act(a) {
  if (S.mode === 'guest') { S.net.send({ t: 'act', a }); padSent(); return }
  const r = hostAct(S.me, a);
  if (r !== true && r) toast(r);
}
function showView(v) {
  S.prev = S.view; S.view = v = JSON.parse(JSON.stringify(v)); // a copy: the host engine changes its arrays in place, and prev must keep the old values
  emoBar(); const el = $('#vPlay');
  if (onPad()) { padRender(v, el); return }
  flipRender(el, () => S.G.render(v, { el, prev: S.prev }));
  if (TV) tvAfter();
}

/* redraw after a local tap: nothing new happened, so prev = current (no repeated sounds) */
function rerender() { const el = $('#vPlay'); if (onPad()) { padRender(S.view, el); return } flipRender(el, () => S.G.render(S.view, { el, prev: S.view })) }
/* ---------- phone as a controller: in a TV room, games without secrets show only the controls ----------
   G.pad(v, mine) returns {sub, title, body, btns, win} */
const onPad = () => S.mode === 'guest' && typeof R !== 'undefined' && !!R.tv && !!S.G?.pad;
function padRender(v, el) {
  const mine = v.turn === v.me && !v.over, o = S.G.pad(v, mine), pv = S.prev;
  if (mine && pv && pv !== v && pv.turn !== v.me) sfx('turn');
  const title = v.over ? `${esc(o.win)} jeeta!` : o.title || (mine ? 'Aapki baari' : v.turn >= 0 ? `${esc(v.names[v.turn])} ki baari` : '');
  if (!$('.pad', el)) el.innerHTML = '<div class="game pad"></div>';
  const root = $('.pad', el); root.classList.remove('sent'); if (o.on && !padRender.on) sfx('turn'); padRender.on = o.on;
  morph(root, `<div class="pdh ${mine ? 'turn' : ''}" style="--c:${o.col || PC[v.me]}"><span class="pav">${vFace(v, v.me)}</span><span class="pin"><b>${esc(v.names[v.me])}</b><small>${o.sub || ''}</small></span></div>
    <div class="pdt"><b>${title}</b>${mine || v.over || o.hide ? '' : '<span>Board TV par dekho</span>'}</div>
    <div class="pdm">${v.over ? '' : o.body || ''}</div>
    <div class="pdb">${v.over ? `<button class="btn pri block" ${A({ type: 'rematch' })}>Play again</button>` : o.btns || ''}</div>`);
  S.G.padReady?.(v, mine, root);
}
/* ---------- reactions: a tap on a face floats up over that player on every screen ---------- */
const EMO = ['😂', '🔥', '👏', '😭', '😡', '🎉'];
function sendEmo(k) { const t = Date.now(); if (t - (sendEmo.t || 0) < 900) return; sendEmo.t = t; if (S.mode === 'guest') S.net?.send({ t: 'emo', k }); else if (S.mode === 'host' && S.me >= 0) hostEmo(S.me, k); navigator.vibrate?.(15) }
function hostEmo(p, k) {
  if (!EMO[k] || !S.st || p == null) return; const t = Date.now(), L = hostEmo.t = hostEmo.t || {}; if (t - (L[p] || 0) < 700) return; L[p] = t;
  for (const cid in S.cids) S.net.send(cid, { t: 'emo', p, k }); showEmo(p, k);
}
function showEmo(p, k) {
  const v = S.view, el = $('#vPlay'); if (!v || curView !== 'play' || !EMO[k] || !(p >= 0 && p < v.n)) return;
  const pl = $$('.pl', el), at = $('.pad', el) ? (p === v.me ? $('.pdh', el) : null) : pl.length ? (v.pass ? pl[p] : p === v.me ? pl[pl.length - 1] : pl[(p - v.me + v.n) % v.n - 1]) : p === v.me ? $('.mybd', el) : $('#st-' + p, el);
  sfx(['haha', 'fire', 'clap', 'sad', 'angry', 'party'][k], { v: .8 });
  const r = (at || el).getBoundingClientRect(), d = document.createElement('div'); d.className = 'emo'; d.innerHTML = `${EMO[k]}<small>${esc(v.names[p])}</small>`;
  d.style.left = Math.min(innerWidth - 70, Math.max(60, r.left + r.width / 2)) + 'px'; d.style.top = Math.min(innerHeight - 130, Math.max(60, r.top + r.height * (at ? .8 : .5))) + 'px'; document.body.appendChild(d); setTimeout(() => d.remove(), 2200);
}
function emoBar() {
  let b = $('#emo'); const on = curView === 'play' && !TV && (S.mode === 'guest' || S.mode === 'host') && S.me >= 0;
  if (!b) { if (!on) return; b = document.createElement('div'); b.id = 'emo'; b.innerHTML = `<button class="eo" aria-label="Reaction bhejo">😊</button><div>${EMO.map((e, k) => `<button data-e="${k}">${e}</button>`).join('')}</div>`; document.body.appendChild(b); b.onclick = e => { const x = e.target.closest('button'); if (!x) return; if (x.dataset.e) sendEmo(+x.dataset.e); b.classList.toggle('op', !x.dataset.e && !b.classList.contains('op')) } }
  b.classList.toggle('on', on); if (!on) b.classList.remove('op');
}
/* instant answer to a tap, until the TV replies */
function padSent() { const p = $('#vPlay .pad'); if (!p) return; p.classList.add('sent'); navigator.vibrate?.(25); clearTimeout(padSent.t); padSent.t = setTimeout(padFree, 3000) }
function padFree() { $('#vPlay .pad')?.classList.remove('sent') }
function padDice(v, mine, dice, roll) { const on = mine && v.phase === 'roll'; return `<button class="pdice" style="--c:${PC[Math.max(0, v.turn)]}" ${on ? A({ type: 'roll' }) : 'disabled'}><span class="pds">${dice.map(d => diceHTML(d, roll, 74)).join('')}</span><b>${on ? 'Dice phenko' : ''}</b></button>` }
function turnSfx(v, prev) {
  if (!prev) { sfx('deal'); return }
  const tl = v.trick?.length || 0, pl = prev.trick?.length || 0;
  if (tl > pl) { const c = v.trick[tl - 1].c, cut = v.trump && c.s === v.trump && v.trick[0].c.s !== v.trump; sfx(cut ? 'slam' : 'card') } else if (pl && !tl) sfx('sweep');
  if (v.turn === v.me && prev.turn !== v.me && !v.over) sfx('turn', { d: .18, v: .8 });
}
/* ---------- table layout helpers ---------- */
function seatXY(p, v) {
  if (v.tv) { const ang = 90 + (v.n === 2 ? 90 : 0) - p * 360 / v.n, rad = ang * Math.PI / 180; return { x: 50 + 39 * Math.cos(rad), y: 43 - 30 * Math.sin(rad), ang } }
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
  const tcw = v.tv ? Math.round(innerHeight * .145) : Math.round(Math.max(42, Math.min(68, fw / 7)));
  if (v.tv) o = { ...o, hand: null, bar: '', info2: '' }; // the TV never shows anyone's cards or buttons
  let seats = '';
  for (let p = 0; p < v.n; p++) {
    if (p === v.me) continue;
    const s = o.seats?.[p] || {}, xy = seatXY(p, v);
    seats += `<div class="seat ${s.turn ? 'turn' : ''} ${s.out ? 'out' : ''}" id="st-${p}" style="left:${xy.x}%;top:${xy.y}%">
     <div class="av">${vFace(v, p)}${s.count != null ? `<span class="cnt">${s.count}</span>` : ''}${s.dealer ? '<span class="dl">D</span>' : ''}</div>
     <div class="nm ${s.team ? 't' + s.team : ''}">${esc(v.names[p])}</div>${s.badge ? `<div class="bd">${s.badge}</div>` : ''}</div>`;
  }
  const me = o.seats?.[v.me] || {};
  return `<div class="game"><div class="felt" style="--tcw:${tcw}px">${seats}<div class="center">${o.center || ''}</div>
   ${o.info ? `<div class="info">${o.info}</div>` : ''}${o.info2 ? `<div class="info2">${o.info2}</div>` : ''}
   ${o.msg ? `<div class="msg">${o.msg}</div>` : ''}<div id="st-${v.me}" style="position:absolute;left:50%;bottom:-40px;width:1px;height:1px"></div></div>
   ${o.hand != null ? `<div class="mybd ${me.turn ? 'turn' : ''}"><span class="av">${vFace(v, v.me)}</span><span>${esc(v.names[v.me])}${me.badge ? ' · ' + me.badge : ''}</span></div>${o.hand}` : ''}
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
  if (ctx.prev && !v.pass && !v.over && v.turn === v.me && ctx.prev.turn !== v.me) sfx('turn', { d: .22, v: .8 });
  const el = ctx.el;
  let root = $('.bg', el);
  const order = Array.from({ length: v.n }, (_, i) => v.pass ? i : (v.me + i) % v.n);
  const pl = p => { const x = o.players[p]; return `<div class="pl ${x.turn ? 'turn' : ''} ${x.out ? 'out' : ''}" style="--c:${x.col || PC[p]}"><span class="pav">${vFace(v, p)}</span><span class="pin"><b>${esc(v.names[p])}${p === v.me && !v.pass ? ' <em>you</em>' : ''}</b><small>${x.sub ?? ''}</small></span></div>` }, top = v.pass || v.n === 1 ? order : order.slice(1), strip = top.map(pl).join(''), mine = top.length < order.length ? pl(v.me) : '';
  if (!root || root.dataset.k !== o.k) {
    el.innerHTML = `<div class="game bg" data-k="${o.k}"><div class="strip"></div><div class="bmid"><div class="bwrap ${o.cls || ''}"><div class="bst"></div><div class="bdy"></div></div></div><div class="bmsg"></div><div class="strip mine"></div><div class="bar"></div><div class="bov"></div></div>`;
    root = $('.bg', el); root._c = {};
  }
  const put = (sel, html) => { if (root._c[sel] !== html) { root._c[sel] = html; if (sel === '.bov') $(sel, root).innerHTML = html; else morph($(sel, root), html) } };
  $('.strip', root).dataset.n = top.length;
  put('.strip', strip); put('.mine', mine); put('.bmsg', o.msg || ''); put('.bar', o.bar || '');
  const mid = $('.bmid', root), size = Math.floor(Math.min(mid.clientWidth - 12, mid.clientHeight - 8, TV ? 2000 : 640));
  const w = $('.bwrap', root); w.style.width = w.style.height = size + 'px'; w.style.setProperty('--bs', size + 'px');
  const stat = typeof o.static === 'function' ? null : o.static;
  if (root._sk !== o.key + size) { root._sk = o.key + size; $('.bst', root).innerHTML = stat ?? o.static(size) }
  if (Array.isArray(o.dyn)) { // layers, each redrawn only when it changes
    const b = $('.bdy', root); o.dyn.forEach((h, i) => { let l = b.children[i]; if (!l) { l = document.createElement('div'); l.className = 'nsb'; b.appendChild(l) } if (l._h !== h) { l._h = h; morph(l, h) } });
  } else put('.bdy', typeof o.dyn === 'function' ? o.dyn(size) : o.dyn || '');
  put('.bov', o.overlay ? `<div class="ovl">${o.overlay}</div>` : '');
  return root;
}
function winOverlay(v, ctx, title, body, iWon) {
  if (!ctx.prev?.over) sfx(iWon ? 'win' : 'lose');
  const conf = iWon ? `<div class="conf">${Array.from({ length: 26 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${PC[i % 6]};animation-delay:${(i % 9) * .13}s"></i>`).join('')}</div>` : '';
  return `${conf}<div class="mdl win"><h3>${title}</h3><div class="rules">${body || ''}</div><div class="bt">${v.me === 0 || v.pass || v.tvr ? `<button class="btn pri block" ${A({ type: 'rematch' })}>Play again</button>` : '<span class="mut">Host naya game shuru karega</span>'}</div></div>`;
}
/* coins fly from a seat to a spot */
function flyCoins(from, to, k = 4) {
  if (!from || !to) return; const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(); if (!a.width && !a.left) return;
  for (let i = 0; i < k; i++) { const c = document.createElement('i'); c.className = 'flyc'; c.style.left = a.left + a.width / 2 - 9 + 'px'; c.style.top = a.top + a.height / 2 - 9 + 'px'; document.body.appendChild(c); const dx = b.left + b.width / 2 - a.left - a.width / 2 + (Math.random() - .5) * 26, dy = b.top + b.height / 2 - a.top - a.height / 2 + (Math.random() - .5) * 16; c.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * .5}px,${dy * .5 - 34}px) scale(1.25)`, opacity: 1, offset: .5 }, { transform: `translate(${dx}px,${dy}px) scale(.8)`, opacity: .2 }], { duration: 480, delay: i * 55, easing: 'ease-in-out', fill: 'both' }).onfinish = () => c.remove() }
}
/* host-side toasts shown once on every device */
function toastAll(st, m) { st.toasts = (st.toasts || []).slice(-3); st.toasts.push({ k: Date.now() + Math.random(), m }) }
const _seenToasts = new Set();
function showToasts(v) { (v.toasts || []).forEach(t => { if (!_seenToasts.has(t.k)) { _seenToasts.add(t.k); toast(t.m) } }) }

/* ---------- transports ---------- */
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
    addEventListener('beforeunload', () => { try { bc.postMessage({ from: me, to: 'host', m: { t: '_close' } }) } catch (e) { } });
    return { send: m => bc.postMessage({ from: me, to: 'host', m }), close: () => { bc.postMessage({ from: me, to: 'host', m: { t: '_close' } }); bc.close() } };
  }
};
