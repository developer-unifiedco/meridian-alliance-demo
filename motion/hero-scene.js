import * as THREE from 'three';
import { lights, aim, shadows, createProductScene } from './product-scene.js';
import { clamp, rng } from './topas-noise.js';
import { makeAssortment, contactShadow } from './topas-objects.js';

const easeOutBack = (t, s = 1.7) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2;

// Each family rises from the serving dish together. Preserve the Tòpas
// entrance and spring response while keeping the cut faces in view.
const flights = [
  ['citrus', -3.18, .52, .35, -.32, .25, -2.6, 1.03],
  ['lime', -3.56, -.06, -.5, .25, -.4, .54, .67],
  ['orange', -2.7, .93, -.15, -.12, .17, .38, .78],
  ['praline', -2.05, 1.54, .19, -.46, .6, .5, 1.08],
  ['chocolate', -1.54, 1.84, -.53, -.22, 1.33, .41, .68],
  ['milk', -2.47, -.61, .76, -.57, .86, -.3, .93],
  ['milk', -2.94, -.98, -.12, -.58, .6, -.33, .73],
  ['berry', -.48, 1.68, .4, .31, .5, -.5, .89],
  ['orange', .1, 1.43, -.58, .18, .4, .55, .63],
  ['citrus', 1.4, 1.64, -.26, .16, -.46, -.49, .96],
  ['lime', 1.95, 1.27, .26, .24, 0, -.29, .79],
  ['wafer', 2.82, .43, .42, -.46, -.68, -.36, 1.05],
  ['praline', 3.46, .04, -.48, -.6, -.59, .29, .68],
  ['berry', 2.16, -.72, .4, -.23, .15, .52, 1.03],
  ['orange', 2.81, -.96, -.48, .17, -.43, -.82, .8],
  ['lime', 3.19, -.55, .33, .53, .34, -.56, .59],
];

