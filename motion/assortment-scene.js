import * as THREE from 'three';
import { clamp, lerp, range } from './topas-noise.js';
import { makeSweets } from './topas-objects.js';
import { lights, aim, shadows, createProductScene } from './product-scene.js';
import { fillTrays, packaging } from './assortment-models.js';

// Tòpas s-build easing and off-centre camera projection.
const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOutBounce = (x) => {
	const n1 = 7.5625;
	const d1 = 2.75;
	if (x < 1 / d1) return n1 * x * x;
	if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
	if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
	return n1 * (x -= 2.625 / d1) * x + 0.984375;
};

function frame(camera, w, h, shift = 0, lift = 0) {
	camera.aspect = w / h;
	if (shift || lift) {
		const fw = w * (1 + 2 * Math.abs(shift));
		const fh = h * (1 + 2 * Math.abs(lift));
		camera.setViewOffset(fw, fh, shift > 0 ? 0 : fw - w, lift > 0 ? fh - h : 0, w, h);
	} else {
		camera.clearViewOffset();
	}
	camera.updateProjectionMatrix();
}

async function assembly({ env, mats, mobile }, state) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 80);
  const key = lights(scene, env, {
    keyI: 2.35, envI: .42, rimI: 1.55, keyPos: [4.6, 6.2, 2.8],
    shadow: 2.9, mapSize: mobile ? 768 : 1536,
  });
  const { mixed, range: parkur, drops, rain, sparks } = fillTrays(scene, makeSweets(mats), await packaging());
  shadows(scene);

  function update(dt, time, w, h) {
    const p = state.progress;
    const portrait = (w <= 760 && w < h) || w / h < .96;
    const pan = easeInOut(range(p, .8, .9));
    const zoom = easeInOut(range(p, .62, .72)) * (1 - pan);
    const show = range(p, .66, .84);
    mixed.visible = pan < 1;
    parkur.visible = pan > 0;
    mixed.rotation.y = -.19 + easeInOut(show) * Math.PI * 2;
    parkur.rotation.y = .18;
    for (const { item, rest, angles, contact, batch, start, end, height } of drops) {
      const t = range(p, start, end);
      if (contact) contact.visible = t > .3;
      item.visible = t > 0;
      if (!item.visible) continue;
      item.position.copy(rest);
      // As in the pincho, finish rotating before the first impact at t = .364.
      const final = batch === 4;
      const k = final ? 0 : 1 - easeOutCubic(clamp(t / .34));
      item.position.y += (1 - (final ? easeOutCubic(t)**2 : easeOutBounce(t))) * height;
      const settle = range(p, .66, .72);
      const wobble = final ? Math.sin(settle * Math.PI * 3) * .06 * (1 - settle) : 0;
      item.rotation.set(angles.x + k * 1.8, angles.y + k * 2.4, angles.z + k * .8 + wobble, 'YXZ');
    }
    const burst = range(p, .655, .73);
    sparks.forEach((spark, i) => {
      spark.visible = burst > 0 && burst < 1;
      const angle = i * Math.PI * 2 / sparks.length;
      const radius = .4 + easeOutCubic(burst) * .8;
      spark.position.set(.94 + radius*Math.cos(angle), 1.15 + radius*Math.sin(angle), -.4);
      spark.rotation.z = angle - Math.PI/2;
      spark.scale.setScalar(Math.sin(Math.PI * burst));
    });
    const fill = range(p, .82, .95);
    rain.forEach(({item, rest, angles, contact, spin}, i) => {
      const k = clamp((fill - i / rain.length * .7) / .3);
      if (contact) contact.visible = k > .3;
      item.visible = k > 0;
      item.position.copy(rest);
      item.position.y += (1 - easeOutBounce(k)) * 4;
      const rotation = 1 - easeOutCubic(clamp(k / .31));
      item.rotation.set(angles.x + rotation*spin[0], angles.y + rotation*spin[1], angles.z + rotation*spin[2], 'YXZ');
    });

    // Keep the tray lip and contents in frame throughout the reference zoom.
    const aspect = w/h;
    // The rectangular case sweeps a wider arc than the pincho. Compensate
    // for its diagonal and keep the neighbouring tray out of the resting shot.
    const clearance = Math.sin(Math.PI * show);
    const distance = portrait
      ? Math.max(10.4, 9.55/aspect) + zoom * .65 + clearance
      : Math.max(10.6, 14.5/aspect) - zoom * .96 + pan*.4 + clearance * 1.35;
    const separation = Math.max(5.2, aspect * 2.1);
    const cx = lerp(0, separation, pan);
    parkur.position.x = separation + Math.max(0, aspect * 2.25 + 2.6 - separation) * (1 - easeInOut(range(pan, 0, .42)));
    mixed.position.x = -Math.max(0, aspect * 3.8 + 2.6 - separation) * easeInOut(range(pan, .48, 1));
    const tilt = .49 + .105 * zoom + .075 * pan;
    const target = portrait ? -.28 : .43 - .24 * zoom;
    camera.position.set(cx, target + Math.sin(tilt)*distance, Math.cos(tilt)*distance);
    camera.lookAt(cx, target, 0);
    frame(camera, w, h, portrait ? 0 : .135, 0);
    aim(key, cx, .4, 0);
  }
  return { scene, camera, update };
}

export function createAssembly(view, state, onLoss) {
  return createProductScene(view, state, onLoss, assembly);
}
