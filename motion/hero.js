import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';

gsap.registerPlugin(SplitText);

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const painted = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

function introTimeline({ intro, stage, state, loading, split }) {
  const clear = () => {
    intro.hidden = true;
    document.documentElement.classList.remove('topas-loading');
  };
  const timeline = gsap.timeline({ defaults: { ease: 'expo.out' } });
  if (loading) {
    timeline.to('.topas-intro-logo', { scale: 1.6, opacity: 0, duration: .7, ease: 'power3.in' }, 0)
      .set(intro, { backgroundColor: 'transparent' }, .25)
      .to('.topas-intro-ready, .topas-intro-signature', { opacity: 0, duration: .3 }, 0)
      .to('.topas-intro-panels span', { yPercent: -101, duration: 1.1, stagger: .07, ease: 'expo.inOut' }, .25)
      .call(clear, null, 1.63);
  }

  timeline.from(stage.querySelectorAll('[data-hero-letter]'), {
    yPercent: 120, rotation: index => index % 2 ? 12 : -12, duration: 1.3, stagger: .06, ease: 'back.out(1.6)',
  }, .55)
    .to(state.hero, { enter: 1, duration: 1.8, ease: 'power2.out' }, .7)
    .from('.topas-kicker > *', { y: -30, opacity: 0, stagger: .08, duration: .9 }, .9)
    .from('.topas-foot > *', { y: 40, opacity: 0, stagger: .12, duration: 1 }, 1)
    .from('.topas-stamp', { scale: 0, rotation: -180, duration: 1.2, ease: 'back.out(1.7)' }, 1.1)
    .from(split.lines, { yPercent: 105, duration: 1.1, stagger: .1 }, 1.1)
    .from('.topas-scroll', { opacity: 0, y: 20, duration: .8 }, 1.4);
  return timeline;
}

function startRibbons(ribbons, state, signal) {
  let boost = 1;
  let visible = false;
  const rows = [...ribbons.querySelectorAll('[data-topas-ribbon]')].map(row => {
    const track = row.firstElementChild;
    const start = track.firstElementChild;
    const duplicate = start.cloneNode(true);
    track.append(duplicate);
    return { row, track, duplicate, tween: null };
  });

  function measure() {
    for (const current of rows) {
      const { row, track, duplicate } = current;
      const progress = current.tween?.progress() ?? 0;
      current.tween?.kill();
      const width = duplicate.offsetLeft - track.firstElementChild.offsetLeft;
      if (!width) continue;
      const direction = Number(row.dataset.topasRibbon);
      gsap.set(track, { x: direction > 0 ? 0 : -width });
      current.tween = gsap.to(track, {
        x: direction > 0 ? -width : 0, duration: width / 90,
        ease: 'none', repeat: -1, paused: !visible || state.paused,
      }).progress(progress);
    }
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    rows.forEach(({ tween }) => tween?.paused(!visible || state.paused));
  }, { rootMargin: '80px 0px' });
  observer.observe(ribbons);
  const size = new ResizeObserver(measure);
  size.observe(ribbons);
  document.fonts.ready.then(() => { if (!signal.aborted) measure(); });

  const velocity = ScrollTrigger.create({
    onUpdate: self => { boost = 1 + Math.min(5, Math.abs(self.getVelocity()) / 300); },
  });
  const tilt = gsap.from('.topas-ribbon-a', {
    rotate: -8, ease: 'none',
    scrollTrigger: { trigger: ribbons, start: 'top bottom', end: 'bottom top', scrub: true },
  });

  const tick = () => {
    boost += (1 - boost) * .05;
    if (visible && !state.paused) rows.forEach(({ tween }) => tween?.timeScale(boost));
  };
  gsap.ticker.add(tick);
  measure();

  signal.addEventListener('abort', () => {
    observer.disconnect();
    size.disconnect();
    velocity.kill();
    tilt.scrollTrigger?.kill(true);
    tilt.revert();
    gsap.ticker.remove(tick);
    rows.forEach(({ tween, duplicate, track }) => {
      tween?.kill();
      duplicate.remove();
      gsap.set(track, { clearProps: 'transform' });
    });
  }, { once: true });

  return () => rows.forEach(({ tween }) => tween?.paused(!visible || state.paused));
}

