/* Neon Arcade — app shell: games, one persistent room for every game, settings */
'use strict';
const BOTN = ['Aarav', 'Priya', 'Kabir', 'Meera', 'Vikram', 'Anaya', 'Rohan', 'Isha'];
const SITE = 'https://rajiv1417.github.io/Neon-Arcade/';
const APK = 'https://github.com/Rajiv1417/Neon-Arcade/releases/latest/download/NeonArcade.apk';
const REPO = 'https://github.com/Rajiv1417/Neon-Arcade';
const MAX_ROOM = 8;
const ARCADE = [
  { id: 'airhockey', name: 'Air Hockey', icon: '🏒', mt: '2 players · arcade' },
  { id: 'carrom', name: 'Carrom', icon: '🎯', mt: '2 players · board' },
  { id: 'connect4', name: 'Connect 4', icon: '🔴', mt: '2 players · vs AI' },
  { id: 'battleship', name: 'Battleship', icon: '🚢', mt: '2 players · vs AI' },
  { id: 'bingo', name: 'Bingo', icon: '🔢', mt: '2 players · 1–25' },
  { id: 'dots', name: 'Dots & Boxes', icon: '🟦', mt: '2 players · paper' },
  { id: 'ttt', name: 'Tic-Tac-Toe', icon: '❌', mt: '2 players · paper' },
  { id: 'sos', name: 'SOS', icon: '🆘', mt: '2 players · paper' },
  { id: 'npat', name: 'Name Place Animal', icon: '📝', mt: '2 players · timer' },
  { id: 'hangman', name: 'Hangman', icon: '🪢', mt: '2 players · words' }
];
const SECTIONS = [
  ['cards', 'Indian card games', ['teenpatti', 'rummy', 'callbreak', 'twentynine', 'courtpiece', 'mendikot', 'bhabhi', 'seep', 'judgement', 'andarbahar']],
  ['solo', 'Solitaire', ['klondike', 'freecell', 'spider']],
  ['arcade', 'Arcade & classics', ARCADE.map(a => a.id)]
];
const TABS = ['home', 'room', 'settings'];
let curView = 'home', homeFilter = 'all';

/* ===== the room: one code for every game ===== */
const R = { role: null, T: null, code: null, ips: [], net: null, ready: false, members: [], myIdx: 0, game: null, arcOpp: null, arcRole: null, arcId: null };
const inRoom = () => !!R.role;
const isHost = () => R.role === 'host';

