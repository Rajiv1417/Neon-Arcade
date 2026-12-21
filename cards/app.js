/* Neon Card Room — single-page shell: lobby, setup, rooms, join, play */
'use strict';
const BOTN = ['Aarav', 'Priya', 'Kabir', 'Meera', 'Vikram', 'Anaya', 'Rohan', 'Isha'];
const ORDER = ['klondike', 'freecell', 'spider', 'teenpatti', 'rummy', 'bhabhi', 'mendikot', 'courtpiece', 'twentynine', 'callbreak', 'seep', 'judgement', 'andarbahar'];
const CATS = [['sol', 'SOLITAIRE'], ['indian', 'CLASSIC INDIAN 52-CARD GAMES']];
let curView = 'lobby';

function setView(v, push = true) {
  $$('.view').forEach(e => e.classList.toggle('on', e.id === 'v' + v[0].toUpperCase() + v.slice(1)));
  curView = v;
  if (push) history.pushState({ v }, '');
  $('#tbTitle').innerHTML = v === 'lobby' ? 'NEON <span style="color:var(--pink)">CARD ROOM</span>' : esc(S.G?.name || 'CARD ROOM').toUpperCase();
  $('#tbRules').style.visibility = (v === 'lobby' || v === 'join') ? 'hidden' : 'visible';
}
function soundBtn() { $('#tbSnd').textContent = store.get('snd', true) ? '🔊' : '🔇' }

/* ---------- lobby ---------- */
function renderLobby() {
  const tile = g => `<button class="gtile" data-g="${g.id}"><span class="pl">${g.solo ? '1P' : g.players.min === g.players.max ? g.players.min + 'P' : g.players.min + '–' + g.players.max + 'P'}</span><span class="ic">${g.icon}</span><span class="nm">${g.name}</span><span class="tg">${g.tag}</span>${g.solo ? '' : '<span class="mp">● MULTIPLAYER</span>'}</button>`;
  $('#vLobby').innerHTML = `<div class="wrap"><div class="hero"><div class="kick">SHUFFLE • DEAL • PLAY</div><h1 class="arc">PICK YOUR <span style="color:var(--pink)">GAME</span></h1>
   <p class="mut" style="font-size:13px;margin:4px 0 12px">Computer ke saath khelo, ya doston ke phones ko room code se jodo.</p>
   <div class="row" style="justify-content:center"><button class="btn gold" id="lbJoin">🔗 Join a Room</button><button class="btn sm" id="lbName">👤 ${esc(store.get('name', 'Set name'))}</button></div></div>
   ${CATS.map(([c, t]) => `<div class="sect">${t}</div><div class="grid">${Object.values(GAMES).filter(g => g.cat === c).sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id)).map(tile).join('')}</div>`).join('')}
   <p class="mut" style="font-size:11px;text-align:center;margin:22px 0 8px">Chips are virtual — no real money. Offline WiFi/Hotspot play needs the Android app.</p>
   ${Lan.avail() ? `<p style="text-align:center;margin:0 0 14px"><button class="btn sm" id="lbUpd">⬆ Check for updates · build ${window.appBuild ? window.appBuild() : '?'}</button></p>` : ''}</div>`;
  $$('.gtile', $('#vLobby')).forEach(b => b.onclick = () => openSetup(GAMES[b.dataset.g]));
  $('#lbJoin').onclick = openJoin;
  $('#lbName').onclick = async () => { await askName(true); renderLobby() };
  if ($('#lbUpd')) $('#lbUpd').onclick = async () => { $('#lbUpd').textContent = 'Checking…'; const m = await window.checkAppUpdate?.(true); toast(m || 'Done'); renderLobby() };
}

