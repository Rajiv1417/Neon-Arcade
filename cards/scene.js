/* Faces, textures, per-game scenes, city landmarks — all original vector art */
'use strict';
const uri = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;

/* ---------- cartoon faces ---------- */
/* [skin, hair, hair colour, shirt, extra] */
const FACES = [
  ['#e8b48a', 'short', '#2a1a14', '#2f7de1', ''], ['#f2c9a2', 'long', '#3a2018', '#e0559a', 'bindi'], ['#c98d60', 'quiff', '#191318', '#1f9d61', 'beard'], ['#e3aa7c', 'bun', '#2b1712', '#f0a020', 'earring'],
  ['#d9a075', 'side', '#4a2c1a', '#8b5cf6', 'glasses'], ['#f0c39a', 'bob', '#1d1418', '#e5484d', 'bindi'], ['#b97c50', 'curly', '#17110f', '#f08a24', 'tache'], ['#d39a6c', 'braid', '#23140f', '#1f7fa8', 'bindi'],
  ['#edbd92', 'bald', '#777', '#3b3e6b', 'greybeard'], ['#e6b288', 'grey', '#d9d6de', '#b0467a', 'glasses'], ['#dba277', 'cap', '#2a1a14', '#e5484d', ''], ['#f4cda8', 'pony', '#5a3220', '#2fa866', '']
];
const BOTF = { Aarav: 0, Priya: 1, Kabir: 2, Meera: 3, Vikram: 6, Anaya: 5, Rohan: 4, Isha: 7 };
const faceOf = n => BOTF[n] ?? [...(n || '?')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 12;
const HAIR = {
  back: { long: 'M13 21c0-10 5-14 11-14s11 4 11 14v17H13z', bob: 'M11 20c0-10 5-14 13-14s13 4 13 14v13H11z', braid: 'M13 20c0-9 5-13 11-13s11 4 11 13v6H13zM33 24c5 3 4 11 1 17l-4-2c2-5 2-10-1-13z', pony: 'M31 10c8-2 11 8 7 19l-4-1c1-7 0-10-5-12z' },
  front: {
    short: 'M14 20c-1-9 4-13 10-13s11 4 10 13c-1-4-3-6-5-7-5 2-11 1-13 3-1 1-2 2-2 4z', long: 'M14 21c0-9 4-13 10-13s10 4 10 13c-2-5-5-7-9-9-3 3-8 4-11 9z', quiff: 'M14 19c-1-5 0-9 3-11 2-4 13-5 16 0 2 2 2 7 1 11-1-3-2-5-4-6-5 1-9 0-12-1-2 2-3 4-4 7z',
    bun: 'M24 1.500a4.500 4.500 0 0 1 3 7.800c5 1 8 5 7 12-2-5-5-8-10-8s-8 3-10 8c-1-7 2-11 7-12a4.500 4.500 0 0 1 3-7.800z', side: 'M14 20c-1-9 4-13 10-13s11 4 10 13c-1-3-2-5-3-6-6 0-10-1-13-3-1 3-3 5-4 9z', bob: 'M14 22c-1-10 4-14 10-14s11 4 10 14c-1-4-1-6-2-7H16c-1 1-1 3-2 7z',
    curly: 'M13 19a4 4 0 0 1 2-6 5 5 0 0 1 5-5 5 5 0 0 1 8 0 5 5 0 0 1 5 5 4 4 0 0 1 2 6c-1 1-2 0-2-2-2-1-3-3-3-3-4 2-9 2-12 0 0 0-1 2-3 3 0 2-1 3-2 2z', braid: 'M14 21c0-9 4-13 10-13s10 4 10 13c-2-5-6-8-10-10-4 2-8 5-10 10z', bald: 'M14 22c-1-2-1-4 0-6l1.500 6zM34 22c1-2 1-4 0-6l-1.500 6z',
    grey: 'M13 23c-2-11 4-16 11-16s13 5 11 16c-1-5-3-7-5-8-5 1-9 1-12 0-2 1-4 3-5 8z', cap: 'M13.500 17c0-7 4-10.500 10.500-10.500S34.500 10 34.500 17zM12 17h27c0 2.500-3 3-6 2.500-6-1-13-1-19 0-1.500 0-2-1-2-2.500z', pony: 'M14 20c-1-9 4-13 10-13s11 4 10 13c-1-4-4-6-7-7-4 3-11 2-13 7z'
  }
};
function faceSVG(i, bg = '#cfd0f3') {
  const [sk, h, hc, sh, x] = FACES[(i % 12 + 12) % 12], cap = h === 'cap' ? '#e5484d' : hc;
  return `<svg class="fc" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="${bg}"/><circle cx="24" cy="15" r="20" fill="#fff" opacity=".2"/><g style="clip-path:circle(24px at 24px 24px)">${HAIR.back[h] ? `<path d="${HAIR.back[h]}" fill="${hc}"/>` : ''}<path d="M5 49c1-9 7-12 19-12s18 3 19 12z" fill="${sh}"/><path d="M20 31h8v6a4 4 0 0 1-8 0z" fill="${sk}"/><path d="M20 33c2 2 6 2 8 0v2.500c-2 1.500-6 1.500-8 0z" fill="#0002"/><circle cx="14.300" cy="22.500" r="2.400" fill="${sk}"/><circle cx="33.700" cy="22.500" r="2.400" fill="${sk}"/><path d="M14.500 19c0-7 4-10 9.500-10s9.500 3 9.500 10c0 8-4 14-9.500 14s-9.500-6-9.500-14z" fill="${sk}"/>${x === 'beard' || x === 'greybeard' ? `<path d="M14.700 21c1 3 2.300 4 4 4 1.500-1.500 9-1.500 10.600 0 1.700 0 3-1 4-4 .3 8-4 13.500-9.300 13.500S14.400 29 14.700 21z" fill="${x === 'beard' ? hc : '#dcd9e2'}"/>` : ''}<path d="${HAIR.front[h]}" fill="${cap}"/>${h === 'cap' ? '<circle cx="24" cy="12" r="2.600" fill="#fff"/>' : ''}<g fill="#241a1a"><ellipse cx="20" cy="21.500" rx="1.500" ry="1.900"/><ellipse cx="28" cy="21.500" rx="1.500" ry="1.900"/></g><circle cx="20.600" cy="20.800" r=".55" fill="#fff"/><circle cx="28.600" cy="20.800" r=".55" fill="#fff"/><path d="M18 18.300c1-.8 2.600-.8 3.600-.1M26.400 18.200c1-.7 2.600-.7 3.600.1" stroke="${h === 'grey' || h === 'bald' ? '#8a8790' : hc}" stroke-width="1" fill="none" stroke-linecap="round"/><circle cx="17.300" cy="25.500" r="1.900" fill="#ff6b6b" opacity=".28"/><circle cx="30.700" cy="25.500" r="1.900" fill="#ff6b6b" opacity=".28"/><path d="M20.700 27.200c2 2 4.600 2 6.600 0" stroke="#8c2f2f" stroke-width="1.400" fill="#fff" stroke-linecap="round"/>${x === 'tache' ? `<path d="M18.800 26.300c2-2.300 4.200-1.600 5.200-.7 1-.9 3.200-1.600 5.200.7-2 .9-3.900.8-5.200 0-1.300.8-3.200.9-5.200 0z" fill="${hc}"/>` : ''}${x === 'bindi' ? '<circle cx="24" cy="16.500" r="1.100" fill="#d3173b"/>' : ''}${x === 'earring' || x === 'bindi' ? '<circle cx="14" cy="26" r="1.200" fill="#ffc83d"/><circle cx="34" cy="26" r="1.200" fill="#ffc83d"/>' : ''}${x === 'glasses' ? '<g fill="#ffffff40" stroke="#2b2440" stroke-width="1.100"><circle cx="20" cy="21.700" r="3.400"/><circle cx="28" cy="21.700" r="3.400"/><path d="M23.400 21.500h1.200" /></g>' : ''}</g></svg>`;
}
const myFace = () => store.get('face', null) ?? faceOf(store.get('name', ''));
const vFace = (v, p) => faceSVG(v.faces?.[p] ?? faceOf(v.names[p]), PC[p % 6]);

/* ---------- textures (drawn once by the browser, then cached) ---------- */
const wood = (a, b, f, seed, op = .5) => uri(`<svg xmlns="http://www.w3.org/2000/svg" width="420" height="420"><filter id="w" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${f}" numOctaves="4" seed="${seed}" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .3  0 0 0 0 .12  0 0 0 0 .02  1.900 0 0 0 -.62"/></filter><rect width="420" height="420" fill="${a}"/><g opacity="${op}"><rect width="420" height="420" fill="${b}" style="mix-blend-mode:multiply" opacity=".12"/><rect width="420" height="420" filter="url(#w)"/></g></svg>`);
const cloth = (a, op) => uri(`<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"><filter id="w" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .9 0 0 0 -.25"/></filter><rect width="180" height="180" fill="${a}"/><rect width="180" height="180" filter="url(#w)" opacity="${op}"/></svg>`);
/* jaali lattice */
const jaali = (c, o, s = 72) => uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 72 72"><g fill="none" stroke="${c}" stroke-opacity="${o}" stroke-width="1.600"><path d="M36 6l9 21 21 9-21 9-9 21-9-21-21-9 21-9z"/><circle cx="36" cy="36" r="9"/><path d="M0 0l14 14M72 0L58 14M0 72l14-14M72 72L58 58M0 14A14 14 0 0 0 14 0M58 0a14 14 0 0 0 14 14M0 58a14 14 0 0 1 14 14M58 72a14 14 0 0 1 14-14"/></g></svg>`);
const cloud = (x, y, s, o) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity="${o}"><ellipse cx="0" cy="0" rx="34" ry="15"/><circle cx="-12" cy="-10" r="14"/><circle cx="9" cy="-14" r="18"/><circle cx="26" cy="-4" r="11"/></g>`;
const hill = (y, a, c) => `<path d="M0 ${y}C60 ${y - a} 110 ${y - a} 180 ${y}S310 ${y + a} 400 ${y - a * .6}V800H0z" fill="${c}"/>`;
const leaf = (x, y, r, s, c) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 0C30-34 82-34 118 0 82 34 30 34 0 0z" fill="${c}"/><path d="M4 0h106M30 0l16-16M30 0l16 16M56 0l16-17M56 0l16 17M82 0l12-12M82 0l12 12" stroke="#0002" stroke-width="3" fill="none"/></g>`;
const bldg = (x, w, h, c) => `<rect x="${x}" y="${800 - h}" width="${w}" height="${h}" fill="${c}"/>${Array.from({ length: Math.floor(h / 26) * Math.floor(w / 15) }, (_, i) => { const n = Math.floor(w / 15); return (i * 7 + x) % 3 ? `<rect x="${x + 5 + (i % n) * 14}" y="${808 - h + Math.floor(i / n) * 24}" width="7" height="11" fill="#fff3b8" opacity=".55"/>` : '' }).join('')}`;
const page = (top, bot, art) => uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 800" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bot}"/></linearGradient></defs><rect width="400" height="800" fill="url(#g)"/>${art}</svg>`);
const SCENES = {
  nagarseth: () => page('#8fd0f5', '#ffe3b5', `<circle cx="312" cy="170" r="42" fill="#fff4c4"/>${cloud(70, 210, 1, .8)}${cloud(300, 250, .7, .7)}${bldg(0, 62, 190, '#c98f74')}${bldg(70, 44, 250, '#b97a66')}${bldg(286, 48, 230, '#b97a66')}${bldg(340, 60, 170, '#c98f74')}<path d="M130 800V690h20c0-44 20-62 50-74 30 12 50 30 50 74h20v110z" fill="#e9b98d"/><path d="M198 596h4v24h-4z" fill="#a85c3f"/><path d="M182 800v-56a18 18 0 0 1 36 0v56z" fill="#a85c3f"/><rect y="782" width="400" height="18" fill="#8f5b45"/>`),
  ludo: () => page('#7cc8fb', '#d8f1ff', `${cloud(60, 120, .9, .9)}${cloud(330, 185, 1.1, .85)}${cloud(150, 640, .8, .7)}${hill(720, 40, '#9bdc8f')}${hill(755, 26, '#6fc271')}`),
  snakes: () => page('#c8f0c6', '#5fb87a', `${leaf(-20, 120, 24, 1.1, '#4fa866')}${leaf(420, 150, 160, 1.200, '#3f9a5c')}${leaf(-14, 700, -28, 1.500, '#2f8a52')}${leaf(416, 690, 212, 1.600, '#2a8049')}${leaf(-20, 780, -8, 1.700, '#3f9a5c')}${leaf(420, 780, 188, 1.500, '#4fa866')}`),
  word: () => page('#8ec9fb', '#e6f5ff', `<circle cx="70" cy="150" r="30" fill="#fff4c4"/>${cloud(310, 150, 1, .9)}${cloud(60, 390, .8, .7)}${cloud(350, 430, .7, .7)}`),
  bingo: () => page('#ffc4dc', '#ffe9c9', Array.from({ length: 46 }, (_, i) => `<rect x="${(i * 97) % 400}" y="${(i * 173) % 800}" width="9" height="15" rx="2" fill="${['#e5484d', '#2f7de1', '#1f9d61', '#f0a020', '#8b5cf6'][i % 5]}" opacity=".32" transform="rotate(${i * 41} ${(i * 97) % 400} ${(i * 173) % 800})"/>`).join('')),
  dots: () => `linear-gradient(#5b8fd433 1px,transparent 1px) 0 0/100% 26px,linear-gradient(90deg,transparent 33px,#e5484d55 33px,#e5484d55 35px,transparent 35px),linear-gradient(#fffdf4,#f6f1de)`,
  ttt: () => `${jaali('#8a4b1c', .09)},linear-gradient(#ffe6c9,#ffc9a3)`,
  chess: () => `${jaali('#6b3a1c', .1)},linear-gradient(#f3e2c7,#d9b98e)`,
  carrom: () => `${jaali('#7a2f1c', .1)},linear-gradient(#f6d9b8,#dca779)`,
  teenpatti: () => `${jaali('#ffd98a', .13)},radial-gradient(circle at 50% 40%,#a83348,#6d1730)`,
  callbreak: () => `${jaali('#cfe0ff', .1)},radial-gradient(circle at 50% 40%,#43589c,#232f66)`,
  klondike: () => `${jaali('#0e5a3c', .1)},linear-gradient(#d3efdf,#9fd4b8)`,
  freecell: () => `${jaali('#125b94', .1)},linear-gradient(#d5ecfa,#a3cfec)`,
  spider: () => `${jaali('#4b2a7a', .1)},linear-gradient(#e6daf8,#c2abe8)`,
  bowling: () => `radial-gradient(circle at 50% 25%,#1b0e4a,#070516)`,
  cyberdrift: () => `radial-gradient(circle at 50% 20%,#2d0a5e,#090421)`
};
const DARKS = ['teenpatti', 'callbreak', 'bowling', 'cyberdrift'];
const _sc = {};
function setScene(id) { const a = $('#app'), f = SCENES[id]; a.classList.toggle('scene', !!f); a.classList.toggle('dk', DARKS.includes(id)); a.style.background = f ? (_sc[id] = _sc[id] || (id === 'dots' || f().startsWith('url') && f().includes('gradient(') ? f() : f() + ' center bottom/cover no-repeat')) : '' }
const TEX = { '--oak': wood('#8a4f28', '#3a1a08', '.012 .22', 3), '--maple': wood('#f0d5a4', '#a0672c', '.012 .16', 8, .22), '--teak': wood('#ab7040', '#4a2410', '.012 .16', 5, .34), '--felt': cloth('#1c7a58', .5) };
TEX['--sky'] = uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 90">${[[0, 26, 40], [28, 18, 58], [48, 24, 34], [166, 22, 40], [190, 18, 62], [210, 30, 38]].map(([x, w, h]) => `<rect x="${x}" y="${90 - h}" width="${w}" height="${h}" fill="#5f9fb8"/>${Array.from({ length: Math.floor(h / 11) * 2 }, (_, i) => `<rect x="${x + 4 + (i % 2) * (w / 2 - 1)}" y="${95 - h + Math.floor(i / 2) * 11}" width="4" height="5" fill="#eaf8ff"/>`).join('')}`).join('')}<path d="M82 90V56h10c0-18 8-27 28-32 20 5 28 14 28 32h10v34z" fill="#4f8fa8"/><path d="M119 14h2v11h-2z" fill="#4f8fa8"/><path d="M112 90V74a8 8 0 0 1 16 0v16z" fill="#eaf8ff"/></svg>`);
for (const k in TEX) document.documentElement.style.setProperty(k, TEX[k]);

/* ---------- city landmarks, 24 box ---------- */
const LM = (() => {
  const R = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`, P = (d, c) => `<path d="${d}" fill="${c}"/>`, win = (l, c) => l.map(([x, y]) => `<path d="M${x} ${y + 3}v-1.500a1 1 0 0 1 2 0V${y + 3}z" fill="${c}"/>`).join('');
  const wat = '<path d="M1 21.500c2-1.200 3.500-1.200 5.500 0s3.500 1.200 5.500 0 3.500-1.200 5.500 0 3.500 1.200 5.500 0V24H1z" fill="#4db3e6"/>';
  return {
    Ajmer: P('M5 22V12a7 7.500 0 0 1 14 0v10z', '#fdf6e8') + P('M5 12a7 7.500 0 0 1 14 0z', '#e8b63c') + R(11.500, 1.500, 1, 4, '#b98514') + R(2, 9, 2, 13, '#e9dcc2') + R(20, 9, 2, 13, '#e9dcc2') + P('M10 22v-5a2 2 0 0 1 4 0v5z', '#3f8f6b'),
    Bikaner: P('M2 22V10h3V7h3v3h3V5h3v5h3V7h3v3h2v12z', '#d58a4e') + P('M10 22v-5a2 2 0 0 1 4 0v5z', '#6b3315') + win([[4, 12], [18, 12]], '#6b3315'),
    Bhopal: P('M6 22v-9a6 6 0 0 1 12 0v9z', '#f3a9a0') + P('M6 13a6 6 0 0 1 12 0z', '#fff') + R(2, 5, 2.500, 17, '#e58f86') + R(19.500, 5, 2.500, 17, '#e58f86') + P('M2 5l1.250-3L4.500 5zM19.500 5l1.250-3L22 5z', '#fff') + P('M10 22v-5a2 2 0 0 1 4 0v5z', '#8f3f38'),
    Indore: R(3, 14, 18, 8, '#c9a06a') + R(5, 9, 14, 5, '#d9b482') + R(7, 5, 10, 4, '#c9a06a') + P('M7 5l5-3 5 3z', '#8f5a2c') + win([[6, 16], [11, 16], [16, 16], [8, 10], [14, 10]], '#6b3f1c'),
    Nagpur: '<circle cx="12" cy="13" r="8" fill="#f08a24"/><path d="M9 8c-1.500 1.500-2 3-2 4.500" stroke="#ffd29a" stroke-width="1.600" fill="none" stroke-linecap="round"/>' + P('M12 5.500c0-3 3-4 6-3.500-.5 3-3 4-6 3.500z', '#2fa866'),
    Lucknow: P('M3 22V9h18v13z', '#e9cf9c') + P('M7 22v-7a5 5.500 0 0 1 10 0v7z', '#a86f35') + P('M9 22v-6a3 3.500 0 0 1 6 0v6z', '#6b3f1c') + P('M3 9l2-4 2 4zM17 9l2-4 2 4zM9 9l3-6 3 6z', '#d3ac66'),
    Kanpur: R(3, 12, 18, 10, '#b6574a') + P('M3 12l6-4v4l6-4v4l6-4v4z', '#8f3f38') + R(16, 2, 3, 8, '#7a4a42') + '<circle cx="15" cy="2.500" r="2" fill="#c9cdd8"/>' + win([[5, 15], [11, 15], [17, 15]], '#ffe08a'),
    Varanasi: P('M8 18c0-8 1.500-13 4-16 2.500 3 4 8 4 16z', '#e58a3c') + P('M3 18c0-4 1-7 2.500-9C7 11 8 14 8 18zM16 18c0-4 1-7 2.500-9 1.500 2 2.500 5 2.500 9z', '#d3732a') + P('M12 2V.500l3 1z', '#d3173b') + R(1, 18, 22, 2, '#c9a06a') + wat,
    Surat: P('M12 3l8 6-8 12L4 9z', '#8fd8f5') + P('M12 3l3.500 6L12 21 8.500 9z', '#d6f3ff') + P('M4 9h16l-4.500-6h-7z', '#5cb8e6') + P('M12 3l3.500 6h-7z', '#eafaff'),
    Udaipur: R(4, 12, 16, 8, '#fdf3df') + P('M4 12a2.500 3 0 0 1 5 0zM15 12a2.500 3 0 0 1 5 0zM9 10a3 4 0 0 1 6 0v2H9z', '#e8b63c') + win([[5.500, 14.500], [11, 14.500], [16.500, 14.500]], '#8a5a24') + wat,
    Jaipur: P('M2 22V13l3-3 2-3 2-2 3-3 3 3 2 2 2 3 3 3v9z', '#e8788a') + win([[4, 14], [7.500, 14], [11, 14], [14.500, 14], [18, 14], [7.500, 9.500], [11, 9.500], [14.500, 9.500], [11, 5]], '#fff2e0') + R(2, 18.500, 20, 1, '#fff2e0'),
    Kochi: '<path d="M3 19c2 2 14 2 18-1l-2 4H6z" fill="#8a5320"/><path d="M12 18V3" stroke="#6b3a14" stroke-width="1.500"/>' + P('M13 4c5 3 6 8 6 12h-6z', '#fff') + P('M11 6c-4 3-5 6-5 10h5z', '#ffd98a') + wat,
    Chennai: P('M5 22L8 6h8l3 16z', '#e0a53c') + P('M8 6c0-3 1.500-4 4-4s4 1 4 4z', '#c94f3d') + '<path d="M7.500 9h9M7 12.500h10M6.300 16h11.400M5.700 19.300h12.600" stroke="#2f8f8a" stroke-width="1.300"/>' + P('M10.500 22v-3a1.500 1.500 0 0 1 3 0v3z', '#6b2f15'),
    Hyderabad: P('M4 22V9h16v13h-3v-5a5 5 0 0 0-10 0v5z', '#e3c48c') + R(3, 4, 2.500, 18, '#cfa965') + R(18.500, 4, 2.500, 18, '#cfa965') + P('M3 4l1.250-3L5.500 4zM18.500 4l1.250-3L21 4zM9 9a3 3 0 0 1 6 0z', '#b98a3e'),
    Delhi: P('M4 22V6h16v16h-4v-8a4 4 0 0 0-8 0v8z', '#d9a566') + R(3, 4.500, 18, 2, '#b98445') + R(6, 2.500, 12, 2, '#c9955a') + '<path d="M5 9.500h14" stroke="#b98445" stroke-width=".8"/>',
    Mumbai: P('M3 22V8h18v14h-4v-6a5 5 0 0 0-10 0v6z', '#c99a55') + P('M3 8V5h2.500v3zM18.500 8V5H21v3zM8 8V4h1.500v4zM14.500 8V4H16v4z', '#a87a3a') + R(3, 9.500, 18, 1.200, '#a87a3a') + wat
  };
})();
