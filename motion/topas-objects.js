import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { noise3, rng } from './topas-noise.js';
import layers from '../assets/topas-hero/wafer-layers.webp';
import layersRelief from '../assets/topas-hero/wafer-layers-relief.webp';
import coating from '../assets/topas-hero/wafer-coating.webp';
import coatingRelief from '../assets/topas-hero/wafer-coating-relief.webp';
import caramel from '../assets/topas-hero/milk-candy.webp';
import caramelRelief from '../assets/topas-hero/milk-candy-relief.webp';
import milkPhoto from '../assets/motion/hero-candy.webp';
import centre from '../assets/topas-hero/praline-centre.webp';
import centreRelief from '../assets/topas-hero/praline-centre-relief.webp';
import shell from '../assets/topas-hero/praline-coating.webp';
import shellRelief from '../assets/topas-hero/praline-coating-relief.webp';
import citrus from '../assets/topas-hero/citrus-jelly.webp';
import citrusRelief from '../assets/topas-hero/citrus-jelly-relief.webp';
import citrusRind from '../assets/topas-hero/citrus-rind.webp';
import citrusRindRelief from '../assets/topas-hero/citrus-rind-relief.webp';

export async function productMaterials(renderer) {
  const loader = new THREE.TextureLoader();
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const photo = async (source, relief, options) => {
    const [map, bumpMap] = await Promise.all([loader.loadAsync(source), loader.loadAsync(relief)]);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = anisotropy;
    bumpMap.anisotropy = anisotropy;
    for (const texture of [map, bumpMap]) {
      texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping;
    }
    return new THREE.MeshPhysicalMaterial({ map, bumpMap, ...options });
  };
  const [wafer, chocolate, milk, filling, praline, jelly, rind, milkFace] = await Promise.all([
    photo(layers, layersRelief, { roughness: .83, bumpScale: .015, vertexColors: true }),
    photo(coating, coatingRelief, { roughness: .62, bumpScale: .024, clearcoat: .13 }),
    photo(caramel, caramelRelief, { roughness: .55, bumpScale: .009, clearcoat: .14, color: 0xffe7ca }),
    photo(centre, centreRelief, { roughness: .88, bumpScale: .024, vertexColors: true }),
    photo(shell, shellRelief, { roughness: .46, bumpScale: .006, clearcoat: .23, color: 0xd6bab0 }),
    photo(citrus, citrusRelief, { roughness: .49, bumpScale: .014, clearcoat: .14, sheen: .12, sheenColor: new THREE.Color('#ffc56d') }),
    photo(citrusRind, citrusRindRelief, { roughness: .71, bumpScale: .035, clearcoat: .06 }),
    loader.loadAsync(milkPhoto),
  ]);
  const milkCentre = milk.clone();
  milkFace.colorSpace = THREE.SRGBColorSpace;
  milkCentre.map = milkFace;
  milkCentre.bumpMap = filling.bumpMap;
  milkCentre.bumpScale = .022;
  milkCentre.vertexColors = true;
  milkCentre.color.set('#fff6de');
  const gum = color => new THREE.MeshPhysicalMaterial({
    color, roughness: .56, clearcoat: .12, bumpMap: jelly.bumpMap, bumpScale: .023, vertexColors: true,
    emissive: color, emissiveIntensity: .12, sheen: .2, sheenColor: new THREE.Color('#ffcea1'),
  });
  jelly.emissive.set('#ed6400');
  jelly.emissiveIntensity = .24;
  return {
    wafer, chocolate, milk, milkCentre, filling, praline, jelly, rind,
    berry: gum('#c90729'), lime: gum('#569818'), orange: gum('#ed5808'),
    membrane: new THREE.MeshStandardMaterial({ color: '#ffbe59', roughness: .72 }),
  };
}

