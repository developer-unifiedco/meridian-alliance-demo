import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from './topas-noise.js';
import { contactShadow } from './topas-objects.js';
import logo from '../assets/meridian-logo.svg';
import peanut from '../assets/motion/A521.webp';
import hazelnut from '../assets/motion/A517.webp';
import rice from '../assets/motion/A522.webp';
import sunflower from '../assets/motion/4640075008974.webp';

function printedStock(brand, wide) {
  const sheet = document.createElement('canvas');
  sheet.width = wide ? 1536 : 960;
  sheet.height = 240;
  const ctx = sheet.getContext('2d');
  const {width, height} = sheet;
  ctx.fillStyle = '#fff5d9';
  ctx.fillRect(0, 0, width, height);
  for (const mirror of [false, true]) {
    ctx.save();
    if (mirror) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.transform(1, 0, -.52, 1, 0, 0);
    for (const [x, w, ink] of [[0, 192, '#0c2b54'], [192, 43, '#f9ab13'], [245, 9, '#dc9223']]) {
      ctx.fillStyle = ink;
      ctx.fillRect(x, 0, w, height);
    }
    ctx.restore();
  }
  // The vector artwork contains the symbol and a separate horizontal wordmark.
  const mark = (cx, cy, w) => ctx.drawImage(brand, 534, 0, 708, 388, cx - w/2, cy - w*.274, w, w*.548);
  if (wide) {
    mark(435, 121, 238);
    ctx.drawImage(brand, 6, 466, 1760, 138, 592, 90, 637, 51);
  } else mark(width/2, 120, 290);
  const map = new THREE.CanvasTexture(sheet);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, roughness: .63 });
}

// A sealed pillow pack. Each foil face follows its puffed centre, corrugated
// crimp and serrated end, with UVs inset to avoid the catalogue cutout edges.
function wrapperShape() {
  const geometry = new THREE.BufferGeometry();
  const points = [], uv = [], indices = [];
  const nx = 96, ny = 64;
  for (const side of [1, -1]) {
    for (let row = 0; row <= ny; row++) {
      const v = row / ny;
      const y = v * 2 - 1;
      for (let col = 0; col <= nx; col++) {
        const u = col / nx;
        const x = u * 2 - 1;
        const crimp = THREE.MathUtils.smoothstep(Math.abs(x), .58, .8);
        const thickness = .214 * Math.pow(Math.max(0, 1 - y ** 6), .38);
        const wrinkle = .013 * Math.sin(18 * y + 11 * x) * Math.sin(8 * x - y * 6) * Math.abs(x);
        const ripple = .009 * Math.cos(x * 138);
        const z = thickness * (1 - crimp) + (.012 + ripple) * crimp;
        const jag = Math.abs(x) === 1 && row % 2 ? .013 : 0;
        points.push(x * (.925 - jag), y * (.382 + .069 * crimp), side * z + wrinkle - .04 * x * x);
        uv.push(.028 + .944 * u, .5 + y * (.368 + .062 * crimp));
        if (row && col) {
          const i = points.length / 3 - 1;
          const a = i - nx - 2;
          if (side === 1) indices.push(a, a + 1, i, a, i, i - 1);
          else indices.push(a, i, a + 1, a, i - 1, i);
        }
      }
    }
  }
  const back = (nx + 1) * (ny + 1);
  for (const x of [0, nx]) {
    for (let j = 0; j < ny; j++) {
      const a = j * (nx + 1) + x, b = a + nx + 1;
      indices.push(a, b, b + back, a, b + back, a + back);
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export async function packaging() {
  const loader = new THREE.TextureLoader();
  const [brand, ...maps] = await Promise.all([
    new THREE.ImageLoader().loadAsync("data:image/svg+xml;charset=utf-8," + encodeURIComponent(logo.replace("<svg ", '<svg width="1772" height="860" '))),
    ...[peanut, hazelnut, rice, sunflower].map(src => loader.loadAsync(src)),
  ]);
  const foil = wrapperShape();
  const bars = maps.map(map => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return new THREE.Mesh(foil, new THREE.MeshPhysicalMaterial({
      map, side: THREE.DoubleSide, roughness: .54, clearcoat: .2, clearcoatRoughness: .37,
    }));
  });
  const gold = new THREE.MeshStandardMaterial({ color: '#f7ae27', metalness: .42, roughness: .42 });
  const liner = new THREE.MeshStandardMaterial({ color: '#cb883a', roughness: .76 });
  const navy = new THREE.MeshStandardMaterial({ color: '#103967', roughness: .56 });
  const face = printedStock(brand, true);
  const side = printedStock(brand, false);
  const box = new THREE.Group();
  function panel(w, h, d, x, y, z, material, radius = .014) {
    const part = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, radius), material);
    part.position.set(x, y, z);
    box.add(part);
  }
  panel(4, .1, 2.44, 0, -.53, 0, navy);
  panel(3.9, .32, 2.34, 0, -.34, 0, liner);
  for (const i of [-1, 1]) {
    const wall = [gold, gold, gold, gold, face, face];
    panel(4, .57, .058, 0, -.25, i*1.19, wall);
    panel(.062, .57, 2.33, i*1.966, -.25, 0, [side, side, gold, gold, gold, gold]);
    panel(4.01, .034, .066, 0, .04, i*1.19, gold);
    panel(.066, .034, 2.34, i*1.966, .04, 0, gold);
  }
  const shadow = contactShadow();
  shadow.scale.set(2.15, 1.65, 1);
  shadow.position.y = -.595;
  box.add(shadow);

  function tray(mixed) {
    const group = box.clone();
    const divider = (w, d, x, z) => {
      const part = new THREE.Mesh(new RoundedBoxGeometry(w, .28, d, 2, .008), gold);
      part.position.set(x, -.05, z);
      group.add(part);
    };
    divider(3.87, .028, 0, 0);
    divider(.028, 1.15, 0, -.58);
    if (mixed) {
      for (const i of [-1, 1]) divider(.028, 1.15, i*.645, .58);
    } else divider(.028, 1.15, 0, .58);
    return group;
  }
  return { bars, tray, gold };
}

