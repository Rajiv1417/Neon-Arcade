/* Neon Arcade — app shell: games, one persistent room for every game, settings */
'use strict';
const BOTN = ['Aarav', 'Priya', 'Kabir', 'Meera', 'Vikram', 'Anaya', 'Rohan', 'Isha'];
const SITE = 'https://rajiv1417.github.io/Neon-Arcade/';
const APK = 'https://github.com/Rajiv1417/Neon-Arcade/releases/latest/download/NeonArcade.apk';
const REPO = 'https://github.com/Rajiv1417/Neon-Arcade';
const MAX_ROOM = 8;
const SECTIONS = [
  ['3D Arcade', 'g2', ['bowling', 'cyberdrift']],
  ['Board games', 'g2', ['nagarseth', 'chess', 'ludo', 'carrom', 'snakes']],
  ['Card games', 'g2', ['teenpatti', 'callbreak']],
  ['Solitaire', 'g3', ['klondike', 'freecell', 'spider']],
  ['Chhote games', 'g2', ['bingo', 'word', 'ttt', 'dots']]
];
const TABS = ['home', 'room', 'settings'];
let curView = 'home';

/* ===== the room: one code for every game ===== */
const R = { role: null, T: null, code: null, ips: [], net: null, ready: false, members: [], myIdx: 0, game: null };
const inRoom = () => !!R.role;
const isHost = () => R.role === 'host';
/* who picks games: the host, or in a TV room the first phone that joined */
const boss = () => isHost() || (R.role === 'guest' && !!R.tv && R.ready && R.myIdx === 0);

/* ---------- navigation ---------- */
function setView(v, push = true) {
  $$('.view').forEach(e => e.classList.toggle('on', e.id === 'v' + v[0].toUpperCase() + v.slice(1)));
  curView = v; emoBar(); setScene(v === 'play' ? S.G?.id : '');
  if (push) history.pushState({ v }, '');
  const tab = TABS.includes(v);
  $('#nav').classList.toggle('hide', !tab || CB);
  $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === v));
  $('#tbBack').innerHTML = ICO.back; $('#tbBack').style.display = tab && !(CB && cbApp()) ? 'none' : '';
  $('#tbTitle').classList.toggle('c', !tab); $('#tbRules').classList.toggle('me', tab);
  const rules = (v === 'play' || v === 'setup') && S.G?.rules;
  $('#tbRules').innerHTML = tab && !CB ? faceSVG(myFace(), '#ffc83d') : rules ? ICO.help : '';
  $('#tbRules').style.visibility = (tab && !CB) || rules ? 'visible' : 'hidden';
  const T = { home: CB ? 'CouchBox' : 'Neon Arcade', room: 'Room', settings: 'Settings' };
  $('#tbTitle').textContent = T[v] || S.G?.name || 'Neon Arcade';
  if (v === 'home') renderHome(); if (v === 'room') renderRoom(); if (v === 'settings') renderSettings();
  pill();
}
function pill() { const b = $('#roomBadge'); if (b) b.style.display = inRoom() && R.ready ? '' : 'none' }
const ICO = {
  menu: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  user: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4.2"/><path d="M3.8 21c.9-4.3 4.2-6.6 8.2-6.6s7.3 2.3 8.2 6.6z"/></svg>',
  help: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9.2 9.2a2.8 2.8 0 0 1 5.5.8c0 1.9-2.7 2.4-2.7 4"/><circle cx="12" cy="18" r=".9" fill="currentColor"/></svg>'
};
function refreshTab() { if (CB && !TV && curView === 'setup') { if (boss()) S.redraw?.(); else setView('home', false) } else if (curView === 'home') renderHome(); else if (curView === 'room') renderRoom(); pill() }

