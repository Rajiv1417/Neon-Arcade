/* In-app update check (Android app only): compares this build with the latest GitHub Release */
(function () {
  const REPO = 'Rajiv1417/Neon-Arcade';
  const native = () => { const C = window.Capacitor; return !!(C && (C.isNativePlatform ? C.isNativePlatform() : C.platform === 'android')) };
  const build = () => +(window.APP_BUILD || 0);
  const css = `.nu-bar{position:fixed;left:10px;right:10px;bottom:calc(72px + env(safe-area-inset-bottom));z-index:9999;display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:#0e172af2;border:1px solid #00f0ff66;box-shadow:0 10px 30px #000a;font:600 13px Inter,system-ui,sans-serif;color:#eef2f8}
  .nu-bar b{color:#00f0ff}.nu-bar button{font:800 13px Inter,system-ui,sans-serif;border:0;border-radius:10px;padding:8px 12px;cursor:pointer}
  .nu-go{background:linear-gradient(110deg,#00d4ec,#a855f7);color:#06101c}.nu-x{background:#1b2740;color:#cbd5e1}`;
  function openUrl(url) {
    const P = window.Capacitor?.registerPlugin ? window.Capacitor.registerPlugin('NeonLan') : window.Capacitor?.Plugins?.NeonLan;
    if (P && P.openUrl) P.openUrl({ url }).catch(() => { location.href = url }); else window.open(url, '_blank');
  }
  async function latest() {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    const n = +(String(j.tag_name || '').match(/(\d+)/) || [0, 0])[1];
    const apk = (j.assets || []).find(a => /\.apk$/i.test(a.name));
    return { n, url: apk ? apk.browser_download_url : j.html_url, page: j.html_url, notes: j.body || '' };
  }
  function banner(info) {
    if (document.querySelector('.nu-bar')) return;
    if (!document.getElementById('nu-css')) { const s = document.createElement('style'); s.id = 'nu-css'; s.textContent = css; document.head.appendChild(s) }
    const d = document.createElement('div'); d.className = 'nu-bar';
    d.innerHTML = `<span style="flex:1">🚀 Naya version aaya hai — <b>build ${info.n}</b> (aapke paas ${build() || '?'})</span><button class="nu-go">Update</button><button class="nu-x">Later</button>`;
    d.querySelector('.nu-go').onclick = () => { openUrl(info.url); d.remove() };
    d.querySelector('.nu-x').onclick = () => { try { localStorage.setItem('ncr_nu_skip', String(info.n)) } catch (e) { } d.remove() };
    document.body.appendChild(d);
  }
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
    if (!native()) return;
    let last = 0, skip = 0;
    try { last = +localStorage.getItem('ncr_nu_last') || 0; skip = +localStorage.getItem('ncr_nu_skip') || 0 } catch (e) { }
    if (Date.now() - last < 30 * 60 * 1000) return;
    try { localStorage.setItem('ncr_nu_last', String(Date.now())) } catch (e) { }
    setTimeout(async () => { try { const info = await latest(); if (info.n > build() && info.n !== skip) banner(info) } catch (e) { } }, 1500);
  });
})();
