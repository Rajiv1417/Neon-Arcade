/* Neon Arcade — shared Three.js loader, TV-optimized renderer, auto-FPS scaler, textures, particle pool, cleanup */
'use strict';
const N3D = (() => {
  let _loading = null;

  function isTv() {
    if (typeof TV !== 'undefined' && TV) return true;
    if (typeof document !== 'undefined' && document.body?.classList?.contains('tv')) return true;
    const ua = typeof navigator !== 'undefined' ? (navigator.userAgent || '') : '';
    return /AFT|Android TV|GoogleTV|SMART-TV|SmartTV|BRAVIA|Hisense|TCL|SHIELD|Web0S|Tizen/i.test(ua);
  }

  function load() {
    if (window.THREE) return Promise.resolve(window.THREE);
    if (_loading) return _loading;
    _loading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'cards/vendor/three.min.js?v=0.147.0';
      s.async = true;
      s.onload = () => window.THREE ? resolve(window.THREE) : reject(new Error('Three.js load failed'));
      s.onerror = () => { _loading = null; reject(new Error('Three.js script error')); };
      document.head.appendChild(s);
    });
    return _loading;
  }

  function createRenderer(canvas, opts = {}) {
    const T = window.THREE;
    const tv = isTv();
    const renderer = new T.WebGLRenderer({
      canvas,
      antialias: tv ? false : (opts.antialias !== false),
      powerPreference: 'high-performance',
      alpha: !!opts.alpha,
      stencil: false,
      precision: tv ? 'mediump' : 'highp',
      preserveDrawingBuffer: false
    });
    renderer._tv = tv;
    renderer._scale = tv ? 0.62 : 1.0;
    renderer._maxW = tv ? 960 : 1600;
    renderer._size = new T.Vector2();
    const baseDpr = tv ? 1 : Math.min(window.devicePixelRatio || 1, opts.maxDpr || 1.5);
    renderer.setPixelRatio(baseDpr);
    renderer.outputEncoding = T.sRGBEncoding;
    // Skip expensive per-fragment ACES tone-mapping shader on low-power TV GPUs
    renderer.toneMapping = tv ? T.NoToneMapping : T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = tv ? 1.0 : (opts.exposure ?? 1.18);
    renderer.shadowMap.enabled = !tv && !!opts.shadows;
    if (renderer.shadowMap.enabled) renderer.shadowMap.type = T.PCFSoftShadowMap;
    return renderer;
  }

  function fitRenderer(renderer, camera, container) {
    if (!renderer || !camera || !container) return { w: 1, h: 1 };
    const cw = Math.max(1, Math.floor(container.clientWidth));
    const ch = Math.max(1, Math.floor(container.clientHeight));
    const scale = renderer._scale || 1;
    const maxW = renderer._maxW || 1600;
    let rw = Math.max(240, Math.round(cw * scale));
    let rh = Math.max(160, Math.round(ch * scale));
    if (rw > maxW) {
      const k = maxW / rw;
      rw = maxW;
      rh = Math.max(160, Math.round(rh * k));
    }
    const cur = renderer.getSize(renderer._size);
    if (cur.x !== rw || cur.y !== rh) {
      renderer.setSize(rw, rh, false);
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
    }
    return { w: rw, h: rh };
  }

  /* Monitors rolling frame times and silently lowers internal render resolution if GPU struggles */
  function createScaler(renderer) {
    let frames = 0, sumDt = 0, cooldown = 1.6;
    const minScale = renderer._tv ? 0.42 : 0.55;
    return {
      tick(dt) {
        if (cooldown > 0) { cooldown -= dt; return; }
        frames++;
        sumDt += dt;
        if (frames < 28 && sumDt < 1.2) return;
        const avgMs = (sumDt / Math.max(1, frames)) * 1000;
        frames = 0; sumDt = 0;
        if (avgMs > 30 && renderer._scale > minScale) {
          renderer._scale = Math.max(minScale, +(renderer._scale - 0.12).toFixed(2));
          renderer._maxW = Math.max(640, Math.round(renderer._maxW * 0.85));
          cooldown = 1.4;
        }
      }
    };
  }

  function canvasTex(w, h, draw, o = {}) {
    const T = window.THREE;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    draw(ctx, w, h);
    const tex = new T.CanvasTexture(c);
    if (o.srgb !== false) tex.encoding = T.sRGBEncoding;
    if (o.repeat) {
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.repeat.set(o.repeat[0], o.repeat[1]);
    } else if (o.clamp) {
      tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
    }
    if (o.aniso && !isTv()) tex.anisotropy = o.aniso;
    tex.generateMipmaps = !isTv() || !!o.repeat;
    tex.needsUpdate = true;
    return tex;
  }

  function glowTex(inner = '#ffffff', mid = 'rgba(0,255,255,0.45)', outer = 'rgba(0,255,255,0)') {
    const sz = isTv() ? 64 : 128;
    return canvasTex(sz, sz, (g, w) => {
      const r = w / 2;
      const gr = g.createRadialGradient(r, r, 0, r, r, r);
      gr.addColorStop(0, inner);
      gr.addColorStop(0.28, mid);
      gr.addColorStop(1, outer);
      g.fillStyle = gr;
      g.fillRect(0, 0, w, w);
    });
  }

  function createParticles(scene, maxCount, size = 0.25, tex = null) {
    const T = window.THREE;
    const pos = new Float32Array(maxCount * 3);
    const col = new Float32Array(maxCount * 3);
    const vel = new Float32Array(maxCount * 3);
    const life = new Float32Array(maxCount);
    const maxL = new Float32Array(maxCount);
    const grav = new Float32Array(maxCount);
    for (let i = 0; i < maxCount; i++) pos[i * 3 + 1] = -9999;

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    const mat = new T.PointsMaterial({
      size,
      map: tex || glowTex('#fff', 'rgba(255,255,255,0.65)', 'rgba(255,255,255,0)'),
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: T.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true
    });
    const pts = new T.Points(geo, mat);
    pts.frustumCulled = false;
    scene.add(pts);
    let cursor = 0;
    const tmpC = new T.Color();

    return {
      mesh: pts,
      emit(x, y, z, vx, vy, vz, hex, duration = 0.7, g = -9.8) {
        const i = cursor;
        cursor = (cursor + 1) % maxCount;
        const i3 = i * 3;
        pos[i3] = x; pos[i3 + 1] = y; pos[i3 + 2] = z;
        vel[i3] = vx; vel[i3 + 1] = vy; vel[i3 + 2] = vz;
        tmpC.set(hex);
        col[i3] = tmpC.r; col[i3 + 1] = tmpC.g; col[i3 + 2] = tmpC.b;
        life[i] = duration; maxL[i] = duration; grav[i] = g;
      },
      burst(x, y, z, count, colors, speed = 6, duration = 0.85, g = -9.8) {
        const n = isTv() ? Math.max(4, Math.round(count * 0.45)) : count;
        for (let k = 0; k < n; k++) {
          const th = Math.random() * Math.PI * 2;
          const ph = Math.random() * Math.PI * 0.75;
          const sp = speed * (0.35 + Math.random() * 0.95);
          const c = colors[k % colors.length];
          this.emit(
            x, y, z,
            Math.cos(th) * Math.sin(ph) * sp,
            Math.abs(Math.cos(ph)) * sp + 1.5,
            Math.sin(th) * Math.sin(ph) * sp,
            c,
            duration * (0.55 + Math.random() * 0.65),
            g
          );
        }
      },
      update(dt) {
        let any = false;
        for (let i = 0; i < maxCount; i++) {
          if (life[i] <= 0) continue;
          any = true;
          life[i] -= dt;
          const i3 = i * 3;
          if (life[i] <= 0) {
            pos[i3 + 1] = -9999;
            continue;
          }
          vel[i3 + 1] += grav[i] * dt;
          pos[i3] += vel[i3] * dt;
          pos[i3 + 1] += vel[i3 + 1] * dt;
          pos[i3 + 2] += vel[i3 + 2] * dt;
          const fade = Math.max(0.05, life[i] / maxL[i]);
          col[i3] *= 0.985 + 0.015 * fade;
          col[i3 + 1] *= 0.985 + 0.015 * fade;
          col[i3 + 2] *= 0.985 + 0.015 * fade;
        }
        if (any) {
          geo.attributes.position.needsUpdate = true;
          geo.attributes.color.needsUpdate = true;
        }
      },
      clear() {
        life.fill(0);
        for (let i = 0; i < maxCount; i++) pos[i * 3 + 1] = -9999;
        geo.attributes.position.needsUpdate = true;
      }
    };
  }

  function dispose(scene, renderer) {
    if (scene) {
      scene.traverse(obj => {
        if (obj.geometry) { try { obj.geometry.dispose(); } catch (e) { } }
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!m) continue;
            for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap']) {
              if (m[k]?.dispose) { try { m[k].dispose(); } catch (e) { } }
            }
            try { m.dispose(); } catch (e) { }
          }
        }
      });
    }
    if (renderer) {
      try { renderer.dispose(); } catch (e) { }
    }
  }

  return { isTv, load, createRenderer, fitRenderer, createScaler, canvasTex, glowTex, createParticles, dispose };
})();