/* ---------- home ---------- */
function plText(G) { const P = G.players; return G.solo ? '1 player' : (P.min === P.max ? P.min : P.min + '–' + P.max) + (P.max === 1 ? ' player' : ' players') }
function gameName(g) { return g ? GAMES[g.id]?.name || '' : '' }
function renderHome() {
  if (TV) { tvHome(); return }
  if (CB) { cbHome(); return }
  let top;
  if (inRoom()) {
    const names = R.members;
    const status = !R.ready ? 'Connecting…' : R.game ? `Chal raha hai: <b style="color:#fff">${esc(gameName(R.game))}</b>` : boss() ? (R.tv ? 'Koi bhi game chuno, TV par khulega' : 'Koi bhi game chuno, sabke phone par khulega') : R.tv ? `${esc(R.members[0]?.name || '')} game chun raha hai…` : 'Host game chun raha hai…';
    top = `<button class="roomcard" id="hmRoom" style="width:100%;text-align:left"><div style="flex:1;min-width:0"><div class="big">${esc(R.code || '····')}</div><div class="sub">${status}</div></div>
      <div class="avs">${names.slice(0, 4).map((n, i) => `<span class="av">${faceSVG(n.face ?? faceOf(n.name), PC[i % 6])}</span>`).join('')}${names.length > 4 ? `<span class="av">+${names.length - 4}</span>` : ''}</div></button>
      ${R.game && !isHost() && S.view ? `<button class="btn gold block" id="hmBack" style="margin-top:10px">Game par wapas jao</button>` : ''}`;
  } else top = `<div class="play2"><div style="flex:1;min-width:0"><b>Doston ke saath khelo</b><span>Ek code, saare games</span></div><button class="btn ghost" id="hmJoin">Join</button><button class="btn gold" id="hmCreate">Room banao</button></div>`;
  const card = (id, i, k) => { const G = GAMES[id], w = k === 'g2' && i === 0 && id === 'nagarseth'; return `<button class="gm ${w ? 'wide' : ''}" data-g="${id}">${coverSVG(id)}<span class="tx"><b>${esc(G.name)}</b><small>${w ? esc(G.tag) + '. ' : ''}${k === 'g3' ? '' : plText(G)}</small></span></button>` };
  $('#vHome').innerHTML = `<div class="wrap">${top}
    ${SECTIONS.map(([t, k, ids]) => `<div class="sect">${t}</div><div class="${k}">${ids.map((id, i) => card(id, i, k)).join('')}</div>`).join('')}</div>`;
  const on = (q, f) => { const e = $(q); if (e) e.onclick = f };
  on('#hmRoom', () => setView('room', false)); on('#hmCreate', () => setView('room', false));
  on('#hmJoin', () => { setView('room', false); setTimeout(() => $('#jnCode')?.focus(), 50) });
  on('#hmBack', () => setView('play'));
  $$('[data-g]', $('#vHome')).forEach(b => b.onclick = () => pickGame(b.dataset.g));
}
function pickGame(id) {
  if (TV) { tvPick(id); return }
  if (inRoom() && !boss()) { toast(R.tv ? 'Game ' + (R.members[0]?.name || 'pehla player') + ' chunega' : 'Room mein game host chunta hai'); return }
  if (R.tv && GAMES[id].solo) { toast('Ye akele khelne wala game hai, TV par nahi chalega'); return }
  if (boss() && R.game) { toast('Pehle chal raha game band karo (Back)'); return }
  openSetup(GAMES[id]);
}

/* ---------- CouchBox mode on a phone: straight to the game the TV is showing ---------- */
function cbHome() {
  const G = GAMES[R.sel];
  if (R.ready && G && boss() && !R.game) { openSetup(G); return }
  const who = R.members[0]?.name;
  $('#vHome').innerHTML = `<div class="wrap" style="max-width:520px"><div class="card cbw">${G ? `<div class="sucv">${coverSVG(G.id)}</div><h2>${esc(G.name)}</h2>` : '<h2>TV se jud rahe hain…</h2>'}
    <p>${!R.ready ? 'Ek second' : R.game ? S.view ? 'Game chal raha hai' : 'Game chal raha hai. Agle game mein aap bhi khelenge.' : `${esc(who || 'Pehla player')} game shuru karega`}</p>
    ${R.ready ? `<div class="avs">${R.members.map((n, i) => `<span class="av">${faceSVG(n.face ?? faceOf(n.name), PC[i % 6])}</span>`).join('')}</div>` : ''}${R.game && S.view ? '<button class="btn gold block" id="cbBack" style="margin-top:16px">Game par wapas jao</button>' : ''}</div></div>`;
  if ($('#cbBack')) $('#cbBack').onclick = () => setView('play');
}
const cbRoom = CBQ.get('room');
function cbRetry() { clearTimeout(cbRetry.t); cbRetry.t = setTimeout(() => { if (!inRoom() && cbRoom) joinRoom(location.search.includes('dev') ? Dev : Online, cbRoom) }, 2500) }
function cbExit() { const a = cbApp(); if (a) a.home(!!boss()) }