// Model each piece along its natural cutting axis. The end grain and coating
// have separate UVs, so the photographed cross-section stays on the cut face.
function confection(mats, kind, cut) {
  const wafer = kind === 'wafer';
  const milk = kind === 'milk';
  const width = wafer ? .84 : milk ? .49 : .59;
  const height = wafer ? .52 : milk ? .4 : .52;
  const length = wafer ? 1.02 : milk ? .76 : .78;
  const exponent = wafer ? 5.8 : milk ? 3.6 : 2.3;
  const shell = wafer ? mats.chocolate : milk ? mats.milk : mats.praline;
  const filling = wafer ? mats.wafer : milk ? mats.milkCentre : mats.filling;
  const segments = wafer ? 88 : 56;
  const rings = wafer ? 38 : 24;
  const vertices = [];
  const indices = [];
  const uvs = [];
  const colors = [];
  const profile = [];
  const half = length / 2;
  const bevel = wafer ? .058 : .068;
  const lip = cut ? .012 : bevel;
  for (let i = 0; i <= 5; i++) {
    const theta = i * Math.PI / 10;
    profile.push([-half + bevel * (1 - Math.cos(theta)), bevel * (1 - Math.sin(theta))]);
  }
  for (let i = 1; i < rings; i++) {
    profile.push([-half + bevel + (length - bevel - lip) * i / rings, 0]);
  }
  for (let i = 0; i <= 5; i++) {
    const theta = i * Math.PI / 10;
    profile.push([half - lip * (1 - Math.sin(theta)), lip * (1 - Math.cos(theta))]);
  }

  function perimeter(angle, inset, z) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const radius = (Math.abs(c) ** exponent + Math.abs(s) ** exponent) ** (-1 / exponent);
    const x = (width / 2 - inset) * c * radius;
    const y = (height / 2 - inset) * s * radius;
    const grain = noise3(x * 9, y * 9, z * 9);
    let relief = .007 * grain;
    if (wafer) {
      // Raised crisped rice sits under the coating, including along the edges.
      const crisp = Math.max(0, noise3(x * 11, y * 11, z * 11) - .15);
      relief += .055 * crisp * Math.min(1, (half - z) * 20);
    } else if (!milk) {
      relief += .006 * Math.sin(z * 37 + .48 * Math.sin(angle) + x * 3);
    }
    return [x + c * relief, y + s * relief - Math.max(0, -s) ** 4 * .016];
  }

  for (let j = 0; j < profile.length; j++) {
    const [z, inset] = profile[j];
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const [x, y] = perimeter(u * 2 * Math.PI, inset, z);
      vertices.push(x, y, z);
      uvs.push(u * (wafer ? 4 : 2), (z + half) / length * (wafer ? 1.7 : 1));
      colors.push(1, 1, 1);
      if (i && j) {
        const v = vertices.length / 3 - 1;
        const prev = v - segments - 1;
        indices.push(prev - 1, prev, v, prev - 1, v, v - 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  function cap(side, startInset, endInset, interior) {
    const start = vertices.length / 3;
    const depth = side * half;
    const rows = interior ? 12 : 1;
    for (let j = 0; j <= rows; j++) {
      const f = j / rows;
      for (let i = 0; i <= segments; i++) {
        const a = i / segments * 2 * Math.PI;
        const outer = perimeter(a, startInset, depth);
        const inner = endInset ? perimeter(a, endInset, depth) : [0, 0];
        const x = outer[0] * (1 - f) + inner[0] * f;
        const y = outer[1] * (1 - f) + inner[1] * f;
        const crumbs = interior ? noise3(x * 55, y * 55, 7) * .006 * Math.min(1, f * rows) : 0;
        vertices.push(x, y, depth + crumbs);
        if (interior && milk) {
          // Sample the grain from the front candy in the original 445 × 397 photo.
          uvs.push((191 + 116 * x / width) / 445, 1 - (313 - 93 * y / height + 38 * x / width) / 397);
        } else {
          uvs.push(.5 + x / width, .5 + y / height);
        }
        const shade = interior && !j ? .66 : 1;
        colors.push(shade, shade, shade);
        if (i && j) {
          const v = start + j * (segments + 1) + i;
          const prev = v - segments - 1;
          if (side > 0) indices.push(prev - 1, prev, v, prev - 1, v, v - 1);
          else indices.push(prev, prev - 1, v, v, prev - 1, v - 1);
        }
      }
    }
  }
  cap(-1, bevel, 0, false);
  const edge = milk ? .026 : wafer ? .053 : .035;
  cap(1, lip, cut ? edge : 0, false);
  geometry.addGroup(0, indices.length, 0);
  if (cut) {
    const start = indices.length;
    cap(1, edge, 0, true);
    geometry.addGroup(start, indices.length - start, 1);
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, [shell, filling]);
}

// Distribute sugar over actual surface area, including the beveled edges.
// Merge the facets into one buffer per recipe so copies share geometry.
function sugared(mesh, count, seed) {
  const random = rng(seed);
  const surface = new MeshSurfaceSampler(mesh).setRandomGenerator(random).build();
  const crystal = new THREE.OctahedronGeometry(1);
  const position = crystal.attributes.position;
  const vertices = [];
  const color = [];
  const point = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  const rotation = new THREE.Euler();
  for (let i = 0; i < count; i++) {
    surface.sample(point);
    const radius = .0024 + .008 * random() ** 2;
    const shine = .32 + random() * .65;
    rotation.set(random() * 6, random() * 6, random() * 6);
    for (let j = 0; j < position.count; j++) {
      vertex.fromBufferAttribute(position, j).applyEuler(rotation).multiplyScalar(radius).add(point);
      vertices.push(vertex.x, vertex.y, vertex.z);
      color.push(shine, shine * .95, shine * .86);
    }
  }
  crystal.dispose();
  const sugar = new THREE.BufferGeometry();
  sugar.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  sugar.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  sugar.computeVertexNormals();
  const icing = new THREE.Mesh(sugar, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .37, transparent: true, opacity: .52, depthWrite: false,
  }));
  icing.userData.sugar = true;
  mesh.add(icing);
  return mesh;
}

