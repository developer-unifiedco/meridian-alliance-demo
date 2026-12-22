import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { productMaterials } from './topas-objects.js';

export function lights(scene, env, { key = '#FFE0B5', keyI = 2.6, rim = '#FFF6EA', rimI = 2.2, bounce = '#173f6c', envI = 0.6, shadow = 0, mapSize = 1024, keyPos = [3.5, 6, 5] } = {}) {
	scene.environment = env;
	scene.environmentIntensity = envI;
	const k = new THREE.DirectionalLight(key, keyI);
	k.position.set(...keyPos);
	k.userData.dir = keyPos;
	// Ombre portée douce, cadrée serré autour du plat (une seule carte, lumière principale).
	if (shadow) {
		k.castShadow = true;
		const c = k.shadow.camera;
		c.left = c.bottom = -shadow;
		c.right = c.top = shadow;
		c.near = 2;
		c.far = 20;
		k.shadow.mapSize.set(mapSize, mapSize);
		k.shadow.bias = -0.0004;
		k.shadow.normalBias = 0.018;
		k.shadow.radius = 3;
		scene.add(k.target);
	}
	const r = new THREE.DirectionalLight(rim, rimI);
	r.position.set(-5, 3.5, -4);
	const f = new THREE.HemisphereLight('#FFF2E0', bounce, 0.55);
	const front = new THREE.DirectionalLight('#FFE9D2', 0.7);
	front.position.set(0, 1.5, 8);
	scene.add(k, r, f, front);
	return k;
}

/** Tous les maillages projettent et reçoivent l'ombre, sauf les ombres de contact et effets. */
export function shadows(root, on = true) {
	root.traverse((o) => {
		if (!o.isMesh) return;
		const fx = o.material.isMeshBasicMaterial || o.userData.sugar;
		o.castShadow = on && !fx;
		o.receiveShadow = on && !fx;
	});
}

/** Place la lumière principale (direction fixe) au-dessus du point visé. */
export function aim(k, x, y, z) {
	k.target.position.set(x, y, z);
	const [dx, dy, dz] = k.userData.dir;
	k.position.set(x + dx, y + dy, z + dz);
}

export async function createProductScene(view, state, onLoss, createScene) {
  const mobile = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, .04);
  room.dispose();
  pmrem.dispose();

  const mats = await productMaterials(renderer);
  const { scene, camera, update } = await createScene({ mats, env: environment.texture, mobile }, state);
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.addEventListener('webglcontextlost', onLoss, { once: true });

  let width = 0;
  let height = 0;
  let divisor = 1;
  let frame;
  let elapsed = 0;
  let last = 0;
  // A pinned scroll scene only invalidates on progress or resize. During
  // ScrollTrigger refresh the pin is temporarily detached from its viewport.
  const onDemand = !state.hero;
  let visible = true;
  let running = false;
  // Let slow GPUs finish the previous frame before queuing another draw.
  const gl = renderer.getContext();
  let pendingFrame;
  let period = 0;
  let samples = 0;
  let slow = 0;
  let cooldown = 3;

  function resize() {
    width = view.clientWidth;
    height = view.clientHeight;
    if (!width || !height) return;
    const budget = mobile ? 1.6e6 : 3e6;
    const dpr = Math.max(.7, Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(budget / (width * height))) * divisor);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
  }

  function paint(dt = .016) {
    if (!width || !height) return;
    update(dt, elapsed, width, height);
    renderer.render(scene, camera);
  }

  function govern(dt) {
    period += dt;
    samples++;
    if (period < 1.5) return;
    if (cooldown > 0) cooldown--;
    else {
      slow = period / samples > .028 ? slow + 1 : 0;
      if (slow >= 2 && renderer.getPixelRatio() > .71) {
        divisor = Math.max(.4, divisor - .15);
        slow = 0;
        cooldown = 3;
        resize();
      }
    }
    period = 0;
    samples = 0;
  }

  function tick(now) {
    frame = undefined;
    if (!running || !visible || document.hidden) return;
    if (state.hero?.enter === 0) {
      requestFrame();
      return;
    }
    if (pendingFrame) {
      const status = gl.clientWaitSync(pendingFrame, 0, 0);
      if (status === gl.TIMEOUT_EXPIRED) {
        requestFrame();
        return;
      }
      gl.deleteSync(pendingFrame);
      pendingFrame = undefined;
    }
    if (!last || now - last >= 12 || state.paused) {
      const interval = last ? Math.min(.25, (now - last) / 1000) : .016;
      last = now;
      if (!state.paused) elapsed += interval;
      paint(state.paused ? 0 : Math.min(.05, interval));
      if (!onDemand) pendingFrame = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!state.paused) govern(interval);
    }
    if (!state.paused) requestFrame();
  }

  function requestFrame() {
    if (frame === undefined && running && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }

  const size = new ResizeObserver(() => {
    if (view.clientWidth === width && view.clientHeight === height) return;
    resize();
    requestFrame();
  });
  size.observe(view);
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    last = 0;
    requestFrame();
  }, { rootMargin: '80px 0px' });
  if (!onDemand) visibility.observe(view);
  document.addEventListener('visibilitychange', requestFrame);

  resize();
  update(.016, 0, width || 800, height || 600);
  try { await renderer.compileAsync(scene, camera); } catch { renderer.compile(scene, camera); }
  paint();
  view.append(canvas);

  return {
    start() { running = true; requestFrame(); },
    invalidate: requestFrame,
    destroy() {
      running = false;
      cancelAnimationFrame(frame);
      size.disconnect();
      visibility.disconnect();
      document.removeEventListener('visibilitychange', requestFrame);
      canvas.removeEventListener('webglcontextlost', onLoss);
      canvas.remove();
      const resources = new Set();
      scene.traverse(node => {
        if (!node.isMesh) return;
        resources.add(node.geometry);
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        materials.forEach(material => {
          resources.add(material);
          if (material.map) resources.add(material.map);
          if (material.bumpMap) resources.add(material.bumpMap);
        });
      });
      resources.forEach(resource => resource.dispose());
      environment.dispose();
      if (pendingFrame) gl.deleteSync(pendingFrame);
      renderer.dispose();
    },
  };
}


