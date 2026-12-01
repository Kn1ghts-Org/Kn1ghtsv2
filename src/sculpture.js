import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const tau = Math.PI * 2;
const yAxis = new THREE.Vector3(0, 1, 0);

function ribbon(path, settings) {
  const rings = settings.software ? (settings.rings ? 5 : 57) : (settings.rings ?? 160);
  const sides = settings.software ? (settings.rings ? 9 : 24) : 48;
  const positions = [];
  const colors = [];
  const indices = [];
  const center = new THREE.Vector3();
  const along = new THREE.Vector3();
  const across = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const point = new THREE.Vector3();
  const face = new THREE.Color(settings.face);
  const reverse = new THREE.Color(settings.reverse);
  const edge = new THREE.Color(settings.edge);
  const color = new THREE.Color();

  for (let ring = 0; ring <= rings; ring++) {
    const u = ring / rings;
    path.getPoint(u, center);
    path.getTangent(u, along).normalize();
    across.crossVectors(along, yAxis);
    if (across.lengthSq() < .002) across.set(1, 0, 0);
    across.normalize().applyAxisAngle(along, settings.twist(u));
    normal.crossVectors(along, across).normalize();
    const width = settings.width(u);
    const bevel = settings.thickness ?? .055;

    for (let side = 0; side <= sides; side++) {
      const phi = tau * side / sides;
      const cos = Math.cos(phi);
      const sin = Math.sin(phi);
      const x = Math.sign(cos) * Math.pow(Math.abs(cos), .53);
      const y = Math.sign(sin) * Math.pow(Math.abs(sin), .39);
      const grooves = settings.grooves ? .011 * Math.cos(x * 50) * Math.abs(sin) : 0;
      point.copy(center).addScaledVector(across, x * width)
        .addScaledVector(normal, y * (bevel + grooves + .07 * (1 - x * x)));
      positions.push(point.x, point.y, point.z);

      color.copy(sin >= 0 ? face : reverse);
      color.lerp(edge, Math.pow(Math.abs(x), 9) * .64);
      color.multiplyScalar(1 + .13 * Math.sin(u * 7 - .5) + .075 * Math.cos(x * 47));
      colors.push(color.r, color.g, color.b);
      if (ring < rings && side < sides) {
        const index = ring * (sides + 1) + side;
        indices.push(index, index + sides + 1, index + 1, index + 1, index + sides + 1, index + sides + 2);
      }
    }
  }

  for (const [ring, invert] of [[0, true], [rings, false]]) {
    path.getPoint(ring / rings, center);
    const middle = positions.length / 3;
    positions.push(center.x, center.y, center.z);
    colors.push(edge.r, edge.g, edge.b);
    const start = ring * (sides + 1);
    for (let side = 0; side < sides; side++) {
      indices.push(middle, start + side + Number(invert), start + side + Number(!invert));
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial({
    vertexColors: true, side: THREE.DoubleSide, metalness: .34,
    roughness: settings.roughness ?? .3, clearcoat: .72, clearcoatRoughness: .24,
  }));
}

function spline(points) {
  return new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
}

function helix(software) {
  const group = new THREE.Group();
  function position(u, offset = 0) {
    const angle = u * tau * 1.51 + offset;
    const radius = .66 + .23 * Math.sin(Math.PI * u);
    return [Math.cos(angle) * radius, 4.8 * (u - .5), Math.sin(angle) * radius];
  }

  for (const phase of [0, Math.PI]) {
    const path = spline(Array.from({ length: 52 }, (_, index) => position(index / 51, phase)));
    group.add(ribbon(path, {
      software, face: phase ? '#1f4aef' : '#ffe47a',
      reverse: phase ? '#618cfc' : '#f35519',
      edge: phase ? '#91bfff' : '#ffe58f',
      thickness: .041, grooves: true,
      width: u => .038 + .21 * Math.pow(Math.sin(Math.PI * u), .6),
      twist: u => .42 + .82 * Math.sin(u * tau * 1.51 + phase),
    }));
  }

  for (let index = 0; index < 20; index++) {
    const u = .063 + index * .046;
    const start = new THREE.Vector3(...position(u));
    const end = new THREE.Vector3(...position(u, Math.PI));
    const offset = start.clone().lerp(end, .48);
    offset.y += .015 + .08 * Math.sin(index * .61);
    group.add(ribbon(new THREE.CatmullRomCurve3([start, offset, end]), {
      software, face: index % 3 === 0 ? '#fff1ad' : '#ffc76e', reverse: '#df5a18', edge: '#fff0bb',
      width: t => .025 + .016 * Math.sin(Math.PI * t), twist: t => t * .45, thickness: .02, rings: 12,
    }));
  }
  return group;
}

function createFallback(canvas, model, state, pointer, gsap, reduceMotion, signal) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const projected = [];
  const faces = [];
  const matrices = { rotation: new THREE.Matrix4(), euler: new THREE.Euler() };
  const light = new THREE.Vector3(-.4, .53, .81).normalize();
  const mirror = new THREE.Vector3(-.25, .32, .91).normalize();
  const color = new THREE.Color();
  let visible = true;
  let lastFrame = 0;
  let width = 0;
  let height = 0;
  let mobile = false;

  for (const { geometry } of model.children) {
    const { position, color: colors, normal } = geometry.attributes;
    const index = geometry.index.array;
    const offset = projected.length;
    for (let vertex = 0; vertex < position.count; vertex++) {
      projected.push({ source: new THREE.Vector3().fromBufferAttribute(position, vertex), point: new THREE.Vector3() });
    }
    for (let start = 0; start < index.length; start += 3) {
      const a = index[start];
      const b = index[start + 1];
      const c = index[start + 2];
      const normalVector = new THREE.Vector3(
        normal.getX(a) + normal.getX(b) + normal.getX(c),
        normal.getY(a) + normal.getY(b) + normal.getY(c),
        normal.getZ(a) + normal.getZ(b) + normal.getZ(c),
      ).normalize();
      const rgb = new THREE.Color(
        (colors.getX(a) + colors.getX(b) + colors.getX(c)) / 3,
        (colors.getY(a) + colors.getY(b) + colors.getY(c)) / 3,
        (colors.getZ(a) + colors.getZ(b) + colors.getZ(c)) / 3,
      );
      faces.push({ a: offset + a, b: offset + b, c: offset + c, depth: 0, normal: normalVector, rgb });
    }
  }

  const surface = new THREE.Vector3();
  function draw(time = 0) {
    if (!width || !height) return;
    const scale = Math.min(width * (mobile ? .20 : .199), height * .193) * state.scale;
    const centerX = width * (mobile ? .54 : .57) + state.offset * scale;
    const centerY = height * (mobile ? .55 : .475);
    const idle = reduceMotion ? 0 : Math.sin(time * .8) * .05;
    const { euler, rotation } = matrices;
    euler.set(state.x + pointer.y * .15 + idle, state.y + pointer.x * .23, state.z);
    rotation.makeRotationFromEuler(euler);
    for (const vertex of projected) {
      const { point, source } = vertex;
      point.copy(source).applyMatrix4(rotation);
      const perspective = 7.7 / (7.7 - point.z);
      point.x = centerX + point.x * scale * perspective;
      point.y = centerY - point.y * scale * perspective;
    }
    for (const face of faces) {
      face.depth = (projected[face.a].point.z + projected[face.b].point.z + projected[face.c].point.z) / 3;
    }
    faces.sort((a, b) => a.depth - b.depth);
    context.clearRect(0, 0, width, height);
    context.lineWidth = .72;
    context.lineJoin = 'round';

    for (const face of faces) {
      const a = projected[face.a].point;
      const b = projected[face.b].point;
      const c = projected[face.c].point;
      if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0) continue;
      surface.copy(face.normal).transformDirection(rotation);
      if (surface.z < 0) surface.negate();
      const diffuse = .43 + .64 * Math.max(0, surface.dot(light));
      const specular = .28 * Math.pow(Math.max(0, surface.dot(mirror)), 13);
      color.copy(face.rgb).multiplyScalar(diffuse).addScalar(specular);
      context.fillStyle = color.getStyle();
      context.strokeStyle = context.fillStyle;
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
      context.lineTo(c.x, c.y);
      context.closePath();
      context.fill();
      context.stroke();
    }
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    mobile = window.innerWidth < 621;
    draw();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  if (!reduceMotion) {
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    observer.observe(canvas);
    const tick = time => {
      if (!visible || !state.enabled || document.hidden || time - lastFrame < .048) return;
      lastFrame = time;
      draw(time);
    };
    gsap.ticker.add(tick);
    signal.addEventListener('abort', () => {
      observer.disconnect();
      gsap.ticker.remove(tick);
    }, { once: true });
  }
  signal.addEventListener('abort', () => resizeObserver.disconnect(), { once: true });
  resize();
}