/* ---------- navigation ---------- */
function setView(v, push = true) {
  $$('.view').forEach(e => e.classList.toggle('on', e.id === 'v' + v[0].toUpperCase() + v.slice(1)));
  curView = v;
  if (push) history.pushState({ v }, '');
  const tab = TABS.includes(v);
  $('#nav').classList.toggle('hide', !tab);
  $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === v));
  $('#tbBack').innerHTML = tab ? ICO.menu : ICO.back;
  const rules = (v === 'play' || v === 'setup') && S.G?.rules;
  $('#tbRules').innerHTML = tab ? ICO.user : rules ? ICO.help : '';
  $('#tbRules').style.visibility = tab || rules ? 'visible' : 'hidden';
  const T = { home: 'Neon Arcade', room: 'Room', settings: 'Settings' };
  $('#tbTitle').textContent = T[v] || (v === 'arcade' ? (ARCADE.find(a => a.id === R.arcId)?.name || 'Arcade') : S.G?.name || 'Neon Arcade');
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
/* original glossy icon art for each game: [background, rim, art, title style] */
const Cd = (s, r) => ({ id: s + r, s, r });
const fanArt = (cs, step = 14, rot = 10) => `<div class="fan">${cs.map((c, i) => `<div style="margin-left:${i ? -step : 0}px;transform:rotate(${(i - (cs.length - 1) / 2) * rot}deg) translateY(${Math.abs(i - (cs.length - 1) / 2) * 3}px)">${cardHTML(c, { noid: true })}</div>`).join('')}</div>`;
const rg = (a, b) => `radial-gradient(circle at 50% 28%,${a},${b})`;
const ICONS = {
  teenpatti: [rg('#d3263f', '#6d0a1d'), '#ffcf4d', () => fanArt([Cd('S', 14), Cd('H', 13), Cd('D', 12)]), 'gold'],
  rummy: [rg('#2f7fe8', '#0b3a8a'), '#ffd75e', () => fanArt([Cd('H', 14), Cd('S', 13), { id: 'jk', joker: true, s: 'X', r: 0 }]), 'gold'],
  callbreak: [rg('#3a3a3a', '#0a0a0a'), '#e23b3b', () => '<div class="big" style="color:#fff;filter:drop-shadow(0 0 8px #e23b3b)">♠</div>', 'gold'],
  twentynine: [rg('#c13bd8', '#5a0f86'), '#ffd75e', () => '<div class="num">29</div>', ''],
  courtpiece: [rg('#7b45e0', '#33137d'), '#ffd75e', () => '<div class="big">👑</div>', 'gold'],
  mendikot: [rg('#2a9d5c', '#0b4d2a'), '#c9f27a', () => fanArt([Cd('S', 10), Cd('H', 10), Cd('C', 10), Cd('D', 10)], 20, 8), ''],
  bhabhi: [rg('#ff8a2b', '#b23d00'), '#ffe1b8', () => '<div class="big">😵</div>', ''],
  seep: [rg('#14b8a6', '#065c55'), '#b6fff4', () => '<div class="big">🧹</div>', ''],
  judgement: [rg('#4f5bd5', '#1c2378'), '#ffd75e', () => '<div class="big">⚖️</div>', 'gold'],
  andarbahar: [rg('#d9a441', '#7a4a0c'), '#ffe6a8', () => fanArt([Cd('C', 7), Cd('H', 7)], 4, 14), ''],
  klondike: [rg('#1f8a4c', '#0a3d22'), '#c9f2d8', () => fanArt([Cd('S', 14), Cd('H', 2), Cd('C', 3)], 20, 0), ''],
  freecell: [rg('#0ea5e9', '#075985'), '#c7ecff', () => fanArt([Cd('D', 13), Cd('S', 12)], 8, 12), ''],
  spider: [rg('#4b2a7a', '#170a2e'), '#b99cff', () => '<div class="big">🕷️</div>', ''],
  airhockey: [rg('#06b6d4', '#0e3a6e'), '#b5f3ff', () => '<div class="big">🏒</div>', ''],
  carrom: [rg('#e8c07a', '#8a5a1e'), '#fff1cf', () => '<div class="big">🎯</div>', ''],
  connect4: [rg('#2563eb', '#172f8a'), '#ffd75e', () => '<div class="big">🔴</div>', 'gold'],
  battleship: [rg('#1e3a8a', '#0b1640'), '#9cc2ff', () => '<div class="big">🚢</div>', ''],
  bingo: [rg('#ec4899', '#8a1150'), '#ffd1e8', () => '<div class="txt">B·I·N·G·O</div>', ''],
  dots: [rg('#38bdf8', '#1e5aa8'), '#d6f1ff', () => '<div class="big">🟦</div>', ''],
  ttt: [rg('#f43f5e', '#7f1230'), '#ffd1da', () => '<div class="txt" style="font-size:clamp(26px,9vw,40px)">✕ ◯</div>', ''],
  sos: [rg('#8b5cf6', '#3b1a8a'), '#e2d6ff', () => '<div class="txt" style="font-size:clamp(26px,9vw,40px)">SOS</div>', 'gold'],
  npat: [rg('#f59e0b', '#9a4a00'), '#ffe7b3', () => '<div class="big">📝</div>', ''],
  hangman: [rg('#10b981', '#065f46'), '#c8ffe9', () => '<div class="big">🪢</div>', '']
};
function iconHTML(id, name) {
  const [bg, rim, art, st] = ICONS[id] || [rg('#555', '#222'), '#fff', () => '', ''];
  const sz = name.length > 11 ? 'xs' : name.length > 8 ? 's' : '';
  return `<button class="ico" data-g="${id}" style="background:${bg};--rim:${rim}88" aria-label="${esc(name)}">${art()}<div class="nm ${st} ${sz}">${esc(name.toUpperCase())}</div></button>`;
}
function refreshTab() { if (curView === 'home') renderHome(); else if (curView === 'room') renderRoom(); pill() }

