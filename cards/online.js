/* Online rooms over a WebSocket relay (public MQTT brokers).
   Phones never connect to each other directly, so mobile-data NAT and firewalls don't matter.
   Host listens on every broker; a guest uses whichever broker the host answers on first. */
'use strict';
const BROKERS = (() => {
  const b = new URLSearchParams(location.search).get('broker');
  if (b && /^ws:\/\/localhost:\d+/.test(b)) return b.split(',');
  return ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt'];
})();
const _te = new TextEncoder(), _td = new TextDecoder();

/* minimal MQTT 3.1.1 client: one subscription, QoS 0, auto-reconnect */
class Relay {
  constructor(url, topic, h) { this.url = url; this.topic = topic; this.h = h; this.ready = false; this.dead = false; this.wait = 1000; this.open() }
  open() {
    if (this.dead) return;
    clearTimeout(this.rt); clearInterval(this.pi); this.buf = new Uint8Array(0);
    let ws; try { ws = new WebSocket(this.url, 'mqtt') } catch (e) { this.retry(); return }
    this.ws = ws; ws.binaryType = 'arraybuffer';
    const cur = () => this.ws === ws;
    this.ct = setTimeout(() => { if (cur() && !this.ready) this.drop() }, 9000);
    ws.onopen = () => { if (cur()) this.pkt(0x10, [this.str('MQTT'), [4, 2, 0, 60], this.str('na' + Math.random().toString(36).slice(2, 14))]) };
    ws.onmessage = e => { if (cur()) this.feed(new Uint8Array(e.data)) };
    ws.onclose = ws.onerror = () => { if (cur()) this.drop() };
  }
  drop() { const w = this.ws; this.ws = null; const was = this.ready; this.ready = false; clearTimeout(this.ct); clearInterval(this.pi); try { w && w.close() } catch (e) { } if (was && this.h.down) this.h.down(this); this.retry() }
  retry() { if (this.dead) return; clearTimeout(this.rt); this.rt = setTimeout(() => this.open(), this.wait); this.wait = Math.min(8000, this.wait * 1.7) }
  /* app came back to the foreground: don't wait for the back-off, and test sockets that look open */
  wake() { if (this.dead) return; if (!this.ws || this.ws.readyState > 1) { this.wait = 1000; this.open(); return } if (this.ready) { this.pkt(0xC0, []); const w = this.ws; this.pong = false; setTimeout(() => { if (this.ws === w && !this.pong) this.drop() }, 5000) } }
  str(s) { const b = _te.encode(s); return [b.length >> 8, b.length & 255, ...b] }
  pkt(type, parts) {
    if (!this.ws || this.ws.readyState !== 1) return false;
    let n = parts.reduce((a, p) => a + p.length, 0); const len = []; let x = n; do { let d = x % 128; x = x >> 7; if (x) d |= 128; len.push(d) } while (x);
    const o = new Uint8Array(1 + len.length + n); o[0] = type; o.set(len, 1); let i = 1 + len.length; for (const p of parts) { o.set(p, i); i += p.length }
    this.ws.send(o); return true;
  }
  publish(topic, bytes) { return this.ready && this.pkt(0x30, [this.str(topic), bytes]) }
  feed(d) {
    let b = this.buf; if (b.length) { const j = new Uint8Array(b.length + d.length); j.set(b); j.set(d, b.length); b = j } else b = d;
    for (;;) {
      if (b.length < 2) break;
      let n = 0, m = 1, i = 1, ok = false; while (i < b.length && i < 5) { const v = b[i++]; n += (v & 127) * m; m *= 128; if (!(v & 128)) { ok = true; break } }
      if (!ok || b.length < i + n) break;
      const t = b[0] >> 4, p = b.slice(i, i + n); b = b.slice(i + n);
      if (t === 2) { if (p[1] !== 0) { this.drop(); return } this.pkt(0x82, [[0, 1], this.str(this.topic), [0]]) }
      else if (t === 9) { if (p[2] === 128) { this.drop(); return } this.ready = true; this.wait = 1000; clearTimeout(this.ct); this.pi = setInterval(() => this.pkt(0xC0, []), 25000); if (this.h.up) this.h.up(this) }
      else if (t === 13) this.pong = true;
      else if (t === 3) { const k = 2 + (p[0] << 8 | p[1]); this.h.msg(this, p.slice(k)) }
    }
    this.buf = b;
  }
  close() { this.dead = true; clearTimeout(this.rt); clearTimeout(this.ct); clearInterval(this.pi); const w = this.ws; this.ws = null; this.ready = false; try { w && w.close() } catch (e) { } }
}

/* messages are encrypted with a key made from the room code, kept in order */
async function roomBox(code) {
  const id = [...new Uint8Array(await crypto.subtle.digest('SHA-256', _te.encode('neon-arcade-room:' + code)))].slice(0, 10).map(x => x.toString(16).padStart(2, '0')).join('');
  const base = await crypto.subtle.importKey('raw', _te.encode(code), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: _te.encode('neon-arcade'), iterations: 60000 }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  let qo = Promise.resolve(), qi = Promise.resolve();
  return {
    topic: 'neonarcade/2/' + id,
    seal(o, then) { const s = _te.encode(JSON.stringify(o)); qo = qo.then(async () => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, s)), r = new Uint8Array(12 + c.length); r.set(iv); r.set(c, 12); then(r) }).catch(() => { }) },
    open(b, then) { qi = qi.then(async () => { let o; try { o = JSON.parse(_td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12)))) } catch (e) { return } then(o) }).catch(e => console.error(e)) }
  };
}
function onWake(f) { const g = () => { if (!document.hidden) f() }; document.addEventListener('visibilitychange', g); addEventListener('online', g); return () => { document.removeEventListener('visibilitychange', g); removeEventListener('online', g) } }