/* ---------- setup ---------- */
function openSetup(G) {
  cleanupGame(); S.G = G;
  if (G.solo) { S.mode = 'solo'; setView('play'); G.mount($('#vPlay')); return }
  const saved = store.get('opt_' + G.id, {});
  const P = G.players, nCh = []; for (let i = P.min; i <= P.max; i++) if (!P.only || P.only.includes(i)) nCh.push(i);
  const cfg = { n: saved.n || P.def, opts: {} };
  if (boss()) { const want = Math.max(R.members.length, P.def); cfg.n = nCh.filter(x => x >= Math.min(want, P.max))[0] || nCh[nCh.length - 1] }
  if (!nCh.includes(cfg.n)) cfg.n = P.def;
  (G.opts || []).forEach(o => cfg.opts[o.k] = saved.opts?.[o.k] ?? o.def);
  S.cfg = cfg;
  const draw = () => {
    const humans = boss() ? Math.min(R.members.length, cfg.n) : 1, bots = cfg.n - humans, extra = boss() ? R.members.length - humans : 0;
    $('#vSetup').innerHTML = `<div class="wrap" style="max-width:520px">
      <div class="sucv">${coverSVG(G.id)}</div><p class="mut" style="font-size:14.5px;margin:12px 2px 0">${esc(G.tag)}</p>
      ${nCh.length > 1 ? `<div class="opt"><div class="lab">Kitne player</div><div class="seg">${nCh.map(i => `<button class="${cfg.n === i ? 'on' : ''}" data-n="${i}">${i}</button>`).join('')}</div></div>` : ''}
      ${(G.opts || []).filter(o => !o.when || o.when(cfg.opts)).map(o => `<div class="opt"><div class="lab">${o.label}</div><div class="seg">${o.ch.map(([v, l]) => `<button class="${cfg.opts[o.k] === v ? 'on' : ''}" data-ok="${o.k}" data-ov='${JSON.stringify(v)}'>${l}</button>`).join('')}</div></div>`).join('')}
      <p class="mut" style="font-size:13.5px;margin:16px 2px 0">${boss() ? `Room se <b style="color:var(--txt)">${humans} player${humans > 1 ? 's' : ''}</b>${bots ? ` + ${bots} bot${bots > 1 ? 's' : ''}` : ''}${extra > 0 ? ` · ${extra} wait karenge (seats full)` : ''}` : cfg.n > 1 ? `Aap + ${bots} computer bot${bots > 1 ? 's' : ''}` : "Akele khelo"}</p>
      <button class="btn pri block" id="suGo" style="margin-top:14px;padding:15px">${R.tv ? 'TV par shuru karo' : boss() ? 'Room ke saath shuru karo' : cfg.n > 1 ? 'Computer ke saath khelo' : 'Shuru karo'}</button>
      ${G.pass && !inRoom() && cfg.n > 1 ? `<button class="btn block" id="suPass" style="margin-top:10px">Ek hi phone par ${cfg.n} log khelo</button>` : ''}
      ${!inRoom() ? `<button class="btn ghost block" id="suRoom" style="margin-top:8px">Alag phones se khelne ke liye room banao</button>` : ''}
      </div>`;
    $$('[data-n]', $('#vSetup')).forEach(b => b.onclick = () => { cfg.n = +b.dataset.n; draw() });
    $$('[data-ok]', $('#vSetup')).forEach(b => b.onclick = () => { cfg.opts[b.dataset.ok] = JSON.parse(b.dataset.ov); draw() });
    $('#suGo').onclick = () => { store.set('opt_' + G.id, cfg); if (isHost() || !boss()) startGame(); else { R.net.send({ t: 'pick', game: G.id, cfg }); $('#suGo').disabled = true; $('#suGo').textContent = 'TV par khul raha hai…'; setTimeout(() => { if (curView === 'setup' && S.cfg === cfg) draw() }, 6000) } };
    if ($('#suPass')) $('#suPass').onclick = () => { store.set('opt_' + G.id, cfg); startGame(true) };
    if ($('#suRoom')) $('#suRoom').onclick = () => setView('room');
  };
  S.redraw = draw; draw(); setView('setup');
}

/* ---------- card game start (local, or for the whole room) ---------- */
async function startGame(pass) {
  pass = pass === true;
  const G = S.G, n = S.cfg.n;
  const myName = await askName();
  const names = [], humans = [], pool = shuffle(BOTN.slice());
  const cids = {};
  const members = isHost() ? R.members : pass ? Array.from({ length: n }, (_, i) => ({ name: i ? 'Player ' + (i + 1) : myName, cid: null, face: (myFace() + i * 5) % 12 })) : [{ name: myName, cid: null, face: myFace() }];
  if (R.tv && isHost() && members.length > n) { const P = G.players; for (let i = n + 1; i <= Math.min(members.length, P.max); i++) if (!P.only || P.only.includes(i)) S.cfg.n = i; if (S.cfg.n !== n) return startGame() } // someone new joined before a rematch
  let b = 0; const faces = [];
  for (let i = 0; i < n; i++) {
    const m = members[i];
    if (m) { names.push(m.name); faces.push(m.face ?? faceOf(m.name)); humans.push(true); if (m.cid) cids[m.cid] = i }
    else { names.push(pool[b % pool.length]); faces.push(faceOf(pool[b++ % pool.length])); humans.push(false) }
  }
  clearTimeout(S.timer);
  const st = G.setup({ n, names, humans, opts: S.cfg.opts });
  st.n = n; st.names = names; st.humans = humans; st.faces = faces;
  Object.assign(S, { st, me: R.tv && isHost() ? TV_SEAT : 0, cids, view: null, prev: null, mode: isHost() ? 'host' : pass ? 'pass' : 'local', net: isHost() ? R.net : null });
  if (isHost()) {
    R.game = { kind: "card", id: G.id }; R.gone = null;
    R.members.forEach((m, i) => { if (m.cid) R.net.send(m.cid, { t: 'start', game: G.id, seat: i < n ? i : -1 }) });
    roomBroadcast();
  }
  setView('play');
  hostStep();
}

