const storageKey = 'kn1ghts-opening-seen';
const openingLength = 2.9;
const latestExit = 4200;

function hasSeenOpening() {
  try {
    return Boolean(sessionStorage.getItem(storageKey));
  } catch {
    return false;
  }
}

function markAsSeen() {
  try {
    sessionStorage.setItem(storageKey, '1');
  } catch {
    // The opening still works in browsers that block session storage.
  }
}

// Match the artwork inside its object-fit box, including any letterboxing.
function fittedArtwork(image) {
  const box = image.getBoundingClientRect();
  const scale = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  const alignment = getComputedStyle(image).objectPosition.split(' ').map(value =>
    value.endsWith('%') ? parseFloat(value) / 100 : .5);
  return {
    box, width, height,
    left: box.left + (box.width - width) * (alignment[0] ?? .5),
    top: box.top + (box.height - height) * (alignment[1] ?? .5),
  };
}

function matchEmblem(opening, hero) {
  const origin = fittedArtwork(opening);
  const target = fittedArtwork(hero);
  const scaleX = target.width / origin.width;
  const scaleY = target.height / origin.height;
  return {
    scaleX, scaleY,
    x: target.left - origin.box.left - (origin.left - origin.box.left) * scaleX,
    y: target.top - origin.box.top - (origin.top - origin.box.top) * scaleY,
  };
}

