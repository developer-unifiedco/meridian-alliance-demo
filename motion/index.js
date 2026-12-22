import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { initHero } from './hero.js';
import { initRange } from './range.js';
import { initAssortment } from './assortment.js';

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
ScrollTrigger.config({ ignoreMobileResize: true });

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const header = document.querySelector('.site-header');
const announcement = document.querySelector('.announcement');
const headerHeight = () => Math.round(header.getBoundingClientRect().height);
let previousWidth = innerWidth;
let refreshTimer;

function syncViewport() {
  document.documentElement.style.setProperty('--motion-header', headerHeight() + 'px');
  document.documentElement.style.setProperty('--announcement-height', announcement.offsetHeight + 'px');
  if (previousWidth !== innerWidth) {
    previousWidth = innerWidth;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 250);
  }
}

const viewport = new ResizeObserver(syncViewport);
viewport.observe(header);
viewport.observe(announcement);
syncViewport();

initHero(reduced);
initRange(catalogue, reduced);
initAssortment(catalogue, reduced, headerHeight);

// My Frida's nature collage uses separate curves for the fade and the lift.
gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
  const story = document.querySelector('.about-story');
  const photos = gsap.utils.toArray('.about-photo', story);
  let entrances;
  const render = () => {
    const visible = innerHeight - story.getBoundingClientRect().top;
    photos.forEach((photo, index) => {
      const { start, fade, travel } = entrances[index];
      const opacity = gsap.utils.clamp(0, 1, (visible - start) / fade);
      const p = gsap.utils.clamp(0, 1, (visible - start) / travel);
      const lift = 1 + 2.28 * (p - 1) ** 3 + 1.28 * (p - 1) ** 2;
      photo.style.opacity = opacity * opacity * (3 - 2 * opacity);
      photo.style.translate = `0 ${(1 - lift) * 190}px`;
      photo.style.scale = .88 + .12 * lift;
    });
  };
  const measure = () => {
    // Read the layout positions without the animated translations.
    const stacked = getComputedStyle(story).display === 'grid';
    entrances = photos.map((photo, index) => {
      const travel = Math.min(innerHeight * .4, stacked ? photo.offsetHeight * 1.45 : Infinity);
      // The smaller paired photos on phones should be in full color by their bottom edge.
      const fade = stacked ? Math.min(travel, photo.offsetHeight * .72) : travel;
      const delay = stacked ? index * 6 : innerHeight * .06 + index * 18;
      return { start: photo.offsetTop + delay, fade, travel };
    });
    render();
  };
  measure();
  ScrollTrigger.create({
    trigger: story,
    start: 'top bottom',
    end: 'bottom top',
    onRefresh: measure,
    onUpdate: render,
  });
  return () => photos.forEach(photo => {
    for (const key of ['opacity', 'translate', 'scale']) photo.style.removeProperty(key);
  });
});

document.fonts.ready.then(() => {
  ScrollTrigger.refresh();
  const navigation = performance.getEntriesByType('navigation')[0];
  if (location.hash && navigation?.type === 'navigate') {
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  }
});

