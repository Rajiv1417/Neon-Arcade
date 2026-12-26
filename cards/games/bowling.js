/* 3D Neon Bowling Alley — Three.js glossy reflections, hook physics, flying pins, slow-mo strikes, 1-8 players */
(function () {
  'use strict';

  /* ---------- Deterministic Bowling Physics & Scoring ---------- */
  const LANE_HALF = 0.98;
  const GUTTER_X = 1.15;
  const PIT_Z = -20.6;
  const PIN_Z0 = -17.3;
  const RB = 0.165;
  const RP = 0.098;
  const PIN_H = 0.56;
  const DT = 1 / 120;

  const PIN_POS = [
    [0, PIN_Z0],
    [-0.27, PIN_Z0 - 0.46], [0.27, PIN_Z0 - 0.46],
    [-0.54, PIN_Z0 - 0.92], [0, PIN_Z0 - 0.92], [0.54, PIN_Z0 - 0.92],
    [-0.81, PIN_Z0 - 1.38], [-0.27, PIN_Z0 - 1.38], [0.27, PIN_Z0 - 1.38], [0.81, PIN_Z0 - 1.38]
  ];

  const r3 = x => Math.round(x * 1000) / 1000;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  function createSim(shot, mask) {
    const pwr = clamp(shot.power, 0.42, 1.0);
    const spd = 8.4 + pwr * 6.8;
    const ang = clamp(shot.angle, -0.26, 0.26);
    const spin = clamp(shot.spin, -1.0, 1.0);
    const ball = {
      x: clamp(shot.x, -0.78, 0.78),
      y: RB,
      z: 0.4,
      vx: Math.sin(ang) * spd,
      vy: 0,
      vz: -Math.cos(ang) * spd,
      spin,
      gutter: false,
      inPit: false,
      rotX: 0,
      rotZ: 0
    };
    const pins = PIN_POS.map(([px, pz], i) => {
      const alive = !!(mask ? mask[i] : 1);
      return {
        i, alive, fallen: !alive, hit: false,
        x: px, y: 0, z: pz,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        vrx: 0, vry: 0, vrz: 0,
        tilt: 0
      };
    });
    return { ball, pins, t: 0, hitCount: 0, firstHitT: -1, gutter: false, done: false };
  }

  function stepSim(sim, onEv) {
    if (sim.done) return false;
    sim.t += DT;
    const b = sim.ball;

    if (!b.inPit) {
      if (!b.gutter) {
        // Oil pattern: smooth glide early, sharper hook break in backend (z < -9)
        const hookZone = b.z < -8.5 ? 2.65 : b.z < -4.0 ? 1.05 : 0.45;
        b.vx += b.spin * hookZone * DT * (0.72 + Math.abs(b.vz) * 0.03);
        const drag = 0.045 * DT;
        b.vx *= (1 - drag);
        b.vz *= (1 - drag);
      } else {
        // Inside gutter groove — roll straight to pit
        b.vx = (Math.sign(b.x) * GUTTER_X - b.x) * 14 * DT;
        b.vy = (-0.08 + RB - b.y) * 10 * DT;
        b.vz *= (1 - 0.16 * DT);
      }

      b.x += b.vx * DT;
      b.y += b.vy * DT;
      b.z += b.vz * DT;
      b.rotX += b.vz * DT / RB;
      b.rotZ -= (b.vx * DT / RB) + b.spin * 8.5 * DT;

      if (!b.gutter && Math.abs(b.x) > LANE_HALF + 0.05 && b.z > PIN_Z0 + 0.15) {
        b.gutter = true;
        sim.gutter = true;
        b.y = RB - 0.05;
        onEv && onEv('gutter', b.x, b.y, b.z);
      }
      if (b.z < PIT_Z) {
        b.inPit = true;
        b.vy = -2.2;
      }
    } else {
      b.z += b.vz * 0.45 * DT;
      b.vy -= 14 * DT;
      b.y = Math.max(-0.65, b.y + b.vy * DT);
    }

    // Ball-to-Pin collisions
    if (!b.gutter && b.z > PIT_Z + 0.2) {
      for (const p of sim.pins) {
        if (!p.alive || p.y > 1.2) continue;
        const dx = p.x - b.x, dz = p.z - b.z;
        const R = RB + RP + 0.03;
        const d2 = dx * dx + dz * dz;
        if (d2 >= R * R || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, nz = dz / d;
        const ov = R - d;
        p.x += nx * ov * 0.88; p.z += nz * ov * 0.88;
        b.x -= nx * ov * 0.12; b.z -= nz * ov * 0.12;
        const rvx = p.vx - b.vx, rvz = p.vz - b.vz;
        const vn = rvx * nx + rvz * nz;
        if (vn < 0) {
          const imp = -1.68 * vn;
          p.vx += nx * imp * 1.18 + b.spin * 0.8;
          p.vz += nz * imp * 1.22;
          p.vy = Math.max(p.vy, 1.35 + Math.abs(vn) * 0.24);
          b.vx -= nx * imp * 0.11;
          b.vz -= nz * imp * 0.095;
          p.vrx += nz * imp * 2.1;
          p.vrz -= nx * imp * 2.2;
          p.vry += ((p.i % 2 ? 1 : -1) * 2.8) + (nx * 1.4);
          if (!p.hit) {
            p.hit = true;
            sim.hitCount++;
            if (sim.firstHitT < 0) sim.firstHitT = sim.t;
            onEv && onEv('pin', p.x, p.y + 0.2, p.z, Math.abs(vn));
          }
          p.fallen = true;
        }
      }
    }

    // Pin-to-Pin collisions & gravity
    for (let i = 0; i < sim.pins.length; i++) {
      const a = sim.pins[i];
      if (!a.alive) continue;
      if (a.hit) {
        a.vy -= 12.5 * DT;
        a.x += a.vx * DT;
        a.y += a.vy * DT;
        a.z += a.vz * DT;
        a.rx += a.vrx * DT;
        a.ry += a.vry * DT;
        a.rz += a.vrz * DT;
        a.tilt = Math.min(Math.PI * 0.5, Math.hypot(a.rx, a.rz));

        // Side kickback wall bounce
        const wallX = 1.24;
        if (Math.abs(a.x) > wallX && a.z > PIT_Z - 0.5) {
          a.x = Math.sign(a.x) * wallX;
          a.vx *= -0.52;
          a.vz *= 0.84;
          a.vry += 3;
        }
        // Floor bounce / settle
        const floorY = a.z < PIT_Z + 0.25 ? -0.55 : 0.085;
        if (a.y < floorY) {
          a.y = floorY;
          if (Math.abs(a.vy) > 0.7) a.vy *= -0.34; else a.vy = 0;
          a.vx *= 0.96; a.vz *= 0.96;
          a.vrx *= 0.93; a.vrz *= 0.93; a.vry *= 0.92;
        }
      }

      for (let j = i + 1; j < sim.pins.length; j++) {
        const c = sim.pins[j];
        if (!c.alive || (!a.hit && !c.hit)) continue;
        const dx = c.x - a.x, dz = c.z - a.z;
        if (Math.abs(a.y - c.y) > 0.45) continue;
        const R = RP * 2.18;
        const d2 = dx * dx + dz * dz;
        if (d2 >= R * R || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, nz = dz / d;
        const ov = (R - d) * 0.5;
        a.x -= nx * ov; a.z -= nz * ov;
        c.x += nx * ov; c.z += nz * ov;
        const rvx = c.vx - a.vx, rvz = c.vz - a.vz;
        const vn = rvx * nx + rvz * nz;
        if (vn < 0) {
          const imp = -0.92 * vn;
          a.vx -= nx * imp; a.vz -= nz * imp;
          c.vx += nx * imp; c.vz += nz * imp;
          if (!a.hit) {
            a.hit = true; a.fallen = true; a.vy = 0.8 + imp * 0.2;
            a.vrx = nz * imp * 2.2; a.vrz = -nx * imp * 2.2;
            onEv && onEv('pin', a.x, a.y + 0.2, a.z, imp);
          }
          if (!c.hit) {
            c.hit = true; c.fallen = true; c.vy = 0.8 + imp * 0.2;
            c.vrx = -nz * imp * 2.2; c.vrz = nx * imp * 2.2;
            onEv && onEv('pin', c.x, c.y + 0.2, c.z, imp);
          }
        }
      }
    }

    const doneAfterHit = sim.firstHitT >= 0 && sim.t > sim.firstHitT + 1.55;
    if (doneAfterHit || (sim.gutter && b.z < -18.8) || sim.t > 3.6) {
      sim.done = true;
      return false;
    }
    return true;
  }

  function runDeterministic(shot, mask) {
    const sim = createSim(shot, mask);
    let guard = 0;
    while (stepSim(sim) && guard++ < 520) { }
    const knocked = [];
    const nextMask = mask.slice();
    sim.pins.forEach((p, i) => {
      if (mask[i] && (p.hit || p.fallen || p.tilt > 0.45)) {
        knocked.push(i);
        nextMask[i] = 0;
      }
    });
    return {
      knocked,
      count: knocked.length,
      nextMask,
      gutter: sim.gutter,
      dur: Math.min(3.5, sim.t)
    };
  }

  function scoreFrames(rolls, maxFrames) {
    const frames = [];
    let i = 0, total = 0;
    for (let f = 0; f < maxFrames; f++) {
      const r1 = rolls[i];
      if (r1 == null) { frames.push({ marks: [], score: null, total: null }); continue; }
      if (f === maxFrames - 1) {
        const r2 = rolls[i + 1], r3 = rolls[i + 2];
        const m = [];
        m.push(r1 === 10 ? 'X' : r1 === 0 ? '-' : String(r1));
        if (r2 != null) {
          if (r1 === 10) m.push(r2 === 10 ? 'X' : r2 === 0 ? '-' : String(r2));
          else if (r1 + r2 === 10) m.push('/');
          else m.push(r2 === 0 ? '-' : String(r2));
        }
        if (r3 != null) {
          if (r2 === 10 || (r1 < 10 && r1 + (r2 || 0) === 10)) m.push(r3 === 10 ? 'X' : r3 === 0 ? '-' : String(r3));
          else if ((r2 || 0) + r3 === 10) m.push('/');
          else m.push(r3 === 0 ? '-' : String(r3));
        }
        const need3 = (r1 === 10) || (r2 != null && r1 + r2 === 10);
        const done = need3 ? (r3 != null) : (r2 != null);
        if (done) {
          const s = r1 + (r2 || 0) + (r3 || 0);
          total += s;
          frames.push({ marks: m, score: s, total });
        } else frames.push({ marks: m, score: null, total: null });
        break;
      }
      if (r1 === 10) {
        const r2 = rolls[i + 1], r3 = rolls[i + 2];
        if (r2 != null && r3 != null) {
          const s = 10 + r2 + r3; total += s;
          frames.push({ marks: ['', 'X'], score: s, total });
        } else frames.push({ marks: ['', 'X'], score: null, total: null });
        i += 1;
      } else {
        const r2 = rolls[i + 1];
        if (r2 != null) {
          if (r1 + r2 === 10) {
            const r3 = rolls[i + 2];
            if (r3 != null) {
              const s = 10 + r3; total += s;
              frames.push({ marks: [r1 === 0 ? '-' : String(r1), '/'], score: s, total });
            } else frames.push({ marks: [r1 === 0 ? '-' : String(r1), '/'], score: null, total: null });
          } else {
            const s = r1 + r2; total += s;
            frames.push({ marks: [r1 === 0 ? '-' : String(r1), r2 === 0 ? '-' : String(r2)], score: s, total });
          }
          i += 2;
        } else {
          frames.push({ marks: [r1 === 0 ? '-' : String(r1), ''], score: null, total: null });
          i += 1;
        }
      }
    }
    return { frames, total };
  }

  function advanceTurn(st) {
    const p = st.turn, last = st.frame === st.maxFrames - 1;
    const standing = st.mask.reduce((a, b) => a + b, 0);
    const res = st.lastRes;
    const streak = res.count === 10 ? (st.streaks[p] + 1) : (standing === 0 && st.roll === 1 ? 0 : (st.roll === 0 ? 0 : st.streaks[p]));

    if (st.roll === 0) {
      if (res.count === 10) st.streaks[p]++;
      else st.streaks[p] = 0;
    } else if (res.count < standing) {
      st.streaks[p] = 0;
    }
    void streak;

    if (!last) {
      if (st.roll === 0 && standing > 0) {
        st.roll = 1;
        return;
      }
      st.mask = Array(10).fill(1);
      st.roll = 0;
      if (p + 1 < st.n) st.turn = p + 1;
      else { st.turn = 0; st.frame++; }
    } else {
      const fRolls = st.lastFrameRolls[p];
      if (fRolls.length === 1) {
        st.roll = 1;
        if (standing === 0) st.mask = Array(10).fill(1);
        return;
      }
      if (fRolls.length === 2) {
        const earnedBonus = fRolls[0] === 10 || (fRolls[0] + fRolls[1] === 10);
        if (earnedBonus) {
          st.roll = 2;
          if (standing === 0) st.mask = Array(10).fill(1);
          return;
        }
      }
      // Player finished final frame
      st.mask = Array(10).fill(1);
      st.roll = 0;
      if (p + 1 < st.n) st.turn = p + 1;
      else {
        const totals = st.rolls.map(r => scoreFrames(r, st.maxFrames).total);
        let best = 0;
        for (let k = 1; k < st.n; k++) if (totals[k] > totals[best]) best = k;
        st.win = best;
        st.phase = 'over';
      }
    }
  }

  /* ---------- Three.js Neon Bowling Scene Controller ---------- */
  const BALL_COLORS = ['#00e5ff', '#ff2d95', '#39ff7f', '#ffc83d', '#a855f7', '#ff6b4a', '#38bdf8', '#f472b6'];
  let R3 = null;

  function makeLaneTex() {
    return N3D.canvasTex(512, 1024, (g, w, h) => {
      // Rich varnished lane wood planks
      const base = g.createLinearGradient(0, 0, w, 0);
      base.addColorStop(0, '#141932');
      base.addColorStop(0.08, '#281f38');
      base.addColorStop(0.5, '#3b2842');
      base.addColorStop(0.92, '#281f38');
      base.addColorStop(1, '#141932');
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);

      const boards = 39, bw = w / boards;
      for (let i = 0; i < boards; i++) {
        const shade = ((i * 37) % 11) / 11;
        g.fillStyle = `rgba(${170 + shade * 60}, ${115 + shade * 40}, ${85 + shade * 55}, ${0.14 + shade * 0.14})`;
        g.fillRect(i * bw, 0, bw - 1, h);
        g.fillStyle = 'rgba(0,0,0,0.22)';
        g.fillRect(i * bw + bw - 1, 0, 1, h);
      }

      // Oil sheen highlight down the center
      const sheen = g.createLinearGradient(0, 0, w, 0);
      sheen.addColorStop(0, 'rgba(0,229,255,0.25)');
      sheen.addColorStop(0.18, 'rgba(0,229,255,0)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0.12)');
      sheen.addColorStop(0.82, 'rgba(255,45,149,0)');
      sheen.addColorStop(1, 'rgba(255,45,149,0.25)');
      g.fillStyle = sheen;
      g.fillRect(0, 0, w, h);

      // Lane arrows (aim markers)
      g.fillStyle = '#00f0ff';
      g.shadowColor = '#00f0ff';
      g.shadowBlur = 12;
      const ay = h * 0.72;
      for (let k = -3; k <= 3; k++) {
        const ax = w / 2 + k * 56;
        const dy = Math.abs(k) * 26;
        g.beginPath();
        g.moveTo(ax, ay + dy - 30);
        g.lineTo(ax - 9, ay + dy + 8);
        g.lineTo(ax + 9, ay + dy + 8);
        g.closePath();
        g.fill();
      }
      // Rangefinder dots
      const dotY = h * 0.87;
      for (let k = -3; k <= 3; k++) {
        g.beginPath();
        g.arc(w / 2 + k * 52, dotY, k === 0 ? 7 : 5, 0, Math.PI * 2);
        g.fillStyle = k === 0 ? '#ff2d95' : '#00f0ff';
        g.fill();
      }
      // Foul line neon bar
      g.fillStyle = '#ff2d95';
      g.shadowColor = '#ff2d95';
      g.shadowBlur = 18;
      g.fillRect(0, h * 0.94, w, 12);
    }, { aniso: 4 });
  }

  function makeBallTex(colorHex) {
    const tv = N3D.isTv();
    return N3D.canvasTex(tv ? 256 : 512, tv ? 128 : 256, (g, w, h) => {
      g.fillStyle = '#0f1224';
      g.fillRect(0, 0, w, h);
      const gr = g.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, colorHex);
      gr.addColorStop(0.5, '#111630');
      gr.addColorStop(1, colorHex);
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);

      // Swirling metallic ribbons so spin looks super visible
      g.strokeStyle = 'rgba(255,255,255,0.72)';
      g.lineWidth = w * 0.02;
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        for (let x = 0; x <= w; x += 8) {
          const y = h * (0.25 + i * 0.25) + Math.sin(x / w * Math.PI * 4 + i * 1.4) * (h * 0.11);
          if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
      g.strokeStyle = colorHex;
      g.lineWidth = h * 0.095;
      g.beginPath();
      g.moveTo(0, h * 0.5);
      g.lineTo(w, h * 0.5);
      g.stroke();
      // Finger holes
      g.fillStyle = '#05060d';
      [[w * 0.5, h * 0.28, w * 0.021], [w * 0.45, h * 0.18, w * 0.017], [w * 0.55, h * 0.18, w * 0.017]].forEach(([x, y, r]) => {
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      });
    });
  }

  function makePinTex() {
    return N3D.canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#f8f9ff';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ff1f5a';
      g.fillRect(0, h * 0.28, w, h * 0.065);
      g.fillRect(0, h * 0.39, w, h * 0.055);
      g.fillStyle = '#00e5ff';
      g.fillRect(0, h * 0.88, w, h * 0.025);
    });
  }

  function makeSignTex() {
    const tv = N3D.isTv();
    return N3D.canvasTex(tv ? 512 : 1024, tv ? 128 : 256, (g, w, h) => {
      g.fillStyle = '#08061c';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ff2d95';
      g.lineWidth = w * 0.01;
      g.shadowColor = '#ff2d95';
      g.shadowBlur = w * 0.022;
      g.strokeRect(w * 0.02, h * 0.07, w * 0.96, h * 0.86);
      g.font = `900 ${Math.round(h * 0.44)}px Baloo, Inter, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.shadowColor = '#00f0ff';
      g.shadowBlur = w * 0.03;
      g.fillStyle = '#d8ffff';
      g.fillText('NEON BOWL', w / 2, h / 2 + 3);
    });
  }

  function init3D(canvas, container) {
    const T = window.THREE;
    const renderer = N3D.createRenderer(canvas, { exposure: 1.24, maxDpr: 1.5 });
    const tv = renderer._tv;
    const scaler = N3D.createScaler(renderer);
    const scene = new T.Scene();
    scene.background = new T.Color('#070516');
    scene.fog = new T.FogExp2('#070516', tv ? 0.022 : 0.024);

    const camera = new T.PerspectiveCamera(50, 1, 0.1, 80);
    camera.position.set(0, 2.2, 4.9);
    camera.lookAt(0, 0.35, -14);

    // Lightweight lighting (2 lights on TV vs 4 on mobile/desktop — huge GPU speedup)
    const hemi = new T.HemisphereLight('#00e5ff', '#ff2d95', tv ? 1.15 : 0.9);
    scene.add(hemi);
    const key = new T.DirectionalLight('#ffffff', tv ? 1.45 : 1.15);
    key.position.set(2, 10, 6);
    scene.add(key);
    if (!tv) {
      const neonCyan = new T.PointLight('#00f0ff', 1.8, 20);
      neonCyan.position.set(-2.2, 2.6, -8);
      scene.add(neonCyan);
      const neonPink = new T.PointLight('#ff2d95', 1.8, 20);
      neonPink.position.set(2.2, 2.6, -15);
      scene.add(neonPink);
    }

    // Under-lane reflection backdrop (shown on phone/desktop; hidden on TV to cut GPU fillrate in half)
    const reflGroup = new T.Group();
    reflGroup.scale.y = -1;
    reflGroup.position.y = -0.02;
    reflGroup.visible = !tv;
    scene.add(reflGroup);

    // Glossy bowling lane surface (Phong specular is far faster than PBR Standard on TV GPUs)
    const laneLen = 24.5;
    const laneGeo = new T.PlaneGeometry(LANE_HALF * 2, laneLen);
    const laneMat = new T.MeshPhongMaterial({
      map: makeLaneTex(),
      shininess: 95,
      specular: '#5588aa',
      transparent: !tv,
      opacity: tv ? 1.0 : 0.78
    });
    const laneMesh = new T.Mesh(laneGeo, laneMat);
    laneMesh.rotation.x = -Math.PI / 2;
    laneMesh.position.set(0, 0, -laneLen / 2 + 4.2);
    scene.add(laneMesh);

    // Deep dark mirror backing under reflected objects
    const floorBack = new T.Mesh(
      new T.PlaneGeometry(18, 36),
      new T.MeshBasicMaterial({ color: '#060414' })
    );
    floorBack.rotation.x = -Math.PI / 2;
    floorBack.position.set(0, -1.6, -10);
    scene.add(floorBack);

    // Gutters
    const gutMat = new T.MeshLambertMaterial({ color: '#100c22' });
    const gutSeg = tv ? 8 : 12;
    [-1, 1].forEach(s => {
      const gut = new T.Mesh(new T.CylinderGeometry(0.18, 0.18, laneLen, gutSeg, 1, true, Math.PI, Math.PI), gutMat);
      gut.rotation.z = Math.PI / 2;
      gut.rotation.y = Math.PI / 2;
      gut.position.set(s * GUTTER_X, 0.01, -laneLen / 2 + 4.2);
      scene.add(gut);

      const ledMat = new T.MeshBasicMaterial({ color: s < 0 ? '#00f0ff' : '#ff2d95' });
      const rail = new T.Mesh(new T.BoxGeometry(0.05, 0.05, laneLen), ledMat);
      rail.position.set(s * (LANE_HALF + 0.025), 0.03, -laneLen / 2 + 4.2);
      scene.add(rail);
      reflGroup.add(rail.clone());

      const wall = new T.Mesh(
        new T.BoxGeometry(0.14, 0.36, laneLen),
        new T.MeshLambertMaterial({ color: '#171230', emissive: s < 0 ? '#002233' : '#330022' })
      );
      wall.position.set(s * 1.38, 0.18, -laneLen / 2 + 4.2);
      scene.add(wall);
    });

    // Neon Ceiling Arches (receding perspective portals)
    const archMats = [];
    const archColors = ['#00f0ff', '#7c3aed', '#ff2d95'];
    const archCount = tv ? 6 : 9;
    const archStep = tv ? 4.0 : 2.75;
    const archGeo = new T.TorusGeometry(2.85, 0.048, tv ? 5 : 8, tv ? 22 : 36, Math.PI);
    for (let i = 0; i < archCount; i++) {
      const z = 1.5 - i * archStep;
      const mat = new T.MeshBasicMaterial({ color: archColors[i % 3] });
      archMats.push(mat);
      const arch = new T.Mesh(archGeo, mat);
      arch.position.set(0, 0.6, z);
      scene.add(arch);

      const archR = new T.Mesh(archGeo, mat);
      archR.position.set(0, 0.6, z);
      reflGroup.add(archR);
    }

    // Back Pinsetter Masking Unit + Neon Marquee
    const hood = new T.Mesh(
      new T.BoxGeometry(5.8, 3.2, 0.4),
      new T.MeshBasicMaterial({ color: '#0d0924' })
    );
    hood.position.set(0, 2.3, -19.2);
    scene.add(hood);

    const signMat = new T.MeshBasicMaterial({ map: makeSignTex() });
    const sign = new T.Mesh(new T.PlaneGeometry(4.3, 1.08), signMat);
    sign.position.set(0, 2.45, -18.96);
    scene.add(sign);

    const signR = new T.Mesh(new T.PlaneGeometry(4.3, 1.08), new T.MeshBasicMaterial({ map: signMat.map, transparent: true, opacity: 0.48 }));
    signR.position.set(0, 2.45, -18.96);
    reflGroup.add(signR);

    // Pin deck back wall (dark velvet pit)
    const pitBack = new T.Mesh(
      new T.BoxGeometry(4.8, 2.4, 0.3),
      new T.MeshBasicMaterial({ color: '#050311' })
    );
    pitBack.position.set(0, 0.6, -21.2);
    scene.add(pitBack);

    // Side kickbacks in pin deck
    [-1, 1].forEach(s => {
      const kb = new T.Mesh(
        new T.BoxGeometry(0.14, 1.1, 4.2),
        new T.MeshBasicMaterial({ color: '#1b143b' })
      );
      kb.position.set(s * 1.38, 0.5, -18.9);
      scene.add(kb);
    });

    // Sculpted LatheGeometry Bowling Pin silhouette
    const pts = [
      [0.001, 0.0], [0.072, 0.0], [0.095, 0.09], [0.104, 0.19],
      [0.088, 0.29], [0.056, 0.37], [0.052, 0.42], [0.068, 0.49],
      [0.054, 0.545], [0.001, 0.56]
    ].map(([r, y]) => new T.Vector2(r, y));
    const pinGeo = new T.LatheGeometry(pts, tv ? 10 : 16);
    const pinMat = new T.MeshPhongMaterial({
      map: makePinTex(),
      shininess: 80,
      specular: '#ffffff',
      emissive: '#222238',
      emissiveIntensity: 0.38
    });
    const pinReflMat = new T.MeshBasicMaterial({ color: '#ccd6ff', transparent: true, opacity: 0.30 });

    const pinMeshes = [], pinRefls = [];
    for (let i = 0; i < 10; i++) {
      const m = new T.Mesh(pinGeo, pinMat);
      m.position.set(PIN_POS[i][0], 0, PIN_POS[i][1]);
      scene.add(m);
      pinMeshes.push(m);

      const mr = new T.Mesh(pinGeo, pinReflMat);
      mr.position.copy(m.position);
      reflGroup.add(mr);
      pinRefls.push(mr);
    }

    // Bowling Ball & its reflection
    const ballGeo = new T.SphereGeometry(RB, tv ? 16 : 24, tv ? 12 : 18);
    const ballMat = new T.MeshPhongMaterial({
      map: makeBallTex(BALL_COLORS[0]),
      shininess: 110,
      specular: '#ffffff',
      emissive: BALL_COLORS[0],
      emissiveIntensity: 0.16
    });
    const ballMesh = new T.Mesh(ballGeo, ballMat);
    ballMesh.position.set(0, RB, 0.4);
    scene.add(ballMesh);

    const ballReflMat = new T.MeshBasicMaterial({ color: BALL_COLORS[0], transparent: true, opacity: 0.34 });
    const ballRefl = new T.Mesh(ballGeo, ballReflMat);
    reflGroup.add(ballRefl);

    // Ball neon glow halo
    const ballGlow = new T.Sprite(new T.SpriteMaterial({
      map: N3D.glowTex('#ffffff', 'rgba(0,229,255,0.45)', 'rgba(0,229,255,0)'),
      transparent: true, blending: T.AdditiveBlending, depthWrite: false
    }));
    ballGlow.scale.set(0.95, 0.95, 1);
    scene.add(ballGlow);

    // Curved Aim / Hook Guide Dots
    const aimDots = [];
    const dotGeo = new T.CircleGeometry(0.052, 8);
    for (let i = 0; i < (tv ? 14 : 20); i++) {
      const m = new T.MeshBasicMaterial({
        color: '#00f0ff',
        transparent: true,
        opacity: Math.max(0.22, 0.92 - i * 0.045),
        blending: T.AdditiveBlending,
        depthWrite: false
      });
      const d = new T.Mesh(dotGeo, m);
      d.rotation.x = -Math.PI / 2;
      d.position.y = 0.025;
      scene.add(d);
      aimDots.push(d);
    }

    // Strike Shockwave Ring
    const ringMat = new T.MeshBasicMaterial({ color: '#00f0ff', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
    const shockRing = new T.Mesh(new T.TorusGeometry(0.3, 0.05, 6, tv ? 22 : 36), ringMat);
    shockRing.rotation.x = Math.PI / 2;
    shockRing.position.set(0, 0.14, PIN_Z0 - 0.5);
    scene.add(shockRing);

    const particles = N3D.createParticles(scene, tv ? 75 : 180, 0.32);

    const state = {
      renderer, scaler, scene, camera, container,
      archMats, pinMeshes, pinRefls, ballMesh, ballRefl, ballGlow, ballMat, ballReflMat,
      aimDots, shockRing, ringMat, particles,
      ballColorIdx: -1,
      sim: null,
      acc: 0,
      lastNow: 0,
      raf: 0,
      shake: 0,
      ringT: 0,
      celebrateT: 0,
      slowMo: 0,
      camTargetX: 0,
      camTargetZ: -14,
      lastBallX: 0,
      alive: true
    };

    function setBallColor(idx) {
      if (state.ballColorIdx === idx) return;
      state.ballColorIdx = idx;
      const c = BALL_COLORS[idx % BALL_COLORS.length];
      if (state.ballMat.map) state.ballMat.map.dispose();
      state.ballMat.map = makeBallTex(c);
      state.ballMat.emissive.set(c);
      state.ballMat.needsUpdate = true;
      state.ballReflMat.color.set(c);
      state.aimDots.forEach(d => d.material.color.set(c));
    }

    function updateAim(aim, mask) {
      const show = !!aim && !state.sim;
      if (!show) {
        state.aimDots.forEach(d => { d.visible = false; });
        return;
      }
      // Run lightweight preview trace of the ball curve
      const sim = createSim({ x: aim.x, angle: aim.angle, power: aim.power, spin: aim.spin }, mask);
      const pts = [];
      for (let k = 0; k < 210; k++) {
        stepSim(sim);
        if (k % 9 === 0 && pts.length < state.aimDots.length && sim.ball.z > PIN_Z0 - 0.5) {
          pts.push([sim.ball.x, sim.ball.z, sim.gutter]);
        }
        if (sim.gutter || sim.ball.z <= PIN_Z0 + 0.1) break;
      }
      state.aimDots.forEach((d, i) => {
        if (i < pts.length) {
          d.visible = true;
          d.position.set(pts[i][0], 0.025, pts[i][1]);
          d.material.color.set(pts[i][2] ? '#ff3b5c' : BALL_COLORS[Math.max(0, state.ballColorIdx) % BALL_COLORS.length]);
        } else {
          d.visible = false;
        }
      });
      // Position idle ball
      state.ballMesh.position.set(aim.x, RB, 0.4);
      state.ballMesh.rotation.set(0, -aim.angle, 0);
      state.ballRefl.position.copy(state.ballMesh.position);
      state.ballGlow.position.set(aim.x, RB * 0.8, 0.4);
      state.ballGlow.visible = true;
    }

    function syncPinsFromMask(mask) {
      for (let i = 0; i < 10; i++) {
        const up = !!mask[i];
        const m = state.pinMeshes[i], mr = state.pinRefls[i];
        m.visible = mr.visible = up;
        m.position.set(PIN_POS[i][0], 0, PIN_POS[i][1]);
        m.rotation.set(0, 0, 0);
        mr.position.copy(m.position);
        mr.rotation.set(0, 0, 0);
      }
    }

    function startShot(shot, mask, colorIdx) {
      setBallColor(colorIdx);
      state.aimDots.forEach(d => { d.visible = false; });
      state.sim = createSim(shot, mask);
      state.acc = 0;
      state.slowMo = 0;
      state.ringT = 0;
      state.celebrateT = 0;
      sfx('wall', { r: 0.72, v: 0.65 });
    }

    function tick(now) {
      if (!state.alive || !state.container.isConnected) return;
      state.raf = requestAnimationFrame(tick);
      if (!state.lastNow) state.lastNow = now;
      const rawDt = Math.min(0.05, (now - state.lastNow) / 1000);
      state.lastNow = now;
      state.scaler.tick(rawDt);
      N3D.fitRenderer(state.renderer, state.camera, state.container);

      const tSec = now * 0.001;
      // Subtle arch breathing / strike rainbow wave
      state.archMats.forEach((m, i) => {
        if (state.celebrateT > 0) {
          m.color.setHSL(((tSec * 2.2) + i * 0.12) % 1, 1, 0.56);
        } else {
          const baseH = [0.52, 0.74, 0.90][i % 3];
          m.color.setHSL(baseH, 0.95, 0.52 + 0.12 * Math.sin(tSec * 2.6 + i * 0.7));
        }
      });

      if (state.celebrateT > 0) state.celebrateT = Math.max(0, state.celebrateT - rawDt);
      if (state.shake > 0) state.shake = Math.max(0, state.shake - rawDt * 2.8);

      // Update active simulation with dramatic slow-mo at impact
      let simDt = rawDt;
      if (state.sim && state.slowMo > 0) {
        state.slowMo = Math.max(0, state.slowMo - rawDt);
        simDt = rawDt * 0.36;
      }

      if (state.sim) {
        state.acc += simDt;
        let steps = 0;
        while (state.acc >= DT && steps < 10) {
          steps++;
          state.acc -= DT;
          const prevHit = state.sim.hitCount;
          stepSim(state.sim, (ev, x, y, z, intensity) => {
            if (ev === 'pin') {
              sfx('hit', { v: Math.min(1, 0.4 + (intensity || 4) / 12), r: 1.0 + Math.random() * 0.28 });
              state.particles.burst(x, y, z, 10, ['#00f0ff', '#ff2d95', '#ffffff'], 4.2, 0.55);
              state.shake = Math.max(state.shake, 0.28);
            } else if (ev === 'gutter') {
              sfx('bad', { r: 0.75, v: 0.85 });
            }
          });
          if (prevHit === 0 && state.sim.hitCount > 0) {
            state.slowMo = 0.46;
            state.ringT = 0.85;
            const c = BALL_COLORS[Math.max(0, state.ballColorIdx) % BALL_COLORS.length];
            state.ringMat.color.set(c);
            state.particles.burst(state.sim.ball.x, 0.35, state.sim.ball.z - 0.3, 28, ['#00f0ff', '#ff2d95', '#ffd84d', '#ffffff'], 6.5, 0.9);
            // If strike likely (heavy pocket hit), trigger celebration glow
            if (state.sim.pins.filter(p => p.alive).length === 10 && Math.abs(state.sim.ball.x) < 0.38) {
              state.celebrateT = 2.0;
            }
          }
        }

        // Sync ball mesh
        const b = state.sim.ball;
        state.ballMesh.position.set(b.x, b.y, b.z);
        state.ballMesh.rotation.set(b.rotX, 0, b.rotZ);
        state.ballRefl.position.set(b.x, b.y, b.z);
        state.ballGlow.position.set(b.x, Math.max(0.08, b.y), b.z);

        // Emit subtle neon trail behind rolling ball
        if (!b.inPit && Math.random() < 0.75) {
          state.particles.emit(
            b.x + (Math.random() - 0.5) * 0.14, 0.06, b.z + 0.12,
            (Math.random() - 0.5) * 0.25, 0.18 + Math.random() * 0.22, 0.6,
            BALL_COLORS[Math.max(0, state.ballColorIdx) % BALL_COLORS.length], 0.38, -0.4
          );
        }

        // Sync pin meshes
        for (let i = 0; i < 10; i++) {
          const p = state.sim.pins[i];
          const m = state.pinMeshes[i], mr = state.pinRefls[i];
          m.visible = mr.visible = p.alive;
          if (!p.alive) continue;
          m.position.set(p.x, p.y, p.z);
          m.rotation.set(p.rx, p.ry, p.rz);
          mr.position.copy(m.position);
          mr.rotation.copy(m.rotation);
        }

        // Dynamic follow camera down the lane + zoom on pin deck
        const camZ = clamp(b.z + 5.2, -11.4, 5.2);
        const camY = b.z < -12 ? 1.65 : 2.18;
        const camX = b.x * 0.32;
        state.camera.position.x += (camX - state.camera.position.x) * 0.12;
        state.camera.position.y += (camY - state.camera.position.y) * 0.08;
        state.camera.position.z += (camZ - state.camera.position.z) * 0.10;
        const lookZ = clamp(b.z - 9, -19.5, -14);
        state.camera.lookAt(b.x * 0.2, 0.38, lookZ);
      } else {
        // Gentle idle camera float behind the ball
        const tx = state.lastBallX * 0.35 + Math.sin(tSec * 0.55) * 0.08;
        state.camera.position.x += (tx - state.camera.position.x) * 0.08;
        state.camera.position.y += (2.15 + Math.sin(tSec * 0.9) * 0.04 - state.camera.position.y) * 0.08;
        state.camera.position.z += (4.85 - state.camera.position.z) * 0.08;
        state.camera.lookAt(state.lastBallX * 0.18, 0.32, -14.5);
      }

      // Micro screen shake
      if (state.shake > 0) {
        state.camera.position.x += (Math.random() - 0.5) * state.shake * 0.16;
        state.camera.position.y += (Math.random() - 0.5) * state.shake * 0.12;
      }

      // Shockwave ring expansion
      if (state.ringT > 0) {
        state.ringT = Math.max(0, state.ringT - rawDt);
        const k = 1 - state.ringT / 0.85;
        state.shockRing.scale.set(1 + k * 7.5, 1 + k * 7.5, 1);
        state.ringMat.opacity = (1 - k) * 0.85;
      } else {
        state.ringMat.opacity = 0;
      }

      state.particles.update(rawDt);
      state.renderer.render(state.scene, state.camera);
    }

    state.setBallColor = setBallColor;
    state.updateAim = updateAim;
    state.syncPinsFromMask = syncPinsFromMask;
    state.startShot = startShot;
    state.celebrate = () => {
      state.celebrateT = 2.6;
      state.ringT = 0.95;
      state.particles.burst(0, 0.9, PIN_Z0 - 0.5, 55, ['#00f0ff', '#ff2d95', '#ffd84d', '#39ff7f', '#ffffff'], 8.2, 1.3, -6.5);
    };
    state.destroy = () => {
      state.alive = false;
      cancelAnimationFrame(state.raf);
      N3D.dispose(state.scene, state.renderer);
    };

    state.raf = requestAnimationFrame(tick);
    return state;
  }

  /* ---------- UI / Local Aim State ---------- */
  const L = { x: 0, angle: 0, power: 0.84, spin: 0, sid: -1, root: null, glErr: '' };

  function pinDotsHTML(mask) {
    // 4-3-2-1 triangle (back row at top)
    const rows = [[6, 7, 8, 9], [3, 4, 5], [1, 2], [0]];
    return `<div class="bw3-pins">${rows.map(r => `<div class="bw3-prow">${r.map(i => `<i class="${mask[i] ? 'on' : ''}"></i>`).join('')}</div>`).join('')}</div>`;
  }

  function fullScorecardHTML(v) {
    const head = ['Player', ...Array.from({ length: v.maxFrames }, (_, i) => i + 1), 'Total'];
    const rows = v.names.map((nm, p) => {
      const sc = scoreFrames(v.rolls[p], v.maxFrames);
      return [
        esc(nm),
        ...sc.frames.map(f => `<div class="bw3-fc"><small>${f.marks.join(' ')}</small><b>${f.total ?? ''}</b></div>`),
        `<b style="color:#00e5ff">${sc.total}</b>`
      ];
    });
    return `<div style="overflow-x:auto">${scoreTable(head, rows)}</div>`;
  }

  function mountScene(root, v) {
    const stage = $('.bw3-stage', root);
    const cv = $('.bw3-cv', root);
    if (!stage || !cv) return;
    if (R3 && R3.container === stage && R3.alive) return;
    if (R3) { R3.destroy(); R3 = null; }
    L.glErr = '';
    N3D.load().then(() => {
      if (!stage.isConnected) return;
      try {
        R3 = init3D(cv, stage);
        R3.setBallColor(v.turn >= 0 ? v.turn : 0);
        R3.syncPinsFromMask(v.mask);
        R3.lastBallX = L.x;
        R3.updateAim(v.turn === v.me && v.phase === 'aim' ? L : null, v.mask);
      } catch (e) {
        L.glErr = e.message || 'WebGL unavailable';
        const fb = $('.bw3-fb', stage);
        if (fb) { fb.style.display = 'flex'; fb.textContent = '3D WebGL unavailable on this device: ' + L.glErr; }
      }
    }).catch(() => {
      const fb = $('.bw3-fb', stage);
      if (fb) { fb.style.display = 'flex'; fb.textContent = '3D engine load nahi hua. Reload karein.'; }
    });
  }

  function bindControls(root, getV) {
    const stage = $('.bw3-stage', root);
    const sx = $('.bw3-x', root), ss = $('.bw3-spin', root), go = $('.bw3-go', root), scb = $('.bw3-scb', root);
    if (stage && !stage._b) {
      stage._b = 1;
      let start = null;
      stage.addEventListener('pointerdown', e => {
        const v = getV();
        if (!v || v.turn !== v.me || v.phase !== 'aim' || v.over) return;
        start = { x: e.clientX, y: e.clientY, t: performance.now(), baseA: L.angle, baseS: L.spin };
        try { stage.setPointerCapture(e.pointerId); } catch (_) { }
      });
      stage.addEventListener('pointermove', e => {
        if (!start) return;
        const v = getV();
        if (!v || v.turn !== v.me || v.phase !== 'aim') { start = null; return; }
        const dx = e.clientX - start.x;
        const dy = start.y - e.clientY;
        L.angle = clamp(-dx / 260, -0.24, 0.24);
        L.spin = clamp(dx / 190, -0.95, 0.95);
        L.power = clamp(0.55 + dy / 280, 0.52, 1.0);
        if (ss) ss.value = L.spin.toFixed(2);
        if (R3) R3.updateAim(L, v.mask);
      });
      stage.addEventListener('pointerup', e => {
        if (!start) return;
        const v = getV();
        const dy = start.y - e.clientY;
        const dt = Math.max(40, performance.now() - start.t);
        start = null;
        if (!v || v.turn !== v.me || v.phase !== 'aim') return;
        if (dy > 58) {
          const speedBoost = clamp((dy / dt) * 0.42, 0.55, 1.0);
          L.power = clamp(Math.max(L.power, speedBoost), 0.55, 1.0);
          act({ type: 'bowl', x: r3(L.x), angle: r3(L.angle), power: r3(L.power), spin: r3(L.spin) });
        }
      });
      stage.addEventListener('pointercancel', () => { start = null; });
    }
    if (sx && !sx._b) {
      sx._b = 1;
      sx.oninput = () => {
        L.x = +sx.value;
        if (R3) { R3.lastBallX = L.x; const v = getV(); R3.updateAim(v && v.turn === v.me && v.phase === 'aim' ? L : null, v?.mask || Array(10).fill(1)); }
      };
    }
    if (ss && !ss._b) {
      ss._b = 1;
      ss.oninput = () => {
        L.spin = +ss.value;
        if (R3) { const v = getV(); R3.updateAim(v && v.turn === v.me && v.phase === 'aim' ? L : null, v?.mask || Array(10).fill(1)); }
      };
    }
    if (go && !go._b) {
      go._b = 1;
      go.onclick = () => {
        const v = getV();
        if (!v || v.turn !== v.me || v.phase !== 'aim') return;
        act({ type: 'bowl', x: r3(L.x), angle: r3(L.angle), power: r3(L.power), spin: r3(L.spin) });
      };
    }
    if (scb && !scb._b) {
      scb._b = 1;
      scb.onclick = () => {
        const v = getV();
        if (!v) return;
        modal({ title: 'Scorecard', html: fullScorecardHTML(v), buttons: [{ label: 'Close', pri: true }] });
      };
    }
  }

  /* ---------- Register Multiplayer / Solo / TV Game ---------- */
  registerGame({
    id: 'bowling',
    name: '3D Neon Bowling',
    cat: '3d',
    tag: 'Glossy 3D lane, hook spin, slow-mo strikes!',
    players: { min: 1, max: 8, def: 2 },
    botDelay: 850,
    pass: true,
    opts: [
      { k: 'frames', label: 'Kitne frames', ch: [[5, '5 Frames'], [10, '10 Frames']], def: 5 },
      { k: 'level', label: 'Computer level', ch: [[0, 'Easy'], [1, 'Medium'], [2, 'Hard']], def: 1 }
    ],
    rules: `<ul>
      <li><b>3D Lane:</b> Screen par upar <b>swipe/flick</b> karke ball phenko — left/right curve se <b>hook spin</b> lagega!</li>
      <li>Ya neeche sliders se <b>Position</b> aur <b>Spin</b> set karke <b>BOWL!</b> button dabao.</li>
      <li><b>Strike (X):</b> Pehli ball mein saare 10 pins girao — Agli 2 balls ka bonus milega!</li>
      <li><b>Spare (/):</b> 2 balls mein 10 pins girao — Agli 1 ball ka bonus milega!</li>
      <li>Solo (1 player), Pass & Play (8 players tak), Online Room, aur TV mode sab mein chalta hai!</li>
    </ul>`,
    setup(cfg) {
      return {
        opts: cfg.opts,
        n: cfg.n,
        maxFrames: cfg.opts.frames || 5,
        rolls: Array.from({ length: cfg.n }, () => []),
        lastFrameRolls: Array.from({ length: cfg.n }, () => []),
        streaks: Array(cfg.n).fill(0),
        mask: Array(10).fill(1),
        frame: 0,
        roll: 0,
        turn: 0,
        phase: 'aim',
        sid: 0,
        shot: null,
        lastRes: null,
        banner: '',
        win: 0
      };
    },
    actors(st) { return st.phase === 'aim' ? [st.turn] : []; },
    apply(st, p, a) {
      if (st.phase !== 'aim' || a.type !== 'bowl') return 'Ruko';
      let { x = 0, angle = 0, power = 0.85, spin = 0 } = a;
      if (![x, angle, power, spin].every(Number.isFinite)) return 'Invalid';
      x = r3(clamp(x, -0.78, 0.78));
      angle = r3(clamp(angle, -0.26, 0.26));
      power = r3(clamp(power, 0.42, 1.0));
      spin = r3(clamp(spin, -1.0, 1.0));
      st.shot = { x, angle, power, spin, p };
      st.sid++;
      const res = runDeterministic(st.shot, st.mask);
      st.lastRes = res;
      st.phase = 'anim';
      st.banner = '';
      return true;
    },
    auto(st) {
      if (st.phase !== 'anim') return null;
      return {
        delay: Math.round(st.lastRes.dur * 1000) + 1050,
        run() {
          const p = st.turn, res = st.lastRes;
          const prevStanding = st.mask.reduce((a, b) => a + b, 0);
          st.rolls[p].push(res.count);
          if (st.frame === st.maxFrames - 1) st.lastFrameRolls[p].push(res.count);
          st.mask = res.nextMask;
          if (res.count === 10) {
            const stCount = st.streaks[p] + 1;
            st.banner = stCount >= 3 ? 'TURKEY!! 🔥' : stCount === 2 ? 'DOUBLE! ⚡' : 'STRIKE! 💥';
          } else if (prevStanding > 0 && res.count === prevStanding) {
            st.banner = 'SPARE! ✨';
          } else if (res.gutter) {
            st.banner = 'GUTTER!';
          } else if (res.count === 0) {
            st.banner = 'MISS!';
          } else {
            st.banner = `${res.count} PINS`;
          }
          st.phase = 'aim';
          st.shot = null;
          advanceTurn(st);
        }
      };
    },
    bot(st) {
      const lvl = st.opts.level ?? 1;
      const spread = [0.22, 0.11, 0.035][lvl];
      // Aim toward remaining standing pins
      const aliveIdx = st.mask.map((u, i) => u ? i : -1).filter(i => i >= 0);
      const targetX = aliveIdx.length === 10 ? 0.16 : PIN_POS[aliveIdx[0]][0];
      const x = clamp(targetX * 0.55 + (Math.random() - 0.5) * spread, -0.7, 0.7);
      const dx = (targetX - x);
      const angle = clamp(Math.atan2(dx, 17.5) + (Math.random() - 0.5) * spread * 0.55, -0.22, 0.22);
      const spin = aliveIdx.length === 10 ? clamp(-0.35 + (Math.random() - 0.5) * spread * 2, -0.8, 0.8) : (Math.random() - 0.5) * 0.25;
      return { type: 'bowl', x: r3(x), angle: r3(angle), power: r3(clamp(0.78 + Math.random() * 0.2, 0.5, 1)), spin: r3(spin) };
    },
    fallback() { return { type: 'bowl', x: 0, angle: 0, power: 0.85, spin: 0 }; },
    view(st) {
      const totals = st.rolls.map(r => scoreFrames(r, st.maxFrames).total);
      return {
        rolls: st.rolls,
        totals,
        maxFrames: st.maxFrames,
        frame: st.frame,
        roll: st.roll,
        mask: st.mask,
        turn: st.phase === 'over' ? -1 : st.turn,
        phase: st.phase,
        sid: st.sid,
        shot: st.phase === 'anim' ? st.shot : null,
        banner: st.banner,
        over: st.phase === 'over',
        win: st.win
      };
    },
    pad(v, mine) {
      const on = mine && v.phase === 'aim';
      return {
        sub: `F${v.frame + 1}/${v.maxFrames} · <b>${v.totals[v.me]}</b> pts`,
        win: v.over ? v.names[v.win] : '',
        title: v.phase === 'anim' ? 'Bowling!' : (v.banner || ''),
        body: on ? `${pinDotsHTML(v.mask)}<div class="aimp bw3-pad" data-pad="bowl"><i class="aar"></i><p>Upar <b>swipe</b> karke bowl phenko!</p></div>` : pinDotsHTML(v.mask),
        btns: on ? '<label class="strk"><small>Position</small><input type="range" class="crs bw3-px" min="-0.72" max="0.72" step="0.02" value="0"></label><button class="btn pri block bw3-pgo" style="margin-top:8px">BOWL!</button>' : ''
      };
    },
    padReady(v, mine, root) {
      const a = $('.bw3-pad', root), sl = $('.bw3-px', root), go = $('.bw3-pgo', root);
      if (!a || a._b) return;
      a._b = 1;
      let st = null;
      a.onpointerdown = e => { st = { x: e.clientX, y: e.clientY }; try { a.setPointerCapture(e.pointerId); } catch (_) { } };
      a.onpointerup = e => {
        if (!st) return;
        const dx = e.clientX - st.x, dy = st.y - e.clientY;
        st = null;
        if (dy > 38) {
          act({ type: 'bowl', x: +(sl?.value || 0), angle: r3(clamp(-dx / 240, -0.22, 0.22)), power: r3(clamp(0.58 + dy / 260, 0.55, 1)), spin: r3(clamp(dx / 170, -0.9, 0.9)) });
        }
      };
      if (go) go.onclick = () => act({ type: 'bowl', x: +(sl?.value || 0), angle: 0, power: 0.88, spin: 0 });
    },
    render(v, ctx) {
      const el = ctx.el;
      L._v = v;
      if (!$('.bw3-wrap', el)) {
        el.innerHTML = `<div class="bw3-wrap">
          <div class="bw3-stage">
            <canvas class="bw3-cv"></canvas>
            <div class="bw3-fb" style="display:none"></div>
            <div class="bw3-top">
              <div class="bw3-players"></div>
              <button class="bw3-scb" title="Scorecard">Score</button>
            </div>
            <div class="bw3-meta">
              <span class="bw3-fr"></span>
              <div class="bw3-pbox"></div>
            </div>
            <div class="bw3-ban"></div>
            <div class="bw3-hint"></div>
          </div>
          <div class="bw3-ctrl">
            <label><span>Pos</span><input type="range" class="bw3-x" min="-0.72" max="0.72" step="0.02" value="0"></label>
            <label><span>Spin</span><input type="range" class="bw3-spin" min="-0.95" max="0.95" step="0.05" value="0"></label>
            <button class="btn bw3-go">BOWL!</button>
          </div>
          <div class="bw3-ov"></div>
        </div>`;
      }
      const root = $('.bw3-wrap', el);
      mountScene(root, v);
      bindControls(root, () => L._v);

      // Update player strip
      const pHtml = v.names.map((nm, p) =>
        `<div class="bw3-pl ${v.turn === p && !v.over ? 'on' : ''}" style="--c:${BALL_COLORS[p % BALL_COLORS.length]}"><i></i><span>${esc(nm.slice(0, 8))}</span><b>${v.totals[p]}</b></div>`
      ).join('');
      const plEl = $('.bw3-players', root);
      if (plEl._h !== pHtml) { plEl._h = pHtml; plEl.innerHTML = pHtml; }

      $('.bw3-fr', root).textContent = v.over ? 'GAME OVER' : `F${v.frame + 1}/${v.maxFrames} · R${v.roll + 1}`;
      const pbox = $('.bw3-pbox', root);
      const pm = pinDotsHTML(v.mask);
      if (pbox._h !== pm) { pbox._h = pm; pbox.innerHTML = pm; }

      const mine = v.turn === v.me && v.phase === 'aim' && !v.over;
      $('.bw3-ctrl', root).style.opacity = mine ? '1' : '0.35';
      $('.bw3-ctrl', root).style.pointerEvents = mine ? 'auto' : 'none';
      const hint = $('.bw3-hint', root);
      hint.textContent = v.over ? '' : v.phase === 'anim' ? '' : mine ? 'Upar swipe karke ball phenko (ya BOWL dabao)' : `${v.names[v.turn]} ki baari…`;

      // Animated callout banner + celebration SFX
      const ban = $('.bw3-ban', root);
      if (v.banner && ctx.prev && ctx.prev.banner !== v.banner && v.phase === 'aim') {
        ban.textContent = v.banner;
        ban.classList.remove('pop');
        void ban.offsetWidth;
        ban.classList.add('pop');
        if (/STRIKE|DOUBLE|TURKEY/.test(v.banner)) { sfx('party', { v: 0.9 }); sfx('clap', { d: 0.2, v: 0.85 }); R3?.celebrate(); }
        else if (/SPARE/.test(v.banner)) { sfx('gong', { v: 0.7 }); sfx('clap', { d: 0.15, v: 0.7 }); R3?.celebrate(); }
        else if (/GUTTER/.test(v.banner)) sfx('sad', { v: 0.7 });
      }

      // Sync 3D shot replay / idle state
      if (R3) {
        if (v.shot && L.sid !== v.sid) {
          L.sid = v.sid;
          R3.syncPinsFromMask(v.mask);
          R3.startShot(v.shot, v.mask, v.shot.p);
        } else if (!v.shot && v.phase === 'aim') {
          if (R3.sim) { R3.sim = null; }
          R3.setBallColor(v.turn >= 0 ? v.turn : 0);
          R3.syncPinsFromMask(v.mask);
          R3.updateAim(mine ? L : null, v.mask);
        }
      }

      // Win overlay
      const ov = $('.bw3-ov', root);
      const ovHtml = v.over
        ? `<div class="ovl">${winOverlay(v, ctx, v.n === 1 ? `Score: ${v.totals[0]}!` : `${esc(v.names[v.win])} jeeta!`, fullScorecardHTML(v), v.win === v.me || v.pass)}</div>`
        : '';
      if (ov._h !== ovHtml) { ov._h = ovHtml; ov.innerHTML = ovHtml; }
    },
    unmount() {
      if (R3) { R3.destroy(); R3 = null; }
      L.sid = -1;
      L._v = null;
    }
  });
})();
