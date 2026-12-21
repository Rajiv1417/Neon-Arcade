/* App shell shared by the Arcade hub and the Card Room: bottom tab bar + menu sheet */
(function () {
  const SITE = 'https://rajiv1417.github.io/Neon-Arcade/';
  const APK = 'https://github.com/Rajiv1417/Neon-Arcade/releases/latest/download/NeonArcade.apk';
  const REPO = 'https://github.com/Rajiv1417/Neon-Arcade';
  const isNative = () => { const C = window.Capacitor; return !!(C && (C.isNativePlatform ? C.isNativePlatform() : C.platform === 'android')) };
  const page = /card-games/.test(location.pathname) ? 'cards' : 'arcade';
  const get = (k, d) => { try { const v = localStorage.getItem('ncr_' + k); return v == null ? d : JSON.parse(v) } catch (e) { return d } };
  const set = (k, v) => { try { localStorage.setItem('ncr_' + k, JSON.stringify(v)) } catch (e) { } };
  const h = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const css = `
  .ns-tabs{position:fixed;left:0;right:0;bottom:0;z-index:60;display:flex;justify-content:space-around;align-items:stretch;height:calc(62px + env(safe-area-inset-bottom));padding-bottom:env(safe-area-inset-bottom);background:#080c18f2;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-top:1px solid #1e2a42;font-family:Inter,system-ui,sans-serif;transition:transform .2s}
  .ns-tabs.hide{transform:translateY(110%)}
  .ns-tab{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;background:none;border:0;color:#7d8ba3;font-size:10.5px;font-weight:800;letter-spacing:.02em;cursor:pointer;-webkit-tap-highlight-color:transparent;text-decoration:none;position:relative}
  .ns-tab .ic{font-size:21px;line-height:1;filter:grayscale(.6);transition:transform .15s}
  .ns-tab.on{color:#e9fbff}.ns-tab.on .ic{filter:none;transform:translateY(-1px) scale(1.08)}
  .ns-tab.on::before{content:"";position:absolute;top:0;left:28%;right:28%;height:3px;border-radius:0 0 4px 4px;background:linear-gradient(90deg,#00f0ff,#ff2d95)}
  .ns-tab:active .ic{transform:scale(.9)}
  .ns-dot{position:absolute;top:9px;right:calc(50% - 18px);width:9px;height:9px;border-radius:50%;background:#ff2d95;box-shadow:0 0 8px #ff2d95}
  body.ns-pad{padding-bottom:calc(66px + env(safe-area-inset-bottom))!important}
  .ns-ov{position:fixed;inset:0;z-index:200;background:#02050cb3;display:flex;align-items:flex-end;justify-content:center;animation:nsf .15s}
  .ns-sheet{width:100%;max-width:520px;max-height:88dvh;overflow:auto;background:#0d1528;border:1px solid #2a3a5a;border-bottom:0;border-radius:24px 24px 0 0;padding:10px 14px calc(16px + env(safe-area-inset-bottom));font-family:Inter,system-ui,sans-serif;color:#eef2f8;animation:nsu .22s cubic-bezier(.2,.8,.2,1)}
  .ns-grab{width:42px;height:5px;border-radius:9px;background:#33425f;margin:2px auto 12px}
  .ns-head{display:flex;align-items:center;gap:12px;padding:4px 4px 14px}
  .ns-logo{width:48px;height:48px;border-radius:14px;background:linear-gradient(135deg,#00f0ff,#a855f7 60%,#ff2d95);display:flex;align-items:center;justify-content:center;font:900 22px Orbitron,Inter,sans-serif;color:#07111c;box-shadow:0 0 20px #00f0ff44}
  .ns-title{font:800 16px Orbitron,Inter,sans-serif;letter-spacing:.05em}.ns-sub{font-size:12px;color:#8a9ab3;margin-top:2px}
  .ns-sec{font-size:10.5px;font-weight:800;letter-spacing:.16em;color:#6f7f9b;margin:12px 6px 6px}
  .ns-list{background:#111c32;border:1px solid #22314f;border-radius:16px;overflow:hidden}
  .ns-row{display:flex;align-items:center;gap:12px;width:100%;padding:13px 14px;background:none;border:0;border-top:1px solid #1d2a45;color:inherit;font:600 14px Inter,system-ui,sans-serif;text-align:left;cursor:pointer;text-decoration:none}
  .ns-row:first-child{border-top:0}.ns-row:active{background:#16233d}
  .ns-row .ri{width:30px;height:30px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:16px;background:#1a2844;flex:0 0 auto}
  .ns-row .rt{flex:1;min-width:0}.ns-row .rs{display:block;font-size:11.5px;color:#8a9ab3;font-weight:600;margin-top:1px}
  .ns-row .rv{font-size:12px;color:#9fb0c9;font-weight:700}
  .ns-sw{width:44px;height:26px;border-radius:99px;background:#2a3856;position:relative;flex:0 0 auto;transition:background .15s}
  .ns-sw::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#cbd5e1;transition:left .15s}
  .ns-sw.on{background:linear-gradient(90deg,#00d4ec,#a855f7)}.ns-sw.on::after{left:21px;background:#fff}
  .ns-foot{text-align:center;font-size:11px;color:#5f6f8b;margin-top:14px}
  @keyframes nsu{from{transform:translateY(100%)}}@keyframes nsf{from{opacity:0}}`;

  let tabs, updInfo = null;
  function mount() {
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    tabs = document.createElement('nav'); tabs.className = 'ns-tabs';
    const T = (id, ic, label, href) => `<a class="ns-tab ${page === id ? 'on' : ''}" ${href ? `href="${href}"` : 'href="#"'} data-t="${id}"><span class="ic">${ic}</span>${label}${id === 'menu' ? '<span class="ns-dot" id="nsDot" style="display:none"></span>' : ''}</a>`;
    tabs.innerHTML = T('arcade', '🕹️', 'Arcade', page === 'arcade' ? '' : 'index.html') + T('cards', '🃏', 'Cards', page === 'cards' ? '' : 'card-games.html') + T('join', '🔗', 'Join Room', '') + T('menu', '☰', 'Menu', '');
    tabs.addEventListener('click', e => {
      const a = e.target.closest('[data-t]'); if (!a) return;
      const t = a.dataset.t;
      if (t === 'menu') { e.preventDefault(); openMenu(); return }
      if (t === 'join') { e.preventDefault(); if (page === 'cards' && window.openJoin) window.openJoin(); else location.href = 'card-games.html?join=1'; return }
      if (t === page) { e.preventDefault(); if (page === 'cards' && window.goLobbyNow) window.goLobbyNow(); else if (window.goLobby) window.goLobby(); window.scrollTo({ top: 0, behavior: 'smooth' }) }
    });
    document.body.appendChild(tabs);
    show(true);
    if (page === 'arcade') watchHub();
    // quiet background check so the Menu tab can show a dot
    if (isNative() && window.checkAppUpdate) setTimeout(async () => { const m = await window.checkAppUpdate(false); if (/available/i.test(m || '')) { updInfo = m; const d = document.getElementById('nsDot'); if (d) d.style.display = '' } }, 2500);
  }
  function show(on) { if (!tabs) return; tabs.classList.toggle('hide', !on); document.body.classList.toggle('ns-pad', !!on) }
  function watchHub() {
    const lobby = document.getElementById('view-lobby'); if (!lobby) return;
    const upd = () => show(lobby.classList.contains('active'));
    new MutationObserver(upd).observe(lobby, { attributes: true, attributeFilter: ['class'] }); upd();
  }
  function sw(on) { return `<span class="ns-sw ${on ? 'on' : ''}"></span>` }
  function openMenu() {
    const native = isNative(), build = window.appBuild ? window.appBuild() : 0;
    const ov = document.createElement('div'); ov.className = 'ns-ov';
    const draw = () => {
      ov.innerHTML = `<div class="ns-sheet"><div class="ns-grab"></div>
      <div class="ns-head"><div class="ns-logo">N</div><div><div class="ns-title">NEON ARCADE</div><div class="ns-sub">${native ? 'Android app · build ' + (build || '?') : 'Web version'}</div></div></div>
      <div class="ns-sec">PLAYER</div><div class="ns-list">
        <button class="ns-row" data-m="name"><span class="ri">👤</span><span class="rt">Your name<span class="rs">Room mein sabko yahi dikhega</span></span><span class="rv">${h(get('name', 'Set'))}</span></button>
      </div>
      <div class="ns-sec">SETTINGS</div><div class="ns-list">
        <button class="ns-row" data-m="snd"><span class="ri">🔊</span><span class="rt">Card Room sound</span>${sw(get('snd', true))}</button>
        <button class="ns-row" data-m="fast"><span class="ri">⚡</span><span class="rt">Fast mode<span class="rs">Bots aur animations tez</span></span>${sw(get('fast', false))}</button>
      </div>
      <div class="ns-sec">APP</div><div class="ns-list">
        ${native ? `<button class="ns-row" data-m="upd"><span class="ri">⬆️</span><span class="rt">Check for updates<span class="rs" id="nsUpd">${updInfo ? h(updInfo) + ' — tap to update' : 'Current: build ' + (build || '?')}</span></span><span class="rv">›</span></button>
        <button class="ns-row" data-m="site"><span class="ri">🌐</span><span class="rt">Open website</span><span class="rv">›</span></button>`
          : `<button class="ns-row" data-m="apk"><span class="ri">📲</span><span class="rt">Get the Android app<span class="rs">Offline WiFi/Hotspot multiplayer bhi milega</span></span><span class="rv">›</span></button>`}
        <button class="ns-row" data-m="share"><span class="ri">📤</span><span class="rt">Share with friends</span><span class="rv">›</span></button>
        <button class="ns-row" data-m="repo"><span class="ri">💻</span><span class="rt">Source code (GitHub)</span><span class="rv">›</span></button>
      </div>
      <div class="ns-foot">Neon Arcade · virtual chips only, no real money</div></div>`;
    };
    draw();
    ov.addEventListener('click', async e => {
      if (e.target === ov) { ov.remove(); return }
      const r = e.target.closest('[data-m]'); if (!r) return;
      const m = r.dataset.m;
      if (m === 'name') { const v = prompt('Your name', get('name', '')); if (v != null && v.trim()) { set('name', v.trim().slice(0, 12)); window.renderLobby && window.renderLobby() } draw() }
      else if (m === 'snd') { set('snd', !get('snd', true)); window.soundBtn && window.soundBtn(); draw() }
      else if (m === 'fast') { set('fast', !get('fast', false)); draw() }
      else if (m === 'upd') { const s = document.getElementById('nsUpd'); if (s) s.textContent = 'Checking…'; const msg = window.checkAppUpdate ? await window.checkAppUpdate(true) : 'Update check not available'; updInfo = /available/i.test(msg) ? msg : null; if (s) s.textContent = msg; if (updInfo) ov.remove() }
      else if (m === 'site') openExt(SITE)
      else if (m === 'apk') openExt(APK)
      else if (m === 'repo') openExt(REPO)
      else if (m === 'share') {
        const text = `Neon Arcade — Teen Patti, Rummy, Court Piece, 29 aur bahut saare games, doston ke saath khelo!\nWebsite: ${SITE}\nAndroid app: ${APK}`;
        try { if (navigator.share) { await navigator.share({ title: 'Neon Arcade', text }); return } } catch (x) { return }
        try { await navigator.clipboard.writeText(text); alert('Link copy ho gaya') } catch (x) { prompt('Copy this', text) }
      }
    });
    document.body.appendChild(ov);
  }
  function openExt(url) {
    const C = window.Capacitor, P = C && (C.registerPlugin ? C.registerPlugin('NeonLan') : C.Plugins?.NeonLan);
    if (isNative() && P && P.openUrl) P.openUrl({ url }).catch(() => window.open(url, '_blank')); else window.open(url, '_blank');
  }
  window.NeonShell = { show, openMenu };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
