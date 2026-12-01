const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

export function mountWater(section, gsap, reduceMotion, signal) {
  const canvas = section.querySelector('.water-canvas');
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) return;
  const button = section.querySelector('.ripple-button');
  const resources = [];
  let width = 260;
  let height = 135;
  let current, previous, image, texture;
  let visible = false;
  let elapsed = 0;
  let lastSplash = 0;
  let lastFrame = 0;
  let lastPointer = null;

  function splash(u, v, force, radius = .05) {
    const centerX = Math.round(u * width);
    const centerY = Math.round(v * height);
    const spread = Math.max(3, Math.ceil(radius * Math.min(width, height)));
    for (let y = Math.max(2, centerY - spread); y < Math.min(height - 2, centerY + spread); y++) {
      for (let x = Math.max(2, centerX - spread); x < Math.min(width - 2, centerX + spread); x++) {
        const distance = Math.hypot(x - centerX, y - centerY) / spread;
        if (distance < 1) current[y * width + x] += force * (1 + Math.cos(distance * Math.PI)) * .5;
      }
    }
  }

  function reset() {
    const { clientWidth, clientHeight } = section;
    if (!(clientWidth && clientHeight)) return;
    width = clientWidth < 620 ? 182 : 338;
    height = clamp(Math.round(width * clientHeight / clientWidth), 105, 215);
    canvas.width = width;
    canvas.height = height;
    current = new Float32Array(width * height);
    previous = new Float32Array(width * height);
    texture = new Float32Array(width * height);
    image = context.createImageData(width, height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const u = x / width;
        const v = y / height;
        const bands = Math.sin(u * 22 + v * 18 + 1.7 * Math.sin(v * 13 - u * 7));
        const reflections = Math.sin(u * 34 - v * 15 + 1.1 * Math.cos(u * 16 + v * 19));
        const focus = Math.abs(bands + reflections * .32);
        texture[y * width + x] = Math.pow(1 - Math.min(focus, 1), 6);
      }
    }
    splash(.71, .43, 4.8, .105);
    splash(.93, .63, -4.4, .09);
    for (let i = 0; i < 22; i++) step();
    draw(0);
  }

  function step() {
    // Verlet integration of a damped height field with a fixed boundary.
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const i = y * width + x;
        const laplacian = current[i - 1] + current[i + 1] + current[i - width] + current[i + width] - 4 * current[i];
        previous[i] = (2 * current[i] - previous[i] + laplacian * .39) * .986;
      }
    }
    [current, previous] = [previous, current];
  }

  function draw(time) {
    const { data } = image;
    for (let y = 1; y < height - 1; y++) {
      const v = y / height;
      const moves = Math.sin(v * 15 + time * .6);
      for (let x = 1; x < width - 1; x++) {
        const i = y * width + x;
        const u = x / width;
        const slopeX = current[i + 1] - current[i - 1];
        const slopeY = current[i + width] - current[i - width];
        const light = clamp(slopeX * 23 - slopeY * 17,-65,72);
        const refractionX = clamp(Math.round(x + slopeX * 5 + moves * 3), 0, width - 1);
        const refractionY = clamp(Math.round(y + slopeY * 3), 0, height - 1);
        const glow = texture[refractionY * width + refractionX] * (7 + 26 * u);
        const broadWave = Math.sin(u * 15 + v * 10 + Math.sin(u * 6 - v * 8) * 1.7 + time * .74);
        const topLight = (1 - v) * 18 + (1 - u) * 24;
        const shimmer = light + glow + broadWave * (5 + u * 13) + topLight;
        const color = i * 4;
        data[color] = 158 - u * 75 + shimmer;
        data[color + 1] = 210 - u * 51 + shimmer * .83;
        data[color + 2] = 244 - u * 10 + shimmer * .48;
        data[color + 3] = 255;
      }
    }
    for (let x = 1; x < width - 1; x++) {
      data.copyWithin(x * 4, (width + x) * 4, (width + x + 1) * 4);
      const bottom = (height - 1) * width + x;
      data.copyWithin(bottom * 4, (bottom - width) * 4, (bottom - width + 1) * 4);
    }
    for (let y = 0; y < height; y++) {
      const left = y * width;
      const right = left + width - 1;
      data.copyWithin(left * 4, (left + 1) * 4, (left + 2) * 4);
      data.copyWithin(right * 4, (right - 1) * 4, right * 4);
    }
    context.putImageData(image, 0, 0);
  }

  function addUserRipple(u, v, force) {
    if (!image) return;
    splash(u, v, force);
    if (reduceMotion) {
      for (let i = 0; i < 11; i++) step();
      draw(0);
    }
  }

  function point(event) {
    const bounds = section.getBoundingClientRect();
    return [(event.clientX - bounds.left) / bounds.width, (event.clientY - bounds.top) / bounds.height];
  }

  section.addEventListener('pointerdown', event => {
    if (event.target.closest('a,button')) return;
    lastPointer = point(event);
    addUserRipple(...lastPointer, 5.4);
  }, { passive: true, signal });
  if (!reduceMotion) {
    section.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch' && !event.isPrimary) return;
      const coordinates = point(event);
      if (lastPointer && Math.hypot(coordinates[0] - lastPointer[0], coordinates[1] - lastPointer[1]) < .023) return;
      lastPointer = coordinates;
      addUserRipple(...coordinates, event.pointerType === 'touch' ? 2.6 : 1.45);
    }, { passive: true, signal });
    section.addEventListener('pointerleave', () => { lastPointer = null; }, { signal });
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    observer.observe(section);
    const animate = (time, delta) => {
      if (!visible || document.hidden || !image || time - lastFrame < .032) return;
      lastFrame = time;
      elapsed += Math.min(delta / 1000, .04);
      if (elapsed - lastSplash > 2.45) {
        lastSplash = elapsed;
        splash(.68 + Math.sin(elapsed * 1.5) * .21, .46 + Math.cos(elapsed * .9) * .27, 3.5, .07);
      }
      step();
      step();
      draw(elapsed);
    };
    gsap.ticker.add(animate);
    resources.push(() => observer.disconnect(), () => gsap.ticker.remove(animate));
  }
  button.addEventListener('click', () => {
    const phase = performance.now() * .001;
    addUserRipple(.72 + Math.sin(phase) * .12, .46 + Math.cos(phase) * .09, 7.5);
    if (!reduceMotion) gsap.fromTo(button, { scale: .92 }, { scale: 1, duration: .44, ease: 'elastic.out(1,.55)', overwrite: true });
  }, { signal });
  const observer = new ResizeObserver(reset);
  observer.observe(section);
  signal.addEventListener('abort', () => {
    observer.disconnect();
    gsap.killTweensOf(button);
    for (const release of resources) release();
  }, { once: true });
  reset();
}