/* ---------- home ---------- */
function gameMeta(id) {
  const G = GAMES[id]; if (!G) return { name: id, icon: '', mt: '' };
  const P = G.players;
  return { name: G.name, icon: G.icon, mt: G.solo ? '1 player' : (P.min === P.max ? P.min : P.min + '–' + P.max) + ' players' };
}
function gameName(g) { return g ? (g.kind === 'arcade' ? ARCADE.find(a => a.id === g.id)?.name : GAMES[g.id]?.name) || '' : '' }
function renderHome() {
  let top;
  if (inRoom()) {
    const names = R.members.map(m => m.name);
    const status = !R.ready ? 'Connecting…' : R.game ? `Chal raha hai: <b style="color:#fff">${esc(gameName(R.game))}</b>` : isHost() ? 'Koi bhi game chuno — sabke phone par khulega' : 'Host game chun raha hai…';
    top = `<button class="roomcard" id="hmRoom" style="width:100%;text-align:left"><div style="flex:1;min-width:0"><div class="sub">ROOM CODE</div><div class="big">${esc(R.code || '····')}</div><div class="sub">${status}</div></div>
      <div class="avs">${names.slice(0, 4).map(n => `<span class="av" style="width:34px;height:34px;font-size:12px">${initials(n)}</span>`).join('')}${names.length > 4 ? `<span class="av" style="width:34px;height:34px;font-size:11px">+${names.length - 4}</span>` : ''}</div></button>
      ${R.game && !isHost() && (R.game.kind === 'arcade' || S.view) ? `<button class="btn pri block" id="hmBack" style="margin-top:10px">Game par wapas jao</button>` : ''}`;
  } else top = `<div class="row" style="justify-content:center;gap:12px;flex-wrap:nowrap"><button class="pill2" id="hmCreate">CREATE ROOM</button><button class="pill2" id="hmJoin">JOIN ROOM</button></div>`;
  const nameOf = id => ({ twentynine: '29 Cards', npat: 'N·P·A·T', andarbahar: 'Andar Bahar' }[id]) || (ARCADE.find(x => x.id === id) || GAMES[id] || { name: id }).name;
  const titles = { cards: 'Card Games', solo: 'Solitaire', arcade: 'Arcade Games' };
  $('#vHome').innerHTML = `<div class="wrap">${top}
    ${SECTIONS.map(([k, t, ids]) => `<div class="sect">${titles[k]}</div><div class="g3">${ids.map(id => iconHTML(id, nameOf(id))).join('')}</div>`).join('')}
    <p class="mut" style="font-size:11.5px;text-align:center;margin-top:24px">Chips sirf virtual hain — koi real paisa nahi.</p></div>`;
  if ($('#hmRoom')) $('#hmRoom').onclick = () => setView('room', false);
  if ($('#hmCreate')) $('#hmCreate').onclick = () => setView('room', false);
  if ($('#hmJoin')) $('#hmJoin').onclick = () => { setView('room', false); setTimeout(() => $('#jnCode')?.focus(), 50) };
  if ($('#hmBack')) $('#hmBack').onclick = () => setView(R.game.kind === 'arcade' ? 'arcade' : 'play');
  $$('[data-g]', $('#vHome')).forEach(b => b.onclick = () => pickGame(b.dataset.g));
}
function pickGame(id) {
  if (inRoom() && !isHost()) { toast('Room mein game host chunta hai'); return }
  if (isHost() && R.game) { toast('Pehle chal raha game band karo (Back)'); return }
  if (ARCADE.some(a => a.id === id)) { startArcade(id); return }
  openSetup(GAMES[id]);
}

