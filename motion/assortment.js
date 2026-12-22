import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { icon } from './controls.js';

const steps = [
  ['Milk candies', 'M048'],
  ['Fruit jellies', 'M247'],
  ['Pralines', 'P512'],
  ['Wafers', 'T501'],
  ['Parkur Mini', 'A521'],
];
const marks = [.02, .14, .36, .46, .57, .66];

export function initAssortment(catalogue, reduced, headerHeight) {
  const root = document.querySelector('#assortment');
  const products = new Map(catalogue.flatMap(group => group.products.map(p => [p.code, p])));
  root.innerHTML = `
    <div class="assortment-stage" data-still>
      <div class="assembly-view" aria-hidden="true"></div>
      <div class="assembly-intro">
        <p>Wholesale · UAE &amp; export</p>
        <h2>Build your<br>assortment</h2>
      </div>
      <p class="assembly-summary">Mix milk candies, fruit jellies, pralines and wafers with four flavours of Parkur Mini.</p>
      <ol class="assembly-steps" aria-label="Assortment stages">
        ${steps.map(([label, code], i) => `<li>
          <button type="button" data-step="${i}">
            <span class="assembly-num">0${i+1}</span>
            <span class="assembly-name">${label}</span>
            <span class="assembly-desc">${products.get(code).name}</span>
          </button>
        </li>`).join('')}
      </ol>
      <div class="assembly-result">
        <strong>Mixed selection</strong>
        <p>Five favourites in one assortment.</p>
      </div>
      <div class="assembly-finale">
        <p>Four flavours</p>
        <strong>Parkur Mini</strong>
      </div>
      <ui-button class="assembly-quote"><button type="button" data-open="quote" aria-haspopup="dialog">Request a quote ${icon('right')}</button></ui-button>
      <a class="assembly-skip" href="#wholesale-details">Skip to wholesale details</a>
      <div class="assembly-progress" aria-hidden="true"><span></span></div>
    </div>`;
  root.hidden = false;
  const stage = root.firstElementChild;
  const view = stage.querySelector('.assembly-view');
  const list = stage.querySelector('.assembly-steps');
  const buttons = [...list.querySelectorAll('button')];
  const bar = stage.querySelector('.assembly-progress span');
  const quote = stage.querySelector('.assembly-quote button');
  const state = { progress: 0, paused: true };
  let trigger, scene, tween;
  let generation = 0;
  let current = -1;

  function paint({ progress: p }) {
    state.progress = p;
    scene?.invalidate();
    bar.style.transform = `scaleX(${p})`;
    const active = marks.findLastIndex(mark => mark <= p);
    if (current !== active) {
      current = active;
      buttons.forEach((button, i) => {
        button.classList.toggle('is-done', i < current);
        if (current === i) button.setAttribute('aria-current', 'step');
        else button.removeAttribute('aria-current');
      });
    }
    stage.toggleAttribute('data-entered', p > .015);
    stage.toggleAttribute('data-result', p > .7 && p < .8);
    stage.toggleAttribute('data-finale', p > .88);
    stage.toggleAttribute('data-complete', p > .8);
    if (p > .8 && list.contains(document.activeElement)) quote.focus({preventScroll:true});
  }

  function jump(i) {
    if (!trigger) return;
    const progress = i < steps.length ? marks[i+1] - .005 : .98;
    tween?.kill();
    tween = gsap.to(window, {
      duration: .65, ease: 'power2.out',
      scrollTo: { y: trigger.start + (trigger.end - trigger.start)*progress, autoKill: true },
    });
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => jump(i)));
  list.addEventListener('keydown', event => {
    const index = buttons.indexOf(event.target);
    const direction = {ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1}[event.key];
    if (!direction || index === -1) return;
    event.preventDefault();
    const next = gsap.utils.clamp(0, steps.length, index + direction);
    buttons[next]?.focus({preventScroll:true});
    jump(next);
  });

  function cleanup() {
    generation++;
    tween?.kill();
    trigger?.kill();
    trigger = undefined;
    scene?.destroy();
    scene = undefined;
    stage.setAttribute('data-still', '');
  }

  async function load() {
    const token = ++generation;
    try {
      const { createAssembly } = await import('./assortment-scene.js');
      if (token !== generation) return;
      const renderer = await createAssembly(view, state, cleanup);
      if (token !== generation) return renderer.destroy();
      scene = renderer;
      stage.removeAttribute('data-still');
      scene.start();
      paint(trigger);
    } catch (error) {
      if (token !== generation) return;
      console.warn('Using the finished assortment still.', error);
      cleanup();
      ScrollTrigger.refresh();
    }
  }

  // Reserve the pin on initial layout so deep links stay aligned while WebGL warms up.
  const near = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    near.disconnect();
    load();
  }, {rootMargin: '1400px 0px'});
  function configure() {
    near.disconnect();
    cleanup();
    if (!reduced.matches) {
      trigger = ScrollTrigger.create({
        id: 'meridian-assortment', trigger: stage,
        start: () => 'top ' + headerHeight() + 'px',
        end: () => '+=' + innerHeight * 4,
        scrub: true, pin: true, anticipatePin: 1, invalidateOnRefresh: true,
        onUpdate: paint, onRefresh: paint,
      });
      near.observe(root);
    }
    ScrollTrigger.refresh();
  }
  configure();
  reduced.addEventListener('change', configure);
}