/* ---------- setup ---------- */
function openSetup(G) {
  cleanup(); S.G = G;
  if (G.solo) { S.mode = 'solo'; setView('play'); G.mount($('#vPlay')); return }
  const saved = store.get('opt_' + G.id, {});
  const cfg = { n: saved.n || G.players.def, opts: {} };
  (G.opts || []).forEach(o => cfg.opts[o.k] = saved.opts?.[o.k] ?? o.def);
  S.cfg = cfg;
  const draw = () => {
    const P = G.players;
    const nChoices = []; for (let i = P.min; i <= P.max; i++) if (!P.only || P.only.includes(i)) nChoices.push(i);
    $('#vSetup').innerHTML = `<div class="wrap" style="max-width:560px"><div class="panel">
     <div class="row" style="gap:12px"><span style="font-size:34px">${G.icon}</span><div><div class="arc" style="font-weight:800">${G.name}</div><div class="mut" style="font-size:12.5px">${G.tag}</div></div></div>
     ${nChoices.length > 1 ? `<div class="sect">PLAYERS</div><div class="row">${nChoices.map(i => `<button class="chip ${cfg.n === i ? 'on' : ''}" data-n="${i}">${i}</button>`).join('')}</div>` : ''}
     ${(G.opts || []).map(o => `<div class="sect">${o.label.toUpperCase()}</div><div class="row">${o.ch.map(([v, l]) => `<button class="chip ${cfg.opts[o.k] === v ? 'on' : ''}" data-ok="${o.k}" data-ov='${JSON.stringify(v)}'>${l}</button>`).join('')}</div>`).join('')}
     <div class="sect">HOW TO PLAY</div>
     <div style="display:flex;flex-direction:column;gap:8px">
      <button class="btn pri" id="suBot">🤖 Play vs Computer</button>
      <button class="btn gold" id="suOn">🌐 Create Online Room</button>
      <button class="btn" id="suLan" ${Lan.avail() ? '' : 'disabled'}>📶 Create WiFi / Hotspot Room${Lan.avail() ? '' : ' (Android app)'}</button>
      ${location.search.includes('dev') ? '<button class="btn sm" id="suDev">🧪 Dev room (same browser)</button>' : ''}
     </div><p class="mut" style="font-size:11.5px;margin-top:10px">Room mein jo seats khaali rahengi, unhe computer bots bharenge.</p></div></div>`;
    $$('[data-n]').forEach(b => b.onclick = () => { cfg.n = +b.dataset.n; draw() });
    $$('[data-ok]').forEach(b => b.onclick = () => { cfg.opts[b.dataset.ok] = JSON.parse(b.dataset.ov); draw() });
    $('#suBot').onclick = () => { save(); startLocal() };
    $('#suOn').onclick = () => { save(); hostRoom(Online) };
    $('#suLan').onclick = () => { save(); hostRoom(Lan) };
    if ($('#suDev')) $('#suDev').onclick = () => { save(); hostRoom(Dev) };
  };
  const save = () => store.set('opt_' + G.id, cfg);
  draw(); setView('setup');
}

function startGame(seats) {
  const G = S.G, n = S.cfg.n;
  const names = [], humans = [];
  let b = 0; const pool = shuffle(BOTN.slice());
  for (let i = 0; i < n; i++) {
    const s = seats[i];
    if (s && s.human) { names.push(s.name); humans.push(true) } else { names.push(pool[b++ % pool.length]); humans.push(false) }
  }
  const st = G.setup({ n, names, humans, opts: S.cfg.opts });
  st.n = n; st.names = names; st.humans = humans;
  S.st = st; S.me = 0;
  setView('play');
  for (const cid in S.cids) S.net.send(cid, { t: 'start' });
  hostStep();
}
async function startLocal() {
  const name = await askName();
  S.mode = 'local'; startGame([{ name, human: true }]);
}