const Online = {
  label: 'Online',
  async host(code, h) {
    const box = await roomBox(code), G = {}; let up = false, dead = false;
    const out = (r, cid, o) => box.seal(o, b => r.publish(box.topic + '/g/' + cid, b));
    const relays = BROKERS.map(u => new Relay(u, box.topic + '/h', {
      up() { if (!up) { up = true; h.onReady({ code }) } },
      msg(r, b) {
        box.open(b, o => {
          if (dead || !o.f) return; const cid = o.f; let g = G[cid];
          if (o.t === '_open') { const known = !!g; g = G[cid] = g || { n: 0 }; g.r = r; g.seen = Date.now(); out(r, cid, { t: '_ok', known, n: g.n }); if (known && h.onBack) h.onBack(cid); else if (!known) h.onJoin(cid); return }
          if (!g) { if (o.t === '_p') out(r, cid, { t: '_gone' }); return }
          g.seen = Date.now(); g.r = r;
          if (o.t === '_p') out(r, cid, { t: '_p', n: g.n }); else if (o.t === '_bye') { delete G[cid]; h.onLeave(cid) } else if (o.t === 'm') h.onMsg(cid, o.m);
        });
      }
    }));
    let last = Date.now();
    const iv = setInterval(() => { const now = Date.now(), slept = now - last > 9000; last = now; for (const c in G) { if (slept) G[c].seen = now; else if (now - G[c].seen > 45000) { delete G[c]; h.onLeave(c) } } }, 3000);
    const un = onWake(() => { for (const c in G) G[c].seen = Date.now(); relays.forEach(r => r.wake()) });
    setTimeout(() => { if (!up && !dead) h.onError('Internet se connect nahi ho paya. Net check karke dobara try karo.') }, 15000);
    return {
      send(cid, m) { const g = G[cid]; if (g) out(g.r, cid, { t: 'm', n: ++g.n, m }) },
      close() { if (dead) return; for (const c in G) out(G[c].r, c, { t: '_end' }); dead = true; clearInterval(iv); un(); setTimeout(() => relays.forEach(r => r.close()), 500) }
    };
  },
  async join(code, h) {
    code = code.toUpperCase();
    const box = await roomBox(code); let cid; try { cid = sessionStorage.getItem('ncr_cid') } catch (e) { }
    if (!cid) { cid = Math.random().toString(36).slice(2, 12) + Date.now().toString(36).slice(-4); try { sessionStorage.setItem('ncr_cid', cid) } catch (e) { } }
    let R0 = null, dead = false, was = false, n = 0, heard = Date.now(), t0 = Date.now(), told = false, lost = 0;
    const out = (r, o) => box.seal({ ...o, f: cid }, b => r.publish(box.topic + '/h', b));
    const knock = () => relays.forEach(r => { if (r.ready) out(r, { t: '_open' }) });
    const end = f => { if (dead) return; stop(); f() };
    const stop = () => { dead = true; clearInterval(iv); un(); setTimeout(() => relays.forEach(r => r.close()), 500) };
    const relays = BROKERS.map(u => new Relay(u, box.topic + '/g/' + cid, {
      up(r) { if (!R0) out(r, { t: '_open' }) },
      down(r) { if (r === R0) { R0 = null; knock() } },
      msg(r, b) {
        box.open(b, o => {
          if (dead) return;
          if (o.t === '_ok') { heard = Date.now(); if (R0) return; R0 = r; n = o.n; if (lost) { lost = 0; toast('Wapas jud gaye') } if (!was || !o.known) { was = true; h.onOpen() } return }
          if (o.t === '_end') { end(() => h.onClose()); return }
          if (r !== R0) return;
          if (o.t === '_gone') { R0 = null; knock(); return }
          heard = Date.now();
          if (o.t === '_p') { if (o.n !== n) { R0 = null; knock() } return }
          if (o.t === 'm') { n = o.n; h.onMsg(o.m) }
        });
      }
    }));
    let tick = 0;
    const iv = setInterval(() => {
      tick++; const now = Date.now();
      if (R0) { if (tick % 4 === 0) out(R0, { t: '_p' }); if (now - heard > 14000) R0 = null; return }
      if (!was) {
        if (now - t0 > 9000 && !told && relays.some(r => r.ready)) { told = true; toast('Host nahi mil raha. Host se kaho app khola rakhe.') }
        if (now - t0 > 40000) { const net = relays.some(r => r.ready); end(() => h.onError(net ? 'Room nahi mila. Code check karo, aur host ka app khula ho.' : 'Internet se connect nahi ho paya. Net check karo.')); return }
      } else { if (!lost) { lost = now; toast('Connection toota, wapas jod raha hoon…') } if (now - lost > 120000) { end(() => h.onClose()); return } }
      if (tick % 2 === 0) knock();
    }, 1000);
    const un = onWake(() => { if (lost) lost = Date.now(); relays.forEach(r => r.wake()); if (R0) { heard = Date.now(); out(R0, { t: '_p' }) } });
    return { send(m) { if (R0) out(R0, { t: 'm', m }); else toast('Connection wapas aane do…') }, close() { if (dead) return; if (R0) out(R0, { t: '_bye' }); stop() } };
  }
};