function installPointer(stage, state, signal) {
  const fine = matchMedia('(pointer: fine) and (hover: hover)');
  const cursor = document.querySelector('.topas-cursor');
  const label = cursor.querySelector('b');
  const x = gsap.quickTo(cursor, 'x', { duration: .35, ease: 'power3' });
  const y = gsap.quickTo(cursor, 'y', { duration: .35, ease: 'power3' });
  function clearPointer() {
    cursor.classList.remove('is-on', 'is-hover', 'is-down');
    state.hero.mx = 0;
    state.hero.my = 0;
  }
  addEventListener('resize', clearPointer, { signal });
  signal.addEventListener('abort', clearPointer, { once: true });
  addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !fine.matches) return;
    if (!stage.contains(event.target)) {
      clearPointer();
      return;
    }
    const rect = stage.getBoundingClientRect();
    cursor.classList.add('is-on');
    state.hero.mx = (event.clientX - rect.left) / rect.width * 2 - 1;
    state.hero.my = (event.clientY - rect.top) / rect.height * 2 - 1;
    x(event.clientX);
    y(event.clientY);
  }, { passive: true, signal });
  addEventListener('deviceorientation', event => {
    if (event.gamma == null) return;
    state.hero.mx = gsap.utils.clamp(-1, 1, event.gamma / 30);
    state.hero.my = gsap.utils.clamp(-1, 1, (event.beta - 45) / 30);
  }, { passive: true, signal });
  document.addEventListener('pointerleave', clearPointer, { signal });
  addEventListener('pointerdown', () => cursor.classList.add('is-down'), { signal });
  addEventListener('pointerup', () => cursor.classList.remove('is-down'), { signal });
  document.addEventListener('pointerover', event => {
    const hovered = event.target.closest('.hero-stage a, .topas-stamp:not(:disabled)');
    cursor.classList.toggle('is-hover', Boolean(hovered));
    label.textContent = hovered?.dataset.topasCursor ?? (hovered ? 'Meridian' : '');
  }, { signal });

}