/* ---------- room: host ---------- */
function newCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; let c = ''; for (let i = 0; i < 4; i++) c += A[rnd(A.length)]; return c }
function roomBroadcast() {
  R.members.forEach((m, i) => { if (m.cid) R.net.send(m.cid, { t: 'room', code: R.code, members: R.members.map(x => ({ name: x.name, face: x.face })), youIdx: i, game: R.game, tv: R.tv ? 1 : 0, sel: TV ? CBQ.get('game') : null }) });
  refreshTab();
}
async function createRoom(T) {
  const name = await askName();
  leaveRoom(true);
  Object.assign(R, { role: 'host', T, code: TV ? tvCode() : newCode(), ready: false, members: TV ? [] : [{ name, cid: null, face: myFace() }], game: null, tv: TV });
  refreshTab();
  const net = await T.host(R.code, {
    onReady(i) { R.ready = true; R.ips = i.ips || []; refreshTab(); sfx('join') },
    onError(e) { if (e === 'retry') { createRoom(T); return } toast(String(e)); if (!R.ready) { leaveRoom(true); refreshTab(); if (TV) setTimeout(tvOpen, 5000) } },
    onJoin() { },
    onMsg(cid, m) {
      if (m.t === 'hello') {
        if (R.members.some(x => x.cid === cid)) { resync(cid); return }
        if (R.members.length >= MAX_ROOM) { R.net.send(cid, { t: 'full' }); return }
        const nm = String(m.name || 'Guest').slice(0, 12);
        R.members.push({ name: nm, cid, face: Number.isInteger(m.face) ? m.face : undefined }); 
        const old = S.st && S.mode === 'host' ? S.st.names.findIndex((x, i) => (i || R.tv) && x === nm && R.gone?.[i] === nm && !S.st.humans[i]) : -1;
        if (old >= 0) { S.cids[cid] = old; S.st.humans[old] = true; delete R.gone[old] }
        roomBroadcast(); if (!CB || R.game) toast(nm + (old >= 0 ? ' wapas aa gaya' : ' room mein aaya')); sfx('join');
        if (old >= 0) resync(cid); else if (R.game?.kind === 'card') R.net.send(cid, { t: 'start', game: R.game.id, seat: -1 });
      } else if (R.tv && (m.t === 'pick' || m.t === 'end')) {
        if (R.members[0]?.cid !== cid) return;
        if (m.t === 'pick') tvPick(String(m.game), m.cfg); else if (R.game) { endRoomGame(); setView('home', false) }
      } else if (m.t === 'emo') hostEmo(S.cids[cid], m.k);
      else if (m.t === 'aim' && R.tv && S.st && S.cids[cid] != null) S.G.onAim?.(S.cids[cid], m);
      else if (m.t === 'act' && S.st && S.cids[cid] != null) {
        const r = hostAct(S.cids[cid], m.a); if (r !== true && r) R.net.send(cid, { t: 'err', m: r });
      };
    },
    onBack(cid) { resync(cid) },
    onLeave(cid) {
      const i = R.members.findIndex(x => x.cid === cid); if (i < 0) return;
      const nm = R.members[i].name; R.members.splice(i, 1);
      if (S.st && S.cids[cid] != null) { (R.gone = R.gone || {})[S.cids[cid]] = nm; S.st.humans[S.cids[cid]] = false; delete S.cids[cid]; hostStep() }
      toast(nm + ' chala gaya'); roomBroadcast();
      if (R.tv && R.game && !R.members.length) setTimeout(() => { if (R.game && !R.members.length) { endRoomGame(); setView('home', false) } }, 60000);
    }
  });
  if (!net) { leaveRoom(true); refreshTab(); return }
  if (R.role === 'host') R.net = net; else net.close();
}
/* a guest reconnected: send room, game and the latest table again */
function resync(cid) {
  const i = R.members.findIndex(x => x.cid === cid); if (i < 0) return;
  R.net.send(cid, { t: 'room', code: R.code, members: R.members.map(x => ({ name: x.name, face: x.face })), youIdx: i, game: R.game, tv: R.tv ? 1 : 0, sel: TV ? CBQ.get('game') : null });
  if (!R.game) { R.net.send(cid, { t: 'lobby', q: 1 }); return }
  const seat = S.cids[cid]; if (seat == null) return;
  R.net.send(cid, { t: 'start', game: R.game.id, seat, again: 1 });
  R.net.send(cid, { t: 'view', v: decorate(S.G.view(S.st, seat), seat) });
}
/* host ends the current game: everyone back to the room, same code */
function endRoomGame() {
  cleanupGame(); R.game = null;
  R.members.forEach(m => { if (m.cid) R.net.send(m.cid, { t: 'lobby' }) });
  roomBroadcast();
}