/* ---------- hosting ---------- */
async function hostRoom(T) {
  const name = await askName();
  S.mode = 'host'; S.cids = {};
  S.roomSeats = [{ name, human: true, cid: null }];
  const code = Math.random().toString(36).replace(/[^a-z]/g, '').slice(0, 4).toUpperCase().padEnd(4, 'X');
  let info = {};
  const drawRoom = () => {
    const n = S.cfg.n, rows = [];
    for (let i = 0; i < n; i++) { const s = S.roomSeats[i]; rows.push(`<div class="seatrow"><span class="av" style="width:30px;height:30px;font-size:12px">${s ? initials(s.name) : '🤖'}</span>${s ? esc(s.name) + (i === 0 ? ' <span class="mut">(you, host)</span>' : '') : '<span class="mut">Khaali — bot khelega</span>'}</div>`) }
    $('#vRoom').innerHTML = `<div class="wrap" style="max-width:520px"><div class="panel">
     <div class="sect" style="margin-top:0">${T.label.toUpperCase()} ROOM · ${esc(S.G.name)}</div>
     ${info.code ? `<div class="code">${info.code}</div>` : '<div class="code mut">····</div>'}
     <p class="mut" style="font-size:12.5px;text-align:center">${T === Lan ? 'Dusre phones ko isi hotspot/WiFi se jodo, phir "Join a Room → WiFi/Hotspot" kholo.' + (info.ips?.length ? `<br>Host IP: <b style="color:#fff">${info.ips.join(', ')}</b>` : '') : 'Doston se kaho: Card Room → Join a Room → ye code daalo.'}</p>
     <div class="sect">SEATS (${S.roomSeats.filter(Boolean).length}/${n})</div><div class="seatlist">${rows.join('')}</div>
     <div class="row" style="margin-top:14px;justify-content:flex-end"><button class="btn red" id="rmX">Cancel</button><button class="btn pri" id="rmGo" ${info.code ? '' : 'disabled'}>Start Game ▶</button></div></div></div>`;
    $('#rmX').onclick = () => { cleanup(); setView('setup') };
    $('#rmGo').onclick = () => startGame(S.roomSeats);
  };
  const roomMsg = () => { for (const cid in S.cids) S.net.send(cid, { t: 'room', seats: Array.from({ length: S.cfg.n }, (_, i) => S.roomSeats[i] ? { name: S.roomSeats[i].name } : null), game: S.G.id }) };
  setView('room'); drawRoom();
  const h = {
    onReady(i) { info = i; drawRoom() },
    onError(e) { if (e === 'retry') { cleanup(); hostRoom(T) } else { toast(String(e)); } },
    onJoin(cid) { },
    onMsg(cid, m) {
      if (m.t === 'hello') {
        if (S.st) { const free = S.cids[cid] != null; if (!free) { S.net.send(cid, { t: 'err', m: 'Game shuru ho chuka hai' }); return } }
        let seat = -1; for (let i = 1; i < S.cfg.n; i++) if (!S.roomSeats[i]) { seat = i; break }
        if (seat < 0) { S.net.send(cid, { t: 'full' }); return }
        S.roomSeats[seat] = { name: String(m.name || 'Guest').slice(0, 12), human: true, cid };
        S.cids[cid] = seat;
        S.net.send(cid, { t: 'welcome', seat, game: S.G.id });
        roomMsg(); drawRoom(); toast(S.roomSeats[seat].name + ' joined'); sfx('turn');
      } else if (m.t === 'act' && S.st) {
        const seat = S.cids[cid]; if (seat == null) return;
        const r = hostAct(seat, m.a);
        if (r !== true && r) S.net.send(cid, { t: 'err', m: r });
      }
    },
    onLeave(cid) {
      const seat = S.cids[cid]; if (seat == null) return;
      delete S.cids[cid];
      const nm = S.roomSeats[seat]?.name || 'Player';
      if (S.st) { S.st.humans[seat] = false; toast(nm + ' chala gaya — ab bot khelega'); hostStep() }
      else { S.roomSeats[seat] = null; roomMsg(); drawRoom(); toast(nm + ' left') }
    }
  };
  S.net = await T.host(code, h);
  if (!S.net) { cleanup(); setView('setup') }
}