export function initHero(reduced) {
  const root = document.documentElement;
  const stage = document.querySelector('.hero-stage');
  const view = stage.querySelector('.hero-art');
  const intro = document.querySelector('[data-topas-intro]');
  const ribbons = document.querySelector('.topas-ribbons');
  const pause = stage.querySelector('[data-topas-pause]');
  let zone = true;
  let cleanup = () => {};
  let played = false;

  function updateHeroZone() {
    const next = ribbons.getBoundingClientRect().bottom > 0;
    if (next === zone && root.hasAttribute('data-topas-active') === next) return;
    zone = next;
    root.toggleAttribute('data-topas-active', zone);

  }
  addEventListener('resize', updateHeroZone, { passive: true });
  addEventListener('scroll', updateHeroZone, { passive: true });
  updateHeroZone();

  function configure() {
    cleanup();
    intro.hidden = true;
    pause.disabled = reduced.matches;
    if (reduced.matches) {
      root.classList.remove('topas-loading');
      stage.dataset.renderer = 'still';
      return;
    }

    const lifecycle = new AbortController();
    const { signal } = lifecycle;
    const useIntro = !played && scrollY < 5 && !location.hash;
    played = true;
    const state = { hero: { enter: useIntro ? 0 : 1, p: 0, mx: 0, my: 0 }, paused: false };
    const lenis = new Lenis({
      lerp: .09, wheelMultiplier: .95, touchMultiplier: 1.4,
      virtualScroll: ({ event }) => zone && !event.target.closest?.('.mega-panel, dialog'),
    });
    lenis.on('scroll', ScrollTrigger.update);
    const smoothScroll = time => lenis.raf(time * 1000);
    gsap.ticker.add(smoothScroll);
    gsap.ticker.lagSmoothing(0);
    const controls = startRibbons(ribbons, state, signal);
    let scene;
    let loaderMotion;
    let reveal;
    const motionContext = gsap.context(() => {
      const start = 0;
      ScrollTrigger.create({
        trigger: stage, start, end: 'bottom top', scrub: true,
        onUpdate: self => { state.hero.p = self.progress; scene?.invalidate(); },
      });
      gsap.to('.topas-title .topas-wordmark', {
        yPercent: 30, scale: .86, ease: 'none',
        scrollTrigger: { trigger: stage, start, end: 'bottom top', scrub: true },
      });
      gsap.to('.topas-motif-frame', {
        rotate: 14, scale: 1.2, ease: 'none',
        scrollTrigger: { trigger: stage, start, end: 'bottom top', scrub: true },
      });
      gsap.to('.topas-kicker, .topas-foot, .topas-scroll', {
        opacity: 0, y: -40, ease: 'none',
        scrollTrigger: { trigger: stage, start, end: '45% top', scrub: true },
      });
    });
    const split = SplitText.create(stage.querySelector('.topas-tagline'), { type: 'lines', mask: 'lines', autoSplit: true });
    installPointer(stage, state, signal);

    pause.addEventListener('click', () => {
      state.paused = !state.paused;
      pause.setAttribute('aria-pressed', String(state.paused));
      pause.dataset.topasCursor = state.paused ? 'Resume' : 'Pause';
      if (pause.matches(':hover')) document.querySelector('.topas-cursor b').textContent = pause.dataset.topasCursor;
      root.toggleAttribute('data-topas-paused', state.paused);
      controls();
      scene?.invalidate();
    }, { signal });

    document.addEventListener('click', event => {
      const link = event.target.closest('.hero-stage a');
      const hash = link?.getAttribute('href');
      if (!hash?.startsWith('#') || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = hash === '#top' ? document.body : document.getElementById(hash.slice(1));
      if (!target) return;
      event.preventDefault();
      if (location.hash !== hash) history.pushState(null, '', hash);
      lenis.scrollTo(hash === '#top' ? 0 : target, {
        duration: 1.6,
        onComplete: () => { if (target.tabIndex === -1 && target.hasAttribute('tabindex')) target.focus({ preventScroll: true }); },
      });
    }, { signal });

    cleanup = () => {
      lifecycle.abort();
      lenis.destroy();
      gsap.ticker.remove(smoothScroll);
      loaderMotion?.kill();
      reveal?.kill();
      motionContext.revert();
      split.revert();
      scene?.destroy();
      intro.hidden = true;
      root.classList.remove('topas-loading');
      root.removeAttribute('data-topas-paused');
      gsap.set('.topas-title .topas-wordmark, .topas-title [data-hero-letter], .topas-kicker > *, .topas-foot > *, .topas-scroll, .topas-stamp', { clearProps: 'transform,opacity,visibility' });
      pause.setAttribute('aria-pressed', 'false');
      pause.dataset.topasCursor = 'Pause';
    };

    async function boot() {
      if (useIntro) {
        intro.hidden = false;
        intro.style.removeProperty('background-color');
        root.classList.add('topas-loading');
        lenis.stop();
        const word = stage.querySelector('.topas-wordmark').cloneNode(true);
        intro.querySelector('.topas-intro-logo').replaceChildren(word);
      }
      await painted();
      if (signal.aborted) return;

      const parts = { fonts: 0, gl: 0, img: 0 };
      const tickProgress = () => {
        const value = Math.max(.04, parts.fonts * .1 + parts.gl * .5 + parts.img * .4);
        intro.querySelector('.topas-intro-progress i').style.transform = `scaleX(${value.toFixed(3)})`;
      };
      const mark = key => { parts[key] = 1; tickProgress(); };
      const fontReady = document.fonts.ready.then(() => mark('fonts'));
      const imageReady = Promise.allSettled([...stage.querySelectorAll('img')].map(img => img.decode())).then(() => mark('img'));
      const glReady = import('./hero-scene.js')
        .then(({ createHeroScene }) => createHeroScene(view, state, () => {
          stage.dataset.renderer = 'still';
          scene?.destroy();
          scene = undefined;
        }))
        .then(result => {
          if (signal.aborted) {
            result.destroy();
            return;
          }
          scene = result;
          stage.dataset.renderer = 'webgl';
          scene.start();
          mark('gl');
        }).catch(() => {
          if (signal.aborted) return;
          stage.dataset.renderer = 'still';
          mark('gl');
        });

      if (!useIntro) {
        await glReady;
        return;
      }
      await Promise.race([Promise.all([fontReady, glReady, imageReady, wait(2600)]), wait(5500)]);
      if (signal.aborted) return;
      parts.fonts = parts.gl = parts.img = 1;
      tickProgress();
      await painted();
      await wait(350);
      if (signal.aborted) return;
      const letters = intro.querySelectorAll('[data-hero-letter]');
      gsap.set(letters, { yPercent: -160, rotation: 'random(-25, 25)', transformOrigin: '50% 100%' });
      intro.classList.add('is-ready');
      await new Promise(resolve => {
        loaderMotion = gsap.to(letters, { yPercent: 0, rotation: 0, duration: .9, stagger: .07, ease: 'bounce.out', onComplete: resolve });
        signal.addEventListener('abort', resolve, { once: true });
      });
      if (signal.aborted) return;
      intro.classList.add('is-done');
      await wait(800);
      if (signal.aborted) return;

      reveal = introTimeline({ intro, stage, state, loading: true, split });
      reveal.call(() => lenis.start(), null, 1.4);
    }

    boot().catch(() => {
      if (signal.aborted) return;
      state.hero.enter = 1;
      root.classList.remove('topas-loading');
      intro.hidden = true;
      lenis.start();
    });
  }

  reduced.addEventListener('change', configure);
  configure();
}