function createScene(kit, state) {
  const scene = new THREE.Scene();
  const key = lights(scene, kit.env, { keyI: 2.55, envI: .61, keyPos: [4.6, 6.2, 2.8], shadow: 2.6, mapSize: kit.mobile ? 768 : 1024 });
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 80);
  const { dish, sweets } = makeAssortment(kit.mats);
  const shadow = contactShadow();
  scene.add(dish, shadow);

  const narrowLayout = matchMedia('(max-width: 760px), (max-aspect-ratio: 1/1)');
  const random = rng(77);
  for (const sweet of Object.values(sweets)) sweet.geometry.computeBoundingSphere();
  const orbit = flights.map(([name, x, y, z, pitch, yaw, roll, scale]) => {
    const piece = sweets[name].clone();
    scene.add(piece);
    return {
      piece, x, y, z, pitch, yaw, roll, scale,
      phase: random() * Math.PI * 2,
      offset: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      position: new THREE.Vector3(),
      spin: new THREE.Vector2(),
      radius: piece.geometry.boundingSphere.radius,
    };
  });
  shadows(scene);
  const pointer = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const mouse = new THREE.Vector3();
  const delta = new THREE.Vector3();
  const smooth = new THREE.Vector2();
  const projected = new THREE.Vector3();

  // Reserve the top line for the kicker even when a pointer flick sends a
  // chocolate toward the camera. Release that constraint during scroll exit.
  function protectKicker(item, exit) {
    const position = item.piece.position;
    projected.copy(position).project(camera);
    const depth = camera.position.z - position.z;
    const halfHeight = depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const clearance = item.radius * item.piece.scale.x / halfHeight;
    const ceiling = .76 - clearance + exit * 2;
    if (projected.y > ceiling) {
      projected.y = ceiling;
      position.copy(projected.unproject(camera));
    }
  }

  function push(item, normal, depth, force) {
    item.offset.addScaledVector(normal, depth);
    item.position.addScaledVector(normal, depth);
    item.velocity.addScaledVector(normal, depth * force);
    item.spin.x += (random() - .5) * depth * 8;
    item.spin.y += (random() - .5) * depth * 8;
  }

  function separate(active) {
    for (let i = 0; i < active.length; i++) {
      const item = active[i];
      for (let j = i + 1; j < active.length; j++) {
        const other = active[j];
        delta.subVectors(item.position, other.position);
        const overlap = (item.size + other.size) - delta.length();
        if (overlap > 0) {
          delta.normalize();
          push(item, delta, overlap * .5, 7);
          push(other, delta, -overlap * .5, 7);
        }
      }
      delta.subVectors(item.position, mouse);
      delta.z = 0;
      const depth = item.size + .55 - delta.length();
      if (depth > 0) push(item, delta.normalize(), depth * .6, 14);

      delta.subVectors(item.position, dish.position);
      const contact = dish.scale.x * 1.23 + item.size - delta.length();
      if (contact > 0) push(item, delta.normalize(), contact, 9);
    }
  }

  function update(dt, t, width, height) {
    const s = state.hero;
    const aspect = width / height;
    const portrait = narrowLayout.matches;
    pointer.set(s.mx, -s.my);
    smooth.lerp(pointer, Math.min(1, dt * 3));
    const enter = easeOutBack(clamp(s.enter), 1.4);
    const exit = s.p;
    const rise = clamp(enter * 1.2 - .1);
    const base = portrait ? Math.min(.97, aspect * 1.66) : Math.min(1.09, aspect * .9);

    camera.position.set(smooth.x * .6, .5 + smooth.y * .3, portrait ? 13.5 : 10);
    camera.lookAt(0, portrait ? .46 : .18, 0);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    dish.scale.setScalar(Math.max(.001, base * enter * (1 + exit * .5)));
    dish.rotation.order = 'ZXY';
    dish.rotation.y = t * .42 + smooth.x * .7 + (1 - enter) * 4 + exit * 2.4;
    dish.rotation.x = .34 - smooth.y * .12 - exit * .4;
    dish.rotation.z = Math.sin(t * .7) * .05;
    dish.position.y = (portrait ? -.54 : -.27) + Math.sin(t * 1.25) * .08 + exit * 3.2;
    aim(key, 0, dish.position.y + .4, 0);
    shadow.position.y = dish.position.y - .99 * base;
    shadow.material.opacity = clamp(enter) * (1 - exit) * (.8 - Math.sin(t * 1.25) * .15);
    shadow.scale.setScalar(base * (1 + Math.sin(t * 1.25) * .05));

    ray.setFromCamera(pointer, camera);
    ray.ray.intersectPlane(plane, mouse);
    const drift = portrait ? .09 : .18;
    const spread = Math.min(1.23, aspect * (portrait ? .78 : .59));
    const expansion = (.4 + .6 * rise) * (1 + exit * 1.6);
    const active = portrait ? mobileOrbit : orbit;
    for (const item of orbit) item.piece.visible = !portrait || mobileOrbit.includes(item);
    for (const item of active) {
      const phase = item.phase + t * .72;
      const x = item.x * spread + Math.cos(phase) * drift;
      const y = item.y * (portrait ? .62 : 1) + Math.sin(phase) * drift;
      const z = item.z + Math.sin(t * .53 + item.phase) * .33;
      item.velocity.multiplyScalar(Math.exp(-dt * 3.2));
      item.offset.addScaledVector(item.velocity, dt).multiplyScalar(Math.exp(-dt * .9));
      item.spin.multiplyScalar(Math.exp(-dt * 2));
      item.position.set(x * expansion, y + exit * 2, z).add(item.offset);
      const size = item.scale * rise * Math.min(1, spread * (portrait ? 1.4 : 1.14));
      item.piece.scale.setScalar(Math.max(.001, size));
      item.size = item.radius * size * .77;
    }
    if (rise > .2 && exit < .6 && dt > 0) separate(active);
    for (const item of active) {
      const phase = item.phase + t * .8;
      item.piece.position.copy(item.position);
      if (!portrait) protectKicker(item, exit);
      item.piece.rotation.set(
        item.pitch + Math.sin(phase) * .26 + item.spin.x,
        item.yaw + Math.cos(phase * .74) * .42 + (1 - rise) * 4,
        item.roll + Math.sin(phase * .49) * .42 + item.spin.y, 'YXZ',
      );
    }
  }
  const mobileOrbit = [0, 2, 3, 7, 9, 11, 13].map(index => orbit[index]);
  return { scene, camera, update };
}

export function createHeroScene(view, state, onLoss) {
  return createProductScene(view, state, onLoss, createScene);
}