/* ---------- joining ---------- */
async function openJoin() {
  cleanup(); S.G = null; setView('join');
  const name = await askName();
  const lan = Lan.avail();
  $('#vJoin').innerHTML = `<div class="wrap" style="max-width:520px"><div class="panel">
   <div class="sect" style="margin-top:0">🌐 ONLINE ROOM</div>
   <div class="row"><input id="jnCode" maxlength="4" placeholder="CODE" style="flex:1;text-transform:uppercase;font-family:Orbitron;letter-spacing:.3em;font-size:20px;text-align:center"><button class="btn pri" id="jnGo">Join</button></div>
   ${location.search.includes('dev') ? '<button class="btn sm" id="jnDev" style="margin-top:8px">🧪 Join dev room</button>' : ''}
   <div class="sect">📶 WIFI / HOTSPOT (OFFLINE)</div>
   ${lan ? `<div id="jnList" class="seatlist"><div class="mut" style="font-size:13px">Aas-paas ke rooms dhoondh raha hoon…</div></div>
    <div class="row" style="margin-top:8px"><input id="jnIp" placeholder="Host IP (e.g. 192.168.43.1)" style="flex:1"><button class="btn" id="jnIpGo">Connect</button></div>`
      : '<p class="mut" style="font-size:13px">Internet ke bina khelne ke liye Neon Arcade Android app (APK) install karo. Browser mein sirf online rooms chalte hain.</p>'}
   <p class="mut" style="font-size:11.5px;margin-top:12px">Playing as <b>${esc(name)}</b></p></div></div>`;
  $('#jnGo').onclick = () => { const c = $('#jnCode').value.trim().toUpperCase(); if (c.length === 4) joinRoom(Online, c); else toast('4-letter code daalo') };
  $('#jnCode').onkeydown = e => { if (e.key === 'Enter') $('#jnGo').click() };
  if ($('#jnDev')) $('#jnDev').onclick = () => joinRoom(Dev, ($('#jnCode').value || 'TEST').toUpperCase());
  if (lan) {
    $('#jnIpGo').onclick = () => { const ip = $('#jnIp').value.trim(); if (ip) joinRoom(Lan, ip) };
    const found = {};
    try {
      const P = LanPlugin();
      const sub = await P.addListener('lanHost', e => {
        found[e.ip] = e;
        const l = $('#jnList'); if (!l) return;
        l.innerHTML = Object.values(found).map(h => `<button class="seatrow" data-ip="${esc(h.ip)}" style="text-align:left">📶 <b>${esc(h.name)}</b> · ${esc(h.game || '')} <span class="mut" style="margin-left:auto">${esc(h.ip)}</span></button>`).join('');
        $$('[data-ip]', l).forEach(b => b.onclick = () => joinRoom(Lan, b.dataset.ip));
      });
      Lan.subs.push(sub);
      await P.startDiscovery();
    } catch (e) { const l = $('#jnList'); if (l) l.innerHTML = '<div class="mut">Search start nahi hua — IP se connect karo.</div>' }
  }
}
async function joinRoom(T, target) {
  if (T === Lan) { try { await LanPlugin().stopDiscovery() } catch (e) { } }
  const name = store.get('name', 'Player');
  S.mode = 'guest'; S.st = null;
  $('#vJoin').innerHTML = `<div class="wrap"><div class="panel" style="text-align:center"><p>Connecting…</p></div></div>`;
  let seats = [];
  const drawWait = () => {
    $('#vRoom').innerHTML = `<div class="wrap" style="max-width:520px"><div class="panel"><div class="sect" style="margin-top:0">JOINED · ${esc(S.G?.name || '')}</div>
     <p style="text-align:center;font-weight:800">Host game start karega, wait karo…</p>
     <div class="seatlist">${seats.map((s, i) => `<div class="seatrow"><span class="av" style="width:30px;height:30px;font-size:12px">${s ? initials(s.name) : '🤖'}</span>${s ? esc(s.name) + (i === S.me ? ' <span class="mut">(you)</span>' : i === 0 ? ' <span class="mut">(host)</span>' : '') : '<span class="mut">Bot</span>'}</div>`).join('')}</div>
     <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn red" id="wtX">Leave</button></div></div></div>`;
    $('#wtX').onclick = () => { cleanup(); setView('lobby') };
  };
  S.net = await T.join(target, {
    onOpen() { S.net.send({ t: 'hello', name }) },
    onMsg(m) {
      if (m.t === 'welcome') { S.me = m.seat; S.G = GAMES[m.game]; setView('room'); drawWait() }
      else if (m.t === 'room') { seats = m.seats; if (curView === 'room') drawWait() }
      else if (m.t === 'start') { setView('play') }
      else if (m.t === 'view') { if (curView !== 'play') setView('play'); showView(m.v) }
      else if (m.t === 'err') toast(m.m)
      else if (m.t === 'full') { toast('Room full hai'); cleanup(); setView('lobby') }
    },
    onClose() { if (S.mode === 'guest') { toast('Host se connection toot gaya'); cleanup(); setView('lobby') } },
    onError(e) { toast(String(e)); if (S.mode === 'guest' && curView !== 'play') { cleanup(); openJoin() } }
  });
}

