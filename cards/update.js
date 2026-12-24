/* In-app update check (Android app only): compares this build with the latest GitHub Release */
(function () {
  const REPO = 'Rajiv1417/Neon-Arcade';
  const native = () => { const C = window.Capacitor; return !!(C && (C.isNativePlatform ? C.isNativePlatform() : C.platform === 'android')) };
  const build = () => +(window.APP_BUILD || 0);
  const css = `.nu-bar{position:fixed;left:10px;right:10px;bottom:calc(72px + env(safe-area-inset-bottom));z-index:9999;display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:#1b1f63;box-shadow:0 6px 18px #1b1f6355;font:600 13px Inter,system-ui,sans-serif;color:#eef2f8}
  .nu-bar b{color:#ffc83d}.nu-bar button{font:800 13px Inter,system-ui,sans-serif;border:0;border-radius:10px;padding:8px 12px;cursor:pointer}
  .nu-go{background:#ffb52e;color:#3a2200}.nu-x{background:#ffffff22;color:#fff}
  .nu-p{display:block;height:7px;border-radius:9px;background:#ffffff2e;margin-top:8px;overflow:hidden}.nu-p i{display:block;height:100%;border-radius:9px;background:#ffc83d}`;
  function openUrl(url) {
    const P = window.Capacitor?.registerPlugin ? window.Capacitor.registerPlugin('NeonLan') : window.Capacitor?.Plugins?.NeonLan;
    if (P && P.openUrl) P.openUrl({ url }).catch(() => { location.href = url }); else window.open(url, '_blank');
  }
  async function latest() {
    const P = updater(); if (P) try { const r = await P.latest(); return { n: r.n, url: r.url, size: -1 } } catch (e) { }
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    const n = +(String(j.tag_name || '').match(/(\d+)/) || [0, 0])[1];
    const apk = (j.assets || []).find(a => /\.apk$/i.test(a.name));
    return { n, url: apk ? apk.browser_download_url : j.html_url, size: apk?.size || -1 };
  }
  /* the update happens inside the app: download with a progress bar, then Android's own install question */
  let U = null, info = null, waiting = false, busy = false;
  function updater() {
    const C = window.Capacitor; if (U || !C?.registerPlugin || !C.isPluginAvailable?.('NeonUpdate')) return U;
    U = C.registerPlugin('NeonUpdate');
    U.addListener('updProgress', e => { if (busy) show(`Download ho raha hai, <b>${e.pct}%</b>`, null, e.pct) });
    U.addListener('updState', e => {
      if (e.s === 'installing') { busy = false; show('Jo box khule usme <b>Update</b> dabao', 'Dobara', 100); return } // Dobara: a tap beside the box closes it without a word
      busy = false; if (e.s === 'cancelled') show('Update ruk gaya', 'Dobara'); else show('Update nahi hua. Net check karke dobara karo', 'Dobara');
    });
    document.addEventListener('visibilitychange', async () => { // back from the "install unknown apps" switch
      if (document.hidden || !waiting) return; waiting = false;
      if ((await U.canInstall()).ok) go(); else show('Neon Arcade ko install karne do, phir update ho jayega', 'Allow');
    });
    return U;
  }
  async function go() {
    const P = updater(); if (!P) { openUrl(info.url); document.querySelector('.nu-bar')?.remove(); return }
    if (busy) return;
    try {
      if (!(await P.canInstall()).ok) { waiting = true; show('Ek baar <b>Allow</b> karo, phir wapas aao', 'Allow'); await P.askPermission(); return }
      busy = true; show('Download ho raha hai, <b>0%</b>', null, 0); await P.install({ url: info.url, size: info.size });
    } catch (e) { busy = false; waiting = false; openUrl(info.url) }
  }
  function show(text, btn, pct) {
    if (!document.getElementById('nu-css')) { const s = document.createElement('style'); s.id = 'nu-css'; s.textContent = css; document.head.appendChild(s) }
    let d = document.querySelector('.nu-bar'); if (!d) { d = document.createElement('div'); d.className = 'nu-bar'; document.body.appendChild(d) }
    d.innerHTML = `<span style="flex:1">${text}${pct != null ? `<i class="nu-p"><i style="width:${pct}%"></i></i>` : ''}</span>${btn ? `<button class="nu-go">${btn}</button><button class="nu-x">Baad mein</button>` : ''}`;
    if (!btn) return; d.querySelector('.nu-go').onclick = go;
    d.querySelector('.nu-x').onclick = () => { waiting = false; try { localStorage.setItem('ncr_nu_skip', String(info.n)) } catch (e) { } d.remove() };
  }
  function banner(i) { if (busy) return; info = i; show(`Naya version aaya hai: <b>build ${i.n}</b> (aapke paas ${build() || '?'})`, 'Update') }
  /* manual check (used by the Card Room's "Check for updates" button) — returns a status string */
  window.checkAppUpdate = async function (manual) {
    if (!native()) return manual ? 'Updates sirf Android app mein milte hain.' : '';
    try {
      const info = await latest();
      if (info.n > build()) { banner(info); return `Build ${info.n} available` }
      return `Aap latest version par ho (build ${build()}).`;
    } catch (e) { return 'Update check nahi ho paya — internet check karo.' }
  };
  window.appBuild = build;
  addEventListener('load', () => {
    if (!native()) return; updater();
    let last = 0, skip = 0;
    try { last = +localStorage.getItem('ncr_nu_last') || 0; skip = +localStorage.getItem('ncr_nu_skip') || 0 } catch (e) { }
    if (Date.now() - last < 30 * 60 * 1000) return;
    try { localStorage.setItem('ncr_nu_last', String(Date.now())) } catch (e) { }
    setTimeout(async () => { try { const info = await latest(); if (info.n > build() && info.n !== skip) banner(info) } catch (e) { } }, 1500);
  });
})();
