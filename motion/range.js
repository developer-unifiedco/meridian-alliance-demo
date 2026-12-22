import { cutout } from './controls.js';

const families = [
  { id: 'fruit-jellies', title: 'Fruit Jellies', color: '#f162a4' },
  { id: 'milk-candies', title: 'Milk Candies', color: '#e7b806' },
  { id: 'pralines', title: 'Pralines', color: '#955fad' },
  { id: 'parkur-mini', title: 'Parkur Mini', color: '#b3cd32' },
];

// Row-major positions in the transparent macro sheet. Other names use catalogue cutouts.
const sheet = [
  'dome', 'flower', 'jellies', 'berries',
  'apple', 'raspberry', 'orange', 'slice',
  'milk', 'toffee', 'drops', 'fudge',
  'bar', 'peanut', 'hazelnut', 'chocolate',
  'pair', 'truffle', 'cocoa', 'fruit-centre',
  'caramel', 'cream', 'split', 'stack',
  'seeds', 'rice', 'nuts', 'wafer',
  'broken', 'hazel-bar', 'rice-bar', 'seed-bar',
];

// Short selector labels, thumbnail, then seven independent layers in scene order.
const artwork = {
  M063: ['Flower', 'Jelly Candies', 'flower', 'jellies apple flower dome orange raspberry flower'],
  M081: ['Assorted', 'Marmalade', 'jellies', 'jellies dome dome jellies raspberry orange apple'],
  M082: ['Fruit & Berry', 'Jelly Mix', 'berries', 'berries raspberry dome berries raspberry jellies dome'],
  M247: ['Citrus', 'Dolce Villa', 'slice', 'hero-jelly orange slice slice orange loose-jelly orange'],
  M048: ['Creamy', 'Milk Candy', 'milk', 'hero-candy stack split milk cream fudge caramel'],
  '570823': ['Original', 'Milk Candy', 'split', 'split milk hero-candy fudge caramel cream stack'],
  M049: ['Azov', 'Milk Candy', 'fudge', 'fudge cream milk split hero-candy stack caramel'],
  M117: ['Assorted', 'Milk Candies', 'hero-candy', 'stack milk hero-candy split fudge cream caramel'],
  '53580': ['Toffee', 'Milk Filling', 'toffee', 'toffee caramel cream milk stack fudge toffee'],
  '56543': ['Nanobons', 'Hard Candy', 'drops', 'drops orange apple drops raspberry orange drops'],
  P512: ['Kartoshka', 'Praline', 'loose-praline', 'pair truffle loose-praline chocolate cocoa truffle chocolate'],
  T501: ['Trepet', 'Mini Dessert', 'hero-wafer', 'hero-wafer chocolate nuts wafer chocolate peanut cocoa'],
  S551: ['Dokanto', 'Assorted', 'chocolate', 'truffle raspberry chocolate fruit-centre raspberry cocoa chocolate'],
  A521: ['Peanut', 'Parkur Mini', 'bar', 'broken peanut bar nuts peanut chocolate caramel'],
  A517: ['Hazelnut', 'With Peanut', 'hazel-bar', 'hazel-bar chocolate hazelnut nuts peanut chocolate hazelnut'],
  A522: ['Puffed Rice', 'With Peanut', 'rice-bar', 'rice-bar caramel rice nuts peanut chocolate rice'],
  '4640075008974': ['Sunflower', 'With Peanut', 'seed-bar', 'seed-bar chocolate nuts peanut seeds chocolate caramel'],
};

const clamp = value => Math.max(0, Math.min(1, value));
const smoothStep = value => value * value * (3 - 2 * value);
const chapterID = family => 'range-' + family.id;

function sweet(name) {
  const index = sheet.indexOf(name);
  if (index < 0) return `<img class="range-sweet" width="400" height="400" loading="lazy" src="assets/motion/${name}.webp" alt="" draggable="false">`;
  return `<span class="range-sweet range-sprite${index >= 16 ? ' range-centres' : ''}" style="background-position:${index % 4 * 100 / 3}% ${Math.floor(index % 16 / 4) * 100 / 3}%"></span>`;
}

