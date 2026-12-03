import { Group, PerspectiveCamera, Quaternion, Scene, Vector3 } from 'three';
import { CSS3DObject, CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js';

const pageMarkup = import.meta.glob(['../index.html', '../*/index.html', '../blog/*/index.html'], {
  eager: true, query: '?raw', import: 'default',
});
const radius = 330;
const tileWidth = 235;
const tileHeight = 152;
const axis = new Vector3(0,.96,.29).normalize();
const front = new Vector3(0,0,1);
const tau = 2 * Math.PI;
const bearings = {
  contact: [0,0], home: [48,20], team: [154,19],
  manual: [219,-13], fieldwork: [275,24], events: [315,-23],
  weekly: [63,-43], login: [153,-45], register: [234,49],
  guide: [110,42], security: [281,-40],
};

function spherical(longitude, latitude) {
  const lng = longitude * Math.PI / 180;
  const lat = latitude * Math.PI / 180;
  return new Vector3(Math.cos(lat) * Math.sin(lng), Math.sin(lat), Math.cos(lat) * Math.cos(lng));
}

function addRing(parent, size, configure) {
  const ring = document.createElement('div');
  ring.className = 'orbit-ring';
  ring.style.width = ring.style.height = size + 'px';
  const object = new CSS3DObject(ring);
  configure(object);
  parent.add(object);
}

function pagePreview(page, header, footer) {
  const source = document.createElement('template');
  source.innerHTML = pageMarkup[`..${page.url}index.html`];
  const content = source.content.querySelector('main');
  if (!content) throw new Error(`No preview markup for ${page.url}`);
  content.removeAttribute('data-barba');
  content.removeAttribute('data-barba-namespace');
  content.removeAttribute('tabindex');
  if (page.page === 'home') content.querySelector('.hero').classList.add('has-sculpture');

  const masthead = header.cloneNode(true);
  for (const link of masthead.querySelectorAll('[data-nav]')) {
    if (link.dataset.nav === (page.page === 'register' ? 'login' : page.page)) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  const viewport = document.createElement('div');
  viewport.className = 'orbit-page-view';
  const documentView = document.createElement('div');
  documentView.className = 'orbit-page-document';
  documentView.append(masthead, content, footer.cloneNode(true));
  // The copies are decorative. Keep IDs and route selectors exclusive to the real pages.
  for (const element of documentView.querySelectorAll('[id]')) element.removeAttribute('id');
  viewport.append(documentView);
  return viewport;
}

function addPage(parent, page, header, footer) {
  const normal = spherical(...bearings[page.page]);
  const card = document.createElement('div');
  card.className = 'orbit-page';
  card.dataset.tile = page.page;
  card.inert = true;
  if (page.page === 'contact') card.classList.add('orbit-destination');
  card.append(pagePreview(page, header, footer));
  const object = new CSS3DObject(card);
  object.position.copy(normal).multiplyScalar(radius);
  object.lookAt(normal.clone().multiplyScalar(radius + 1));
  parent.add(object);
  return normal;
}

export function makeContactFlight(gsap, links, container) {
  const overlay = document.createElement('div');
  overlay.className = 'contact-orbit';
  overlay.setAttribute('aria-hidden', 'true');
  const window3D = document.createElement('div');
  window3D.className = 'contact-orbit-viewport';
  overlay.append(window3D);
  const scene = new Scene();
  const outer = new Group();
  const globe = new Group();
  outer.add(globe);
  scene.add(outer);
  const camera = new PerspectiveCamera(36,1,10,10000);
  const renderer = new CSS3DRenderer({ element: window3D });
  const header = document.querySelector('site-header .site-header');
  const footer = document.querySelector('site-footer .site-footer');
  const normals = new Map(links.map(link => [link.page, addPage(globe, link, header, footer)]));
  const destination = globe.children.find(card => card.element.dataset.tile === 'contact').element;
  for (const height of [-196,0,196]) {
    addRing(globe, 2 * Math.sqrt(radius ** 2 - height ** 2), ring => {
      ring.position.y = height;
      ring.rotation.x = Math.PI / 2;
    });
  }
  for (let i = 0; i < 5; i++) addRing(globe, radius * 2, ring => { ring.rotation.y = i * Math.PI / 5; });
  const current = container.dataset.barbaNamespace === 'access' ? 'login' : container.dataset.barbaNamespace;
  const from = new Quaternion().setFromUnitVectors(normals.get(current) ?? front, front);
  const end = new Quaternion();
  const frame = { progress: 0, spin: 0, zoom: 0 };
  let destinationScroll = 0;
  let overview, near, finish;
  function render() {
    globe.quaternion.slerpQuaternions(from, end, frame.progress);
    outer.quaternion.setFromAxisAngle(axis, frame.spin);
    camera.position.z = frame.zoom < 1
      ? near + (overview - near) * frame.zoom
      : overview + (finish - overview) * (frame.zoom - 1);
    const landing = Math.max(0, frame.zoom - 1);
    destination.style.setProperty('--tile-scroll', `${-destinationScroll * landing}px`);
    destination.style.setProperty('--tile-rim', 1 - landing);
    renderer.render(scene, camera);
  }
  function resize() {
    const width = window3D.clientWidth, height = window3D.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const perspective = height / (2 * Math.tan(camera.fov * Math.PI / 360));
    const scale = Math.min(tileWidth / width, tileHeight / height);
    overlay.style.setProperty('--tile-width', `${width * scale}px`);
    overlay.style.setProperty('--tile-height', `${height * scale}px`);
    overlay.style.setProperty('--preview-width', `${width}px`);
    overlay.style.setProperty('--preview-height', `${height}px`);
    overlay.style.setProperty('--preview-scale', scale);
    overview = radius + Math.max(810 / Math.min(width, height), .8) * perspective;
    finish = radius + scale * perspective;
    near = finish;
    renderer.setSize(width, height);
    render();
  }
  document.body.append(overlay);
  const observer = new ResizeObserver(resize);
  observer.observe(overlay);
  resize();

  const bounds = container.getBoundingClientRect();
  const origin = `50% ${Math.max(0, innerHeight / 2 - bounds.top)}px`;
  function cover() {
    return new Promise(resolve => {
      gsap.timeline({ onComplete: resolve, onUpdate: render })
        .fromTo(container, { scale: 1, transformOrigin: origin }, { scale: .87, duration: .43, ease: 'power2.inOut' }, 0)
        .fromTo(overlay, { opacity: 0 }, { opacity: 1, duration: .34, ease: 'power1.inOut' }, .13)
        .to(frame, { zoom: 1, duration: .57, ease: 'power2.inOut' }, .13)
        .to(frame, { progress: 1, spin: tau, duration: .9, ease: 'power2.inOut' }, .30);
    });
  }

  function uncover(next) {
    destinationScroll = Math.max(0, -next.getBoundingClientRect().top);
    return new Promise(resolve => {
      gsap.timeline({
        onUpdate: render,
        onComplete: () => { observer.disconnect(); overlay.remove(); resolve(); },
      })
        .to(frame, { zoom: 2, duration: .49, ease: 'power3.inOut' })
        .to(overlay, { opacity: 0, duration: .18, ease: 'power2.out' });
    });
  }
  return { cover, uncover };
}
