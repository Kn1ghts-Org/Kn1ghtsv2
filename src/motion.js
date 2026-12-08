import { mountContact } from './contact.js';
import { mountFieldPages } from './field-pages.js';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { mountNetwork } from './network.js';
import { mountWater } from './water.js';

function animateEmblem(root, gsap, reduceMotion, signal, splits, matchOpening) {
  const hero = root.querySelector('.hero');
  const rig = hero.querySelector('.emblem-rig');
  hero.classList.add('has-sculpture');
  if (reduceMotion) return;
  const title = SplitText.create(hero.querySelectorAll('.hero-title .hero-letters'), { type: 'chars', aria: 'none', charsClass: 'split-glyph' });
  const outline = SplitText.create(hero.querySelectorAll('.hero-front .hero-letters'), { type: 'chars', aria: 'none', charsClass: 'split-glyph' });
  splits.push(title, outline);
  const glyphs = title.chars.flatMap((glyph, index) => [glyph, outline.chars[index]]);
  const entrance = gsap.timeline({ defaults: { ease: 'power4.out' } })
    .from(glyphs, { yPercent: 116, rotateX: -37, duration: .84, stagger: index => Math.floor(index / 2) * .024, clearProps: 'transform' }, 0)
    .from('.hero-summary', { opacity: 0, y: 16, duration: .68 }, .22);
  if (!matchOpening) entrance.from(rig, { opacity: 0, scale: .96, x: 18, duration: .88 }, .03);

  gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: .55 } })
    .to('.hero-title, .hero-front', { xPercent: -3, yPercent: -11, ease: 'none' }, 0)
    .to('.hero-art', { yPercent: 14, ease: 'none' }, 0)
    .to('.hero-emblem', { rotate: -8, scale: .91, ease: 'none' }, 0)
    .to('.hero-bottom', { opacity: .3, y: -22, ease: 'none' }, 0);

  gsap.set(rig, { transformPerspective: 1000 });
  const tiltX = gsap.quickTo(rig, 'rotateX', { duration: .65, ease: 'power3.out' });
  const tiltY = gsap.quickTo(rig, 'rotateY', { duration: .75, ease: 'power3.out' });
  const shift = gsap.quickTo(rig, 'x', { duration: .67, ease: 'power3.out' });
  hero.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    const bounds = hero.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - .5;
    const y = (event.clientY - bounds.top) / bounds.height - .5;
    tiltX(y * -11);
    tiltY(x * 17);
    shift(x * 24);
  }, { passive: true, signal });
  hero.addEventListener('pointerleave', () => { tiltX(0); tiltY(0); shift(0); }, { signal });
}

function animateAtlas(root, gsap, reduceMotion, signal) {
  const stage = root.querySelector('[data-atlas-morph]');
  const network = stage.querySelector('[data-network]');
  const updateGraph = mountNetwork(network, { morph: !reduceMotion, signal });
  const animation = { progress: 0 };
  const visual = stage.querySelector('.method-visual');
  let helix;
  const clamp = gsap.utils.clamp(0, 1);
  const ease = gsap.parseEase('power2.inOut');
  function draw() {
    const p = animation.progress;
    const open = clamp((p - .27) / .56);
    updateGraph(ease(open));
    stage.style.setProperty('--atlas-open', open);
    visual.style.opacity = 1 - clamp((p - .51) / .25);
    if (helix) {
      helix.y = -.68 + p * 4.2;
      helix.scale = .92 + Math.sin(p * 2.9) * .42;
      helix.z = -.47 + p * .49;
      helix.offset = p * .35;
      helix.enabled = p < .76;
    }
  }

  if (!reduceMotion) {
    gsap.to(animation, {
      progress: 1, ease: 'none', onUpdate: draw,
      scrollTrigger: { trigger: stage.parentElement, start: 'top top', end: 'bottom bottom', scrub: .42 },
    });
    gsap.from('.method-line', {
      xPercent: -12, opacity: .3, ease: 'power2.out',
      scrollTrigger: { trigger: stage, start: 'top 85%', end: 'top 20%', scrub: .42 },
    });
    draw();
  } else {
    stage.style.removeProperty('--atlas-open');
    visual.style.removeProperty('opacity');
  }
  import('./sculpture.js').then(({ mountSculpture }) => {
    if (signal.aborted) return;
    helix = mountSculpture(visual.querySelector('canvas'), gsap, reduceMotion, signal);
    if (!reduceMotion) draw();
  }).catch(error => console.warn('The helix could not be rendered.', error.message));
}