/* ---------- setup ---------- */
function openSetup(G) {
  cleanupGame(); S.G = G;
  if (G.solo) { S.mode = 'solo'; setView('play'); G.mount($('#vPlay')); return }
  const saved = store.get('opt_' + G.id, {});
  const P = G.players, nCh = []; for (let i = P.min; i <= P.max; i++) if (!P.only || P.only.includes(i)) nCh.push(i);
  const cfg = { n: saved.n || P.def, opts: {} };
  if (isHost()) { const want = Math.max(R.members.length, P.def); cfg.n = nCh.filter(x => x >= Math.min(want, P.max))[0] || nCh[nCh.length - 1] }
  if (!nCh.includes(cfg.n)) cfg.n = P.def;
  (G.opts || []).forEach(o => cfg.opts[o.k] = saved.opts?.[o.k] ?? o.def);
  S.cfg = cfg;
  const draw = () => {
    const humans = isHost() ? Math.min(R.members.length, cfg.n) : 1, bots = cfg.n - humans, extra = isHost() ? R.members.length - humans : 0;
    $('#vSetup').innerHTML = `<div class="wrap" style="max-width:520px">
      <div class="row" style="gap:14px;flex-wrap:nowrap;margin-top:4px"><span style="width:58px;height:58px;flex:0 0 auto;border-radius:16px;background:var(--s2);display:flex;align-items:center;justify-content:center;font-size:30px">${G.icon}</span><div><div style="font-size:20px;font-weight:800">${esc(G.name)}</div><div class="mut" style="font-size:13px;margin-top:3px">${esc(G.tag)}</div></div></div>
      ${nCh.length > 1 ? `<div class="opt"><div class="lab">PLAYERS</div><div class="seg">${nCh.map(i => `<button class="${cfg.n === i ? 'on' : ''}" data-n="${i}">${i}</button>`).join('')}</div></div>` : ''}
      ${(G.opts || []).map(o => `<div class="opt"><div class="lab">${o.label.toUpperCase()}</div><div class="seg">${o.ch.map(([v, l]) => `<button class="${cfg.opts[o.k] === v ? 'on' : ''}" data-ok="${o.k}" data-ov='${JSON.stringify(v)}'>${l}</button>`).join('')}</div></div>`).join('')}
      <div class="card" style="margin-top:18px;padding:12px 14px;font-size:13px;color:var(--mut)">${isHost() ? `👥 Room se <b style="color:var(--txt)">${humans} player${humans > 1 ? 's' : ''}</b>${bots ? ` + ${bots} bot${bots > 1 ? 's' : ''}` : ''}${extra > 0 ? ` · ${extra} wait karenge (seats full)` : ''}` : `🤖 Aap + ${bots} computer bot${bots > 1 ? 's' : ''}`}</div>
      <button class="btn pri block" id="suGo" style="margin-top:14px;padding:15px">${isHost() ? 'Start for room' : 'Play vs computer'}</button>
      ${!inRoom() ? `<button class="btn ghost block" id="suRoom" style="margin-top:8px">👥 Doston ke saath khelne ke liye room banao</button>` : ''}
      </div>`;
    $$('[data-n]', $('#vSetup')).forEach(b => b.onclick = () => { cfg.n = +b.dataset.n; draw() });
    $$('[data-ok]', $('#vSetup')).forEach(b => b.onclick = () => { cfg.opts[b.dataset.ok] = JSON.parse(b.dataset.ov); draw() });
    $('#suGo').onclick = () => { store.set('opt_' + G.id, cfg); startGame() };
    if ($('#suRoom')) $('#suRoom').onclick = () => setView('room');
  };
  draw(); setView('setup');
}

/* ---------- card game start (local, or for the whole room) ---------- */
async function startGame() {
  const G = S.G, n = S.cfg.n;
  const myName = await askName();
  const names = [], humans = [], pool = shuffle(BOTN.slice());
  const cids = {};
  const members = isHost() ? R.members : [{ name: myName, cid: null }];
  let b = 0;
  for (let i = 0; i < n; i++) {
    const m = members[i];
    if (m) { names.push(m.name); humans.push(true); if (m.cid) cids[m.cid] = i }
    else { names.push(pool[b++ % pool.length]); humans.push(false) }
  }
  clearTimeout(S.timer);
  const st = G.setup({ n, names, humans, opts: S.cfg.opts });
  st.n = n; st.names = names; st.humans = humans;
  Object.assign(S, { st, me: 0, cids, view: null, prev: null, mode: isHost() ? 'host' : 'local', net: isHost() ? R.net : null });
  if (isHost()) {
    R.game = { kind: 'card', id: G.id };
    R.members.forEach((m, i) => { if (m.cid) R.net.send(m.cid, { t: 'start', game: G.id, seat: i < n ? i : -1 }) });
    roomBroadcast();
  }
  setView('play');
  hostStep();
}