/* ---------- room: guest ---------- */
async function joinRoom(T, target) {
  const name = await askName();
  leaveRoom(true);
  Object.assign(R, { role: 'guest', T, code: T === Lan ? null : target.toUpperCase(), ready: false, members: [], game: null });
  refreshTab(); if (!CB) toast('Connecting…');
  try { LanPlugin()?.stopDiscovery() } catch (e) { }
  const net = await T.join(target, {
    onOpen() { R.net?.send({ t: 'hello', name, face: myFace() }) },
    onMsg(m) {
      if (m.t === 'room') {
        const first = !R.ready; R.ready = true;
        R.members = m.members; R.myIdx = m.youIdx; R.code = m.code; R.game = m.game; R.tv = !!m.tv; R.sel = m.sel;
        if (first) { if (!CB) toast('Room ' + m.code + ' join ho gaya'); sfx('join'); if (!R.game && curView !== 'home') setView('home') }
        if (m.tv && !m.game && S.mode === 'guest') { cleanupGame(); setView('home', false) } // the TV restarted
        refreshTab();
      } else if (m.t === 'start') {
        if (!GAMES[m.game]) { toast('Ye game aapke version mein nahi hai, app update karo'); return }
        if (m.again && S.mode === 'guest' && S.G?.id === m.game && S.me === m.seat) return;
        cleanupGame(); S.G = GAMES[m.game]; S.me = m.seat; S.mode = 'guest'; S.net = R.net;
        if (m.seat < 0) { toast(`${S.G.name} shuru hua — seats full, agle game mein khelna`); setView('home') }
        else setView('play');
      } else if (m.t === 'view') {
        if (S.mode !== 'guest') return;
        if (curView === 'play') showView(m.v); else { S.prev = S.view; S.view = m.v }
      }
      else if (m.t === 'lobby') { if (m.q && S.mode !== 'guest') return; cleanupGame(); R.game = null; setView('home'); if (!CB) toast('Game khatam — room mein wapas') }
      else if (m.t === 'emo') showEmo(m.p, m.k);
      else if (m.t === 'err') { toast(m.m); padFree() }
      else if (m.t === 'full') { toast('Room full hai'); leaveRoom(true); refreshTab() }
    },
    onClose() { if (R.role === 'guest') { if (!CB) toast('Room band ho gaya'); leaveRoom(true); setView('home'); if (CB) cbRetry() } },
    onError(e) { toast(String(e)); if (R.role === 'guest' && !R.ready) { leaveRoom(true); refreshTab(); if (CB) cbRetry() } }
  });
  if (!net) { leaveRoom(true); refreshTab(); return }
  if (R.role === 'guest') R.net = net; else net.close();
}
function leaveRoom(silent) {
  cleanupGame();
  if (R.net) {
    try { if (isHost()) R.members.forEach(m => m.cid && R.net.send(m.cid, { t: 'err', m: 'Host ne room band kar diya' })) } catch (e) { }
    const n = R.net; setTimeout(() => { try { n.close() } catch (e) { } }, 150);
  }
  Object.assign(R, { role: null, T: null, code: null, ips: [], net: null, ready: false, members: [], myIdx: 0, game: null, gone: null, tv: false });
  if (!silent) { toast('Room chhod diya'); refreshTab() }
}

