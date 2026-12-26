/* 3D Cyber Drift — Three.js wet neon highway racer, city skyline, drift smoke, nitro flames, near-miss combos */
(function () {
  'use strict';

  const THEMES = [
    { id: 'cyan', name: 'Cyber Cyan', body: '#111a2e', accent: '#00f0ff', flame: '#00e5ff' },
    { id: 'pink', name: 'Plasma Pink', body: '#241028', accent: '#ff2d95', flame: '#ff4db8' },
    { id: 'gold', name: 'Solar Gold', body: '#241c0d', accent: '#ffc83d', flame: '#ff9d00' },
    { id: 'volt', name: 'Emerald Volt', body: '#0d231c', accent: '#39ff7f', flame: '#00ffa2' }
  ];

  const LANE_W = 2.6;
  const LANES = [-LANE_W * 1.5, -LANE_W * 0.5, LANE_W * 0.5, LANE_W * 1.5];
  const ROAD_W = LANE_W * 4 + 1.2;
  const ROAD_LEN = 180;

  let R3 = null;

  function makeAsphaltTex() {
    return N3D.canvasTex(512, 1024, (g, w, h) => {
      g.fillStyle = '#0d0b1d';
      g.fillRect(0, 0, w, h);
      // Wet rain streaks & subtle asphalt grain
      for (let i = 0; i < 650; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        const len = 14 + Math.random() * 68;
        g.fillStyle = `rgba(${110 + Math.random() * 80}, ${130 + Math.random() * 90}, 255, ${0.02 + Math.random() * 0.045})`;
        g.fillRect(x, y, 2, len);
      }
      // Subtle neon shoulder glow
      const leftG = g.createLinearGradient(0, 0, 56, 0);
      leftG.addColorStop(0, 'rgba(0,240,255,0.65)');
      leftG.addColorStop(1, 'rgba(0,240,255,0)');
      g.fillStyle = leftG;
      g.fillRect(0, 0, 56, h);

      const rightG = g.createLinearGradient(w - 56, 0, w, 0);
      rightG.addColorStop(0, 'rgba(255,45,149,0)');
      rightG.addColorStop(1, 'rgba(255,45,149,0.65)');
      g.fillStyle = rightG;
      g.fillRect(w - 56, 0, 56, h);

      // Edge neon solid strips
      g.fillStyle = '#00f0ff';
      g.fillRect(10, 0, 8, h);
      g.fillStyle = '#ff2d95';
      g.fillRect(w - 18, 0, 8, h);

      // Dashed lane dividers (3 inner dividers for 4 lanes)
      g.fillStyle = 'rgba(210, 235, 255, 0.78)';
      const laneStep = (w - 56) / 4;
      for (let l = 1; l <= 3; l++) {
        const lx = 28 + l * laneStep - 3;
        for (let y = 0; y < h; y += 128) {
          g.fillRect(lx, y + 18, 6, 56);
        }
      }
    }, { repeat: [1, 7], aniso: 4 });
  }

  function makeBuildingTex(tint) {
    return N3D.canvasTex(128, 256, (g, w, h) => {
      g.fillStyle = '#09071a';
      g.fillRect(0, 0, w, h);
      const cols = 6, rows = 18;
      const cw = w / cols, ch = h / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const v = Math.random();
          if (v > 0.36) {
            const alpha = 0.25 + Math.random() * 0.75;
            g.fillStyle = v > 0.85 ? `rgba(255, 224, 130, ${alpha})` : `rgba(${tint[0]}, ${tint[1]}, ${tint[2]}, ${alpha})`;
            g.fillRect(c * cw + 4, r * ch + 3, cw - 8, ch - 6);
          }
        }
      }
    });
  }

  function makeSunTex() {
    return N3D.canvasTex(512, 512, (g, w, h) => {
      const cx = w / 2, cy = h / 2, r = w * 0.44;
      const gr = g.createLinearGradient(0, cy - r, 0, cy + r);
      gr.addColorStop(0, '#fff27a');
      gr.addColorStop(0.45, '#ff6ec7');
      gr.addColorStop(1, '#7c3aed');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();
      // Retrowave horizontal cutout bands
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 7; i++) {
        const y = cy + 8 + i * 28;
        const bh = 5 + i * 2.4;
        g.fillRect(0, y, w, bh);
      }
    });
  }

  function makeBoostPadTex() {
    return N3D.canvasTex(128, 256, (g, w, h) => {
      g.fillStyle = 'rgba(0,0,0,0)';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#00f0ff';
      g.lineWidth = 14;
      g.lineCap = 'round';
      g.shadowColor = '#00f0ff';
      g.shadowBlur = 18;
      for (let i = 0; i < 3; i++) {
        const y = 60 + i * 70;
        g.beginPath();
        g.moveTo(22, y + 36);
        g.lineTo(w / 2, y);
        g.lineTo(w - 22, y + 36);
        g.stroke();
      }
    });
  }

  function buildPlayerCar(T, theme, tv) {
    const g = new T.Group();
    const bodyMat = tv
      ? new T.MeshLambertMaterial({ color: theme.body, emissive: '#090d1a' })
      : new T.MeshPhongMaterial({ color: theme.body, shininess: 90, specular: '#5588aa' });
    const accentMat = new T.MeshBasicMaterial({ color: theme.accent });
    const glassMat = new T.MeshBasicMaterial({ color: '#0b1630' });
    const tailMat = new T.MeshBasicMaterial({ color: '#ff1f4a' });
    const headMat = new T.MeshBasicMaterial({ color: '#e6ffff' });

    const base = new T.Mesh(new T.BoxGeometry(1.78, 0.36, 3.85), bodyMat);
    base.position.set(0, 0.42, 0);
    g.add(base);

    const hood = new T.Mesh(new T.BoxGeometry(1.56, 0.24, 1.55), bodyMat);
    hood.position.set(0, 0.62, -0.82);
    hood.rotation.x = 0.08;
    g.add(hood);

    const canopy = new T.Mesh(new T.BoxGeometry(1.32, 0.38, 1.55), glassMat);
    canopy.position.set(0, 0.82, 0.18);
    g.add(canopy);

    const spoilerBar = new T.Mesh(new T.BoxGeometry(1.86, 0.07, 0.38), bodyMat);
    spoilerBar.position.set(0, 0.96, 1.66);
    g.add(spoilerBar);
    const spoilerTrim = new T.Mesh(new T.BoxGeometry(1.88, 0.035, 0.05), accentMat);
    spoilerTrim.position.set(0, 0.99, 1.84);
    g.add(spoilerTrim);
    [-0.68, 0.68].forEach(x => {
      const strut = new T.Mesh(new T.BoxGeometry(0.08, 0.36, 0.18), bodyMat);
      strut.position.set(x, 0.78, 1.62);
      g.add(strut);
    });

    [-0.90, 0.90].forEach(x => {
      const skirt = new T.Mesh(new T.BoxGeometry(0.05, 0.07, 3.25), accentMat);
      skirt.position.set(x, 0.28, 0);
      g.add(skirt);
    });
    const centerStripe = new T.Mesh(new T.BoxGeometry(0.14, 0.025, 3.65), accentMat);
    centerStripe.position.set(0, 0.745, -0.2);
    g.add(centerStripe);

    const underGlow = new T.Mesh(
      new T.PlaneGeometry(2.5, 4.4),
      new T.MeshBasicMaterial({
        map: N3D.glowTex(theme.accent, theme.accent + '55', 'rgba(0,0,0,0)'),
        transparent: true, opacity: 0.48, blending: T.AdditiveBlending, depthWrite: false
      })
    );
    underGlow.rotation.x = -Math.PI / 2;
    underGlow.position.set(0, 0.03, 0);
    g.add(underGlow);

    const tail = new T.Mesh(new T.BoxGeometry(1.66, 0.11, 0.08), tailMat);
    tail.position.set(0, 0.56, 1.93);
    g.add(tail);

    // Headlights: flat ground glow pool on TV (avoids costly DoubleSide cone overdraw)
    [-0.6, 0.6].forEach(x => {
      const hl = new T.Mesh(new T.BoxGeometry(0.38, 0.09, 0.08), headMat);
      hl.position.set(x, 0.48, -1.94);
      g.add(hl);
    });
    if (tv) {
      const pool = new T.Mesh(
        new T.PlaneGeometry(3.4, 9.5),
        new T.MeshBasicMaterial({
          map: N3D.glowTex('rgba(200,250,255,0.5)', 'rgba(120,235,255,0.18)', 'rgba(0,0,0,0)'),
          transparent: true, blending: T.AdditiveBlending, depthWrite: false
        })
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(0, 0.035, -6.5);
      g.add(pool);
    } else {
      const beamMat = new T.MeshBasicMaterial({
        color: '#a8f8ff', transparent: true, opacity: 0.11,
        blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide
      });
      [-0.6, 0.6].forEach(x => {
        const beam = new T.Mesh(new T.ConeGeometry(1.65, 11.5, 12, 1, true), beamMat);
        beam.rotation.x = Math.PI / 2;
        beam.position.set(x * 1.1, 0.28, -7.6);
        g.add(beam);
      });
    }

    const wheels = [];
    const tireGeo = new T.CylinderGeometry(0.34, 0.34, 0.28, tv ? 10 : 14);
    const tireMat = new T.MeshBasicMaterial({ color: '#0c0d14' });
    const rimGeo = new T.TorusGeometry(0.22, 0.035, 6, tv ? 10 : 14);
    [[-0.92, -1.16], [0.92, -1.16], [-0.94, 1.18], [0.94, 1.18]].forEach(([x, z]) => {
      const wg = new T.Group();
      const tire = new T.Mesh(tireGeo, tireMat);
      tire.rotation.z = Math.PI / 2;
      const rim = new T.Mesh(rimGeo, accentMat);
      rim.rotation.y = Math.PI / 2;
      rim.position.x = x < 0 ? -0.145 : 0.145;
      wg.add(tire, rim);
      wg.position.set(x, 0.34, z);
      g.add(wg);
      wheels.push(wg);
    });

    const flames = [];
    const flameMat = new T.MeshBasicMaterial({
      color: theme.flame, transparent: true, opacity: 0.9,
      blending: T.AdditiveBlending, depthWrite: false
    });
    const flameGeo = new T.ConeGeometry(0.16, 1.7, tv ? 6 : 10);
    [-0.42, 0.42].forEach(x => {
      const f = new T.Mesh(flameGeo, flameMat);
      f.rotation.x = Math.PI / 2;
      f.position.set(x, 0.36, 2.75);
      f.visible = false;
      g.add(f);
      flames.push(f);
    });

    g.userData = { bodyMat, accentMat, underGlow, tailMat, wheels, flames, flameMat };
    return g;
  }

  function makeTrafficCache(T) {
    return {
      truckBody: new T.MeshLambertMaterial({ color: '#1e2240' }),
      carBody: new T.MeshLambertMaterial({ color: '#18142e' }),
      glass: new T.MeshBasicMaterial({ color: '#080c1b' }),
      tail: new T.MeshBasicMaterial({ color: '#ff2442' }),
      shadow: new T.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.48, depthWrite: false }),
      shadowGeo: new T.PlaneGeometry(2.3, 4.8),
      trims: ['#ff2d95', '#ff9f1c', '#7c3aed', '#38bdf8', '#f43f5e', '#a3e635'].map(c => new T.MeshBasicMaterial({ color: c })),
      tBox: new T.BoxGeometry(2.05, 1.7, 5.2),
      tCab: new T.BoxGeometry(1.98, 0.95, 1.4),
      tStr: new T.BoxGeometry(2.1, 0.12, 5.0),
      tTl: new T.BoxGeometry(1.88, 0.16, 0.08),
      iBase: new T.BoxGeometry(1.66, 0.36, 3.6),
      iTop: new T.BoxGeometry(1.24, 0.34, 1.5),
      iNeon: new T.BoxGeometry(1.72, 0.06, 3.4),
      iTl: new T.BoxGeometry(1.56, 0.12, 0.08),
      sBase: new T.BoxGeometry(1.76, 0.46, 3.9),
      sCab: new T.BoxGeometry(1.48, 0.42, 1.85),
      sStr: new T.BoxGeometry(1.82, 0.07, 3.6),
      sTl: new T.BoxGeometry(1.68, 0.14, 0.08)
    };
  }

  function buildTrafficCar(T, kind, cache) {
    const g = new T.Group();
    const trimMat = cache.trims[Math.floor(Math.random() * cache.trims.length)];

    if (kind === 1) {
      const box = new T.Mesh(cache.tBox, cache.truckBody); box.position.y = 1.15;
      const cab = new T.Mesh(cache.tCab, cache.glass); cab.position.set(0, 0.9, -2.5);
      const stripe = new T.Mesh(cache.tStr, trimMat); stripe.position.set(0, 1.55, 0);
      const tl = new T.Mesh(cache.tTl, cache.tail); tl.position.set(0, 0.65, 2.62);
      g.add(box, cab, stripe, tl);
      g.userData.halfW = 1.02; g.userData.halfL = 2.9;
    } else if (kind === 2) {
      const base = new T.Mesh(cache.iBase, cache.carBody); base.position.y = 0.4;
      const top = new T.Mesh(cache.iTop, cache.glass); top.position.set(0, 0.72, 0.1);
      const neon = new T.Mesh(cache.iNeon, trimMat); neon.position.y = 0.25;
      const tl = new T.Mesh(cache.iTl, cache.tail); tl.position.set(0, 0.52, 1.82);
      g.add(base, top, neon, tl);
      g.userData.halfW = 0.84; g.userData.halfL = 1.9;
    } else {
      const base = new T.Mesh(cache.sBase, cache.carBody); base.position.y = 0.48;
      const cabin = new T.Mesh(cache.sCab, cache.glass); cabin.position.set(0, 0.88, 0.15);
      const strip = new T.Mesh(cache.sStr, trimMat); strip.position.y = 0.36;
      const tl = new T.Mesh(cache.sTl, cache.tail); tl.position.set(0, 0.58, 1.96);
      g.add(base, cabin, strip, tl);
      g.userData.halfW = 0.88; g.userData.halfL = 2.0;
    }

    const sh = new T.Mesh(cache.shadowGeo, cache.shadow);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.025;
    g.add(sh);
    return g;
  }

  function init3D(canvas, container, ui) {
    const T = window.THREE;
    const renderer = N3D.createRenderer(canvas, { exposure: 1.25, maxDpr: 1.5 });
    const tv = renderer._tv;
    const scaler = N3D.createScaler(renderer);
    const trafficCache = makeTrafficCache(T);
    const scene = new T.Scene();
    scene.background = new T.Color('#090421');
    scene.fog = new T.FogExp2('#0e062c', tv ? 0.0135 : 0.0115);

    const camera = new T.PerspectiveCamera(62, 1, 0.1, tv ? 260 : 320);
    camera.position.set(0, 3.4, 8.2);
    camera.lookAt(0, 1.1, -18);

    // Lightweight lights (Hemisphere + Directional only)
    scene.add(new T.HemisphereLight('#00e5ff', '#ff2d95', 1.25));
    const dir = new T.DirectionalLight('#ffb8ec', 0.9);
    dir.position.set(0, 16, -40);
    scene.add(dir);

    // Giant Retrowave Horizon Sun (+ halo glow only off-TV to save massive overdraw)
    const sunTex = makeSunTex();
    const sun = new T.Mesh(
      new T.PlaneGeometry(88, 88),
      new T.MeshBasicMaterial({ map: sunTex, transparent: true, fog: false, depthWrite: false })
    );
    sun.position.set(0, 22, -210);
    scene.add(sun);
    if (!tv) {
      const sunGlow = new T.Sprite(new T.SpriteMaterial({
        map: N3D.glowTex('#ff9be5', 'rgba(255,45,149,0.4)', 'rgba(124,58,237,0)'),
        transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false
      }));
      sunGlow.scale.set(165, 130, 1);
      sunGlow.position.set(0, 20, -215);
      scene.add(sunGlow);
    }

    // Distant Purple Horizon Grid Floor (outside road)
    const gridHelper = new T.GridHelper(320, tv ? 24 : 44, '#ff2d95', '#3b157a');
    gridHelper.position.set(0, -0.05, -75);
    scene.add(gridHelper);

    // Wet glossy asphalt highway (Phong on desktop/phone, Basic/Lambert fast path on TV)
    const roadTex = makeAsphaltTex();
    const road = new T.Mesh(
      new T.PlaneGeometry(ROAD_W, ROAD_LEN),
      tv
        ? new T.MeshBasicMaterial({ map: roadTex })
        : new T.MeshPhongMaterial({ map: roadTex, shininess: 85, specular: '#4466aa' })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -ROAD_LEN / 2 + 22);
    scene.add(road);

    // Side guardrails with neon LED tubes
    const railMat = new T.MeshBasicMaterial({ color: '#14112c' });
    [-1, 1].forEach(s => {
      const rail = new T.Mesh(new T.BoxGeometry(0.42, 0.72, ROAD_LEN), railMat);
      rail.position.set(s * (ROAD_W / 2 + 0.2), 0.36, -ROAD_LEN / 2 + 22);
      scene.add(rail);

      const tube = new T.Mesh(
        new T.BoxGeometry(0.12, 0.12, ROAD_LEN),
        new T.MeshBasicMaterial({ color: s < 0 ? '#00f0ff' : '#ff2d95' })
      );
      tube.position.set(s * (ROAD_W / 2 - 0.01), 0.74, -ROAD_LEN / 2 + 22);
      scene.add(tube);
    });

    // Overhead Neon Highway Portal Arches
    const arches = [];
    const archCount = tv ? 5 : 8;
    const archGap = tv ? 35 : 22;
    const archColors = ['#00f0ff', '#ff2d95', '#a855f7'];
    const archTopGeo = new T.BoxGeometry(ROAD_W + 2.4, 0.22, 0.22);
    const archPGeo = new T.BoxGeometry(0.24, 7.2, 0.24);
    for (let i = 0; i < archCount; i++) {
      const g = new T.Group();
      const mat = new T.MeshBasicMaterial({ color: archColors[i % 3] });
      const top = new T.Mesh(archTopGeo, mat); top.position.set(0, 7.2, 0);
      const pL = new T.Mesh(archPGeo, mat); pL.position.set(-ROAD_W / 2 - 1.1, 3.6, 0);
      const pR = new T.Mesh(archPGeo, mat); pR.position.set(ROAD_W / 2 + 1.1, 3.6, 0);
      g.add(top, pL, pR);
      g.position.z = -i * archGap;
      scene.add(g);
      arches.push(g);
    }

    // Endless Cyber City Skyscrapers (MeshBasicMaterial keeps lit windows vivid with zero lighting ALU!)
    const bTexes = [makeBuildingTex([0, 240, 255]), makeBuildingTex([255, 65, 165]), makeBuildingTex([160, 100, 255])];
    const bMats = bTexes.map(tx => new T.MeshBasicMaterial({ map: tx }));
    const bCount = tv ? 18 : 30;
    const bStep = tv ? 10.6 : 6.2;
    const buildings = [];
    for (let i = 0; i < bCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const w = 6 + Math.random() * 7;
      const d = 6 + Math.random() * 7;
      const h = 14 + Math.random() * 44;
      const b = new T.Mesh(new T.BoxGeometry(w, h, d), bMats[i % bMats.length]);
      b.position.set(
        side * (ROAD_W / 2 + 8 + Math.random() * 24),
        h / 2 - 0.1,
        -i * bStep + 15
      );
      scene.add(b);
      buildings.push(b);
    }

    // Slanted Cyber Rain Streaks
    const rainCount = tv ? 60 : 180;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 32;
      rainPos[i * 3 + 1] = Math.random() * 14;
      rainPos[i * 3 + 2] = -Math.random() * 80 + 10;
    }
    const rainGeo = new T.BufferGeometry();
    rainGeo.setAttribute('position', new T.BufferAttribute(rainPos, 3));
    const rainMat = new T.PointsMaterial({ color: '#99ecff', size: 0.14, transparent: true, opacity: 0.52, depthWrite: false });
    const rain = new T.Points(rainGeo, rainMat);
    scene.add(rain);

    // Skid mark trail pool
    const skidPool = [];
    const skidCount = tv ? 22 : 56;
    const skidGeo = new T.PlaneGeometry(0.18, 1.3);
    const skidMat = new T.MeshBasicMaterial({ color: '#00f0ff', transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < skidCount; i++) {
      const m = new T.Mesh(skidGeo, skidMat);
      m.rotation.x = -Math.PI / 2;
      m.position.y = -5;
      scene.add(m);
      skidPool.push({ m, life: 0 });
    }
    let skidIdx = 0;

    // Player Car
    let themeIdx = Math.max(0, THEMES.findIndex(t => t.id === store.get('cd_theme', 'cyan')));
    const player = buildPlayerCar(T, THEMES[themeIdx], tv);
    scene.add(player);

    const particles = N3D.createParticles(scene, tv ? 72 : 200, 0.34);
    const padTex = makeBoostPadTex();

    // Dynamic Game Entities
    const traffic = [];
    const pickups = [];
    const orbGeo = new T.OctahedronGeometry(0.55, 0);
    const orbMat = new T.MeshBasicMaterial({ color: '#ffd84d' });
    const padGeo = new T.PlaneGeometry(2.1, 4.4);
    const padMat = new T.MeshBasicMaterial({ map: padTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false });

    const G = {
      renderer, scaler, trafficCache, scene, camera, container, player, particles,
      mode: 'menu', // 'menu' | 'play' | 'pause' | 'over'
      alive: true, raf: 0, lastNow: 0, lastHudAt: 0,
      px: 0, pvx: 0,
      speed: 36, targetBase: 36, maxSpeed: 36,
      dist: 0, score: 0, best: store.get('cd_best', 0), bestDist: store.get('cd_bdist', 0),
      nitro: 100, nitroOn: false,
      combo: 1, comboT: 0, nearMisses: 0,
      spawnT: 0.6, orbT: 1.4, padT: 4.5,
      shake: 0, camRoll: 0, menuAngle: 0, crashT: 0,
      keys: { l: false, r: false, n: false },
      touchSteer: 0, touchNitro: false,
      lastPopup: ''
    };

    function applyTheme(idx) {
      themeIdx = idx;
      const th = THEMES[idx];
      store.set('cd_theme', th.id);
      const u = player.userData;
      u.bodyMat.color.set(th.body);
      u.accentMat.color.set(th.accent);
      u.flameMat.color.set(th.flame);
      skidMat.color.set(th.accent);
      if (u.underGlow.material.map) u.underGlow.material.map.dispose();
      u.underGlow.material.map = N3D.glowTex(th.accent, th.accent + '66', 'rgba(0,0,0,0)');
      u.underGlow.material.needsUpdate = true;
    }

    function clearEntities() {
      traffic.forEach(t => scene.remove(t.m));
      traffic.length = 0;
      pickups.forEach(p => scene.remove(p.m));
      pickups.length = 0;
      skidPool.forEach(s => { s.life = 0; s.m.position.y = -5; });
      particles.clear();
    }

    function startRun() {
      clearEntities();
      G.mode = 'play';
      G.px = LANES[1]; G.pvx = 0;
      G.speed = 38; G.targetBase = 38; G.maxSpeed = 38;
      G.dist = 0; G.score = 0;
      G.nitro = 100; G.nitroOn = false;
      G.combo = 1; G.comboT = 0; G.nearMisses = 0;
      G.spawnT = 0.55; G.orbT = 1.1; G.padT = 4.2;
      G.shake = 0; G.crashT = 0;
      player.position.set(G.px, 0, 0);
      player.rotation.set(0, 0, 0);
      sfx('gong', { r: 1.25, v: 0.65 });
      ui.syncOverlay(G);
    }

    function spawnTrafficWave() {
      // Choose 1 or 2 traffic cars, always guaranteeing at least 2 open lanes early / 1 late
      const maxCars = G.speed > 66 ? 3 : G.speed > 48 ? 2 : 1 + (Math.random() < 0.45 ? 1 : 0);
      const count = 1 + Math.floor(Math.random() * maxCars);
      const order = [0, 1, 2, 3].sort(() => Math.random() - 0.5).slice(0, Math.min(3, count));
      order.forEach(laneIdx => {
        const kind = Math.random() < 0.22 ? 1 : Math.random() < 0.52 ? 2 : 0;
        const m = buildTrafficCar(T, kind, trafficCache);
        const z = -125 - Math.random() * 28;
        m.position.set(LANES[laneIdx], 0, z);
        scene.add(m);
        traffic.push({
          m, lane: laneIdx,
          spd: kind === 1 ? 14 + Math.random() * 4 : kind === 2 ? 26 + Math.random() * 8 : 19 + Math.random() * 6,
          halfW: m.userData.halfW,
          halfL: m.userData.halfL,
          missed: false
        });
      });
    }

    function spawnOrb() {
      const laneIdx = Math.floor(Math.random() * 4);
      const m = new T.Mesh(orbGeo, orbMat);
      m.position.set(LANES[laneIdx], 0.95, -132);
      scene.add(m);
      pickups.push({ m, kind: 'orb', lane: laneIdx });
    }

    function spawnBoostPad() {
      const laneIdx = Math.floor(Math.random() * 4);
      const m = new T.Mesh(padGeo, padMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(LANES[laneIdx], 0.04, -135);
      scene.add(m);
      pickups.push({ m, kind: 'pad', lane: laneIdx });
    }

    function emitSkid(x, z) {
      const s = skidPool[skidIdx];
      skidIdx = (skidIdx + 1) % skidPool.length;
      s.m.position.set(x, 0.025, z);
      s.life = 0.55;
    }

    function crash() {
      G.mode = 'over';
      G.crashT = 1.0;
      G.shake = 1.25;
      G.nitroOn = false;
      player.userData.flames.forEach(f => { f.visible = false; });
      const newBest = Math.floor(G.score) > G.best;
      if (newBest) { G.best = Math.floor(G.score); store.set('cd_best', G.best); }
      const km = +(G.dist / 1000).toFixed(2);
      if (km > G.bestDist) { G.bestDist = km; store.set('cd_bdist', G.bestDist); }
      particles.burst(G.px, 0.9, 0, 70, ['#ff2d95', '#ff9f1c', '#ffe66d', '#00f0ff', '#ffffff'], 12, 1.25, -8.5);
      sfx('blast', { v: 1 });
      sfx('lose', { d: 0.25, v: 0.85 });
      ui.syncOverlay(G, newBest);
    }

    function tick(now) {
      if (!G.alive || !G.container.isConnected) return;
      G.raf = requestAnimationFrame(tick);
      if (!G.lastNow) G.lastNow = now;
      const dt = Math.min(0.05, (now - G.lastNow) / 1000);
      G.lastNow = now;
      scaler.tick(dt);
      N3D.fitRenderer(renderer, camera, container);

      const tSec = now * 0.001;
      const activeSpd = G.mode === 'play' ? G.speed : G.mode === 'menu' ? 22 : 0;

      // Scroll wet road & skyline
      roadTex.offset.y -= activeSpd * dt * 0.039;
      arches.forEach(a => {
        a.position.z += activeSpd * dt;
        if (a.position.z > 18) a.position.z -= archCount * archGap;
      });
      buildings.forEach(b => {
        b.position.z += activeSpd * dt * 0.9;
        if (b.position.z > 24) b.position.z -= bCount * bStep;
      });

      // Rain streaks
      const rp = rainGeo.attributes.position.array;
      for (let i = 0; i < rainCount; i++) {
        rp[i * 3 + 1] -= 20 * dt;
        rp[i * 3 + 2] += activeSpd * dt * 1.15;
        if (rp[i * 3 + 1] < 0 || rp[i * 3 + 2] > 14) {
          rp[i * 3] = (Math.random() - 0.5) * 30;
          rp[i * 3 + 1] = 11 + Math.random() * 6;
          rp[i * 3 + 2] = -70 - Math.random() * 20;
        }
      }
      rainGeo.attributes.position.needsUpdate = true;

      if (G.mode === 'menu') {
        // Dramatic orbiting hero camera on the start screen
        G.menuAngle += dt * 0.36;
        camera.position.set(Math.sin(G.menuAngle) * 5.8, 2.2 + Math.sin(tSec * 0.8) * 0.25, Math.cos(G.menuAngle) * 5.8 + 1.4);
        camera.lookAt(0, 0.55, -2.5);
        camera.fov += (58 - camera.fov) * 0.08;
        camera.updateProjectionMatrix();
        player.position.set(0, 0, 0);
        player.rotation.set(0, 0, 0);
        player.userData.wheels.forEach(w => { w.rotation.x -= dt * 12; });
        player.userData.flames.forEach(f => { f.visible = false; });
      } else if (G.mode === 'play') {
        // Difficulty ramp & Nitro boost
        G.targetBase = Math.min(82, 38 + G.dist * 0.011);
        const wantNitro = (G.keys.n || G.touchNitro) && G.nitro > 4;
        G.nitroOn = wantNitro;
        if (wantNitro) {
          G.nitro = Math.max(0, G.nitro - dt * 28);
          G.speed += (G.targetBase * 1.48 - G.speed) * Math.min(1, dt * 6);
        } else {
          G.nitro = Math.min(100, G.nitro + dt * 5.5);
          G.speed += (G.targetBase - G.speed) * Math.min(1, dt * 3);
        }
        G.maxSpeed = Math.max(G.maxSpeed, G.speed);
        G.dist += G.speed * dt;
        G.score += G.speed * dt * 0.85 * G.combo;

        if (G.comboT > 0) {
          G.comboT -= dt;
          if (G.comboT <= 0) G.combo = 1;
        }

        // Analog / keyboard steering + silky drift momentum
        let steer = G.touchSteer;
        if (G.keys.l) steer = -1;
        else if (G.keys.r) steer = 1;
        const steerForce = 34 + G.speed * 0.16;
        G.pvx += (steer * (12.8 + (G.nitroOn ? 2.2 : 0)) - G.pvx) * Math.min(1, dt * (steer ? steerForce * 0.25 : 9.5));
        G.px = Math.max(-ROAD_W / 2 + 1.05, Math.min(ROAD_W / 2 - 1.05, G.px + G.pvx * dt));
        if (Math.abs(G.px) >= ROAD_W / 2 - 1.06) G.pvx *= -0.25;

        // Car tilt & drift yaw
        const yaw = -G.pvx * 0.032;
        const roll = G.pvx * 0.022;
        player.position.x = G.px;
        player.rotation.y += (yaw - player.rotation.y) * 0.22;
        player.rotation.z += (roll - player.rotation.z) * 0.22;
        player.userData.wheels.forEach(w => { w.rotation.x -= G.speed * dt * 0.9; });

        // Nitro exhaust flames
        player.userData.flames.forEach(f => {
          f.visible = G.nitroOn;
          if (G.nitroOn) {
            f.scale.set(1 + Math.random() * 0.28, 0.8 + Math.random() * 0.75, 1 + Math.random() * 0.28);
          }
        });
        if (G.nitroOn && Math.random() < 0.65) {
          particles.emit(G.px + (Math.random() - 0.5) * 0.85, 0.35, 2.2, (Math.random() - 0.5) * 1.4, 0.5, 12, THEMES[themeIdx].flame, 0.26, 0);
        }

        // Drift tire smoke & neon skid marks!
        const drifting = Math.abs(G.pvx) > 4.6;
        if (drifting) {
          emitSkid(G.px - 0.78, 1.35);
          emitSkid(G.px + 0.78, 1.35);
          if (Math.random() < 0.85) {
            const c = Math.random() < 0.45 ? THEMES[themeIdx].accent : '#cbd5ff';
            particles.emit(G.px - 0.78, 0.16, 1.45, -G.pvx * 0.2 + (Math.random() - 0.5), 0.7 + Math.random() * 0.9, 4.5, c, 0.42, 0.5);
            particles.emit(G.px + 0.78, 0.16, 1.45, -G.pvx * 0.2 + (Math.random() - 0.5), 0.7 + Math.random() * 0.9, 4.5, c, 0.42, 0.5);
          }
        }

        // Spawning
        G.spawnT -= dt;
        if (G.spawnT <= 0) {
          spawnTrafficWave();
          G.spawnT = Math.max(0.62, 1.42 - G.dist * 0.00024);
        }
        G.orbT -= dt;
        if (G.orbT <= 0) { spawnOrb(); G.orbT = 1.6 + Math.random() * 1.4; }
        G.padT -= dt;
        if (G.padT <= 0) { spawnBoostPad(); G.padT = 5.2 + Math.random() * 3.0; }

        // Update Traffic & Collision / Near-Miss detection
        for (let i = traffic.length - 1; i >= 0; i--) {
          const t = traffic[i];
          t.m.position.z += (G.speed - t.spd) * dt;
          const dz = t.m.position.z;
          const dx = Math.abs(t.m.position.x - G.px);
          const hitW = t.halfW + 0.76;
          const hitL = t.halfL + 1.62;

          if (Math.abs(dz) < hitL && dx < hitW) {
            crash();
            break;
          }
          if (!t.missed && dz > 1.8 && dz < 4.5 && dx < hitW + 1.35) {
            t.missed = true;
            G.nearMisses++;
            G.combo = Math.min(8, G.combo + 1);
            G.comboT = 4.2;
            const bonus = 150 * G.combo;
            G.score += bonus;
            G.nitro = Math.min(100, G.nitro + 18);
            G.shake = Math.max(G.shake, 0.35);
            particles.burst(G.px, 0.65, 0, 18, [THEMES[themeIdx].accent, '#ffffff'], 7, 0.48, -2);
            sfx('fire', { r: 1.0 + G.combo * 0.08, v: 0.75 });
            ui.popBanner(`⚡ NEAR MISS! +${bonus}`);
          }
          if (dz > 22) {
            scene.remove(t.m);
            traffic.splice(i, 1);
          }
        }

        // Update Pickups
        for (let i = pickups.length - 1; i >= 0; i--) {
          const p = pickups[i];
          p.m.position.z += G.speed * dt;
          if (p.kind === 'orb') p.m.rotation.y += dt * 3.8;
          const dz = Math.abs(p.m.position.z);
          const dx = Math.abs(p.m.position.x - G.px);
          if (dz < 2.2 && dx < 1.35) {
            if (p.kind === 'orb') {
              G.score += 100 * G.combo;
              G.nitro = Math.min(100, G.nitro + 15);
              particles.burst(p.m.position.x, 0.9, 0, 16, ['#ffd84d', '#ffffff'], 5.5, 0.5, -2);
              sfx('ting', { r: 1.15, v: 0.8 });
            } else {
              G.speed = Math.min(118, G.speed + 26);
              G.nitro = Math.min(100, G.nitro + 25);
              G.score += 200 * G.combo;
              G.shake = Math.max(G.shake, 0.48);
              particles.burst(G.px, 0.4, 0, 26, ['#00f0ff', '#ff2d95', '#ffffff'], 8, 0.65, -1);
              sfx('magic', { v: 0.85 });
              ui.popBanner('TURBO BOOST! 🚀');
            }
            scene.remove(p.m);
            pickups.splice(i, 1);
            continue;
          }
          if (p.m.position.z > 20) {
            scene.remove(p.m);
            pickups.splice(i, 1);
          }
        }

        // Dynamic Chase Camera + FOV Nitro Kick + Drift Roll
        const targetFov = G.nitroOn ? 80 : 61 + (G.speed - 36) * 0.16;
        camera.fov += (targetFov - camera.fov) * 0.10;
        camera.updateProjectionMatrix();
        const camX = G.px * 0.72;
        const camZ = G.nitroOn ? 7.3 : 8.4;
        camera.position.x += (camX - camera.position.x) * 0.14;
        camera.position.y += (3.15 - camera.position.y) * 0.12;
        camera.position.z += (camZ - camera.position.z) * 0.12;
        camera.lookAt(G.px * 0.58, 1.05, -22);
        G.camRoll += (-G.pvx * 0.008 - G.camRoll) * 0.12;
        camera.rotation.z = G.camRoll;
      } else if (G.mode === 'over') {
        G.crashT += dt;
        camera.position.set(G.px + Math.sin(G.crashT * 0.7) * 7.5, 3.0, Math.cos(G.crashT * 0.7) * 7.5);
        camera.lookAt(G.px, 0.6, 0);
      }

      // Fade skid marks
      skidPool.forEach(s => {
        if (s.life > 0) {
          s.life -= dt;
          s.m.position.z += activeSpd * dt;
          if (s.life <= 0) s.m.position.y = -5;
        }
      });

      // Screen shake
      if (G.shake > 0) {
        G.shake = Math.max(0, G.shake - dt * 2.8);
        camera.position.x += (Math.random() - 0.5) * G.shake * 0.45;
        camera.position.y += (Math.random() - 0.5) * G.shake * 0.32;
      }

      particles.update(dt);
      renderer.render(scene, camera);
      if (now - G.lastHudAt > 80) { G.lastHudAt = now; ui.updateHUD(G); }
    }

    G.applyTheme = applyTheme;
    G.startRun = startRun;
    G.togglePause = () => {
      if (G.mode === 'play') G.mode = 'pause';
      else if (G.mode === 'pause') G.mode = 'play';
      ui.syncOverlay(G);
    };
    G.destroy = () => {
      G.alive = false;
      cancelAnimationFrame(G.raf);
      N3D.dispose(scene, renderer);
    };

    G.raf = requestAnimationFrame(tick);
    return G;
  }

  /* ---------- Register Solo High-Graphics Game ---------- */
  let rootEl = null, keyDownFn = null, keyUpFn = null;

  registerGame({
    id: 'cyberdrift',
    name: '3D Cyber Drift',
    cat: '3d',
    tag: 'Wet neon highway, drift smoke, nitro flames!',
    solo: true,
    rules: `<ul>
      <li><b>Mobile:</b> Screen par left/right <b>drag</b> karke drift karo (ya bottom arrows dabao) aur <b>NITRO</b> hold karo!</li>
      <li><b>Keyboard:</b> <code>← / →</code> ya <code>A / D</code> steer, <code>Space / ↑ / W</code> Nitro, <code>P</code> Pause.</li>
      <li><b>Near Miss:</b> Traffic gaadiyon ke ekdum paas se niklo to <b>Combo Multiplier</b> aur <b>Nitro</b> refill milega!</li>
      <li>Gold Energy Orbs collect karo aur glowing <b>Turbo Pads</b> par se niklo!</li>
    </ul>`,
    mount(el) {
      rootEl = el;
      const curTheme = store.get('cd_theme', 'cyan');
      el.innerHTML = `<div class="cd3-wrap">
        <canvas class="cd3-cv"></canvas>
        <div class="cd3-fb" style="display:none"></div>
        <div class="cd3-hud">
          <div class="cd3-hl">
            <div class="cd3-sc">0</div>
            <div class="cd3-combo"></div>
            <div class="cd3-dist">0.00 km · BEST 0</div>
          </div>
          <div class="cd3-hr">
            <div class="cd3-spd"><b>0</b><small>KM/H</small></div>
            <button class="cd3-pause" aria-label="Pause">❚❚</button>
          </div>
        </div>
        <div class="cd3-nitro-bar"><i class="cd3-nfill"></i><span>NITRO</span></div>
        <div class="cd3-pop"></div>
        <div class="cd3-touch">
          <div class="cd3-tbtn cd3-tl">◀</div>
          <div class="cd3-tbtn cd3-tr">▶</div>
          <button class="cd3-tnitro">NITRO</button>
        </div>
        <div class="cd3-ov on">
          <div class="cd3-card">
            <div class="cd3-logo">CYBER <span>DRIFT</span></div>
            <div class="cd3-sub">Midnight Wet-Neon Highway</div>
            <div class="cd3-swatches">${THEMES.map((t, i) => `<button class="cd3-sw ${t.id === curTheme ? 'on' : ''}" data-ti="${i}" style="--c:${t.accent}" title="${t.name}"></button>`).join('')}</div>
            <div class="cd3-stats"></div>
            <button class="btn pri block cd3-play">RACE</button>
          </div>
        </div>
      </div>`;

      const cv = $('.cd3-cv', el);
      const wrap = $('.cd3-wrap', el);
      const scEl = $('.cd3-sc', el), distEl = $('.cd3-dist', el), spdEl = $('.cd3-spd b', el);
      const comboEl = $('.cd3-combo', el), nFill = $('.cd3-nfill', el), popEl = $('.cd3-pop', el);
      const ovEl = $('.cd3-ov', el), touchEl = $('.cd3-touch', el), hudEl = $('.cd3-hud', el), nBar = $('.cd3-nitro-bar', el);

      const ui = {
        popBanner(txt) {
          popEl.textContent = txt;
          popEl.classList.remove('pop');
          void popEl.offsetWidth;
          popEl.classList.add('pop');
        },
        updateHUD(G) {
          if (G.mode !== 'play') return;
          scEl.textContent = Math.floor(G.score).toLocaleString();
          distEl.textContent = `${(G.dist / 1000).toFixed(2)} km · BEST ${G.best.toLocaleString()}`;
          spdEl.textContent = Math.round(G.speed * 3.1);
          comboEl.textContent = G.combo > 1 ? `x${G.combo} COMBO` : '';
          comboEl.classList.toggle('on', G.combo > 1);
          nFill.style.width = `${Math.round(G.nitro)}%`;
          nBar.classList.toggle('active', G.nitroOn);
        },
        syncOverlay(G, newBest) {
          const playing = G.mode === 'play';
          touchEl.style.display = playing ? 'flex' : 'none';
          hudEl.style.display = playing ? 'flex' : 'none';
          nBar.style.display = playing ? 'flex' : 'none';
          if (playing) { ovEl.classList.remove('on'); return; }
          ovEl.classList.add('on');
          if (G.mode === 'pause') {
            ovEl.innerHTML = `<div class="cd3-card">
              <div class="cd3-logo">PAUSED</div>
              <div class="cd3-sub">${Math.floor(G.score).toLocaleString()} pts · ${(G.dist / 1000).toFixed(2)} km</div>
              <button class="btn pri block cd3-res">RESUME</button>
              <button class="btn ghost block cd3-play" style="margin-top:8px;color:#fff">RESTART</button>
            </div>`;
            $('.cd3-res', ovEl).onclick = () => G.togglePause();
            $('.cd3-play', ovEl).onclick = () => G.startRun();
          } else if (G.mode === 'over') {
            ovEl.innerHTML = `<div class="cd3-card">
              ${newBest ? '<div class="cd3-nb">NEW BEST!</div>' : ''}
              <div class="cd3-logo" style="font-size:28px">WRECKED</div>
              <div class="cd3-big">${Math.floor(G.score).toLocaleString()}</div>
              <div class="cd3-grid">
                <div><small>DIST</small><b>${(G.dist / 1000).toFixed(2)} km</b></div>
                <div><small>TOP SPD</small><b>${Math.round(G.maxSpeed * 3.1)}</b></div>
                <div><small>NEAR MISS</small><b>${G.nearMisses}</b></div>
                <div><small>BEST</small><b>${G.best.toLocaleString()}</b></div>
              </div>
              <button class="btn pri block cd3-play">RACE AGAIN</button>
            </div>`;
            $('.cd3-play', ovEl).onclick = () => G.startRun();
          }
        }
      };

      // Update menu stats
      const best = store.get('cd_best', 0), bDist = store.get('cd_bdist', 0);
      if (best > 0) $('.cd3-stats', el).textContent = `BEST: ${best.toLocaleString()} · ${bDist} km`;

      N3D.load().then(() => {
        if (!wrap.isConnected) return;
        try {
          R3 = init3D(cv, wrap, ui);
          touchEl.style.display = 'none';
          hudEl.style.display = 'none';
          nBar.style.display = 'none';

          $('.cd3-play', ovEl).onclick = () => R3?.startRun();
          $('.cd3-pause', el).onclick = () => R3?.togglePause();
          $$('.cd3-sw', ovEl).forEach(b => b.onclick = () => {
            $$('.cd3-sw', ovEl).forEach(x => x.classList.toggle('on', x === b));
            R3?.applyTheme(+b.dataset.ti);
          });

          // Touch / drag steering
          const tL = $('.cd3-tl', el), tR = $('.cd3-tr', el), tN = $('.cd3-tnitro', el);
          const bindHold = (btn, on, off) => {
            btn.addEventListener('pointerdown', e => { e.preventDefault(); on(); });
            ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => btn.addEventListener(ev, off));
          };
          bindHold(tL, () => { if (R3) R3.touchSteer = -1; }, () => { if (R3 && R3.touchSteer < 0) R3.touchSteer = 0; });
          bindHold(tR, () => { if (R3) R3.touchSteer = 1; }, () => { if (R3 && R3.touchSteer > 0) R3.touchSteer = 0; });
          bindHold(tN, () => { if (R3) R3.touchNitro = true; }, () => { if (R3) R3.touchNitro = false; });

          // Smooth canvas drag steer
          let dragX = null;
          cv.addEventListener('pointerdown', e => { if (R3?.mode === 'play') dragX = e.clientX; });
          cv.addEventListener('pointermove', e => {
            if (dragX == null || !R3 || R3.mode !== 'play') return;
            const dx = e.clientX - dragX;
            R3.touchSteer = Math.max(-1, Math.min(1, dx / 52));
          });
          const endDrag = () => { if (dragX != null) { dragX = null; if (R3) R3.touchSteer = 0; } };
          cv.addEventListener('pointerup', endDrag);
          cv.addEventListener('pointercancel', endDrag);

          // Keyboard support
          keyDownFn = e => {
            if (!R3) return;
            const k = e.key.toLowerCase();
            if (k === 'arrowleft' || k === 'a') R3.keys.l = true;
            else if (k === 'arrowright' || k === 'd') R3.keys.r = true;
            else if (k === ' ' || k === 'arrowup' || k === 'w' || k === 'shift') { R3.keys.n = true; if (k === ' ' || k === 'arrowup') e.preventDefault(); }
            else if (k === 'p') R3.togglePause();
            else if (k === 'enter') {
              if (R3.mode === 'menu' || R3.mode === 'over') R3.startRun();
              else if (R3.mode === 'pause') R3.togglePause();
              else if (R3.mode === 'play') R3.keys.n = true;
            }
          };
          keyUpFn = e => {
            if (!R3) return;
            const k = e.key.toLowerCase();
            if (k === 'arrowleft' || k === 'a') R3.keys.l = false;
            else if (k === 'arrowright' || k === 'd') R3.keys.r = false;
            else if (k === ' ' || k === 'arrowup' || k === 'w' || k === 'shift' || k === 'enter') R3.keys.n = false;
          };
          addEventListener('keydown', keyDownFn);
          addEventListener('keyup', keyUpFn);
        } catch (e) {
          const fb = $('.cd3-fb', wrap);
          if (fb) { fb.style.display = 'flex'; fb.textContent = '3D WebGL unavailable on this device: ' + (e.message || e); }
        }
      }).catch(() => {
        const fb = $('.cd3-fb', wrap);
        if (fb) { fb.style.display = 'flex'; fb.textContent = '3D engine load nahi hua. Reload karein.'; }
      });
    },
    unmount() {
      if (keyDownFn) { removeEventListener('keydown', keyDownFn); keyDownFn = null; }
      if (keyUpFn) { removeEventListener('keyup', keyUpFn); keyUpFn = null; }
      if (R3) { R3.destroy(); R3 = null; }
      rootEl = null;
    }
  });
})();