/* ---------- arcade games (iframe; host vs first guest over the same room) ---------- */
function startArcade(id, role) {
  cleanupGame();
  R.arcId = id;
  if (isHost()) {
    R.arcOpp = R.members[1]?.cid || null;
    R.game = { kind: 'arcade', id };
    R.members.forEach(m => { if (m.cid) R.net.send(m.cid, { t: 'arcade', id, role: m.cid === R.arcOpp ? 'guest' : null }) });
    roomBroadcast();
  } else R.arcRole = role || null;
  $('#vArcade').innerHTML = `<iframe class="arcframe" id="arcF" src="arcade.html?embed=1&game=${encodeURIComponent(id)}" allow="autoplay"></iframe>`;
  S.mode = 'arcade';
  setView('arcade');
  if (inRoom() && !isHost() && !R.arcRole) toast('Ye 2-player game hai — abhi aap computer ke saath khel sakte ho');
}
function arcFrame() { return $('#arcF')?.contentWindow }
function arcRoomState() {
  const f = arcFrame(); if (!f) return;
  const connected = isHost() ? !!R.arcOpp : R.arcRole === 'guest';
  f.postMessage({ na: 'room', connected, role: isHost() ? 'host' : 'guest', code: R.code }, '*');
}
addEventListener('message', e => {
  const f = arcFrame(); if (!f || e.source !== f) return;
  const d = e.data || {};
  if (d.na === 'ready') arcRoomState();
  else if (d.na === 'send') {
    if (isHost() && R.arcOpp) R.net.send(R.arcOpp, { t: 'ax', o: d.o });
    else if (R.role === 'guest' && R.arcRole === 'guest') R.net.send({ t: 'ax', o: d.o });
  } else if (d.na === 'title') { const a = ARCADE.find(x => x.id === d.id); if (a) { R.arcId = a.id; if (curView === 'arcade') $('#tbTitle').textContent = a.name } }
  else if (d.na === 'exit') history.back();
});

/* ---------- room: host ---------- */
function newCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; let c = ''; for (let i = 0; i < 4; i++) c += A[rnd(A.length)]; return c }
function roomBroadcast() {
  R.members.forEach((m, i) => { if (m.cid) R.net.send(m.cid, { t: 'room', code: R.code, members: R.members.map(x => ({ name: x.name })), youIdx: i, game: R.game }) });
  refreshTab();
}
async function createRoom(T) {
  const name = await askName();
  leaveRoom(true);
  Object.assign(R, { role: 'host', T, code: newCode(), ready: false, members: [{ name, cid: null }], game: null });
  refreshTab();
  const net = await T.host(R.code, {
    onReady(i) { R.ready = true; R.ips = i.ips || []; refreshTab(); sfx('turn') },
    onError(e) { if (e === 'retry') { createRoom(T); return } toast(String(e)); if (!R.ready) { leaveRoom(true); refreshTab() } },
    onJoin() { },
    onMsg(cid, m) {
      if (m.t === 'hello') {
        if (R.members.some(x => x.cid === cid)) return;
        if (R.members.length >= MAX_ROOM) { R.net.send(cid, { t: 'full' }); return }
        const nm = String(m.name || 'Guest').slice(0, 12);
        R.members.push({ name: nm, cid }); roomBroadcast(); toast(nm + ' room mein aaya'); sfx('turn');
        if (R.game?.kind === 'card') R.net.send(cid, { t: 'start', game: R.game.id, seat: -1 });
        if (R.game?.kind === 'arcade') R.net.send(cid, { t: 'arcade', id: R.game.id, role: null });
      } else if (m.t === 'act' && S.st && S.cids[cid] != null) {
        const r = hostAct(S.cids[cid], m.a); if (r !== true && r) R.net.send(cid, { t: 'err', m: r });
      } else if (m.t === 'ax' && cid === R.arcOpp) arcFrame()?.postMessage({ na: 'recv', o: m.o }, '*');
    },
    onLeave(cid) {
      const i = R.members.findIndex(x => x.cid === cid); if (i < 0) return;
      const nm = R.members[i].name; R.members.splice(i, 1);
      if (S.st && S.cids[cid] != null) { S.st.humans[S.cids[cid]] = false; delete S.cids[cid]; hostStep() }
      if (cid === R.arcOpp) { R.arcOpp = null; arcRoomState() }
      toast(nm + ' chala gaya'); roomBroadcast();
    }
  });
  if (!net) { leaveRoom(true); refreshTab(); return }
  if (R.role === 'host') R.net = net; else net.close();
}
/* host ends the current game: everyone back to the room, same code */
function endRoomGame() {
  cleanupGame(); R.game = null; R.arcOpp = null;
  R.members.forEach(m => { if (m.cid) R.net.send(m.cid, { t: 'lobby' }) });
  roomBroadcast();
}