/* ---------- room screen ---------- */
async function renderRoom() {
  const lan = Lan.avail(), dev = location.search.includes('dev');
  if (!inRoom()) {
    $('#vRoom').innerHTML = `<div class="wrap" style="max-width:520px">
      <div style="font:800 26px/1.1 var(--disp);margin:6px 2px 4px">Ek room, saare games</div>
      <p class="mut" style="font-size:13.5px;margin:0 2px 16px">Room banao, doston ko code bhejo. Phir aap jo bhi game chunoge, sabke phone par khulega.</p>
      <button class="btn pri block" id="rmOn" style="padding:15px">Create online room</button>
      ${lan ? `<button class="btn block" id="rmLan" style="margin-top:8px;padding:15px">Create WiFi / hotspot room</button>` : ''}
      ${dev ? '<button class="btn sm" id="rmDev" style="margin-top:8px">Dev room</button>' : ''}
      <div class="sect" style="margin-top:26px">Join a room</div>
      <div class="row" style="flex-wrap:nowrap"><input id="jnCode" maxlength="4" placeholder="CODE" autocomplete="off" style="flex:1;min-width:0;text-transform:uppercase;letter-spacing:.35em;font-size:20px;font-weight:800;text-align:center"><button class="btn pri" id="jnGo" style="padding:12px 22px">Join</button></div>
      ${dev ? '<button class="btn sm" id="jnDev" style="margin-top:8px">Join dev room</button>' : ''}
      ${lan ? `<div class="sect">Nearby (WiFi / hotspot)</div><div class="seatlist" id="jnList"><div class="seatrow mut">Dhoondh raha hoon…</div></div>
        <div class="row" style="margin-top:8px;flex-wrap:nowrap"><input id="jnIp" placeholder="Host IP, e.g. 192.168.43.1" style="flex:1;min-width:0"><button class="btn" id="jnIpGo">Connect</button></div>`
        : `<p class="mut" style="font-size:12px;margin-top:18px">Bina internet (WiFi/hotspot) khelne ke liye Android app chahiye. Settings mein link hai.</p>`}
      </div>`;
    $('#rmOn').onclick = () => createRoom(Online);
    if ($('#rmLan')) $('#rmLan').onclick = () => createRoom(Lan);
    if ($('#rmDev')) $('#rmDev').onclick = () => createRoom(Dev);
    const go = () => { const c = $('#jnCode').value.trim().toUpperCase(); if (c.length === 4) joinRoom(Online, c); else toast('4-letter code daalo') };
    $('#jnGo').onclick = go; $('#jnCode').onkeydown = e => { if (e.key === 'Enter') go() };
    if ($('#jnDev')) $('#jnDev').onclick = () => joinRoom(Dev, ($('#jnCode').value || 'TEST').toUpperCase());
    if (lan) {
      $('#jnIpGo').onclick = () => { const ip = $('#jnIp').value.trim(); if (ip) joinRoom(Lan, ip) };
      try {
        const P = LanPlugin(), found = {};
        Lan.off();
        await Lan.on('lanHost', e => {
          found[e.ip] = e; const l = $('#jnList'); if (!l) return;
          l.innerHTML = Object.values(found).map(h => `<button class="seatrow" data-ip="${esc(h.ip)}"><span style="flex:1"><b>${esc(h.name)}</b> ka room</span><span class="mut" style="font-size:12px">${esc(h.ip)}</span></button>`).join('');
          $$('[data-ip]', l).forEach(b => b.onclick = () => joinRoom(Lan, b.dataset.ip));
        });
        await P.startDiscovery();
      } catch (e) { const l = $('#jnList'); if (l) l.innerHTML = '<div class="seatrow mut">Search nahi chala — IP se connect karo</div>' }
    }
    return;
  }
  const rows = R.members.map((m, i) => `<div class="seatrow"><span class="av">${faceSVG(m.face ?? faceOf(m.name), PC[i % 6])}</span><span style="flex:1">${esc(m.name)}</span>${i === 0 ? `<span class="tag">${R.tv ? 'Game chunega' : 'Host'}</span>` : ''}${(isHost() ? i === 0 : i === R.myIdx) ? '<span class="tag p">You</span>' : ''}</div>`).join('');
  const lanNote = R.T === Lan && isHost() ? `<p class="mut" style="font-size:12.5px;text-align:center;margin:4px 0 0">Dost isi WiFi/hotspot par Room → Nearby mein dekhein${R.ips.length ? `<br>IP: <b style="color:var(--txt)">${R.ips.join(', ')}</b>` : ''}</p>` : '';
  $('#vRoom').innerHTML = `<div class="wrap" style="max-width:520px">
    <div class="card" style="text-align:center"><div class="mut" style="font-size:12px;font-weight:700">${R.T === Lan ? 'WIFI / HOTSPOT ROOM' : 'ROOM CODE'}</div>
      <div class="code">${esc(R.code || '····')}</div>${lanNote}
      ${R.ready && R.T !== Lan ? `<div class="row" style="justify-content:center;margin-top:6px"><button class="btn sm" id="rmShare">Invite friends</button><button class="btn sm" id="rmCopy">Copy code</button></div>` : ''}
      ${!R.ready ? '<p class="mut" style="font-size:12.5px">Connecting…</p>' : ''}</div>
    <div class="sect">Players <small>${R.members.length}/${MAX_ROOM}</small></div><div class="seatlist">${rows || '<div class="seatrow mut">…</div>'}</div>
    <p class="mut" style="font-size:12.5px;margin:12px 2px">${R.game ? `Chal raha hai: <b style="color:var(--txt)">${esc(gameName(R.game))}</b>` : R.tv ? (boss() ? 'Aap game chunoge: Games tab se koi bhi game kholo, board TV par aayega.' : 'Board TV par dikhega, aapki chaal aur patte yahin phone par.') : isHost() ? 'Games tab se koi bhi game chuno — room ke sab log usme aa jayenge. Khaali seats par bots khelenge.' : 'Host game chunega, wo apne aap khul jayega.'}</p>
    ${boss() && !R.game && R.ready ? '<button class="btn pri block" id="rmPick">Choose a game</button>' : ''}
    ${R.game && (isHost() || S.view) ? '<button class="btn pri block" id="rmResume">Back to game</button>' : ''}
    <button class="btn red block" id="rmLeave" style="margin-top:8px">${isHost() ? 'Close room' : 'Leave room'}</button></div>`;
  if ($('#rmPick')) $('#rmPick').onclick = () => setView('home', false);
  if ($('#rmResume')) $('#rmResume').onclick = () => setView('play');
  $('#rmLeave').onclick = async () => { if (await modal({ title: isHost() ? 'Room band karein?' : 'Room chhodna hai?', html: isHost() ? 'Sab log room se nikal jayenge.' : '', buttons: [{ label: 'Cancel' }, { label: isHost() ? 'Close room' : 'Leave', cls: 'red' }] }) === 1) leaveRoom() };
  const msg = `Neon Arcade par mere room mein aao! Code: ${R.code}\n${SITE}?room=${R.code}`;
  if ($('#rmCopy')) $('#rmCopy').onclick = async () => { try { await navigator.clipboard.writeText(R.code); toast('Code copy ho gaya') } catch (e) { toast(R.code) } };
  if ($('#rmShare')) $('#rmShare').onclick = async () => { try { if (navigator.share) await navigator.share({ title: 'Neon Arcade room', text: msg }); else { await navigator.clipboard.writeText(msg); toast('Invite copy ho gaya') } } catch (e) { } };
}