function fruitDrop(material) {
  const curve = new THREE.CatmullRomCurve3([
    [0, -.21], [.215, -.21], [.252, -.178], [.249, -.077],
    [.216, .085], [.161, .165], [.095, .19], [0, .195],
  ].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const geometry = new THREE.LatheGeometry(curve.getPoints(32), 64);
  const p = geometry.attributes.position;
  const color = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const shade = .89 + y * .94 + .19 * noise3(x * 25, y * 25, z * 25);
    color.push(shade, shade, shade);
    const ridge = 1 + .014 * Math.cos(12 * Math.atan2(x, z)) + .019 * noise3(x * 11, y * 11, z * 11);
    p.setXYZ(i, x * ridge, y, z * ridge);
  }
  geometry.computeVertexNormals();
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return sugared(new THREE.Mesh(geometry, material), 900, 71);
}

function citrusSlice(mats) {
  const radius = .46;
  const depth = .135;
  const shape = new THREE.Shape();
  shape.moveTo(-radius + .036, 0);
  shape.lineTo(radius - .036, 0);
  shape.quadraticCurveTo(radius, 0, radius, .036);
  shape.absarc(0, 0, radius, .08, Math.PI - .08, false);
  shape.quadraticCurveTo(-radius, 0, -radius + .036, 0);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: .036, bevelSize: .03, bevelSegments: 6, curveSegments: 36,
  });
  geometry.translate(0, 0, -depth / 2);
  const {position, uv} = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const ripple = .003 * noise3(x * 18, y * 18, z * 18);
    position.setXYZ(i, x, y - .2, z + ripple);
    uv.setXY(i, .5 + x, (y + .04) / .55);
  }
  const slice = sugared(new THREE.Mesh(geometry, [mats.jelly, mats.rind]), 750, 21);
  // The paler pith follows the outside and separates the individual segments.
  for (const side of [-1, 1]) {
    const z = side * (depth / 2 + .036);
    const arc = [];
    for (let i = 0; i <= 32; i++) {
      const angle = .04 + (Math.PI - .08) * i / 32;
      arc.push(new THREE.Vector3(.427 * Math.cos(angle), .427 * Math.sin(angle) - .2, z));
    }
    const curve = new THREE.CatmullRomCurve3(arc);
    slice.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, .014, 6), mats.membrane));
    for (let i = 1; i < 6; i++) {
      const angle = Math.PI * i / 6;
      const line = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, -.2, z),
        new THREE.Vector3(.22 * Math.cos(angle) + .013, .22 * Math.sin(angle) - .2, z),
        new THREE.Vector3(.427 * Math.cos(angle), .427 * Math.sin(angle) - .2, z),
      );
      slice.add(new THREE.Mesh(new THREE.TubeGeometry(line, 8, .009, 5), mats.membrane));
    }
  }
  return slice;
}