export function mountSculpture(canvas, gsap, reduceMotion, signal) {
  const section = canvas.closest('section');
  const state = { y: -.68, x: .11, z: -.47, scale: .92, offset: 0, enabled: true };
  const pointer = { x: 0, y: 0 };

  if (!reduceMotion) {
    const moveX = gsap.quickTo(pointer, 'x', { duration: .58, ease: 'power3.out' });
    const moveY = gsap.quickTo(pointer, 'y', { duration: .61, ease: 'power3.out' });
    section.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      const bounds = section.getBoundingClientRect();
      moveX((event.clientX - bounds.left) / bounds.width * 2 - 1);
      moveY((event.clientY - bounds.top) / bounds.height * 2 - 1);
    }, { passive: true, signal });
    section.addEventListener('pointerleave', () => { moveX(0); moveY(0); }, { signal });
    signal.addEventListener('abort', () => gsap.killTweensOf(pointer), { once: true });
  }

  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  const model = helix(!gl);
  if (!gl) {
    createFallback(canvas, model, state, pointer, gsap, reduceMotion, signal);
    return state;
  }
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.19;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(37, 1, .1, 35);
  camera.position.set(0, 0, 8);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const studio = new RoomEnvironment();
  const environment = pmrem.fromScene(studio, .04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 1.15;
  studio.dispose();
  pmrem.dispose();

  const key = new THREE.DirectionalLight(0xffeed1, 2.65);
  key.position.set(-3, 5, 6);
  const fill = new THREE.DirectionalLight(0xb1ccff, 1.3);
  fill.position.set(5, -2, 1);
  const rim = new THREE.DirectionalLight(0xffbb70, 1.9);
  rim.position.set(1, 5, -5);
  scene.add(model, key, fill, rim, new THREE.AmbientLight(0xfff4da, .9));

  let visible = true;
  let mobile = false;
  let fit = 1;
  let sceneTime = 0;

  function render(time = sceneTime) {
    const idle = reduceMotion ? 0 : Math.sin(time * .8);
    model.rotation.set(state.x + pointer.y * .16 + idle * .055, state.y + pointer.x * .23, state.z);
    model.scale.setScalar(state.scale * fit);
    model.position.set((mobile ? .27 : .70) + state.offset, mobile ? -.14 : 0, 0);
    renderer.render(scene, camera);
  }

  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width < 1 || height < 1) return;
    mobile = window.innerWidth <= 620;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.z = mobile ? 9.6 : 9.3;
    camera.updateProjectionMatrix();
    fit = Math.min(1, camera.aspect * 1.35);
    render();
  }

  if (!reduceMotion) {
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { rootMargin: '80px' });
    observer.observe(canvas);
    const tick = time => {
      sceneTime = time;
      if (visible && state.enabled && !document.hidden) render(time);
    };
    gsap.ticker.add(tick);
    signal.addEventListener('abort', () => {
      observer.disconnect();
      gsap.ticker.remove(tick);
    }, { once: true });
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  signal.addEventListener('abort', () => {
    resizeObserver.disconnect();
    model.traverse(child => {
      child.geometry?.dispose();
      child.material?.dispose();
    });
    environment.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }, { once: true });
  resize();
  return state;
}