/* ---------- settings ---------- */
function openExt(url) { const P = LanPlugin(); if (P && P.openUrl) P.openUrl({ url }).catch(() => window.open(url, '_blank')); else window.open(url, '_blank') }
let updMsg = '';
function renderSettings() {
  const nat = Lan.avail(), build = window.appBuild ? window.appBuild() : 0;
  const sw = on => `<span class="sw ${on ? 'on' : ''}"></span>`;
  $('#vSettings').innerHTML = `<div class="wrap" style="max-width:520px">
    <div class="row" style="gap:14px;margin:4px 2px 18px;flex-wrap:nowrap"><span style="width:64px;height:64px;flex:0 0 auto">${faceSVG(myFace(), "#ffc83d")}</span>
      <div><div style="font:800 23px/1.1 var(--disp)">${esc(store.get("name", "Neon Arcade"))}</div><div class="mut" style="font-size:12.5px;margin-top:2px">${nat ? 'Neon Arcade · build ' + (build || '?') : 'Neon Arcade · website'}</div></div></div>
    <div class="list">
      <button class="li" data-s="name"><span class="lt">Naam aur chehra<span class="ls">Room mein sabko yahi dikhenge</span></span><span class="lv">${esc(store.get('name', 'Set'))} ›</span></button>
      <button class="li" data-s="snd"><span class="lt">Sound</span>${sw(store.get('snd', true))}</button>
      ${store.get('snd', true) ? `<label class="li"><span class="lt" style="flex:0 0 auto">Aawaaz kitni tez</span><input type="range" id="stVol" class="crs" min=".1" max="1" step=".05" value="${store.get('vol', 1)}" style="flex:1;width:auto;min-width:0"></label>` : ''}
      <button class="li" data-s="fast"><span class="lt">Fast mode<span class="ls">Bots aur animations tez</span></span>${sw(store.get('fast', false))}</button>
    </div>
    <div class="sect">App</div><div class="list">
      ${nat ? `<button class="li" data-s="upd"><span class="lt">Check for updates<span class="ls" id="stUpd">${esc(updMsg || 'Current build ' + (build || '?'))}</span></span><span class="lv">›</span></button>
        <button class="li" data-s="site"><span class="lt">Open website</span><span class="lv">›</span></button>`
      : `<button class="li" data-s="apk"><span class="lt">Get the Android app<span class="ls">Bina internet WiFi/hotspot multiplayer</span></span><span class="lv">›</span></button>`}
      <button class="li" data-s="share"><span class="lt">Share with friends</span><span class="lv">›</span></button>
      <button class="li" data-s="repo"><span class="lt">Source code</span><span class="lv">›</span></button>
    </div>
    <p class="mut" style="font-size:11.5px;text-align:center;margin-top:20px">Chips virtual hain · no real money</p></div>`;
  if ($('#stVol')) $('#stVol').onchange = e => { store.set('vol', +e.target.value); sfx('dice') };
  $$('[data-s]', $('#vSettings')).forEach(b => b.onclick = async () => {
    const k = b.dataset.s;
    if (k === 'name') { await askName(true); renderSettings() }
    else if (k === 'snd') { store.set('snd', !store.get('snd', true)); renderSettings(); sfx('right') }
    else if (k === 'fast') { store.set('fast', !store.get('fast', false)); renderSettings() }
    else if (k === 'upd') { $('#stUpd').textContent = 'Checking…'; updMsg = window.checkAppUpdate ? await window.checkAppUpdate(true) : ''; renderSettings() }
    else if (k === 'site') openExt(SITE); else if (k === 'apk') openExt(APK); else if (k === 'repo') openExt(REPO);
    else if (k === 'share') { const t = `Neon Arcade — Nagar Seth, Chess, Ludo, Carrom, Teen Patti aur bahut kuch, doston ke saath!\n${SITE}\nAndroid: ${APK}`; try { if (navigator.share) await navigator.share({ title: 'Neon Arcade', text: t }); else { await navigator.clipboard.writeText(t); toast('Link copy ho gaya') } } catch (e) { } }
  });
}