function animateSections(root, gsap, signal, splits) {
  const elements = root.querySelectorAll('.reveal');
  for (const element of elements) {
    const split = SplitText.create(element, {
      type: 'lines', mask: 'lines', autoSplit: true,
      onSplit(instance) {
        for (const mask of instance.masks) {
          mask.style.removeProperty('overflow');
          mask.classList.add('reveal-mask');
        }
        return gsap.from(instance.lines, {
          yPercent: 147, duration: .77, stagger: .06, ease: 'power4.out',
          scrollTrigger: { trigger: element, start: 'top 96%', once: true },
        });
      },
    });
    splits.push(split);
  }
  for (const element of root.querySelectorAll('.work-grid, .result-table tbody, [data-stagger]')) {
    gsap.from(element.children, {
      opacity: 0, y: 24, duration: .65, ease: 'power3.out', stagger: .05, clearProps: 'opacity,transform',
      scrollTrigger: { trigger: element, start: 'top 96%', once: true },
    });
  }
  const seasonStats = root.querySelector('.season-stats');
  if (seasonStats) {
    gsap.from(seasonStats.querySelectorAll('dd span'), {
      yPercent: 110, duration: .76, stagger: .11, ease: 'power4.out', clearProps: 'transform',
      scrollTrigger: { trigger: seasonStats, start: 'top 88%', once: true },
    });
  }
  for (const member of root.querySelectorAll('.member')) {
    member.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      const bounds = member.getBoundingClientRect();
      member.style.setProperty('--highlight-x', `${(event.clientX - bounds.left) / bounds.width * 100}%`);
      member.style.setProperty('--highlight-y', `${(event.clientY - bounds.top) / bounds.height * 100}%`);
    }, { passive: true, signal });
  }
}

export function mountPage(root, gsap, reduceMotion, { matchOpening = false, settled = false, openingFinished } = {}) {
  const controller = new AbortController();
  const { signal } = controller;
  const splits = [];
  const home = root.dataset.barbaNamespace === 'home';
  if (!home) {
    mountFieldPages(root, signal);
    mountContact(root, gsap, signal, reduceMotion);
  }
  const context = gsap.context(() => {
    if (home) animateEmblem(root, gsap, reduceMotion, signal, splits, matchOpening);
  }, root);

  function mountSections() {
    if (signal.aborted) return;
    context.add(() => {
      for (const section of root.querySelectorAll('.water-section')) mountWater(section, gsap, reduceMotion, signal);
      if (home) animateAtlas(root, gsap, reduceMotion, signal);
      if (!reduceMotion) {
        if (!settled) animateSections(root, gsap, signal, splits);
        const footer = document.querySelector('.footer-wordmark');
        gsap.from(footer.children, {
          yPercent: 42, opacity: .28, duration: .68, stagger: .034, ease: 'power3.out', clearProps: 'transform,opacity',
          scrollTrigger: { trigger: footer, start: 'top 98%', once: true },
        });
      }
    });
    ScrollTrigger.refresh();
  }

  if (openingFinished && home) {
    // Let the revealed hero paint before preparing the lower-page canvases.
    openingFinished.then(() => requestAnimationFrame(() => requestAnimationFrame(mountSections)));
  } else {
    mountSections();
  }
  return () => {
    controller.abort();
    for (const split of splits) split.revert();
    context.revert();
  };
}