function renderChapter(family, products, chapter) {
  const first = products[0];
  const id = chapterID(family);
  const arrow = direction => `<ui-button><button type="button" class="range-arrow" data-direction="${direction}"
    aria-label="${direction < 0 ? 'Previous' : 'Next'} product in ${family.title}">${direction < 0 ? '‹' : '›'}</button></ui-button>`;
  return `
    <div class="range-chapter-anchor" id="${id}"></div>
    <section class="range-chapter" data-family="${family.id}" style="--chapter-z:${chapter + 1};--chapter-bg:${family.color}" aria-labelledby="${id}-heading">
      <div class="range-stage">
        <h2 id="${id}-heading">${family.title}</h2>
        <div class="range-selector" role="group" aria-label="${family.title} product navigation" data-count="${products.length}">
          ${arrow(-1)}
          <div class="range-window"><div class="range-track">
            ${Array.from({ length: 5 }, (_, copy) => products.map(({ code, name }, index) => {
              const [label, detail, graphic] = artwork[code];
              return `<button type="button" class="range-tile" data-index="${index}" data-copy="${copy}" tabindex="-1"
                aria-label="${name}" ${copy === 2 ? '' : 'aria-hidden="true"'}>
                <span class="range-icon" aria-hidden="true">${sweet(graphic)}</span>
                <span class="range-label"><strong>${label}</strong><small>${detail}</small></span>
              </button>`;
            }).join('')).join('')}
          </div></div>
          ${arrow(1)}
          <span class="sr-only" aria-live="polite" data-range-status></span>
        </div>
        <img class="range-brush" loading="lazy" src="assets/motion/range/brush.png" width="955" height="806" alt="">
        <div class="range-visual">
          ${artwork[first.code][3].split(' ').map(name =>
            `<div class="range-float" aria-hidden="true"><div class="range-actor">${sweet(name)}</div></div>`).join('')}
          <div class="range-pack">
            <img class="range-image range-actor" width="640" height="480" loading="lazy" src="${cutout(first)}" alt="${first.name}" draggable="false" decoding="async">
            <button class="range-motion-toggle" type="button"><span>Pause motion</span></button>
          </div>
        </div>
        <ui-button><button type="button" class="range-product-action" data-product="${first.code}" aria-haspopup="dialog">
          ${family.title}<span aria-hidden="true">›</span>
        </button></ui-button>
      </div>
    </section>
    <div class="range-hold" aria-hidden="true"></div>`;
}

// Opacity and scale run on the inner actors so the scroll and float transforms never restart.
function sceneSwitcher(panel, reduced) {
  const actors = [...panel.querySelectorAll('.range-actor')];
  const pack = actors.at(-1);
  let version = 0;
  let animations = [];
  function cancel() {
    animations.forEach(animation => animation.cancel());
    animations = [];
  }
  function transition(out) {
    const ease = 'cubic-bezier(.16,1,.3,1)';
    actors.forEach((actor, index) => {
      const timing = { delay: index * (out ? 10 : 28), fill: 'both', easing: ease };
      animations.push(
        actor.animate({ opacity: out ? [1, 0] : [0, 1] },
          { ...timing, duration: out ? 160 : 480, easing: out ? 'ease-in' : ease }),
        actor.animate({ scale: out ? [1, .94] : [.94, 1] },
          { ...timing, duration: out ? 160 : 600 }),
      );
    });
    return Promise.allSettled(animations.map(animation => animation.finished));
  }
  return async (product, animate) => {
    const token = ++version;
    cancel();
    const next = new Image();
    next.src = cutout(product);
    if (animate) {
      await Promise.allSettled([next.decode(), transition(true)]);
      if (version !== token) return;
      cancel();
    }
    artwork[product.code][3].split(' ').forEach((name, i) => { actors[i].innerHTML = sweet(name); });
    pack.src = next.src;
    pack.alt = product.name;
    if (animate && !reduced.matches) {
      await transition(false);
      if (version === token) cancel();
    }
  };
}