/* ---------- cleanup / navigation ---------- */
function cleanup() {
  clearTimeout(S.timer);
  if (S.G?.solo && S.G.unmount) S.G.unmount();
  if (S.net) { try { S.net.close() } catch (e) { } }
  try { LanPlugin()?.stopDiscovery() } catch (e) { }
  Object.assign(S, { mode: null, st: null, net: null, cids: {}, view: null, prev: null, roomSeats: null, timer: null });
  $('#vPlay').innerHTML = '';
}
async function goBack() {
  if (curView === 'lobby') { location.href = 'index.html'; return }
  if (curView === 'play' && !S.G?.solo && (S.mode === 'host' || S.mode === 'guest')) {
    history.pushState({ v: curView }, '');
    const r = await modal({ title: 'LEAVE GAME?', html: S.mode === 'host' ? 'Aap host ho — room band ho jayega sabke liye.' : 'Aapki seat bot ko mil jayegi.', buttons: [{ label: 'Stay' }, { label: 'Leave', cls: 'red' }] });
    if (r !== 1) return;
    if (S.mode === 'host') for (const cid in S.cids) S.net.send(cid, { t: 'err', m: 'Host ne room band kar diya' });
  }
  const wasSetup = curView === 'play' && S.mode === 'local';
  const G = S.G; cleanup();
  if (wasSetup && G) { openSetup(G); return }
  setView('lobby', false); renderLobby();
}

/* rematch: host restarts with same seats */
const _hostAct = hostAct;
hostAct = function (seat, a) {
  if (a && a.type === 'rematch') {
    if (seat !== 0) return 'Sirf host naya game shuru kar sakta hai';
    const seats = S.st.humans.map((h, i) => h ? { human: true, name: S.st.names[i] } : null);
    startGame(seats); return true;
  }
  return _hostAct(seat, a);
};

function showRules() {
  const G = S.G;
  modal({
    title: (G?.name || 'CARD ROOM').toUpperCase(), html: (G?.rules || '') + `<hr style="border-color:#ffffff1a"><label class="row" style="font-size:13px"><input type="checkbox" id="fastChk" ${store.get('fast', false) ? 'checked' : ''}> Fast mode (quicker bots &amp; animations)</label>`,
    buttons: [{ label: 'Close', pri: true }]
  }).then(() => { });
  setTimeout(() => { const c = $('#fastChk'); if (c) c.onchange = () => store.set('fast', c.checked) }, 0);
}

/* ---------- boot ---------- */
addEventListener('DOMContentLoaded', () => {
  $('#tbBack').onclick = () => history.back();
  $('#tbRules').onclick = showRules;
  $('#tbSnd').onclick = () => { store.set('snd', !store.get('snd', true)); soundBtn() };
  soundBtn();
  $('#vPlay').addEventListener('click', e => {
    const t = e.target.closest('[data-a]'); if (!t) return;
    const a = JSON.parse(t.dataset.a);
    if (a.local) { S.G.local?.(a, S.view); return }
    act(a);
  });
  addEventListener('popstate', () => goBack());
  history.replaceState({ v: 'root' }, '');
  setView('lobby'); renderLobby();
  addEventListener('resize', () => { if (curView === 'play' && S.view && !S.G.solo) showView(S.view) });
  const q = new URLSearchParams(location.search);
  if (q.get('game') && GAMES[q.get('game')]) openSetup(GAMES[q.get('game')]);
});