export function fillTrays(scene, sweets, { bars, tray, gold }) {
  const mixed = tray(true);
  const range = tray(false);
  range.position.x = 5.2;
  scene.add(mixed, range);
  const drops = [], rain = [];
  const random = rng(9);
  const shade = contactShadow();
  shade.material.opacity = .66;
  function grounding(group, x, z, w, d) {
    const plane = shade.clone();
    plane.scale.set(w/3.2,d/2.6,1);
    plane.position.set(x,-.173,z);
    group.add(plane);
    return plane;
  }
  const waves = [[.02,.15,5], [.14,.23,4], [.36,.47,3.5], [.46,.57,3.5], [.57,.66,5]];
  const groupCount = [0,0,0,0,0];
  function place(batch, model, x, y, z, pitch, yaw, roll, scale = 1) {
    const item = model.clone();
    item.scale.setScalar(scale);
    const rest = new THREE.Vector3(x, y - .1, z);
    const angles = new THREE.Euler(pitch, yaw, roll, 'YXZ');
    const base = batch === 1 ? .27 : .32;
    const contact = y <= base ? grounding(batch === null ? range : mixed, x, z,
      batch === null || batch === 4 ? 2.5 : batch === 3 ? 1.26 : .88, batch === 1 ? .72 : 1.4) : null;
    const entry = {item, rest, angles, contact};
    if (batch === null) {
      range.add(item);
      rain.push({...entry, spin: [random()*6, random()*6, random()*6]});
    } else {
      mixed.add(item);
      const [start, end, height] = waves[batch];
      const delay = groupCount[batch]++ * .003;
      drops.push({...entry, batch, height, start: start + delay, end});
    }
  }

  for (const i of [-1, 1]) {
    place(0, sweets.milk, -1.29 + i*.294, .14, .58, -.04, .06*i, .04);
    place(2, sweets.praline, 1.29 + i*.302, .19, .6, -.13, -.08, -.03, .96);
    place(3, sweets.wafer, -.97 + i*.45, .22, -.575, -.07, .02, .01);
  }
  place(0, sweets.milk, -1.29, .565, .54, -.12, 1.36, .09, .97);
  place(1, sweets.lime, -.33, .14, .34, -.08, 0, -.04);
  place(1, sweets.orange, .33, .14, .32, .18, 0, -.22);
  place(1, sweets.berry, -.31, .14, .87, .15, 1, .02);
  place(1, sweets.orange, .3, .14, .86, .1, 0, .06);
  place(1, sweets.citrus, .025, .51, .53, -.6, -.22, -.16);
  place(2, sweets.chocolate, 1.29, .65, .55, .03, 1.33, -.05);
  place(3, sweets.wafer, -.925, .77, -.575, -.1, -.27, -.07);
  place(4, bars[1], .95, .22, -.57, -1.42, 0, 0, .98);
  place(4, bars[2], .95, .68, -.76, -.72, 0, .03, .98);
  place(4, bars[0], .955, .655, -.29, -.67, .015, -.05, .97);
  for (let layer = 0; layer < 2; layer++) {
    bars.forEach((bar, index) => {
      const x = index % 2 ? .975 : -.975;
      const z = index < 2 ? -.575 : .575;
      place(null, bar, x, .21 + layer*.48, z, layer ? -1.04 : -1.48, .03, .03*(index-2));
    });
  }
  const sparks = [];
  const fleck = new THREE.BoxGeometry(.025, .106, .014);
  for (let i = 0; i < 10; i++) {
    const mesh = new THREE.Mesh(fleck, gold);
    mixed.add(mesh);
    sparks.push(mesh);
  }
  return { mixed, range, drops, rain, sparks };
}
