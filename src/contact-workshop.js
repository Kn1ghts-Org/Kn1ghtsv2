import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const paper = '#fff2cf';
const outline = '#172249';
const accents = ['#284cdb', '#e65a2e', '#f3ae38'];

function rounded(parent, color, dimensions, position, radius = .1) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(...dimensions, 2, radius), new THREE.MeshStandardMaterial({ color, roughness: .74 }));
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function makeKnight(group, color) {
  const figure = new THREE.Group();
  group.add(figure);
  const upper = new THREE.Group();
  const head = new THREE.Group();
  figure.add(upper);
  upper.add(head);
  head.position.y = 1.08;
  rounded(upper, color, [.46,.49,.34], [0,.59,0]);
  rounded(upper, paper, [.26,.15,.05], [0,.64,.19], .05);
  rounded(head, color, [.7,.65,.58], [0,0,0], .2);
  rounded(head, outline, [.55,.29,.06], [0,-.015,.298], .09);
  for (const x of [-.125,.125]) rounded(head, paper, [.085,.105,.026], [x,.02,.337], .04);
  rounded(head, '#fff5dc', [.22,.28,.15], [0,.38,-.08], .07).rotation.x = -.35;
  rounded(head, color, [.086,.15,.12], [0,-.23,.29], .02);
  const feet = [-.157,.157].map(x => rounded(figure, outline, [.24,.22,.38], [x,.15,.035], .08));
  const arms = [-.285,.285].map(x => rounded(upper, color, [.18,.285,.17], [x,.61,.09], .06));
  const slip = rounded(upper, '#fff3d4', [.47,.23,.06], [0,.64,.32], .045);
  return { figure, upper, head, feet, arms, slip };
}

function shadowTexture() {
  const art = document.createElement('canvas');
  art.width = art.height = 48;
  const ctx = art.getContext('2d');
  const shades = ctx.createRadialGradient(24,24,3,24,24,24);
  shades.addColorStop(0,'#39284050'); shades.addColorStop(1,'#39284000');
  ctx.fillStyle = shades; ctx.fillRect(0,0,48,48);
  const texture = new THREE.CanvasTexture(art);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function startWorkshop(host, gsap, signal, reduced) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl) {
    if (!reduced) host.classList.add('workshop-animated');
    host.addEventListener('contact-received', () => host.classList.add('workshop-received'), { signal });
    return;
  }
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(29, 1, .1, 50);
  camera.position.set(4.25,4.7,11.9);
  camera.lookAt(0, .9, 0);
  const key = new THREE.DirectionalLight('#fff2df', 2.65);
  key.position.set(-3,7,4);
  scene.add(key, new THREE.HemisphereLight('#fff5df','#92a7ed',2.25));

  const stage = new THREE.Group();
  scene.add(stage);
  rounded(stage, '#eecba6', [6.45,.18,2.65], [0,-.08,0], .18);
  rounded(stage, '#ffebc9', [6.5,.085,2.68], [0,.03,0], .12);
  const texture = shadowTexture();
  function shadow(width, depth, x, z) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(width,depth), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(x,.084,z);
    stage.add(plane);
    return plane;
  }
  shadow(3.2,1.55,.15,-.43);
  const board = new THREE.Group();
  board.position.set(.12,.94,-.52);
  board.rotation.x = -.10;
  stage.add(board);
  rounded(board, '#263b81', [2.22,1.77,.15], [0,0,0], .14);
  rounded(board, '#fff8e2', [2.10,1.67,.07], [0,0,.08], .11);
  rounded(board, '#d34d2d', [1.49,.12,.034], [-.19,.55,.124], .045);
  const fields = [.26,-.02,-.34].map((y,index) => rounded(board, accents[index], [1.66,.16,.034], [0,y,.128], .045));
  const figures = accents.map((color,index) => {
    const knight = makeKnight(stage, color);
    knight.figure.scale.setScalar(index === 2 ? .75 : .91);
    return { ...knight, shade: shadow(.85,.69,0,0) };
  });

  const from = [-2.7, 2.75, -2.35];
  const arrive = [-.86, 1.07, .54];
  const rest = [-2.07, 2.09, .13];
  const lanes = [.57,.35,.84];
  let elapsed = 0, wave = -10, visible = true;
  const smooth = t => t * t * (3 - 2 * t);
  const limit = (t,min = 0,max = 1) => Math.max(min, Math.min(max, t));

  function draw() {
    for (const [index, knight] of figures.entries()) {
      const t = elapsed - index * .67;
      const approach = smooth(limit((t + .85) / 2.1));
      const retreat = smooth(limit((t - 1.7) / 1.75));
      const running = (approach > 0 && approach < 1) || (retreat > 0 && retreat < 1);
      const x = THREE.MathUtils.lerp(THREE.MathUtils.lerp(from[index], arrive[index], approach), rest[index], retreat);
      const cheer = elapsed - wave;
      const hop = cheer >= 0 && cheer < .85 ? Math.sin(cheer / .85 * Math.PI) * .31 : 0;
      const step = running ? Math.sin(elapsed * 15 + index * 3) : 0;
      knight.figure.position.set(x,.08 + Math.abs(step) * .13 + hop,lanes[index]);
      knight.shade.position.x = x;
      knight.shade.position.z = lanes[index];
      const toward = Math.sign(arrive[index] - from[index]) * .66;
      knight.figure.rotation.y = toward * (1 - 1.6 * retreat);
      knight.upper.rotation.z = running ? step * .095 : .06 * Math.sin(elapsed * 2 + index);
      knight.head.rotation.x = retreat > .96 ? .22 + Math.sin(elapsed * 2.6 + index) * .11 : -.08;
      knight.feet[0].rotation.x = step * .7;
      knight.feet[1].rotation.x = -step * .7;
      knight.arms[0].rotation.x = hop > 0 ? -hop * 5 : -step * .48;
      knight.arms[1].rotation.x = hop > 0 ? -hop * 5 : step * .48;
      knight.slip.visible = t < 1.36;
      fields[index].scale.x = Math.max(.001, smooth(limit((t - 1.36) / .35)));
    }
    renderer.render(scene,camera);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.fov = camera.aspect < 1.65 ? 38 : 29;
    camera.updateProjectionMatrix();
    renderer.setSize(width,height);
    draw();
  }
  host.append(canvas);
  host.classList.add('workshop-live');
  elapsed = reduced ? 5.5 : 0;
  const size = new ResizeObserver(resize);
  const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
  size.observe(host);
  intersection.observe(host);
  const tick = (_time, delta) => {
    if (!visible || document.hidden) return;
    elapsed += Math.min(delta,40) / 1000;
    draw();
  };
  if (!reduced) gsap.ticker.add(tick);
  host.addEventListener('contact-received', () => { if (!reduced) wave = elapsed; }, { signal });
  signal.addEventListener('abort', () => {
    gsap.ticker.remove(tick);
    size.disconnect(); intersection.disconnect();
    scene.traverse(node => { node.geometry?.dispose(); node.material?.dispose(); });
    texture.dispose(); renderer.dispose(); renderer.forceContextLoss();
    canvas.remove(); host.classList.remove('workshop-live');
  }, { once: true });
  resize();
}