function bindChapter(panel, family, products, reduced) {
  const track = panel.querySelector('.range-track');
  const viewport = panel.querySelector('.range-window');
  const visual = panel.querySelector('.range-visual');
  const tiles = [...track.children];
  const count = products.length;
  const swap = sceneSwitcher(panel, reduced);
  const middle = 2 * count;
  const action = panel.querySelector('.range-product-action');
  const status = panel.querySelector('[data-range-status]');
  let virtualIndex = 0;
  let transitionTimer;
  let pointer;
  let suppressClick = false;

  const wrap = index => (index % count + count) % count;

  function position(animate) {
    track.toggleAttribute('data-instant', !animate);
    const mobile = innerWidth < 768;
    const target = tiles[middle + virtualIndex - (mobile ? 0 : 1)];
    const offset = mobile ? (viewport.clientWidth - target.offsetWidth) / 2 : 0;
    track.style.transform = `translate3d(${offset - target.offsetLeft}px, 0, 0)`;
  }

  function normalize() {
    if (virtualIndex === wrap(virtualIndex)) return;
    virtualIndex = wrap(virtualIndex);
    position(false);
    track.getBoundingClientRect();
  }

  function select(index, animate = !reduced.matches, announce = true) {
    if (index < -count + 1 || index >= count * 2) {
      normalize();
      index = wrap(index);
    }
    virtualIndex = index;
    const current = wrap(index);
    const product = products[current];
    const changed = action.dataset.product !== product.code;

    tiles.forEach(tile => {
      const selected = Number(tile.dataset.index) === current;
      const original = tile.dataset.copy === '2';
      tile.tabIndex = selected && original ? 0 : -1;
      tile.setAttribute('aria-current', String(selected));
    });

    action.setAttribute('aria-label', family.title + ' — View ' + product.name);
    if (changed) {
      action.dataset.product = product.code;
      swap(product, animate);
      if (announce) status.textContent = product.name;
    }
    position(animate);
    clearTimeout(transitionTimer);
    transitionTimer = setTimeout(normalize, animate ? 520 : 0);
  }

  function selectNearest(index) {
    const loop = Math.round((virtualIndex - index) / count);
    select(index + loop * count);
  }

  track.addEventListener('mousedown', event => {
    // A looping clone must never take focus away from its real, keyboard-accessible button.
    if (event.target.closest('[aria-hidden="true"].range-tile')) event.preventDefault();
  });
  track.addEventListener('click', event => {
    const tile = event.target.closest('.range-tile');
    if (!tile || suppressClick) {
      if (suppressClick) event.preventDefault();
      return;
    }
    selectNearest(Number(tile.dataset.index));
  });
  track.addEventListener('transitionend', event => {
    if (event.target === track) normalize();
  });

  panel.querySelector('.range-selector').addEventListener('keydown', event => {
    const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!direction) return;
    const tileFocused = event.target.matches('.range-tile');
    event.preventDefault();
    select(virtualIndex + direction);
    if (tileFocused) tiles[middle + wrap(virtualIndex)].focus({ preventScroll: true });
  });
  panel.querySelectorAll('[data-direction]').forEach(button => {
    button.addEventListener('click', () => select(virtualIndex + Number(button.dataset.direction)));
  });

  for (const surface of [viewport, visual]) {
    surface.addEventListener('dragstart', event => event.preventDefault());
    surface.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    });
    surface.addEventListener('pointermove', event => {
      if (pointer?.id !== event.pointerId || surface.hasPointerCapture(event.pointerId)) return;
      const dx = event.clientX - pointer.x;
      const dy = event.clientY - pointer.y;
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) surface.setPointerCapture(event.pointerId);
    });
    surface.addEventListener('pointerup', event => {
      if (pointer?.id !== event.pointerId) return;
      const dx = event.clientX - pointer.x;
      const dy = event.clientY - pointer.y;
      pointer = undefined;
      if (Math.abs(dx) < 38 || Math.abs(dx) <= Math.abs(dy)) return;
      suppressClick = true;
      select(virtualIndex + (dx < 0 ? 1 : -1));
      setTimeout(() => { suppressClick = false; }, 0);
    });
    surface.addEventListener('pointercancel', () => { pointer = undefined; });
  }

  new ResizeObserver(() => position(false)).observe(viewport);
  select(0, false, false);
}

