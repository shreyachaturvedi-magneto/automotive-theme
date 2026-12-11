/**
 * 3D wheel for the brand statement section.
 * - Loads three.js (assets/three.min.js) only when the section is near the
 *   screen, and only on screens 48rem+ without reduced motion. Otherwise the
 *   rotor drawing stays.
 * - Colours come from CSS tokens (--wheel-*), so nothing is hard-coded here.
 * - Rotation follows the section's scroll progress (--progress), plus a slow
 *   idle turn. Renders only while visible.
 */
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const wide = window.matchMedia('(min-width: 48rem)');
let threeLoading;

function loadThree(src) {
  if (window.THREE) return Promise.resolve(window.THREE);
  threeLoading ||= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve(window.THREE);
    script.onerror = reject;
    document.head.appendChild(script);
  });
  return threeLoading;
}

class Wheel3D {
  constructor(mount) {
    this.mount = mount;
    this.section = mount.closest('[data-brand-statement]');
    this.disposers = [];
    this.rafId = 0;
    if (reduceMotion.matches || !wide.matches) return;

    const nearby = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        nearby.disconnect();
        loadThree(mount.dataset.threeSrc)
          .then((THREE) => this.build(THREE))
          .catch(() => {}); // drawing stays if three.js fails
      },
      { rootMargin: '100% 0px' }
    );
    this.disposers.push(() => nearby.disconnect());
    nearby.observe(mount);
  }

  destroy() {
    this.disposers.forEach((dispose) => dispose());
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  color(name) {
    return getComputedStyle(this.mount).getPropertyValue(name).trim();
  }

  build(THREE) {
    const mount = this.mount;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    const scale = parseFloat(getComputedStyle(this.section || mount).getPropertyValue('--media-scale')) || 1;
    camera.position.set(0, 0, 6.2 / scale);

    // Soft studio environment for metal reflections
    const envScene = new THREE.Scene();
    const envCanvas = document.createElement('canvas');
    envCanvas.width = 16;
    envCanvas.height = 256;
    const envCtx = envCanvas.getContext('2d');
    const gradient = envCtx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, this.color('--wheel-env-1'));
    gradient.addColorStop(0.45, this.color('--wheel-env-2'));
    gradient.addColorStop(0.55, this.color('--wheel-env-3'));
    gradient.addColorStop(1, this.color('--wheel-env-4'));
    envCtx.fillStyle = gradient;
    envCtx.fillRect(0, 0, 16, 256);
    envScene.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(20, 32, 16),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(envCanvas), side: THREE.BackSide })
      )
    );
    [[-8, 6, 10], [9, 4, 8], [0, 10, -8]].forEach(([x, y, z]) => {
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(9, 4),
        new THREE.MeshBasicMaterial({ color: this.color('--wheel-env-1'), side: THREE.DoubleSide })
      );
      panel.position.set(x, y, z);
      panel.lookAt(0, 0, 0);
      envScene.add(panel);
    });
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(envScene, 0.02).texture;
    scene.add(new THREE.AmbientLight(this.color('--wheel-env-1'), 0.25));
    const light = new THREE.DirectionalLight(this.color('--wheel-env-1'), 0.8);
    light.position.set(3, 4, 6);
    scene.add(light);

    const isBlack = mount.dataset.finish === 'black';
    const finish = new THREE.MeshStandardMaterial({
      color: this.color('--wheel-finish'),
      metalness: isBlack ? 0.5 : 0.85,
      roughness: isBlack ? 0.55 : 0.38,
      side: THREE.DoubleSide,
    });
    const dark = new THREE.MeshStandardMaterial({ color: this.color('--wheel-dark'), metalness: 0.4, roughness: 0.5 });
    const wheel = new THREE.Group();
    const V = (x, y) => new THREE.Vector2(x, y);

    // Barrel and lip
    const profile = [[0.93, -0.5], [1, -0.46], [1, -0.4], [0.9, -0.33], [0.87, -0.2], [0.87, 0.2], [0.9, 0.33], [1, 0.4], [1, 0.46], [0.93, 0.5]].map(([x, y]) => V(x, y));
    const barrel = new THREE.Mesh(new THREE.LatheGeometry(profile, 96), finish);
    barrel.rotation.x = Math.PI / 2;
    wheel.add(barrel);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.965, 0.035, 16, 96), finish);
    lip.position.z = 0.47;
    wheel.add(lip);

    // Face with ten tapered windows
    const smooth = (points, passes) => {
      let p = points;
      for (let i = 0; i < passes; i++) {
        const next = [];
        p.forEach((a, j) => {
          const b = p[(j + 1) % p.length];
          next.push(V(0.75 * a.x + 0.25 * b.x, 0.75 * a.y + 0.25 * b.y), V(0.25 * a.x + 0.75 * b.x, 0.25 * a.y + 0.75 * b.y));
        });
        p = next;
      }
      return p;
    };
    const polar = (r, t) => V(r * Math.cos(t), r * Math.sin(t));
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 0.9, 0, Math.PI * 2, false);
    for (let k = 0; k < 10; k++) {
      const t = (k * Math.PI) / 5 + Math.PI / 2;
      shape.holes.push(new THREE.Path(smooth([polar(0.36, t - 0.1), polar(0.8, t - 0.22), polar(0.8, t + 0.22), polar(0.36, t + 0.1)], 3)));
    }
    const face = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 64 }),
      finish
    );
    face.position.z = 0.3;
    wheel.add(face);

    // Hub, lug seats and a plain centre cap (no brand logo)
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 48), finish);
    hub.rotation.x = Math.PI / 2;
    hub.position.z = 0.43;
    wheel.add(hub);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 + Math.PI / 2;
      const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 24), dark);
      lug.rotation.x = Math.PI / 2;
      lug.position.set(0.2 * Math.cos(a), 0.2 * Math.sin(a), 0.46);
      wheel.add(lug);
    }
    const capCanvas = document.createElement('canvas');
    capCanvas.width = capCanvas.height = 256;
    const capCtx = capCanvas.getContext('2d');
    capCtx.fillStyle = this.color('--wheel-dark');
    capCtx.fillRect(0, 0, 256, 256);
    capCtx.strokeStyle = this.color('--wheel-cap-ring');
    capCtx.lineWidth = 8;
    capCtx.beginPath();
    capCtx.arc(128, 128, 112, 0, Math.PI * 2);
    capCtx.stroke();
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.04, 48), [
      dark,
      new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(capCanvas), metalness: 0.3, roughness: 0.5 }),
      dark,
    ]);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 0.47;
    wheel.add(cap);

    const back = new THREE.Mesh(new THREE.CircleGeometry(0.88, 64), dark);
    back.position.z = -0.3;
    wheel.add(back);
    scene.add(wheel);

    // Size to the card
    const resize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resize);
    this.disposers.push(() => resizeObserver.disconnect());
    resizeObserver.observe(mount);
    resize();

    // Render only while visible
    let running = false;
    let idle = 0;
    const frame = () => {
      if (!running) {
        this.rafId = 0;
        return;
      }
      idle += 0.003;
      const progress = parseFloat(this.section?.style.getPropertyValue('--progress')) || 0;
      wheel.rotation.set(0.22, -0.55 + progress * Math.PI * 2 + idle, 0);
      renderer.render(scene, camera);
      this.rafId = requestAnimationFrame(frame);
    };
    const visibility = new IntersectionObserver(([entry]) => {
      const wasRunning = running;
      running = entry.isIntersecting;
      if (running && !wasRunning) this.rafId = requestAnimationFrame(frame);
    });
    this.disposers.push(() => visibility.disconnect());
    visibility.observe(mount);

    renderer.render(scene, camera);
    mount.classList.add('is-ready');
  }
}

function init(scope = document) {
  scope.querySelectorAll('[data-wheel-3d]').forEach((el) => {
    if (!el.wheel3d) el.wheel3d = new Wheel3D(el);
  });
}

init();
document.addEventListener('shopify:section:load', (event) => init(event.target));
document.addEventListener('shopify:section:unload', (event) => {
  event.target?.querySelectorAll('[data-wheel-3d]').forEach((el) => el.wheel3d?.destroy());
});
