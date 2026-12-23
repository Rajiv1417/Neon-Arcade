// Real-internet check: host + 2 guests in separate browsers join a room on the live site and play.
import { chromium } from 'playwright-core';
const URL_ = process.env.SITE || 'https://rajiv1417.github.io/Neon-Arcade/';
const zz = t => new Promise(r => setTimeout(r, t)); let bad = 0;
const mk = async (name, q = '', only) => { const b = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] }), c = await b.newContext({ viewport: { width: 390, height: 800 } }); await c.addInitScript(n => { localStorage.setItem('ncr_name', JSON.stringify(n)); localStorage.setItem('ncr_fast', 'true'); localStorage.setItem('ncr_snd', 'false') }, name); const p = await c.newPage(); p.on('pageerror', e => { bad++; console.log(name, 'ERROR', e.message) }); await p.goto(URL_ + q); if (only) await p.evaluate(u => { BROKERS.splice(0, 9, u) }, only); p.shut = () => b.close(); return p };
const host = async p => { const t = Date.now(); await p.click('[data-tab=room]'); await p.click('#rmOn'); await p.waitForSelector('#rmPick', { timeout: 16000 }); return [await p.evaluate(() => R.code), Date.now() - t] };
const join = async (p, code) => { const t = Date.now(); await p.click('[data-tab=room]'); await p.fill('#jnCode', code); await p.click('#jnGo'); await p.waitForFunction(() => R.ready, null, { timeout: 20000 }); return Date.now() - t };
const probe = await mk('Probe'), list = await probe.evaluate(() => BROKERS.slice()); await probe.shut(); let ok = 0;
for (const u of list) { const h = await mk('Host', '', u), g = await mk('Guest', '', u); try { const [c, a] = await host(h), b = await join(g, c); ok++; console.log('RELAY OK  ', u, 'create', a + 'ms', 'join', b + 'ms') } catch (e) { console.log('RELAY DOWN', u, e.message.split('\n')[0]) } await h.shut(); await g.shut() }
const h = await mk('Rajeev'), g1 = await mk('Amit'); const [code] = await host(h); console.log('all relays: join', await join(g1, code), 'ms');
const g2 = await mk('Neha', '?room=' + code); await g2.waitForFunction(() => R.ready, null, { timeout: 20000 }); console.log('invite link OK');
await h.click('[data-tab=home]'); await h.click('[data-g=ludo]'); await h.click('#suGo'); await zz(1500); let gaps = [];
for (let k = 0; k < 90; k++) { for (const p of [h, g1, g2]) await p.evaluate(() => { const a = [...document.querySelectorAll('#vPlay [data-a]')].map(x => JSON.parse(x.dataset.a)).filter(a => !a.local && a.type !== 'rematch'); if (a.length) act(a[0]) }); await zz(200) }
const seen = () => Promise.all([h.evaluate(() => S.st.rid), g1.evaluate(() => S.view.rid), g2.evaluate(() => S.view.rid)]); const r = await seen(); console.log('dice rolls seen by host/guest1/guest2', r);
if (!ok || r[0] < 5 || Math.abs(r[0] - r[1]) > 1 || Math.abs(r[0] - r[2]) > 1) bad++;
for (const p of [h, g1, g2]) await p.shut();
// TV mode: the page a TV opens, two phones through the QR link, the first phone picks the game
const tv = await mk('TV', '?tv=1'); await tv.setViewportSize({ width: 960, height: 540 }); await tv.waitForFunction(() => R.ready, null, { timeout: 20000 }); const link = await tv.evaluate(() => tvLink());
const ph = []; for (const n of ['Raj', 'Asha']) { const p = await mk(n, new URL(link).search); await p.waitForFunction(() => R.ready, null, { timeout: 25000 }); ph.push(p) }
await ph[0].click('[data-tab=home]'); await ph[0].click('[data-g=ludo]'); await ph[0].click('#suGo'); await tv.waitForFunction(() => S.view && curView === 'play', null, { timeout: 10000 });
for (let k = 0; k < 40; k++) { for (const p of ph) await p.evaluate(() => { const a = [...document.querySelectorAll('#vPlay [data-a]')].map(x => JSON.parse(x.dataset.a)).filter(a => !a.local && a.type !== 'rematch'); if (a.length) act(a[0]) }); await zz(300) }
const q = [await tv.evaluate(() => S.view.rid), ...await Promise.all(ph.map(p => p.evaluate(() => S.view?.rid)))]; console.log('TV mode', link, 'dice rolls on tv/phone1/phone2', q); if (q[0] < 3 || Math.abs(q[0] - q[1]) > 1 || Math.abs(q[0] - q[2]) > 1) bad++;
for (const p of [tv, ...ph]) await p.shut(); console.log(bad ? 'FAILED' : 'PASSED'); process.exit(bad ? 1 : 0);