export function playOpening(gsap, destination, onEnter, motionPreference) {
  const clearFirstPaint = () => document.documentElement.classList.remove('opening-pending');
  if (motionPreference.matches || hasSeenOpening()) {
    clearFirstPaint();
    return false;
  }

  const screen = document.createElement('dialog');
  if (typeof screen.showModal !== 'function') {
    clearFirstPaint();
    return false;
  }

  screen.className = 'opening';
  screen.setAttribute('aria-label', 'KN1GHTS opening titles');
  screen.innerHTML = `
    <div class="opening-frame">
      <div class="opening-world" aria-hidden="true">
        <div class="opening-city-panel"><img class="opening-city" src="/assets/opening-coast.webp" alt="" fetchpriority="high"></div>
        <div class="opening-ink-panel"></div>
        <div class="opening-grain"></div>
        <div class="opening-sun"></div>
      </div>
      <div class="opening-border" aria-hidden="true"></div>
      <img class="opening-emblem" src="/assets/kn1ghts-emblem.webp" alt="" fetchpriority="high">
      <div class="opening-top"><span class="opening-place kicker">CHENNAI, INDIA</span><button class="opening-skip kicker" type="button" autofocus>Skip intro <span aria-hidden="true">↗</span></button></div>
      <div class="opening-copy">
        <span class="opening-line kicker">CAPTURE THE FLAG</span>
        <div class="opening-title" aria-label="KN1GHTS"><span>KN</span><span class="opening-digit">1</span><span>GHTS</span></div>
        <span class="opening-tagline">Break the pattern.</span>
      </div>
      <div class="opening-bottom">
        <span class="opening-status kicker" aria-hidden="true">Opening titles</span>
        <div class="opening-track" aria-hidden="true"><span class="opening-fill"></span></div>
      </div>
    </div>`;

  document.body.append(screen);
  screen.showModal();
  clearFirstPaint();

  const find = selector => screen.querySelector(selector);
  const control = find('.opening-skip');
  const fill = find('.opening-fill');
  const openingEmblem = find('.opening-emblem');
  const heroEmblem = destination.querySelector('.hero-emblem');
  const motion = gsap.timeline();
  let finished = false;
  let minimumElapsed = false;
  let assetsReady = false;
  let maximumTimer;
  let settled = false;
  let handoff;
  let handoffTimer;
  let matched = false;

  function recoverFocus(shouldFocus) {
    if (settled) return;
    settled = true;
    clearTimeout(handoffTimer);
    handoff?.kill();
    if (matched) gsap.set(heroEmblem, { clearProps: 'opacity' });
    motionPreference.removeEventListener('change', preferenceChanged);
    screen.close();
    screen.remove();
    if (shouldFocus && destination.isConnected) destination.focus({ preventScroll: true });
  }

  function leave(skipped = false) {
    if (finished) {
      if (skipped) recoverFocus(true);
      return;
    }
    finished = true;
    clearTimeout(maximumTimer);
    motion.kill();
    markAsSeen();

    if (skipped || motionPreference.matches) {
      recoverFocus(skipped);
      onEnter();
      return;
    }

    gsap.set(openingEmblem, { clearProps: 'transform,opacity' });
    const world = find('.opening-world');
    const heroBounds = heroEmblem?.getBoundingClientRect();
    matched = Boolean(heroEmblem?.naturalWidth && openingEmblem.naturalWidth &&
      window.scrollY < 8 && heroBounds?.width && heroBounds?.height);
    const landing = matched ? matchEmblem(openingEmblem, heroEmblem) : null;
    if (landing) gsap.set(heroEmblem, { opacity: 0 });
    onEnter({ matchOpening: matched });

    if (heroBounds && landing) {
      const originX = heroBounds.left + heroBounds.width * .53;
      const originY = heroBounds.top + heroBounds.height * .42;
      gsap.set(world, { transformOrigin: `${originX}px ${originY}px` });
    }
    find('.opening-status').textContent = 'Entering KN1GHTS';
    handoff = gsap.timeline({ onComplete: () => recoverFocus(false) })
      .to(fill, { scaleX: 1, duration: .16, ease: 'power2.out' }, 0)
      .to(find('.opening-copy'), { x: -28, scale: 1.07, opacity: 0, duration: .43, ease: 'power2.in' }, 0)
      .to([find('.opening-top'), find('.opening-bottom'), find('.opening-border')], { opacity: 0, duration: .34, ease: 'power1.inOut' }, .12)
      .to(world, { scale: 1.28, duration: .94, ease: 'power2.inOut' }, 0)
      .to(world, { opacity: 0, duration: .72, ease: 'power2.inOut' }, .16);

    if (landing) {
      gsap.set(openingEmblem, { transformOrigin: '0 0' });
      // Keep the same emblem fully opaque through the move. Swap layers only
      // after the artwork is aligned and the background dissolve has finished.
      handoff.to(openingEmblem, { ...landing, duration: .88, ease: 'power3.inOut' }, 0);
    } else {
      handoff.to(openingEmblem, { scale: 1.12, opacity: 0, duration: .64, ease: 'power2.inOut' }, .16);
    }
    // Release the dialog even if the browser throttles animation frames.
    handoffTimer = setTimeout(() => recoverFocus(false), 1500);
  }

  function ready() {
    if (minimumElapsed && assetsReady) leave();
  }

  function preferenceChanged(event) {
    if (event.matches) leave(true);
  }

  control.addEventListener('click', () => leave(true));
  screen.addEventListener('cancel', event => {
    event.preventDefault();
    leave(true);
  });
  motionPreference.addEventListener('change', preferenceChanged);

  motion.set(fill, { scaleX: .025 }, 0)
    .fromTo(find('.opening-city'), { scale: 1.12, xPercent: 2 }, { scale: 1.035, xPercent: -.6, duration: openingLength, ease: 'power1.out' }, 0)
    .from(find('.opening-ink-panel'), { xPercent: -101, duration: .59, ease: 'power3.out' }, .08)
    .from(find('.opening-sun'), { scale: .72, opacity: 0, duration: 1.05, ease: 'power2.out' }, .09)
    .from(find('.opening-emblem'), { xPercent: 34, yPercent: 8, rotate: 5, scale: 1.11, opacity: 0, duration: 1.22, ease: 'power4.out' }, .25)
    .from(screen.querySelectorAll('.opening-title span'), { yPercent: 109, rotate: 3, duration: .7, stagger: .068, ease: 'power4.out' }, .64)
    .from([find('.opening-line'), find('.opening-tagline')], { y: 12, opacity: 0, duration: .5, stagger: .27, ease: 'power2.out' }, .53)
    .to(fill, { scaleX: .92, duration: openingLength, ease: 'power2.inOut' }, 0)
    .call(() => {
      minimumElapsed = true;
      ready();
    }, [], openingLength);

  const artwork = [...screen.querySelectorAll('img')];
  if (heroEmblem && !location.hash) artwork.push(heroEmblem);
  Promise.allSettled([document.fonts.ready, ...artwork.map(image => image.decode())])
    .then(() => { assetsReady = true; ready(); });
  maximumTimer = setTimeout(leave, latestExit);
  return true;
}
