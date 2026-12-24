/* Nagar Seth — original Indian property-trading board game */
(function () {
  const C = (n, g, p) => ({ k: 'c', n, g, p, h: Math.round(p * .5 / 100) * 100, r: [1, 3.5, 8, 14, 20].map(m => Math.round(p * .1 * m / 10) * 10) });
  const K = { k: 'q', n: 'Kismat' }, T = n => ({ k: 't', n, p: 2000, r: [250, 750, 1500] });
  const B = [{ k: 's', n: 'Shuruaat' }, C('Ajmer', 0, 600), K, C('Bikaner', 0, 700), { k: 'x', n: 'Income Tax', a: 1000 }, T('Railway'), C('Bhopal', 1, 1000), { k: 'j', n: 'Hawalat' },
  C('Indore', 1, 1100), C('Nagpur', 1, 1200), C('Lucknow', 2, 1400), K, C('Kanpur', 2, 1400), C('Varanasi', 2, 1600), { k: 'f', n: 'Mela' },
  C('Surat', 3, 1800), C('Udaipur', 3, 1900), T('Airport'), C('Jaipur', 3, 2000), C('Kochi', 4, 2200), C('Chennai', 4, 2400), { k: 'g', n: 'Police' },
  C('Hyderabad', 4, 2600), K, T('Bandargah'), C('Delhi', 5, 3500), { k: 'x', n: 'Luxury Tax', a: 1500 }, C('Mumbai', 5, 4000)];
  const GC = ['#9a5b33', '#38a9dc', '#e0559a', '#f08a24', '#2fa866', '#5b4bd1'];
  const GRP = g => B.map((x, i) => x.g === g ? i : -1).filter(i => i >= 0);
  const rs = x => '₹' + Math.round(x).toLocaleString('en-IN');
  const CARDS = [
    ['Shaadi mein shagun mila', s => 1000], ['Diwali bonus aaya', s => 1500], ['Purani FD mature hui', s => 2000], ['Cricket pool jeete', s => 800],
    ['Traffic challan kata', s => -500], ['Ghar ki putai karwayi', s => -900], ['Doctor ki fees', s => -700], ['Bijli ka bill', s => -600],
    ['Janamdin! Har player se ₹300 lo', (st, p) => { alive(st).forEach(q => { if (q !== p) { const x = Math.min(300, st.cash[q]); st.cash[q] -= x; st.cash[p] += x } }); return 0 }],
    ['Har makaan ki marammat ₹300', (st, p) => -300 * st.lv.reduce((a, l, i) => a + (st.own[i] === p ? l : 0), 0)],
    ['Seedha Shuruaat par jao', 'go0'], ['Mumbai ghoomne jao', 'go27'], ['3 khaane peeche jao', 'back'], ['Seedha Hawalat jao', 'jail'],
    /* from here on: Dhamaka only */
    ['Raste mein ek Jugaad card mila', (st, p) => { giveCard(st, p); return 0 }], ['Aapke ek shehar mein muft makaan', (st, p) => { if (!freeHouse(st, p)) return 1000; return 0 }],
    ['Sabse ameer player se ₹1,500 lo', (st, p) => { const o = alive(st).filter(q => q !== p).sort((a, b) => st.cash[b] - st.cash[a])[0], x = Math.min(1500, st.cash[o]); st.cash[o] -= x; st.cash[p] += x; return 0 }]
  ];
  /* ---- Dhamaka mode: cards in hand, goals, gift boxes, taking over cities ---- */
  const JG = [
    { n: 'Jaadui Dice', d: 'Dice ka number khud chuno, 2 se 12 tak.', i: '<rect x="3" y="7" width="13" height="13" rx="3" fill="#7a4be0"/><circle cx="7" cy="11" r="1.500" fill="#fff"/><circle cx="12" cy="16" r="1.500" fill="#fff"/><path d="M18 2l1.200 3 3 1.200-3 1.200L18 10.500l-1.200-3.100-3-1.200 3-1.200z" fill="#ffb21f"/>' },
    { n: 'Double Kiraya', d: 'Agli baar jo aapke shehar par rukega, double kiraya dega.', i: '<circle cx="9" cy="13" r="7" fill="#ffb21f"/><circle cx="15" cy="10" r="7" fill="#ffd34d" stroke="#c98200" stroke-width="1"/><text x="15" y="13.300" font-size="8.500" font-weight="800" text-anchor="middle" fill="#8a5200">x2</text>' },
    { n: 'Kiraya Maaf', d: 'Agli baar aapko kiraya nahi dena padega.', i: '<path d="M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5z" fill="#2fa866"/><path d="M8 12l3 3 5.500-6" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>' },
    { n: 'Muft Makaan', d: 'Apne kisi bhi shehar mein free makaan banao.', i: '<path d="M12 3l9 8h-2.500v9h-13v-9H3z" fill="#e0559a"/><path d="M10 20v-6h4v6z" fill="#fff"/>' },
    { n: 'Jeb Katra', d: 'Kisi bhi player ke ₹1,000 le lo.', i: '<path d="M4 8h16v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill="#9a5b33"/><path d="M4 8l3-4h10l3 4z" fill="#c98a45"/><circle cx="12" cy="14" r="3.600" fill="#ffd34d"/>' },
    { n: 'Police Bulao', d: 'Kisi bhi player ko seedha hawalat bhejo.', i: '<path d="M5 19v-5a7 7 0 0 1 14 0v5z" fill="#e23b4b"/><path d="M3 19h18v3H3z" fill="#3b3e6b"/><path d="M12 1v3M3.500 5l2 2M20.500 5l-2 2" stroke="#ffb21f" stroke-width="2" stroke-linecap="round"/>' }
  ];
  const mine = (st, p) => B.map((s, i) => st.own[i] === p ? i : -1).filter(i => i >= 0);
  const giveCard = (st, p) => { if (st.jc[p].length >= 4) { st.cash[p] += 500; return false } st.jc[p].push(rnd(JG.length)); return true };
  const freeHouse = (st, p, at) => { const L = mine(st, p).filter(i => B[i].k === 'c' && st.lv[i] < 4), i = at ?? L.sort((a, b) => B[b].p - B[a].p)[0]; if (i == null || !L.includes(i)) return null; st.lv[i]++; st.s[p].houses++; return i };
  const grabPrice = (st, i) => Math.round((B[i].p + st.lv[i] * B[i].h) * 1.5 / 100) * 100;
  /* goals: [text, target, progress(st, p), reward, counts from zero when given] */
  const MS = [
    ['4 shehar apne naam karo', 4, (st, p) => mine(st, p).length, 1500], ['6 shehar apne naam karo', 6, (st, p) => mine(st, p).length, 2500],
    ['Ek rang ke saare shehar lo', 1, (st, p) => GC.filter((_, g) => full(st, p, g)).length, 3000], ['2 makaan banao', 2, (st, p) => st.s[p].houses, 1500, 1],
    ['Ek shehar mein hotel banao', 1, (st, p) => mine(st, p).filter(i => st.lv[i] === 4).length, 3000], ['Kiraye se ₹1,500 kamao', 1500, (st, p) => st.s[p].rent, 2000, 1],
    ['Railway, Airport ya Bandargah lo', 1, (st, p) => mine(st, p).filter(i => B[i].k === 't').length, 1500], ['2 Jugaad card chalao', 2, (st, p) => st.s[p].cards, 1500, 1],
    ['Shuruaat ek baar paar karo', 1, (st, p) => st.s[p].lap, 1000, 1]
  ];
  function newGoal(st, p) { const L = shuffle(MS.map((_, i) => i).filter(i => !st.md[p].includes(i) && (MS[i][4] || MS[i][2](st, p) < MS[i][1]))); st.ms[p] = L.length ? { i: L[0], b: MS[L[0]][4] ? MS[L[0]][2](st, p) : 0 } : null; if (L.length) st.md[p].push(L[0]) }
  function goals(st) { alive(st).forEach(p => { const m = st.ms[p]; if (!m || MS[m.i][2](st, p) - m.b < MS[m.i][1]) return; st.cash[p] += MS[m.i][3]; st.s[p].goals++; toastAll(st, `${st.names[p]} ka lakshya poora! +${rs(MS[m.i][3])}`); newGoal(st, p) }) }
  /* gift boxes: everyone picks one at the same time */
  function openBoxes(st) {
    const L = alive(st), low = L.slice().sort((a, b) => worth(st, a) - worth(st, b))[0];
    st.box = { pr: shuffle(['city', 3000, 'bomb', 'card', 'house', 1000, 500, 1500].slice(0, L.length + 2)), by: Array(L.length + 2).fill(-1), tx: null }; st.phase = 'box';
    if (giveCard(st, low)) toastAll(st, `${st.names[low]} sabse peeche hai, ek Jugaad card muft!`);
  }
  const waiting = st => alive(st).filter(p => !st.box.by.includes(p));
  function pickBox(st, p, i) { st.box.by[i] = p; if (!waiting(st).length) { st.box.tx = st.box.pr.map((k, j) => prize(st, st.box.by[j], k)); st.phase = 'boxed' } }
  function prize(st, p, k) {
    const cash = x => { if (p >= 0) st.cash[p] += x; return [rs(x), 1] };
    if (typeof k === 'number') return cash(k);
    if (p < 0) return [{ city: 'Muft shehar', bomb: 'Patakha!', card: 'Jugaad card', house: 'Muft makaan' }[k], k === 'bomb' ? 0 : 1];
    if (k === 'bomb') { const x = Math.min(800, st.cash[p]); st.cash[p] -= x; st.pot += x; return [`Patakha! −${rs(x)}`, 0] }
    if (k === 'card') return giveCard(st, p) ? [JG[st.jc[p].slice(-1)[0]].n, 1] : ['₹500', 1];
    if (k === 'house') { const i = freeHouse(st, p); return i == null ? cash(1000) : [`${B[i].n} mein makaan`, 1] }
    const i = shuffle(B.map((s, j) => s.k === 'c' && st.own[j] < 0 && s.p <= 2400 ? j : -1).filter(j => j >= 0))[0]; if (i == null) return cash(2000); st.own[i] = p; return [`${B[i].n} muft!`, 1];
  }
  const TITLES = [['rent', 'Kiraya King'], ['grab', 'Kabza Master'], ['houses', 'Bada Builder'], ['cards', 'Jugaadu No. 1'], ['goals', 'Lakshya Veer'], ['paid', 'Sabse Dildaar'], ['jail', 'Hawalat ka Mehmaan'], ['lap', 'Ghumakkad']];
  function titles(st) { const T = Array(st.n).fill(''); TITLES.forEach(([k, t]) => { const p = st.s.map((x, i) => [x[k], i]).filter(([x, i]) => x > 0 && !T[i]).sort((a, b) => b[0] - a[0])[0]; if (p) T[p[1]] = t }); return T.map(t => t || 'Mast Khiladi') }
  const last2 = st => st.dh && st.opts.len > 0 && st.round > st.opts.len - 2;
  const alive = st => st.out.map((o, i) => o ? -1 : i).filter(i => i >= 0);
  const full = (st, p, g) => GRP(g).every(i => st.own[i] === p);
  function rent(st, i) { const x = Math.max(1, 1 + ((st.round || 0) - 25) * .15) * (st.dh ? 2 : 1) * (last2(st) ? 2 : 1); return Math.round(rent0(st, i) * x / 10) * 10 }
  function rent0(st, i) { const s = B[i], o = st.own[i]; if (s.k === 't') return s.r[B.filter((x, j) => x.k === 't' && st.own[j] === o).length - 1]; const l = st.lv[i]; return s.r[l] * (l === 0 && full(st, o, s.g) ? 2 : 1) }
  const worth = (st, p) => st.cash[p] + B.reduce((a, s, i) => a + (st.own[i] === p ? s.p + st.lv[i] * (s.h || 0) : 0), 0);
  const canBuild = (st, p, i) => { const s = B[i]; return s.k === 'c' && st.own[i] === p && st.lv[i] < 4 && st.cash[p] >= s.h && (full(st, p, s.g) || (st.pos[p] === i && st.phase === 'build') || (st.dh && st.phase === 'roll' && !st.built)) };
  function sellOne(st, i) { const p = st.own[i], s = B[i]; if (st.lv[i] > 0) { st.lv[i]--; st.cash[p] += s.h / 2 } else { st.own[i] = -1; st.cash[p] += s.p / 2 } }
  function pay(st, p, amt, to) {
    while (st.cash[p] < amt) { const mine = B.map((s, i) => st.own[i] === p ? i : -1).filter(i => i >= 0).sort((a, b) => (st.lv[b] > 0) - (st.lv[a] > 0) || B[a].p - B[b].p); if (!mine.length) break; const i = mine[0], h = st.lv[i]; sellOne(st, i); toastAll(st, `${st.names[p]} ne ${B[i].n} ${h ? 'ka makaan' : ''} becha`) }
    const x = Math.min(amt, st.cash[p]); st.cash[p] -= x; if (to != null) st.cash[to] += x; else if (st.dh) st.pot += x;
    if (x < amt && st.dh && st.opts.len) { st.cash[p] = 1500; st.br = (st.br || 0) + 1; toastAll(st, `${st.names[p]} ke paise khatam! Sarkar ne ₹1,500 ki madad di`); return }
    if (x < amt) { st.out[p] = true; st.cash[p] = 0; B.forEach((_, i) => { if (st.own[i] === p) { st.own[i] = -1; st.lv[i] = 0 } }); toastAll(st, `${st.names[p]} diwaliya ho gaya!`) }
  }
  function finish(st) { const A = alive(st); st.win = A.sort((a, b) => worth(st, b) - worth(st, a))[0]; st.phase = 'over' }
  function endTurn(st) {
    const was = st.round; if (st.dh) goals(st);
    if (alive(st).length < 2) return finish(st);
    const p = st.turn; if (st.dbl && !st.out[p] && !st.jail[p]) { st.phase = 'roll'; return }
    st.dc = 0; let t = p; do { t = (t + 1) % st.n; if (t === st.lead) st.round++ } while (st.out[t]);
    const len = st.dh ? st.opts.len : st.opts.rounds; if (len && st.round > len) return finish(st);
    st.turn = t; st.phase = 'roll'; st.card = null; st.built = st.used = false;
    if (st.dh && st.round !== was) { if (last2(st) && st.round === st.opts.len - 1) toastAll(st, 'Aakhri 2 rounds: har kiraya DOUBLE!'); if (st.round % 2 === 0) openBoxes(st) }
  }
  function toJail(st) { const p = st.turn; if (st.dh) st.s[p].jail++; st.pos[p] = 7; st.jail[p] = 1; st.dbl = false; st.log = `${st.names[p]} hawalat mein` }
  function land(st) {
    const p = st.turn, i = st.pos[p], s = B[i], nm = st.names[p]; st.phase = 'pause';
    if (s.k === 'c' || s.k === 't') {
      if (st.own[i] < 0) { if (st.cash[p] >= s.p) st.phase = 'buy'; else st.log = `${nm} ke paas ${s.n} ke paise nahi`; return }
      if (st.own[i] === p) { if (s.k === 'c' && st.lv[i] < 4 && st.cash[p] >= s.h) st.phase = 'build'; else st.log = `${nm} apne ${s.n} mein`; return }
      const o = st.own[i]; let r = rent(st, i);
      if (st.dh) {
        if (st.shield[p]) { st.shield[p] = 0; st.log = `Kiraya Maaf! ${nm} ne ${rs(r)} bacha liye`; return }
        if (st.boost[o]) { st.boost[o] = 0; r *= 2 } st.s[o].rent += r; st.s[p].paid += r;
        st.log = `${nm} ne ${st.names[o]} ko ${rs(r)} kiraya diya`; st.fx = { p, a: -r, o }; pay(st, p, r, o);
        if (s.k === 'c' && st.lv[i] < 4 && !st.out[p] && st.own[i] === o && st.cash[p] >= grabPrice(st, i)) st.phase = 'grab';
        return;
      }
      st.log = `${nm} ne ${st.names[o]} ko ${rs(r)} kiraya diya`; st.fx = { p, a: -r, o }; pay(st, p, r, o); return;
    }
    if (s.k === 'x') { st.log = `${nm} ne ${rs(s.a)} ${s.n} bhara`; st.fx = { p, a: -s.a }; pay(st, p, s.a); return }
    if (s.k === 'g') { toJail(st); return }
    if (s.k === 'q') { if (!st.deck.length) st.deck = shuffle(CARDS.map((_, j) => j).slice(0, st.dh ? undefined : 14)); st.card = st.deck.pop(); st.phase = 'card'; st.log = ''; return }
    if (s.k === 'f' && st.dh) { const x = st.pot; st.pot = 1000; st.cash[p] += x; st.fx = { p, a: x }; st.log = `Mela! ${nm} ne ${rs(x)} ka inaam jeeta`; toastAll(st, st.log); return }
    st.log = s.k === 'f' ? `${nm} mele mein ghoom raha hai` : s.k === 'j' ? `${nm} hawalat dekhne aaya` : '';
  }
  function useCard(st) {
    const p = st.turn, f = CARDS[st.card][1]; st.card = null; st.phase = 'pause';
    if (f === 'jail') return toJail(st);
    if (f === 'back') { st.left = 3; st.dir = -1; st.phase = 'move'; return }
    if (typeof f === 'string') { st.left = (+f.slice(2) - st.pos[p] + 28) % 28; st.dir = 1; st.phase = 'move'; return }
    const d = f(st, p); if (d < 0) { pay(st, p, -d); st.log = `${st.names[p]} ne ${rs(-d)} diye` } else if (d) { st.cash[p] += d; st.log = `${st.names[p]} ko ${rs(d)} mile` } if (d) st.fx = { p, a: d };
  }
  /* geometry: 8x8 ring, larger corners, clockwise from bottom-left */
  const Q = 1.3, W = 6 + 2 * Q;
  const box = i => { const s = Math.floor(i / 7), k = i % 7, a = k ? Q + k - 1 : 0, w = k ? 1 : Q; return s === 0 ? [0, W - a - w, Q, w] : s === 1 ? [a, 0, w, Q] : s === 2 ? [W - Q, a, Q, w] : [W - a - w, W - Q, w, Q] };
  const pc = x => (x / W * 100).toFixed(3) + '%';
  const deed = (v, i) => { const s = B[i], m = v && v.dh ? 2 * (v.last2 ? 2 : 1) : 1; return `<div class="deed"><div class="dh" style="background:${s.k === 'c' ? GC[s.g] : '#3b3e6b'}">${s.k === 'c' ? `<svg viewBox="0 0 24 24">${LM[s.n]}</svg>` : ''}${s.n}</div><table>${s.k === 'c' ? ['Khaali zameen', '1 makaan', '2 makaan', '3 makaan', 'Hotel'].map((t, l) => `<tr class="${v && v.own[i] >= 0 && v.lv[i] === l ? 'on' : ''}"><td>${t}</td><td>${rs(s.r[l] * m)}</td></tr>`).join('') : ['1 ho toh', '2 hon toh', 'Teeno hon toh'].map((t, l) => `<tr><td>${t}</td><td>${rs(s.r[l] * m)}</td></tr>`).join('')}</table></div>` };
  /* ---- Dhamaka screens ---- */
  const canUp = v => v.own.map((o, i) => o === v.me && B[i].k === 'c' && v.lv[i] < 4 && v.cash[v.me] >= B[i].h && (!v.built || GRP(B[i].g).every(j => v.own[j] === v.me)) ? i : -1).filter(i => i >= 0);
  const buyTip = (v, i, sm) => { const s = B[i], L = s.k === 'c' ? GRP(s.g) : B.map((x, j) => x.k === 't' ? j : -1).filter(j => j >= 0), h = L.filter(j => v.own[j] === v.me).length; if (sm) return `Kiraya ${rs(s.r[s.k === 't' ? h : 0] * 2 * (v.last2 ? 2 : 1))} milega${s.k !== 'c' ? '' : h === L.length - 1 ? ' · <b>rang poora!</b>' : ` · is rang ke ${h}/${L.length} aapke`}`; return `Jo yahan rukega, aapko ${rs(s.r[s.k === 't' ? h : 0] * 2 * (v.last2 ? 2 : 1))} dega. ${s.k !== 'c' ? '' : h === L.length - 1 ? '<b>Isse rang poora, kiraya double!</b>' : `Is rang ke ${h}/${L.length} aapke`}` };
  const goalRow = v => v.ms ? `<div class="msn"><span><small>Aapka lakshya</small>${v.ms.t}</span><b>${v.ms.g > 99 ? rs(v.ms.c) : `${v.ms.c}/${v.ms.g}`}</b><em>+${rs(v.ms.r)}</em></div>` : '';
  const cardRow = v => v.jc.length ? `<div class="jgs ${v.turn === v.me && v.phase === 'roll' && !v.used ? 'on' : ''}">${v.jc.map((c, k) => `<button ${A({ local: 'jg', k })}><svg viewBox="0 0 24 24">${JG[c].i}</svg>${JG[c].n}</button>`).join('')}</div>` : '';
  const handRow = v => `<div class="nsx">${goalRow(v)}${cardRow(v)}</div>`;
  const buildBtn = (v, block) => v.dh && canUp(v).length ? `<button class="btn gold ${block ? 'block' : ''}" ${A({ local: 'build' })}>Makaan banao</button>` : '';
  const grabBtns = v => `<button class="btn" ${A({ type: 'skip' })}>Rehne do</button><button class="btn gold" ${A({ type: 'grab' })}>Chheen lo ${rs(v.gp)}</button>`;
  const GIFT = '<svg viewBox="0 0 48 48"><rect x="6" y="20" width="36" height="23" rx="4" fill="var(--b)"/><rect x="3" y="13" width="42" height="10" rx="3.500" fill="var(--b)"/><rect x="3" y="13" width="42" height="10" rx="3.500" fill="#fff" opacity=".22"/><rect x="20" y="13" width="8" height="30" fill="#ffd34d"/><path d="M24 13c-9 0-12-10-5-10 4 0 5 6 5 10zm0 0c9 0 12-10 5-10-4 0-5 6-5 10z" fill="#ffd34d" stroke="#e09a10"/></svg>';
  const boxGrid = v => `<div class="gbs">${v.box.by.map((p, i) => { const t = v.box.tx?.[i], me = v.box.w.includes(v.me); return `<button class="${p >= 0 ? 'tk' : ''} ${t ? t[1] ? 'ok' : 'no' : ''}" style="--b:${GC[(i * 5 + 1) % 6]}" ${p < 0 && me ? A({ type: 'box', i }) : 'disabled'}>${t ? `<b>${t[0]}</b>` : GIFT}${p >= 0 ? `<span class="pav" style="--c:${PC[p]}">${vFace(v, p)}</span><small>${esc(v.names[p])}</small>` : '<small>&nbsp;</small>'}</button>` }).join('')}</div>`;
  const boxCard = v => `<div class="mdl win bxm"><h3>Kismat ka Pitara</h3><p>${v.box.tx ? 'Dekho kisko kya mila!' : v.box.w.includes(v.me) ? `${v.pass && !v.tv ? esc(v.names[v.me]) + ', e' : 'E'}k dibba chuno. Andar kuch bhi ho sakta hai!` : `${v.box.w.map(p => esc(v.names[p])).join(', ')} chun ${v.box.w.length > 1 ? 'rahe hain' : 'raha hai'}…`}</p>${boxGrid(v)}</div>`;
  const introCard = (v, bare) => { const L = `<ol class="itr"><li><span><b>Dice phenko</b> aur board par ghoomo</span></li><li><span>Khaali shehar mile toh <b>khareed lo</b></span></li><li><span>Koi aapke shehar par ruke toh <b>kiraya lo</b></span></li></ol><p>${v.len ? `${v.len} rounds baad` : 'Aakhir mein'} jo sabse ameer, wahi <b>Nagar Seth</b>. ${v.tv ? 'Sab ke paas' : 'Aapke paas'} 2 shehar aur 2 Jugaad card pehle se hain!</p>`; return bare ? `<div class="pdp">${L}</div>${goalRow(v)}` : `<div class="mdl win"><h3>Kaise jeetein?</h3>${L}${v.tv ? '<p class="mut">Phone par "Samajh gaya" dabao</p>' : `${goalRow(v)}<div class="bt"><button class="btn pri block" ${A({ type: 'go' })}>Samajh gaya, shuru karo</button></div>`}</div>` };
  registerGame({
    id: 'nagarseth', name: 'Nagar Seth', cat: 'board', tag: 'Shehar khareedo, kiraya kamao, sabse ameer bano', players: { min: 2, max: 6, def: 4 }, botDelay: 750, pass: true,
    opts: [{ k: 'dh', label: 'Mode', ch: [[1, 'Dhamaka'], [0, 'Classic']], def: 1 }, { k: 'len', label: 'Game kitna lamba', when: o => o.dh, ch: [[6, '6 rounds'], [10, '10 rounds'], [16, '16 rounds'], [0, 'Aakhri tak']], def: 10 }, { k: 'rounds', label: 'Game kitna lamba', when: o => !o.dh, ch: [[12, '12 rounds'], [25, '25 rounds'], [0, 'Aakhri tak']], def: 25 }],
    rules: '<p><b>Ek line mein:</b> dice phenko, shehar khareedo, aur jo aapke shehar par ruke usse kiraya lo. Aakhir mein sabse ameer jeeta.</p><h4>Dhamaka mode</h4><ul><li>Sab ko shuru mein <b>2 shehar</b>, ₹8,000 aur <b>2 Jugaad card</b> milte hain. Har baari mein ek card chala sakte ho aur ek makaan bana sakte ho.</li><li><b>Lakshya:</b> aapko ek chhota kaam milta hai. Poora karo, inaam lo, naya milega.</li><li><b>Kismat ka Pitara:</b> har doosre round mein sab ek saath ek dibba chunte hain. Shehar, paise, card ya patakha!</li><li><b>Kabza:</b> kiraya dene ke baad wo shehar dedh guna daam mein chheen sakte ho. Hotel ko koi nahi chheen sakta.</li><li><b>Mela:</b> saare tax aur jurmaane yahan jama hote hain. Jo Mele par ruka, sab uska.</li><li>Koi beech mein out nahi hota: paise khatam hue toh ₹1,500 ki madad milti hai ("Aakhri tak" ko chhodkar).</li><li>Aakhri 2 rounds mein kiraya double.</li></ul><h4>Classic mode</h4><ul><li>Sab ₹15,000 se shuru karte hain. Do dice phenko aur board par ghoomo.</li><li>Khaali shehar par ruko toh <b>khareed</b> sakte ho. Dusre ke shehar par ruke toh <b>kiraya</b> do.</li><li>Apne shehar par dobara ruko toh ek <b>makaan</b> bana sakte ho. Ek rang ke saare shehar tumhare hon toh kiraya double, aur apni baari par kahin bhi makaan.</li><li>Shuruaat paar karne par ₹2,000. Same dice aaye toh ek aur baari, teen baar aaye toh <b>Hawalat</b>.</li><li>Hawalat se ₹500 dekar ya same dice laakar niklo.</li><li>Paise kam pade toh property aadhe daam mein apne aap bikti hai. Kisi bhi khaane par tap karke uska kiraya dekho, aur apni baari par makaan banao ya becho.</li><li>25 rounds ke baad har round kiraya 15% badhta hai. Rounds khatam hone par sabse zyada daulat wala, ya aakhri bacha player jeeta.</li></ul>',
    setup(cfg) {
      const n = cfg.n, lead = rnd(n), st = { opts: cfg.opts, n, lead, pos: Array(n).fill(0), cash: Array(n).fill(15000), own: Array(28).fill(-1), lv: Array(28).fill(0), jail: Array(n).fill(0), out: Array(n).fill(false), turn: lead, round: 1, phase: 'roll', d: [3, 4], rid: 0, dbl: false, dc: 0, deck: [], card: null, log: '', dir: 1 };
      if (!cfg.opts.dh) return st;
      const Z = v => Array.from({ length: n }, v), lo = shuffle(B.map((s, i) => s.k === 'c' && s.g < 3 ? i : -1).filter(i => i >= 0)), hi = shuffle(B.map((s, i) => s.k === 'c' && s.g >= 3 && s.p <= 2600 ? i : -1).filter(i => i >= 0));
      Object.assign(st, { dh: 1, cash: Z(() => 8000), jc: Z(() => shuffle(JG.map((_, i) => i)).slice(0, 2)), shield: Z(() => 0), boost: Z(() => 0), pot: 1000, ms: Z(() => null), md: Z(() => []), s: Z(() => ({ rent: 0, paid: 0, houses: 0, lap: 0, cards: 0, grab: 0, goals: 0, jail: 0 })), box: null, built: false, used: false, phase: 'intro' });
      for (let p = 0; p < n; p++) { st.own[lo[p]] = p; st.own[hi[p]] = p } for (let p = 0; p < n; p++) newGoal(st, p);
      return st;
    },
    actors(st) { return ['roll', 'buy', 'build', 'grab'].includes(st.phase) ? [st.turn] : st.phase === 'box' ? waiting(st) : st.phase === 'intro' ? st.humans.map((h, i) => h ? i : -1).filter(i => i >= 0) : [] },
    apply(st, p, a) {
      if (st.phase === 'intro') { if (a.type !== 'go') return 'Ek second'; st.phase = 'roll'; return true }
      if (st.phase === 'box') { if (a.type !== 'box' || st.box.by[a.i] !== -1) return 'Ye dibba kisi ne le liya'; pickBox(st, p, a.i); return true }
      if (st.phase === 'grab') {
        if (a.type === 'skip') { st.phase = 'pause'; return true } if (a.type !== 'grab') return 'Abhi ye nahi ho sakta';
        const i = st.pos[p], o = st.own[i], x = grabPrice(st, i); st.cash[p] -= x; st.cash[o] += x; st.own[i] = p; st.s[p].grab++; st.fx = { p, a: -x, o }; st.log = `Kabza! ${st.names[p]} ne ${st.names[o]} se ${B[i].n} chheen liya`; toastAll(st, st.log); st.phase = 'pause'; return true;
      }
      if (st.dh && a.type === 'jg' && st.phase === 'roll') {
        const c = st.jc[p][a.k], nm = st.names[p], x = a.x, foe = x !== p && Number.isInteger(x) && x >= 0 && x < st.n && !st.out[x]; if (c == null) return 'Ye card nahi hai'; if (st.used) return 'Ek baari mein ek hi card';
        if (c === 0) { if (st.jail[p]) return 'Pehle hawalat se niklo'; if (!(Number.isInteger(x) && x >= 2 && x <= 12)) return 'Number chuno'; const u = Math.min(6, x - 1), lo = x - u; st.d = u === lo && u > 1 && u < 6 ? [u + 1, lo - 1] : [u, lo]; st.rid++; st.phase = 'rolled'; st.log = `${nm} ne Jaadui Dice chalaya`; st.fx = null }
        else if (c === 1) { if (st.boost[p]) return 'Pehle se chalu hai'; st.boost[p] = 1; st.log = `${nm} ka agla kiraya double!` }
        else if (c === 2) { if (st.shield[p]) return 'Pehle se chalu hai'; st.shield[p] = 1; st.log = `${nm} ka agla kiraya maaf` }
        else if (c === 3) { if (freeHouse(st, p, x) == null) return 'Apna shehar chuno'; st.log = `${nm} ne ${B[x].n} mein muft makaan banaya` }
        else if (c === 4) { if (!foe) return 'Player chuno'; const y = Math.min(1000, st.cash[x]); st.cash[x] -= y; st.cash[p] += y; st.log = `${nm} ne ${st.names[x]} ki jeb se ${rs(y)} uda liye!`; toastAll(st, st.log) }
        else { if (!foe) return 'Player chuno'; if (st.jail[x]) return 'Wo pehle se hawalat mein hai'; st.pos[x] = 7; st.jail[x] = 1; st.s[x].jail++; st.log = `${nm} ne ${st.names[x]} ko hawalat bhej diya!`; toastAll(st, st.log) }
        st.lj = { c, k: (st.lj?.k || 0) + 1 }; st.jc[p].splice(a.k, 1); st.used = true; st.s[p].cards++; return true;
      }
      if (a.type === 'up' && (st.phase === 'roll' || st.phase === 'build')) { if (!canBuild(st, p, a.i)) return 'Abhi yahan makaan nahi ban sakta'; if (st.dh) { st.s[p].houses++; if (st.phase === 'roll' && !full(st, p, B[a.i].g)) st.built = true } st.cash[p] -= B[a.i].h; st.lv[a.i]++; st.log = `${st.names[p]} ne ${B[a.i].n} mein ${st.lv[a.i] === 4 ? 'hotel' : 'makaan'} banaya`; if (st.phase === 'build') st.phase = 'pause'; return true }
      if (a.type === 'sell' && st.phase === 'roll') { if (st.own[a.i] !== p) return 'Ye aapka nahi'; sellOne(st, a.i); return true }
      if (st.phase === 'roll' && a.type === 'bail' && st.jail[p]) { if (st.cash[p] < 500) return 'Paise kam hain'; st.cash[p] -= 500; if (st.dh) st.pot += 500; st.jail[p] = 0; st.log = `${st.names[p]} ne zamanat di`; return true }
      if (st.phase === 'roll' && a.type === 'roll') { st.d = [1 + rnd(6), 1 + rnd(6)]; st.rid++; st.phase = 'rolled'; st.log = ''; st.fx = null; return true }
      if (st.phase === 'buy' && a.type === 'buy') { const i = st.pos[p]; st.cash[p] -= B[i].p; st.own[i] = p; st.log = `${st.names[p]} ne ${B[i].n} khareeda`; st.phase = 'pause'; if (B[i].k === 'c' && full(st, p, B[i].g)) toastAll(st, `${st.names[p]} ke paas poora set! Kiraya double`); return true }
      if ((st.phase === 'buy' || st.phase === 'build') && a.type === 'skip') { st.phase = 'pause'; st.log = ''; return true }
      return 'Abhi ye nahi ho sakta';
    },
    auto(st) {
      if (st.phase === 'intro') return { delay: 14000, run(st) { st.phase = 'roll' } };
      if (st.phase === 'box') { const W = waiting(st); return W.some(p => !st.humans[p]) ? null : { delay: 15000, run(st) { waiting(st).forEach(p => pickBox(st, p, shuffle(st.box.by.map((x, i) => x < 0 ? i : -1).filter(i => i >= 0))[0])) } } }
      if (st.phase === 'boxed') return { delay: 3800, run(st) { st.box = null; st.phase = 'roll'; goals(st) } };
      if (st.phase === 'rolled') return {
        delay: 760, run(st) {
          const p = st.turn; st.dbl = st.d[0] === st.d[1];
          if (st.jail[p]) { if (st.dbl) { st.jail[p] = 0; st.dbl = false } else if (++st.jail[p] > (st.dh ? 2 : 3)) { st.jail[p] = 0; pay(st, p, 500); if (st.out[p]) { st.phase = 'pause'; return } } else { st.log = `${st.names[p]} hawalat mein hi raha`; st.phase = 'pause'; return } }
          else if (st.dbl && ++st.dc === 3) { toJail(st); st.phase = 'pause'; return }
          st.left = st.d[0] + st.d[1]; st.dir = 1; st.phase = 'move';
        }
      };
      if (st.phase === 'move') return { delay: 165, run(st) { const p = st.turn; if (st.left > 0) { st.pos[p] = (st.pos[p] + st.dir + 28) % 28; if (st.pos[p] === 0 && st.dir > 0) { st.cash[p] += 2000; if (st.dh) st.s[p].lap++; toastAll(st, `${st.names[p]} ko Shuruaat par ₹2,000 mile`) } st.left-- } if (st.left <= 0) land(st) } };
      if (st.phase === 'card') return { delay: 2300, run: useCard };
      if (st.phase === 'pause') return { delay: st.dh ? 1000 : 700, run: endTurn };
      return null;
    },
    bot(st, p) {
      const c = st.cash[p];
      if (st.phase === 'box') return { type: 'box', i: shuffle(st.box.by.map((x, i) => x < 0 ? i : -1).filter(i => i >= 0))[0] };
      if (st.phase === 'grab') { const i = st.pos[p], x = grabPrice(st, i), near = GRP(B[i].g).filter(j => j !== i && st.own[j] !== p).length === 0; return { type: c - x > (near ? 800 : 5000) ? 'grab' : 'skip' } }
      if (st.dh && st.phase === 'roll' && !st.used && Math.random() < .55) {
        const F = alive(st).filter(q => q !== p).sort((a, b) => worth(st, b) - worth(st, a)), H = mine(st, p).filter(i => B[i].k === 'c' && st.lv[i] < 4).sort((a, b) => B[b].p - B[a].p);
        for (let k = 0; k < st.jc[p].length; k++) {
          const j = st.jc[p][k];
          if (j === 0 && !st.jail[p]) { const T = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter(x => { const i = (st.pos[p] + x) % 28; return (st.own[i] < 0 && B[i].p && B[i].p < c - 800) || (B[i].k === 'f' && st.pot > 1800) }); if (T.length) return { type: 'jg', k, x: T[rnd(T.length)] } }
          if (j === 1 && !st.boost[p] || j === 2 && !st.shield[p]) return { type: 'jg', k };
          if (j === 3 && H.length) return { type: 'jg', k, x: H[0] };
          if (j === 4 && st.cash[F[0]] > 400) return { type: 'jg', k, x: F[0] };
          if (j === 5) { const t = F.find(q => !st.jail[q]); if (t != null) return { type: 'jg', k, x: t } }
        }
      }
      if (st.phase === 'buy') { const i = st.pos[p], s = B[i], need = s.k === 'c' && GRP(s.g).filter(j => st.own[j] === p).length; return { type: c - s.p >= (need ? 300 : 1200) ? 'buy' : 'skip' } }
      if (st.phase === 'build') return c - B[st.pos[p]].h > 1500 ? { type: 'up', i: st.pos[p] } : { type: 'skip' };
      const u = B.map((_, i) => i).filter(i => canBuild(st, p, i) && c - B[i].h > 2800).sort((a, b) => st.lv[a] - st.lv[b] || B[b].p - B[a].p)[0]; if (u != null) return { type: 'up', i: u };
      if (st.jail[p] && c > 2500 && st.round < 12) return { type: 'bail' };
      return { type: 'roll' };
    },
    view(st, me) { return { ...(st.dh ? { dh: 1, len: st.opts.len, last2: last2(st), pot: st.pot, lj: st.lj, br: st.br || 0, gn: st.s.reduce((a, x) => a + x.goals, 0), jc: st.jc[me] || [], jn: st.jc.map(x => x.length), shield: st.shield, boost: st.boost, built: st.built, used: st.used, gp: st.phase === 'grab' ? grabPrice(st, st.pos[st.turn]) : 0, ms: st.ms[me] ? { t: MS[st.ms[me].i][0], c: Math.max(0, MS[st.ms[me].i][2](st, me) - st.ms[me].b), g: MS[st.ms[me].i][1], r: MS[st.ms[me].i][3] } : null, box: st.box ? { by: st.box.by, tx: st.box.tx, w: waiting(st) } : null, tt: st.phase === 'over' ? titles(st) : null } : {}), pos: st.pos, cash: st.cash, own: st.own, lv: st.lv, jail: st.jail, out: st.out, turn: ['over', 'intro', 'box', 'boxed'].includes(st.phase) ? -1 : st.turn, round: st.round, rounds: st.dh ? st.opts.len : st.opts.rounds, phase: st.phase, d: st.d, rid: st.rid, card: st.card, log: st.log, fx: st.fx, dbl: st.dbl, over: st.phase === 'over', win: st.win, worth: st.cash.map((_, p) => st.out[p] ? 0 : worth(st, p)), toasts: st.toasts } },
    render(v, ctx) {
      const pv = ctx.prev, mine = v.turn === v.me; showToasts(v); if (pv && v.phase !== pv.phase) { if (v.phase === 'box') sfx('kismat'); else if (v.phase === 'boxed') { sfx('reveal'); if (v.box.tx.some((t, i) => !t[1] && v.box.by[i] >= 0)) sfx('blast', { d: .7 }) } }
      if (pv && v.dh) {
        if (v.gn > pv.gn) sfx('goal', { d: .5 }); if (v.br > pv.br) sfx('sad', { d: .7 }); if (v.last2 && !pv.last2) sfx('final');
        if (v.lj && v.lj.k !== pv.lj?.k) sfx(['magic', 'magic', 'shield', 'magic', 'steal', ''][v.lj.c]); if (v.shield.some((x, p) => !x && pv.shield[p])) sfx('shield');
      } if (pv && v.phase === 'box' && v.box.by + '' !== pv.box?.by + '') sfx('pop');
      if (pv) { if (pv.rid !== v.rid) sfx('dice'); else if (pv.pos + '' !== v.pos + '') sfx('step', { r: 1 + (v.pos[v.turn] || 0) % 7 * .035 });
        const nf = v.fx && JSON.stringify(v.fx) !== JSON.stringify(pv.fx), D = { d: .1 };
        if (v.out + '' !== pv.out + '') sfx('lose'); else if (v.jail.some((j, p) => j && !pv.jail[p])) sfx('siren'); else if (v.jail.some((j, p) => !j && pv.jail[p] && !v.out[p])) sfx('free'); else if (v.lv.some((l, i) => l > pv.lv[i])) sfx('build'); else if (v.phase !== 'boxed' && v.own.some((o, i) => o >= 0 && o !== pv.own[i])) { const i = v.own.findIndex((o, i) => o >= 0 && o !== pv.own[i]), k = pv.own[i] >= 0 ? 'grab' : { Railway: 'train', Airport: 'plane', Bandargah: 'ship' }[B[i].n]; if (k) sfx(k); if (k !== 'grab') sfx('cash', k ? { d: .1, v: .6 } : {}) } else if (nf) { const s = v.fx.o == null && v.phase === 'pause' ? B[v.pos[v.fx.p]] : {}; sfx(s.k === 'f' ? 'mela' : s.k === 'x' ? 'stamp' : v.fx.a < 0 ? 'pay' : 'cash', D) } else if (v.phase === 'card' && pv.phase !== 'card') sfx('kismat', D); else if (v.pos.some((x, p) => x === 0 && pv.pos[p] === 27)) sfx('cash', D);
        if (v.fx && v.fx.a < 0 && !(pv.fx && pv.rid === v.rid)) setTimeout(() => { const el = $$('.pl', ctx.el), at = p => v.pass ? el[p] : p === v.me ? el[el.length - 1] : el[(p - v.me + v.n) % v.n - 1]; flyCoins($('.pav', at(v.fx.p)), v.fx.o != null ? $('.pav', at(v.fx.o)) : $('.nctr', ctx.el), 5) }, 60) }
      const ICO = { s: '<path d="M4 12h13M11 5l7 7-7 7" fill="none" stroke="#1f9d61" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>', j: '<path d="M4 3h16v18H4z" fill="#d8d6ee"/><path d="M8 3v18M12 3v18M16 3v18" stroke="#4b4f82" stroke-width="2"/>', f: '<circle cx="12" cy="11" r="8" fill="none" stroke="#e0559a" stroke-width="2"/><path d="M12 3v16M4 11h16M6.500 5.500l11 11M17.500 5.500l-11 11" stroke="#f0a020" stroke-width="1.300"/><path d="M12 11l-5 11h10z" fill="none" stroke="#5b4bd1" stroke-width="2"/>', g: '<path d="M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5z" fill="#2f7de1"/><path d="M12 7l1.500 3.200 3.500.4-2.600 2.400.7 3.500-3.100-1.700-3.100 1.700.7-3.500L7 10.600l3.500-.4z" fill="#ffd34d"/>', q: '<path d="M8.500 9a3.600 3.600 0 1 1 5.500 3c-1.300.9-2 1.500-2 3.200" fill="none" stroke="#f0901a" stroke-width="3" stroke-linecap="round"/><circle cx="12" cy="19.500" r="1.900" fill="#f0901a"/>', x: '<path d="M5 3h14v18l-2.500-2-2.200 2-2.300-2-2.300 2-2.200-2L5 21z" fill="#ffe3e6" stroke="#d3173b" stroke-width="1.500"/><path d="M8.500 8h7M8.500 12h7" stroke="#d3173b" stroke-width="1.700"/>', Railway: '<rect x="5" y="3" width="14" height="14" rx="4" fill="#d3483a"/><path d="M8 6.500h8v4H8z" fill="#dff1ff"/><circle cx="8.700" cy="14" r="1.300" fill="#ffd34d"/><circle cx="15.300" cy="14" r="1.300" fill="#ffd34d"/><path d="M7 21l2-3.500h6l2 3.500" fill="none" stroke="#3b3e6b" stroke-width="2"/>', Airport: '<path d="M21 13.500L13.500 10V4.500a1.500 1.500 0 0 0-3 0V10L3 13.500V16l7.500-2v4l-2 1.700V21l3.500-1 3.500 1v-1.300l-2-1.700v-4l7.500 2z" fill="#2f7de1"/>', Bandargah: '<path d="M2 14h20l-3 6H5z" fill="#1f6f8b"/><path d="M6 14V8h5v6zM12 14V5h5v9z" fill="#f08a24"/><path d="M2 22c2-1.500 4-1.500 6 0 2-1.500 4-1.500 6 0 2-1.500 4-1.500 6 0" fill="none" stroke="#38a9dc" stroke-width="1.600"/>' };
      const stat = () => `<div class="nsb">${B.map((s, i) => { const [x, y, w, h] = box(i), sd = Math.floor(i / 7), cn = i % 7 === 0; return `<div class="nc ${cn ? 'cn' : 'sd' + sd}" style="left:${pc(x)};top:${pc(y)};width:${pc(w)};height:${pc(h)};--g:${s.k === 'c' ? GC[s.g] : 'transparent'}">${s.k === 'c' ? `<i class="gs"></i><svg viewBox="0 0 24 24">${LM[s.n]}</svg>` : `<svg viewBox="0 0 24 24">${ICO[s.n] || ICO[s.k]}</svg>`}<b>${s.n}</b>${s.p ? `<small>${s.p / 1000}k</small>` : s.a ? `<small>-${s.a / 1000}k</small>` : ''}</div>` }).join('')}</div>`;
      const cells = B.map((s, i) => { const [x, y, w, h] = box(i), o = v.own[i], l = v.lv[i]; return `<div class="nt sd${Math.floor(i / 7)} ${o >= 0 ? 'own' : ''}" ${A({ local: 'cell', i })} style="left:${pc(x)};top:${pc(y)};width:${pc(w)};height:${pc(h)};${o >= 0 ? `--o:${PC[o]}` : ''}">${o >= 0 ? '<i class="ow"></i>' : ''}${l ? `<span class="hs">${l === 4 ? useSVG('ht') : useSVG('hs').repeat(l)}</span>` : ''}</div>` }).join('');
      const toks = v.pos.map((i, p) => { if (v.out[p]) return ''; const g = v.pos.map((x, q) => x === i && !v.out[q] ? q : -1).filter(q => q >= 0), k = g.indexOf(p), n = g.length, [x, y, w, h] = box(i), z = n > 2 ? .44 : .54; const cx = x + w / 2 + (n > 1 ? ((k % 3) - (Math.min(n, 3) - 1) / 2) * .3 : 0), cy = y + h / 2 + (n > 3 ? (k > 2 ? .26 : -.18) : 0); return `<svg class="tok" data-id="n${p}" style="--c:${PC[p]};width:${pc(z)};height:${pc(z * 1.3)};left:${pc(cx - z / 2)};top:${pc(cy - z * .72)};z-index:${p === v.turn ? 30 : 20 + p};pointer-events:none"><use href="#tok"/></svg>` }).join('');
      const nm = v.turn >= 0 ? esc(v.names[v.turn]) : '', i = v.turn >= 0 ? v.pos[v.turn] : 0;
      const dice = `<div class="nd">${diceHTML(v.d[0], v.phase === 'rolled', 38)}${diceHTML(v.d[1], v.phase === 'rolled', 38)}</div>`;
      const ctr = v.phase === 'grab' ? `${deed(v, i)}<div class="nlog">${esc(v.log || '')}</div>` : v.phase === 'buy' || v.phase === 'build' ? deed(v, i) : v.phase === 'card' && v.card != null ? `<div class="kc"><svg viewBox="0 0 24 24">${ICO.q}</svg><b>Kismat</b><p>${CARDS[v.card][0]}</p></div>` : `<div class="nl">Nagar Seth</div>${v.dh ? `<div class="pot">Mela inaam <b>${rs(v.pot)}</b></div>` : ''}${dice}<div class="nlog">${esc(v.log || '')}</div>`;
      boardView(v, ctx, {
        k: 'ns', key: 'n', cls: 'nsw', static: stat, dyn: [cells, toks, `<div class="nctr">${ctr}</div>`],
        players: v.cash.map((c, p) => ({ turn: v.turn === p, out: v.out[p], sub: v.out[p] ? 'Diwaliya' : rs(c) + (v.jail[p] ? ' · jail' : '') + (v.dh && !v.out[p] ? `<span class="bfs">${v.boost[p] ? '<i class="bf">x2</i>' : ''}${v.shield[p] ? '<i class="bf g">Maaf</i>' : ''}${v.round > 1 && v.worth[p] === Math.max(...v.worth) ? '<i class="bf k">No.1</i>' : ''}</span>` : '') })),
        msg: v.over || v.turn < 0 ? '' : v.phase === 'grab' ? (mine ? `${B[i].n} chheen lo? Phir kiraya aapko milega` : `${nm} soch raha hai…`) : v.phase === 'buy' ? (mine ? v.dh ? buyTip(v, i, 1) : `${B[i].n} khareedna hai?` : `${nm} ki baari`) : v.phase === 'build' ? (mine ? `${B[i].n} mein ${v.lv[i] === 3 ? 'hotel' : 'makaan'} banayein?` : `${nm} ki baari`) : `Round ${v.round}${v.rounds ? '/' + v.rounds : ''} · ${mine ? (v.pass ? nm + ' ki baari' : 'Aapki baari') : nm + ' ki baari'}`,
        bar: (v.dh && !v.tv ? handRow(v) : '') + (!mine ? v.dh ? '<div class="nsh"></div>' : '' : v.phase === 'grab' ? grabBtns(v) : v.phase === 'buy' ? `<button class="btn" ${A({ type: 'skip' })}>Rehne do</button><button class="btn gold" ${A({ type: 'buy' })}>Khareedo ${rs(B[i].p)}</button>` : v.phase === 'build' ? `<button class="btn" ${A({ type: 'skip' })}>Rehne do</button><button class="btn gold" ${A({ type: 'up', i })}>Banao ${rs(B[i].h)}</button>` : v.phase === 'roll' ? `${v.jail[v.me] ? `<button class="btn" ${A({ type: 'bail' })}>Zamanat ₹500</button>` : ''}${buildBtn(v)}<button class="btn pri" ${A({ type: 'roll' })}>Dice phenko</button>` : ''),
        overlay: v.phase === 'intro' ? introCard(v) : v.box ? boxCard(v) : v.over ? winOverlay(v, ctx, `${esc(v.names[v.win])} bana Nagar Seth!`, scoreTable(v.dh ? ['Player', 'Khitaab', 'Kul daulat'] : ['Player', 'Cash', 'Kul daulat'], v.names.map((n, p) => [p, n]).sort((a, b) => v.worth[b[0]] - v.worth[a[0]]).map(([p, n]) => [esc(n), v.dh ? v.tt[p] : rs(v.cash[p]), v.out[p] ? 'Diwaliya' : `<b>${rs(v.worth[p])}</b>`])), v.win === v.me || v.pass) : ''
      });
    },
    pad(v, mine) {
      if (v.phase === 'intro') return { sub: rs(v.cash[v.me]), title: 'Kaise jeetein?', hide: 1, on: 1, body: introCard(v, 1), btns: `<button class="btn pri block" ${A({ type: 'go' })}>Samajh gaya, shuru karo</button>` };
      if (v.box) { const w = v.box.w.includes(v.me), k = v.box.by.indexOf(v.me); return { sub: rs(v.cash[v.me]), title: v.box.tx ? (k < 0 ? 'Pitara khul gaya' : `Aapko mila: ${v.box.tx[k][0]}`) : w ? 'Ek dibba chuno!' : 'Baaki log chun rahe hain…', hide: 1, on: w, body: boxGrid(v) } }
      const i = v.turn >= 0 ? v.pos[v.turn] : 0, my = v.own.map((o, j) => o === v.me ? j : -1).filter(j => j >= 0), D = v.d, buy = mine && (v.phase === 'buy' || v.phase === 'build');
      const grab = mine && v.phase === 'grab', card = v.phase === 'card' && v.card != null && mine ? `<div class="kc"><b>Kismat</b><p>${CARDS[v.card][0]}</p></div>` : '';
      return {
        sub: v.out[v.me] ? 'Diwaliya' : rs(v.cash[v.me]) + (v.jail[v.me] ? ' · hawalat mein' : ''), win: v.over ? v.names[v.win] : '',
        title: grab ? `${B[i].n} chheen lo?` : buy ? v.phase === 'buy' ? `${B[i].n} khareedna hai?` : `${B[i].n} mein ${v.lv[i] === 3 ? 'hotel' : 'makaan'} banayein?` : '',
        body: grab ? `${deed(v, i)}<p class="pdl">Chheen liya toh agla kiraya aapko milega.</p>` : buy ? `${deed(v, i)}${v.dh && v.phase === 'buy' ? `<p class="pdl">${buyTip(v, i)}</p>` : ''}` : (v.dh ? goalRow(v) + cardRow(v) : '') + `${card || (v.log ? `<p class="pdl">${esc(v.log)}</p>` : '')}${my.length ? `<div class="pdp"><small>Aapke shehar${mine && v.phase === 'roll' ? ' (tap karke makaan banao ya becho)' : ''}</small><div>${my.map(j => `<button ${A({ local: 'cell', i: j })} style="--g:${B[j].k === 'c' ? GC[B[j].g] : '#3b3e6b'}">${B[j].n}${v.lv[j] ? ` <em>${v.lv[j] === 4 ? 'Hotel' : v.lv[j] + ' ghar'}</em>` : ''}</button>`).join('')}</div></div>` : ''}`,
        btns: grab ? grabBtns(v) : buy ? `<button class="btn" ${A({ type: 'skip' })}>Rehne do</button><button class="btn gold" ${v.phase === 'buy' ? A({ type: 'buy' }) + `>Khareedo ${rs(B[i].p)}` : A({ type: 'up', i }) + `>Banao ${rs(B[i].h)}`}</button>`
          : `${mine && v.phase === 'roll' && v.jail[v.me] ? `<button class="btn block" ${A({ type: 'bail' })}>Zamanat ₹500</button>` : ''}${mine ? buildBtn(v, 1) : ''}${padDice(v, mine, D, v.phase === 'rolled')}`
      };
    },
    async local(a, v) {
      const my1 = v.turn === v.me && v.phase === 'roll', opts = (L) => `<div class="pks ${L.length > 6 ? 'x3' : ''}">${L.map(([k, t, u]) => `<button data-i="${k}">${t}${u ? `<small>${u}</small>` : ''}</button>`).join('')}</div>`;
      if (a.local === 'jg') {
        const c = v.jc[a.k], j = JG[c]; if (!j) return; const can = my1 && !v.used, L = c === 0 ? [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(x => { const q = (v.pos[v.me] + x) % 28; return [x + 10, x, B[q].n] }) : c === 3 ? v.own.map((o, q) => o === v.me && B[q].k === 'c' && v.lv[q] < 4 ? [q + 10, B[q].n, `kiraya ${rs(B[q].r[v.lv[q] + 1] * 2)}`] : null).filter(Boolean) : c > 3 ? v.names.map((n, q) => q !== v.me && !v.out[q] && !(c === 5 && v.jail[q]) ? [q + 10, esc(n), rs(v.cash[q])] : null).filter(Boolean) : null;
        const note = can ? '' : `<p class="mut">${v.used && my1 ? 'Is baari ek card chal chuka hai.' : 'Apni baari par, dice se pehle chalao.'}</p>`;
        const r = await modal({ title: j.n, html: `<p>${j.d}</p>${note}${can && L ? opts(L) : ''}`, buttons: can && !L ? [{ label: 'Abhi nahi' }, { label: 'Chalao', cls: 'gold' }] : [{ label: 'Band karo' }] });
        if (!can || r < 1) return; act(L ? { type: 'jg', k: a.k, x: r - 10 } : { type: 'jg', k: a.k }); return;
      }
      if (a.local === 'build') { const L = canUp(v), r = await modal({ title: 'Kahan makaan banayein?', html: opts(L.map(q => [q + 10, `${B[q].n} · ${rs(B[q].h)}`, `kiraya ${rs(B[q].r[v.lv[q]] * 2)} se ${rs(B[q].r[v.lv[q] + 1] * 2)}`])), buttons: [{ label: 'Band karo' }] }); if (r > 9) act({ type: 'up', i: r - 10 }); return }
      const i = a.i, s = B[i]; if (s.k !== 'c' && s.k !== 't') { const D = { s: 'Yahan se guzarne par ₹2,000 milte hain.', j: 'Sirf ghoomne aaye ho toh kuch nahi hota.', f: v.dh ? `Yahan ruke toh saara inaam aapka: <b>${rs(v.pot)}</b>` : 'Aaram karo, kuch nahi dena.', g: 'Yahan ruke toh seedha Hawalat.', q: 'Kismat ka card khulta hai, achha ya bura.', x: `${rs(s.a || 0)} bharna padta hai.` }; modal({ title: s.n, html: D[s.k] }); return }
      const o = v.own[i], my = o === v.me && v.turn === v.me && v.phase === 'roll', b = [{ label: 'Band karo' }], acts = [null];
      if (my) { b.push({ label: `Becho ${rs((v.lv[i] ? s.h : s.p) / 2)}`, cls: 'red' }); acts.push({ type: 'sell', i }); if (s.k === 'c' && v.lv[i] < 4 && (v.dh && !v.built || GRP(s.g).every(j => v.own[j] === v.me))) { b.push({ label: `Banao ${rs(s.h)}`, cls: 'gold' }); acts.push({ type: 'up', i }) } }
      const r = await modal({ title: s.n, html: `${deed(v, i)}<p>Daam ${rs(s.p)}${s.h ? ` · Makaan ${rs(s.h)}` : ''}<br>Maalik: <b>${o < 0 ? 'Koi nahi' : esc(v.names[o])}</b></p>`, buttons: b }); if (r > 0) act(acts[r]);
    }
  });
})();