export function initRange(catalogue, reduced) {
  const showcase = document.querySelector('#range-showcase');
  const products = Object.fromEntries(catalogue.map(group => [group.id, group.products]));
  showcase.innerHTML = `
    <a class="range-skip" href="#product-rows">Browse all products</a>
    <div class="range-rail"><nav class="range-progress" aria-label="Range chapters">
      ${families.map(family => `<a href="#${chapterID(family)}" aria-label="${family.title}"></a>`).join('')}
    </nav></div>
    ${families.map((family, index) => renderChapter(family, products[family.id], index)).join('')}`;
  showcase.hidden = false;
  const panels = [...showcase.querySelectorAll('.range-chapter')].map((element, chapter) => {
    bindChapter(element, families[chapter], products[families[chapter].id], reduced);
    return {
      element,
      anchor: element.previousElementSibling,
      hold: element.nextElementSibling,
      pieces: [...element.querySelectorAll('.range-float')],
      visible: false,
      chapter,
    };
  });
  const toggles = [...showcase.querySelectorAll('.range-motion-toggle')];
  const chapters = [...showcase.querySelectorAll('.range-progress a')];
  let frame = 0;
  let floating = true;
  let floatTime = 0;
  let previousTime = 0;
  let geometry;

  toggles.forEach(toggle => toggle.addEventListener('click', () => {
    floating = !floating;
    previousTime = 0;
    toggles.forEach(button => {
      button.classList.toggle('is-paused', !floating);
      button.firstElementChild.textContent = floating ? 'Pause motion' : 'Resume motion';
    });
    requestFrame();
  }));

  function update(timestamp) {
    frame = 0;
    if (document.hidden) return;
    const vh = innerHeight;
    const mobile = innerWidth <= 575;
    if (floating && previousTime) floatTime += Math.min(32, timestamp - previousTime);
    previousTime = timestamp;
    const activationLine = vh * .46;
    let active = 0;
    geometry ??= panels.map(panel => ({
      panel,
      top: panel.element.getBoundingClientRect().top,
      anchor: panel.anchor.getBoundingClientRect().top,
      height: panel.element.offsetHeight,
      hold: panel.hold.offsetHeight,
    }));

    for (const { panel, top } of geometry) {
      if (top <= activationLine) active = panel.chapter;
    }
    geometry.forEach(({ panel, top, anchor, height, hold }) => {
      const { element, pieces, chapter } = panel;
      if (!panel.visible || reduced.matches) return;
      // Sticky sections remain intersecting after another section covers them.
      if (geometry[chapter + 1]?.top <= top) return;
      const entry = smoothStep(clamp((vh - top) / (vh * .82)));
      element.style.setProperty('--range-product-y', (1 - entry) * 150 + 'px');
      element.style.setProperty('--range-action-y', (1 - entry) * 210 + 'px');
      element.style.setProperty('--range-product-scale', .86 + entry * .14);

      const progress = (smoothStep(clamp((vh - anchor) / (vh + height + hold))) - .5) * 2;
      const drift = progress * (mobile ? .68 : 1);
      const float = mobile ? .78 : 1;
      pieces.forEach((piece, index) => {
        const phase = floatTime / (4300 + ((index + chapter * 3) % 5) * 650) * Math.PI * 2 + index * 1.37 + chapter * .83;
        const xDirection = (index + chapter) % 2 === 0 ? 1 : -1;
        const yDirection = (index + chapter) % 3 === 0 ? -1 : 1;
        piece.style.setProperty('--drift-x', drift * xDirection * (28 + ((index + chapter) % 4) * 14) + 'px');
        piece.style.setProperty('--drift-y', drift * yDirection * (34 + ((index + chapter * 2) % 3) * 18) + 'px');
        piece.style.setProperty('--drift-rotate', drift * xDirection * (3 + ((index + chapter) % 4) * 2) + 'deg');
        piece.style.setProperty('--float-x', Math.sin(phase) * (9 + ((index + chapter) % 4) * 3) * float + 'px');
        piece.style.setProperty('--float-y', Math.cos(phase * .83) * (14 + ((index + chapter * 2) % 4) * 4) * float + 'px');
        piece.style.setProperty('--float-rotate', Math.sin(phase * .67 + .45) * (1.5 + ((index + chapter) % 3) * 1.1) * float + 'deg');
      });
    });

    if (showcase.dataset.chapter !== families[active].id) {
      showcase.dataset.chapter = families[active].id;
      chapters.forEach((link, index) => {
        if (index === active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
    if (!reduced.matches && floating && panels.some(panel => panel.visible && panel.chapter >= active - 1)) requestFrame();
    else previousTime = 0;
  }

  function requestFrame() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(update);
  }

  function invalidateGeometry() {
    geometry = undefined;
    requestFrame();
  }

  const visibility = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      panels.find(panel => panel.element === entry.target).visible = entry.isIntersecting;
    });
    invalidateGeometry();
  });

  panels.forEach(({ element, anchor }, index) => {
    visibility.observe(element);
    element.addEventListener('focusin', event => {
      // A sticky chapter can still be behind its successor on Shift+Tab.
      if (!event.target.matches(':focus-visible')) return;
      const next = panels[index + 1]?.element;
      if (next && next.getBoundingClientRect().top < event.target.getBoundingClientRect().bottom) {
        anchor.scrollIntoView({ behavior: 'instant' });
      }
    });
  });
  function setMotion() {
    if (reduced.matches) {
      showcase.querySelectorAll('.range-actor').forEach(actor => actor.getAnimations().forEach(animation => animation.finish()));
    }
    showcase.toggleAttribute('data-motion-stack', !reduced.matches);
    invalidateGeometry();
  }

  setMotion();
  reduced.addEventListener('change', setMotion);
  new ResizeObserver(invalidateGeometry).observe(showcase);
  addEventListener('scroll', invalidateGeometry, { passive: true });
  document.addEventListener('visibilitychange', invalidateGeometry);
}