function bonbonDish() {
  const profile = [
    [0, -.46], [.62, -.46], [.64, -.5], [.72, -.5], [.76, -.425],
    [.94, -.36], [1.15, -.25], [1.34, -.085], [1.405, .016], [1.4, .048],
    [1.37, .062], [1.345, .041], [1.26, -.066], [1.1, -.21], [.92, -.29],
    [.67, -.355], [0, -.355],
  ];
  const geometry = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 240);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const flute = Math.cos(Math.atan2(x, z) * 40);
    const r = 1 + .014 * flute * Math.min(1, x * x + z * z) * Math.max(0, 1 - Math.abs(y + .21) * 4);
    p.setXYZ(i, x * r, y, z * r);
  }
  geometry.computeVertexNormals();
  const porcelain = new THREE.MeshPhysicalMaterial({ color: '#f6edda', roughness: .26, clearcoat: .5 });
  const gold = new THREE.MeshStandardMaterial({ color: '#f9c363', roughness: .22, metalness: .86 });
  const dish = new THREE.Mesh(geometry, porcelain);
  for (const [radius, y, tube] of [[1.384, .055, .019], [.73, -.477, .016]]) {
    const lip = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 10, 240), gold);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = y;
    dish.add(lip);
  }
  return dish;
}

export function makeSweets(mats) {
  const berry = fruitDrop(mats.berry);
  const orange = berry.clone();
  orange.material = mats.orange;
  const lime = berry.clone();
  lime.material = mats.lime;
  const sweets = {
    berry, orange, lime, citrus: citrusSlice(mats),
    milk: confection(mats, 'milk', true),
    praline: confection(mats, 'praline', true),
    chocolate: confection(mats, 'praline', false),
    wafer: confection(mats, 'wafer', true),
  };
  return sweets;
}

export function makeAssortment(mats) {
  const sweets = makeSweets(mats);
  const dish = bonbonDish();
  function place(name, x, y, z, pitch, yaw, roll, scale = 1) {
    const item = sweets[name].clone();
    item.position.set(x, y, z);
    item.rotation.set(pitch, yaw, roll, 'YXZ');
    item.scale.setScalar(scale);
    dish.add(item);
  }

  // Keep the cut ends facing out around the dish as it turns.
  place('wafer', -.14, -.055, .58, -.16, -.1, -.05);
  place('wafer', .16, -.05, -.57, -.22, 3.08, .01);
  place('milk', .77, .015, .34, -.28, .92, .19);
  place('milk', .82, .12, -.27, -.37, 1.89, -.2);
  place('praline', -.78, .04, .22, -.32, -1.24, .1);
  place('chocolate', -.68, .08, -.49, -.5, -2.33, 0);
  place('berry', -.68, .2, .8, .18, .1, -.28);
  place('lime', .49, .19, .89, .44, .36, .12);
  place('orange', .85, .3, -.65, -.37, .13, -.4);
  place('berry', -.48, .24, -.84, -.34, 1, .3);
  place('citrus', -.41, .45, .43, .46, -.48, -.46);
  place('citrus', .28, .55, -.48, .33, 2.7, -.32);
  place('praline', .37, .44, .25, -.42, .4, -.2, .93);
  place('milk', -.32, .45, -.24, -.29, -2.5, .15);
  place('berry', .01, .79, .03, .33, -.3, .24);
  place('orange', .83, .48, .05, .54, 0, -.49, .89);
  place('lime', -.83, .45, -.1, -.18, 0, .33, .91);

  return { dish, sweets };
}

export function contactShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const shade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  shade.addColorStop(0, '#020a18cf');
  shade.addColorStop(.35, '#020a1890');
  shade.addColorStop(1, '#020a1800');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.6), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = -1;
  return shadow;
}