/* ---------- room: guest ---------- */
async function joinRoom(T, target) {
  const name = await askName();
  leaveRoom(true);
  Object.assign(R, { role: 'guest', T, code: T === Lan ? null : target.toUpperCase(), ready: false, members: [], game: null });
  refreshTab(); toast('Connecting…');
  try { LanPlugin()?.stopDiscovery() } catch (e) { }
  const net = await T.join(target, {
    onOpen() { R.net?.send({ t: 'hello', name }) },
    onMsg(m) {
      if (m.t === 'room') {
        const first = !R.ready; R.ready = true;
        R.members = m.members; R.myIdx = m.youIdx; R.code = m.code; R.game = m.game;
        if (first) { toast('Room ' + m.code + ' join ho gaya'); sfx('turn'); if (!R.game && curView !== 'home') setView('home') }
        refreshTab();
      } else if (m.t === 'start') {
        cleanupGame(); S.G = GAMES[m.game]; S.me = m.seat; S.mode = 'guest'; S.net = R.net;
        if (m.seat < 0) { toast(`${S.G.name} shuru hua — seats full, agle game mein khelna`); setView('home') }
        else setView('play');
      } else if (m.t === 'view') {
        if (S.mode !== 'guest') return;
        if (curView === 'play') showView(m.v); else { S.prev = S.view; S.view = m.v }
      }
      else if (m.t === 'arcade') startArcade(m.id, m.role);
      else if (m.t === 'ax') arcFrame()?.postMessage({ na: 'recv', o: m.o }, '*');
      else if (m.t === 'lobby') { cleanupGame(); R.game = null; setView('home'); toast('Game khatam — room mein wapas') }
      else if (m.t === 'err') toast(m.m);
      else if (m.t === 'full') { toast('Room full hai'); leaveRoom(true); refreshTab() }
    },
    onClose() { if (R.role === 'guest') { toast('Room band ho gaya'); leaveRoom(true); setView('home') } },
    onError(e) { toast(String(e)); if (R.role === 'guest' && !R.ready) { leaveRoom(true); refreshTab() } }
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
  Object.assign(R, { role: null, T: null, code: null, ips: [], net: null, ready: false, members: [], myIdx: 0, game: null, arcOpp: null, arcRole: null });
  if (!silent) { toast('Room chhod diya'); refreshTab() }
}

/* ---------- room screen ---------- */
async function renderRoom() {
  const lan = Lan.avail(), dev = location.search.includes('dev');
  if (!inRoom()) {
    $('#vRoom').innerHTML = `<div class="wrap" style="max-width:520px">
      <div style="font-size:22px;font-weight:800;margin:6px 2px 4px">Ek room, saare games</div>
      <p class="mut" style="font-size:13.5px;margin:0 2px 16px">Room banao, doston ko code bhejo. Phir aap jo bhi game chunoge, sabke phone par khulega.</p>
      <button class="btn pri block" id="rmOn" style="padding:15px">Create online room</button>
      ${lan ? `<button class="btn block" id="rmLan" style="margin-top:8px;padding:15px">Create WiFi / hotspot room</button>` : ''}
      ${dev ? '<button class="btn sm" id="rmDev" style="margin-top:8px">Dev room</button>' : ''}
      <div class="sect" style="margin-top:26px">Join a room</div>
      <div class="row" style="flex-wrap:nowrap"><input id="jnCode" maxlength="4" placeholder="CODE" autocomplete="off" style="flex:1;min-width:0;text-transform:uppercase;letter-spacing:.35em;font-size:20px;font-weight:800;text-align:center"><button class="btn pri" id="jnGo" style="padding:12px 22px">Join</button></div>
      ${dev ? '<button class="btn sm" id="jnDev" style="margin-top:8px">Join dev room</button>' : ''}
      ${lan ? `<div class="sect">Nearby (WiFi / hotspot)</div><div class="seatlist" id="jnList"><div class="seatrow mut">Dhoondh raha hoon…</div></div>
        <div class="row" style="margin-top:8px;flex-wrap:nowrap"><input id="jnIp" placeholder="Host IP, e.g. 192.168.43.1" style="flex:1;min-width:0"><button class="btn" id="jnIpGo">Connect</button></div>`
        : `<p class="mut" style="font-size:12px;margin-top:18px">Bina internet (WiFi/hotspot) khelne ke liye Android app chahiye — Settings mein link hai.</p>`}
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
          l.innerHTML = Object.values(found).map(h => `<button class="seatrow" data-ip="${esc(h.ip)}">📶 <span style="flex:1"><b>${esc(h.name)}</b> ka room</span><span class="mut" style="font-size:12px">${esc(h.ip)}</span></button>`).join('');
          $$('[data-ip]', l).forEach(b => b.onclick = () => joinRoom(Lan, b.dataset.ip));
        });
        await P.startDiscovery();
      } catch (e) { const l = $('#jnList'); if (l) l.innerHTML = '<div class="seatrow mut">Search nahi chala — IP se connect karo</div>' }
    }
    return;
  }
  const rows = R.members.map((m, i) => `<div class="seatrow"><span class="av" style="width:34px;height:34px;font-size:12px">${initials(m.name)}</span><span style="flex:1">${esc(m.name)}</span>${i === 0 ? '<span class="tag">Host</span>' : ''}${(isHost() ? i === 0 : i === R.myIdx) ? '<span class="tag p">You</span>' : ''}</div>`).join('');
  const lanNote = R.T === Lan && isHost() ? `<p class="mut" style="font-size:12.5px;text-align:center;margin:4px 0 0">Dost isi WiFi/hotspot par Room → Nearby mein dekhein${R.ips.length ? `<br>IP: <b style="color:var(--txt)">${R.ips.join(', ')}</b>` : ''}</p>` : '';
  $('#vRoom').innerHTML = `<div class="wrap" style="max-width:520px">
    <div class="card" style="text-align:center"><div class="mut" style="font-size:12px;font-weight:700">${R.T === Lan ? 'WIFI / HOTSPOT ROOM' : 'ROOM CODE'}</div>
      <div class="code">${esc(R.code || '····')}</div>${lanNote}
      ${R.ready && R.T !== Lan ? `<div class="row" style="justify-content:center;margin-top:6px"><button class="btn sm" id="rmShare">Invite friends</button><button class="btn sm" id="rmCopy">Copy code</button></div>` : ''}
      ${!R.ready ? '<p class="mut" style="font-size:12.5px">Connecting…</p>' : ''}</div>
    <div class="sect">Players <small>${R.members.length}/${MAX_ROOM}</small></div><div class="seatlist">${rows || '<div class="seatrow mut">…</div>'}</div>
    <p class="mut" style="font-size:12.5px;margin:12px 2px">${R.game ? `Chal raha hai: <b style="color:var(--txt)">${esc(gameName(R.game))}</b>` : isHost() ? 'Games tab se koi bhi game chuno — room ke sab log usme aa jayenge. Khaali seats par bots khelenge.' : 'Host game chunega, wo apne aap khul jayega.'}</p>
    ${isHost() && !R.game && R.ready ? '<button class="btn pri block" id="rmPick">Choose a game</button>' : ''}
    ${R.game && (isHost() || S.view || R.game.kind === 'arcade') ? '<button class="btn pri block" id="rmResume">Back to game</button>' : ''}
    <button class="btn red block" id="rmLeave" style="margin-top:8px">${isHost() ? 'Close room' : 'Leave room'}</button></div>`;
  if ($('#rmPick')) $('#rmPick').onclick = () => setView('home', false);
  if ($('#rmResume')) $('#rmResume').onclick = () => setView(R.game.kind === 'arcade' ? 'arcade' : 'play');
  $('#rmLeave').onclick = async () => { if (await modal({ title: isHost() ? 'Room band karein?' : 'Room chhodna hai?', html: isHost() ? 'Sab log room se nikal jayenge.' : '', buttons: [{ label: 'Cancel' }, { label: isHost() ? 'Close room' : 'Leave', cls: 'red' }] }) === 1) leaveRoom() };
  const msg = `Neon Arcade par mere room mein aao! Code: ${R.code}\n${SITE}`;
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
    <div class="row" style="gap:14px;margin:4px 2px 18px;flex-wrap:nowrap"><span style="width:56px;height:56px;border-radius:16px;background:linear-gradient(135deg,#1a218a,#0b0f4a);display:flex;align-items:center;justify-content:center;font-weight:900;font-size:26px;color:#ffd24d;box-shadow:0 6px 14px #0b0f4a40">N</span>
      <div><div style="font-size:19px;font-weight:800">Neon Arcade</div><div class="mut" style="font-size:12.5px;margin-top:2px">${nat ? 'Android app · build ' + (build || '?') : 'Web version'}</div></div></div>
    <div class="list">
      <button class="li" data-s="name"><span class="lt">Your name<span class="ls">Room mein sabko yahi dikhega</span></span><span class="lv">${esc(store.get('name', 'Set'))} ›</span></button>
      <button class="li" data-s="snd"><span class="lt">Sound</span>${sw(store.get('snd', true))}</button>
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
  $$('[data-s]', $('#vSettings')).forEach(b => b.onclick = async () => {
    const k = b.dataset.s;
    if (k === 'name') { await askName(true); renderSettings() }
    else if (k === 'snd') { store.set('snd', !store.get('snd', true)); renderSettings() }
    else if (k === 'fast') { store.set('fast', !store.get('fast', false)); renderSettings() }
    else if (k === 'upd') { $('#stUpd').textContent = 'Checking…'; updMsg = window.checkAppUpdate ? await window.checkAppUpdate(true) : ''; renderSettings() }
    else if (k === 'site') openExt(SITE); else if (k === 'apk') openExt(APK); else if (k === 'repo') openExt(REPO);
    else if (k === 'share') { const t = `Neon Arcade — Teen Patti, Rummy, Court Piece, 29, Carrom aur bahut kuch, doston ke saath!\n${SITE}\nAndroid: ${APK}`; try { if (navigator.share) await navigator.share({ title: 'Neon Arcade', text: t }); else { await navigator.clipboard.writeText(t); toast('Link copy ho gaya') } } catch (e) { } }
  });
}

/* ---------- cleanup / back ---------- */
function cleanupGame() {
  clearTimeout(S.timer);
  if (S.G?.solo && S.G.unmount) S.G.unmount();
  Object.assign(S, { mode: null, st: null, cids: {}, view: null, prev: null, timer: null, net: null });
  $('#vPlay').innerHTML = ''; $('#vArcade').innerHTML = '';
}
let backBusy = false;
async function goBack() {
  if (backBusy) return;
  if (TABS.includes(curView)) {
    if (curView !== 'home') setView('home', false);
    history.pushState({ v: 'home' }, '');
    return;
  }
  if ((curView === 'play' || curView === 'arcade') && inRoom() && R.game) {
    history.pushState({ v: curView }, '');
    if (isHost()) {
      backBusy = true;
      const r = await modal({ title: 'Game band karein?', html: 'Sab log room mein wapas aa jayenge. Room code wahi rahega.', buttons: [{ label: 'Cancel' }, { label: 'End game', cls: 'red' }] });
      backBusy = false;
      if (r === 1) { endRoomGame(); setView('home', false) }
    } else setView('home', false);
    return;
  }
  const G = S.G, wasLocal = curView === 'play' && S.mode === 'local';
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
  if (a && a.type === 'rematch') { if (seat !== 0) return 'Sirf host naya game shuru kar sakta hai'; startGame(); return true }
  return _hostAct(seat, a);
};
function showRules() { modal({ title: S.G?.name || 'Rules', html: S.G?.rules || '', buttons: [{ label: 'Close', pri: true }] }) }

/* ---------- boot ---------- */
addEventListener('DOMContentLoaded', () => {
  $('#tbBack').onclick = () => { if (TABS.includes(curView)) setView('settings', false); else history.back() };
  $('#tbRules').onclick = async () => { if (TABS.includes(curView)) { await askName(true); if (curView === 'settings') renderSettings(); if (inRoom()) toast('Naya naam agle room mein dikhega') } else showRules() };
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
  const q = new URLSearchParams(location.search);
  if (q.get('game') && GAMES[q.get('game')]) openSetup(GAMES[q.get('game')]);
  if (q.get('join')) setView('room', false);
  if (Lan.avail() && window.checkAppUpdate) setTimeout(async () => { const m = await window.checkAppUpdate(false); if (/available/i.test(m || '')) { updMsg = m; { const nb = $('#navBadge'); nb.style.display = ''; nb.style.background = '#f5b301' } } }, 3000);
});
