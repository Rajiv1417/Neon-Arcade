/* Neon Arcade — shared Three.js loader, procedural textures, particle pool, and safe cleanup */
'use strict';
const N3D = (() => {
  let _loading = null;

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
    const renderer = new T.WebGLRenderer({
      canvas,
      antialias: opts.antialias !== false,
      powerPreference: 'high-performance',
      alpha: !!opts.alpha,
      preserveDrawingBuffer: false
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.maxDpr || 2));
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = opts.exposure ?? 1.18;
    renderer.shadowMap.enabled = !!opts.shadows;
    if (opts.shadows) renderer.shadowMap.type = T.PCFSoftShadowMap;
    return renderer;
  }

  function fitRenderer(renderer, camera, container) {
    if (!renderer || !camera || !container) return { w: 1, h: 1 };
    const T = window.THREE;
    const w = Math.max(1, Math.floor(container.clientWidth));
    const h = Math.max(1, Math.floor(container.clientHeight));
    const cur = renderer.getSize(new T.Vector2());
    if (cur.x !== w || cur.y !== h) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    return { w, h };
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
    if (o.aniso) tex.anisotropy = o.aniso;
    tex.needsUpdate = true;
    return tex;
  }

  function glowTex(inner = '#ffffff', mid = 'rgba(0,255,255,0.45)', outer = 'rgba(0,255,255,0)') {
    return canvasTex(128, 128, (g, w, h) => {
      const r = w / 2;
      const gr = g.createRadialGradient(r, r, 0, r, r, r);
      gr.addColorStop(0, inner);
      gr.addColorStop(0.28, mid);
      gr.addColorStop(1, outer);
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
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
        for (let k = 0; k < count; k++) {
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

  return { load, createRenderer, fitRenderer, canvasTex, glowTex, createParticles, dispose };
})();