/* ---------- cleanup / back ---------- */
function cleanupGame() {
  clearTimeout(S.timer);
  if (S.G?.unmount) S.G.unmount();
  Object.assign(S, { mode: null, st: null, cids: {}, view: null, prev: null, timer: null, net: null });
  $('#vPlay').innerHTML = '';
}
let backBusy = false;
async function goBack() {
  if (TV) { history.pushState({ v: 'tv' }, ''); tvBack(); return }
  if (backBusy) return;
  if (CB && !(curView === 'play' && R.game)) { history.pushState({ v: curView }, ''); cbExit(); return }
  if (TABS.includes(curView)) {
    if (curView !== 'home') setView('home', false);
    history.pushState({ v: 'home' }, '');
    return;
  }
  if (curView === 'play' && inRoom() && R.game) {
    history.pushState({ v: curView }, '');
    if (boss()) {
      backBusy = true;
      const r = await modal({ title: 'Game band karein?', html: CB ? 'Sabke liye game band ho jayega.' : 'Sab log room mein wapas aa jayenge. Room code wahi rahega.', buttons: [{ label: 'Cancel' }, { label: 'End game', cls: 'red' }] });
      backBusy = false;
      if (r === 1) { if (isHost()) endRoomGame(); else R.net?.send({ t: 'end' }); setView('home', false) }
    } else setView('home', false);
    return;
  }
  const G = S.G, wasLocal = curView === 'play' && (S.mode === 'local' || S.mode === 'pass');
  if (wasLocal && S.st && !S.view?.over) {
    history.pushState({ v: curView }, '');
    backBusy = true;
    const r = await modal({ title: 'Game chhodna hai?', buttons: [{ label: 'Stay' }, { label: 'Leave', cls: 'red' }] });
    backBusy = false;
    if (r !== 1) return;
  }
  cleanupGame();
  if (wasLocal && G) { openSetup(G); return }
  setView('home', false);
}
/* rematch: host restarts with the same seats */
const _hostAct = hostAct;
hostAct = function (seat, a) {
  if (a && a.type === 'rematch') { if (seat !== 0 && !R.tv) return 'Sirf host naya game shuru kar sakta hai'; if (R.tv && !S.view?.over) return 'Game abhi chal raha hai'; startGame(S.mode === 'pass'); return true }
  return _hostAct(seat, a);
};
function showRules() { modal({ title: S.G?.name || 'Rules', html: S.G?.rules || '', buttons: [{ label: 'Close', pri: true }] }) }

/* ---------- boot ---------- */
addEventListener('DOMContentLoaded', () => {
  $('#tbBack').onclick = () => history.back();
  $('#tbRules').onclick = async () => { if (TABS.includes(curView)) { await askName(true); $('#tbRules').innerHTML = faceSVG(myFace(), '#ffc83d'); if (curView === 'settings') renderSettings(); if (inRoom()) toast('Naya naam agle room mein dikhega') } else showRules() };
  $$('#nav button').forEach(b => b.onclick = () => setView(b.dataset.tab, false));
  $('#vPlay').addEventListener('click', e => {
    const t = e.target.closest('[data-a]'); if (!t) return;
    const a = JSON.parse(t.dataset.a);
    if (a.local) { S.G.local?.(a, S.view); return }
    act(a);
  });
  addEventListener('popstate', () => goBack());
  history.replaceState({ v: 'root' }, '');
  history.pushState({ v: 'home' }, '');
  setView('home', false);
  addEventListener('resize', () => { if (curView === 'play' && S.view && !S.G?.solo) showView(S.view) });
  if (TV) { tvBoot(); return }
  const q = new URLSearchParams(location.search);
  if (q.get('game') && GAMES[q.get('game')]) openSetup(GAMES[q.get('game')]);
  if (q.get('join')) setView('room', false);
  const rc = (q.get('room') || '').toUpperCase();
  if (/^[A-Z]{4}$/.test(rc)) { history.replaceState(history.state, '', location.pathname + (q.has('dev') ? '?dev=1' : '')); setView(CB ? 'home' : 'room', false); joinRoom(q.has('dev') ? Dev : Online, rc) }
  if (Lan.avail() && window.checkAppUpdate) setTimeout(async () => { const m = await window.checkAppUpdate(false); if (/available/i.test(m || '')) { updMsg = m; { const nb = $('#navBadge'); nb.style.display = ''; nb.style.background = '#f5b301' } } }, 3000);
});
