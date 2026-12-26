/* Neon Arcade — TV mode (?tv=1): the big screen hosts the room, phones join by QR and hold the cards.
   Runs inside the CouchBox TV app, a TV browser, or a laptop on HDMI. Everything works with arrow keys + OK. */
'use strict';
const TV_GAMES = SECTIONS.flatMap(s => s[2]).filter(id => !GAMES[id].solo);
let tvLast = '', tvExitAt = 0;

/* the same code for 12 hours, so phones find the room again after a restart */
function tvCode() {
  const given = CBQ.get('code'); if (given && /^[A-Z]{4}$/.test(given)) return given;
  const o = store.get('tvcode', null); if (o && Date.now() - o.t < 432e5) return o.c;
  const c = newCode(); store.set('tvcode', { c, t: Date.now() }); return c;
}
const tvLink = () => (location.search.includes('dev') ? location.origin + location.pathname + '?dev=1&room=' : SITE + '?room=') + R.code + (CB ? '&cb=1' : '');
let _qr = {};
function qrSVG(t) {
  if (_qr.t === t) return _qr.h;
  const q = qrcode(0, 'M'); q.addData(t); q.make(); const n = q.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 2} ${y + 2}h1v1h-1z`;
  _qr = { t, h: `<svg class="qr" viewBox="0 0 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n + 4}v${n + 4}H0z"/><path d="${d}" fill="#12154a"/></svg>` }; return _qr.h;
}
const tvOpen = () => { if (!inRoom()) createRoom(location.search.includes('dev') ? Dev : Online) };
function tvBoot() {
  document.body.classList.add('tv'); if (CB) document.body.classList.add('cb');
  const s = document.createElement('div'); s.id = 'tvSide'; $('#app').appendChild(s);
  addEventListener('keydown', tvKey);
  setInterval(tvFocus, 350);
  const cg = CB && GAMES[CBQ.get('game')];
  if (!cg?.solo) tvOpen();
  tvHome(); setTimeout(sndWarm, 1200); // a remote control never sends a tap
}

/* ---------- lobby ---------- */
function tvHome() {
  const cg = CB && GAMES[CBQ.get('game')];
  if (cg) {
    if (cg.solo) {
      if (S.mode === 'solo' && S.G === cg && curView === 'play') return;
      cleanupGame(); S.G = cg; S.mode = 'solo'; setView('play', false); cg.mount($('#vPlay')); return;
    }
    tvStart(cg); return
  }
  const ok = R.ready, boss1 = R.members[0];
  $('#vHome').innerHTML = `<div class="tvh"><div class="tvj">
      <div class="tvt">Neon Arcade</div>
      ${ok ? `${qrSVG(tvLink())}<p>Phone ke camera se scan karo</p><div class="tvc">${esc(R.code)}</div><p class="sm">ya Neon Arcade app mein Room kholo aur ye code daalo</p>` : `<div class="tvw">Room ban raha hai…<small>TV par internet chalu hona chahiye</small></div>`}
    </div><div class="tvm">
      <div class="tvp">${R.members.length ? R.members.map((m, i) => `<span class="${i ? '' : 'cap'}"><i>${faceSVG(m.face ?? faceOf(m.name), PC[i % 6])}</i><b>${esc(m.name)}</b></span>`).join('') : '<em>Abhi koi nahi juda. Sab apne phone se scan karein.</em>'}</div>
      <div class="tvg">${TV_GAMES.map(id => `<button class="gm" data-g="${id}">${coverSVG(id)}<span class="tx"><b>${esc(GAMES[id].name)}</b><small>${plText(GAMES[id]).replace(' players', '')}</small></span></button>`).join('')}</div>
      <div class="tvn">${boss1 ? `<b>${esc(boss1.name)}</b> apne phone se game chunega, ya TV remote se chuno` : 'Board TV par, patte apne phone par'}</div></div></div>`;
  $$('[data-g]', $('#vHome')).forEach(b => { b.onclick = () => pickGame(b.dataset.g); b.onfocus = () => { tvLast = b.dataset.g } });
  tvFocus(); tvSide();
}

/* CouchBox: the chosen game's start screen, in place of a menu */
function tvStart(G) {
  const m = R.members, ok = R.ready;
  $('#vHome').innerHTML = `<div class="tvs"><div class="tsc">${coverSVG(G.id)}</div><div class="tsr">
      <h1>${esc(G.name)}</h1><p>${esc(G.tag)}</p>
      <div class="tvp">${m.map((x, i) => `<span class="${i ? '' : 'cap'}"><i>${faceSVG(x.face ?? faceOf(x.name), PC[i % 6])}</i><b>${esc(x.name)}</b></span>`).join('') || `<em>${ok ? 'Phone jud rahe hain…' : 'Taiyari ho rahi hai…'}</em>`}</div>
      <button class="btn gold" data-start ${m.length ? '' : 'disabled'}>Shuru karo</button>
      <div class="tsq">${ok ? qrSVG(tvLink()) : ''}<div><b>Aur log khelenge?</b><span>Kisi bhi phone ke camera se scan karo. CouchBox app se jude phone apne aap aa jaate hain.</span></div></div>
    </div></div>`;
  const b = $('[data-start]'); if (b) b.onclick = () => tvPick(G.id, tvStart.cfg);
  tvFocus(); tvSide();
}

/* start a game for everyone in the room; cfg comes from the first phone's setup screen */
function tvPick(id, cfg) {
  const G = GAMES[id]; if (!G || G.solo || !isHost() || !R.ready) return;
  if (!R.members.length) { toast('Pehle phone se QR scan karke judo'); return }
  if (R.game) return;
  const P = G.players, ch = []; for (let i = P.min; i <= P.max; i++) if (!P.only || P.only.includes(i)) ch.push(i);
  const want = R.members.length > 1 ? R.members.length : P.def;
  const n = cfg && ch.includes(cfg.n) ? cfg.n : ch.find(x => x >= want) || ch[ch.length - 1], opts = {};
  (G.opts || []).forEach(o => { const v = cfg?.opts?.[o.k]; opts[o.k] = o.ch.some(c => c[0] === v) ? v : o.def });
  if (cfg) tvStart.cfg = { ...cfg, n: undefined }; // the remote's Start keeps the options a phone chose
  cleanupGame(); S.G = G; S.cfg = { n, opts }; startGame();
}

/* ---------- in game: small join card in the corner ---------- */
function tvSide() {
  const s = $('#tvSide'); if (!s) return; const on = curView === 'play' && R.ready; s.classList.toggle('on', on);
  const h = on ? `${qrSVG(tvLink())}<div><small>Judne ke liye</small><b>${CB ? 'Scan karo' : esc(R.code)}</b></div>` : '';
  if (s._h !== h) { s._h = h; s.innerHTML = h }
}
function tvAfter() { $('#vPlay').classList.toggle('tbl', !$('.bg', $('#vPlay'))); tvSide(); tvFocus() }

/* ---------- remote control ---------- */
function tvScope() { const o = $$('.ov').pop(); if (o) return o; if (curView === 'play') return $('.ovl', $('#vPlay')); return $('#v' + curView[0].toUpperCase() + curView.slice(1)) }
const tvItems = el => el ? $$('button', el).filter(b => !b.disabled && b.offsetWidth) : [];
function tvFocus() {
  if (curView === 'play' && S.G?.solo) return;
  const el = tvScope(), L = tvItems(el); if (!L.length || L.includes(document.activeElement)) return;
  (L.find(b => b.dataset.g && b.dataset.g === tvLast) || L.find(b => b.classList.contains('pri')) || L[0]).focus({ preventScroll: false });
}
function tvMove(dx, dy) {
  const L = tvItems(tvScope()), a = document.activeElement; if (!L.includes(a)) { tvFocus(); return }
  const mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }, [x, y] = mid(a); let best = null, bd = 1e9;
  for (const b of L) { if (b === a) continue; const [u, v] = mid(b), p = (u - x) * dx + (v - y) * dy, q = Math.abs((u - x) * dy) + Math.abs((v - y) * dx); if (p < 8) continue; const d = p + q * 2.5; if (d < bd) { bd = d; best = b } }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); sfx('tap') }
}
function tvKey(e) {
  if (['Escape', 'Backspace', 'GoBack', 'BrowserBack'].includes(e.key)) { e.preventDefault(); tvBack(); return }
  if (curView === 'play' && S.G?.solo) return; // let solo arcade games (e.g. Cyber Drift) handle arrow/OK keys directly
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (d) { e.preventDefault(); tvMove(...d) }
  else if (e.key === 'Enter' && !tvItems(tvScope()).includes(document.activeElement)) tvFocus();
}
/* Back on the remote. Returns false when CouchBox should close this screen. */
function tvBack() {
  const o = $$('.ov').pop(); if (o) { $('[data-i="0"]', o)?.click(); return true }
  if (curView === 'play' && S.G?.solo && CB) { cleanupGame(); leaveRoom(true); return false }
  if (curView === 'play') {
    modal({ title: 'Game band karein?', html: CB ? 'Sabke liye game band ho jayega.' : 'Sab log room mein wapas aa jayenge. Room code wahi rahega.', buttons: [{ label: 'Khelte raho', pri: true }, { label: 'Game band karo', cls: 'red' }] }).then(r => { if (r === 1 && R.game) { endRoomGame(); setView('home', false) } });
    return true;
  }
  if (CB) { leaveRoom(true); return false }
  if (R.members.length && Date.now() - tvExitAt > 3500) { tvExitAt = Date.now(); toast('Room band karne ke liye Back dobara dabao'); return true }
  leaveRoom(true); return false;
}
