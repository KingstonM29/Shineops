// index.html: the glass hero, the before/after slider and the three steps.
import { reducedMotion, gsap, hasGsap } from './site.js';
import { initHero } from './hero.js';
import { initCompare } from './compare.js';

const hero = document.querySelector('[data-hero]');
if (hero) {
  initHero(hero);
  // Hand the intro from the CSS holding state to GSAP in one task, so nothing paints in between.
  hero.classList.add('is-in');
  if (hasGsap && !reducedMotion) {
    gsap.fromTo(hero.querySelectorAll('.ln-in'), { yPercent: 110, y: 0 }, { yPercent: 0, y: 0, duration: 1.3, ease: 'expo.out', stagger: 0.12, delay: 0.1 });
    gsap.fromTo(hero.querySelectorAll('[data-hero-in]'), { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 1, ease: 'expo.out', stagger: 0.08, delay: 0.45 });
  }
}

document.querySelectorAll('[data-compare]').forEach(initCompare);

// How it works: a line fills across the three steps as the section scrolls past.
const steps = document.querySelector('[data-steps]');
if (steps && hasGsap) {
  const items = [...steps.querySelectorAll('[data-step]')];
  const light = (progress) => {
    steps.style.setProperty('--progress', progress.toFixed(3));
    items.forEach((item, i) => item.classList.toggle('is-lit', progress >= i / items.length + 0.02));
  };
  if (reducedMotion) {
    light(1);
  } else {
    gsap.timeline({
      scrollTrigger: {
        trigger: steps,
        start: 'top 75%',
        end: 'bottom 55%',
        scrub: 0.6,
        onUpdate: (self) => light(self.progress),
      },
    });
  }
} else if (steps) {
  steps.style.setProperty('--progress', '1');
  steps.querySelectorAll('[data-step]').forEach((item) => item.classList.add('is-lit'));
}
