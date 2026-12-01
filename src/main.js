import '@fontsource-variable/archivo';
import '@fontsource-variable/archivo/wght-italic.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import './style.css';
import './expansion.css';
import './intro.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import barba from '@barba/core';
import { mountPage } from './motion.js';
import { playOpening } from './intro.js';

gsap.registerPlugin(ScrollTrigger, SplitText);
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const navigation = [
  { page: 'home', title: 'Home', url: '/', color: '#f78d58' },
  { page: 'atlas', title: 'CTF Atlas', url: '/atlas/', color: '#abc8fa', primary: true },
  { page: 'team', title: 'Crew', url: '/team/', color: '#a1d9f7', primary: true },
  { page: 'manual', title: 'Field Manual', url: '/manual/', color: '#ffd285', primary: true },
  { page: 'fieldwork', title: 'Fieldwork', url: '/fieldwork/', color: '#f7956b' },
  { page: 'access', title: 'Access', url: '/access/', color: '#ffad7b', primary: true },
];
const wordmark = '<span class="brand-mark" aria-hidden="true"></span><span class="brand-text">KN<span class="brand-digit">1</span>GHTS</span>';
const socials = '<a href="https://github.com/Kn1ghts-Org">GitHub</a><a href="https://www.linkedin.com/company/kn1ghts">LinkedIn</a>';
const email = 'admin@kn1ghts.org';

function bindBrandMotion(element) {
  const digit = element.querySelector('.brand-digit');
  function bounce() {
    if (motionPreference.matches) return;
    gsap.fromTo(digit, { y: 0, scale: 1 }, {
      keyframes: [{ y: -7, scale: 1.07, duration: .16, ease: 'power2.out' }, { y: 0, scale: 1, duration: .55, ease: 'elastic.out(1,.38)' }],
      overwrite: true,
    });
  }
  element.addEventListener('pointerenter', bounce);
  element.addEventListener('focusin', bounce);
}

class SiteHeader extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <header class="site-header" id="top">
        <div class="header-shell">
          <a class="brand" href="/" aria-label="KN1GHTS home">${wordmark}</a>
          <div class="header-actions">
            <nav class="top-nav kicker" aria-label="Primary">${navigation.filter(item => item.primary).map(item => `<a href="${item.url}" data-nav="${item.page}">${item.title.toUpperCase()}</a>`).join('')}</nav>
            <button class="menu-toggle kicker" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="site-menu">MENU <i class="menu-icon" aria-hidden="true"></i></button>
          </div>
        </div>
      </header>
      <dialog id="site-menu" class="menu-dialog" aria-label="Site menu">
        <div class="menu-top"><a class="brand" href="/" aria-label="KN1GHTS home">${wordmark}</a><button class="menu-toggle kicker" type="button" data-close autofocus>CLOSE <span aria-hidden="true">×</span></button></div>
        <div class="menu-content">
          <div class="menu-extra"><span class="kicker">CHENNAI, INDIA</span><a href="mailto:${email}">${email}</a>${socials}</div>
          <nav class="menu-links" aria-label="All pages">${navigation.map(item => `<a href="${item.url}" data-nav="${item.page}">${item.title}<span aria-hidden="true">Here</span></a>`).join('')}</nav>
        </div>
      </dialog>`;
    const dialog = this.querySelector('dialog');
    const toggle = this.querySelector('[aria-controls]');
    const close = this.querySelector('[data-close]');
    const links = this.querySelectorAll('.menu-links a');
    for (const brand of this.querySelectorAll('.brand')) bindBrandMotion(brand);
    toggle.addEventListener('click', () => {
      toggle.setAttribute('aria-expanded', 'true');
      dialog.showModal();
      if (!motionPreference.matches) {
        gsap.fromTo(links, { opacity: 0 }, { opacity: 1, duration: .46, delay: .07, stagger: .038, ease: 'power3.out', overwrite: true });
        gsap.fromTo(dialog, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: .36, ease: 'power3.inOut', overwrite: true, clearProps: 'clipPath' });
      }
    });
    close.addEventListener('click', () => dialog.close('button'));
    dialog.addEventListener('close', () => {
      gsap.killTweensOf(dialog);
      gsap.set(dialog, { clearProps: 'clipPath' });
      toggle.setAttribute('aria-expanded', 'false');
      if (dialog.returnValue !== 'navigation') toggle.focus({ preventScroll: true });
      dialog.returnValue = '';
    });
  }

  update(page) {
    for (const link of this.querySelectorAll('[data-nav]')) {
      if (link.dataset.nav === page) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }

  closeMenu() {
    const dialog = this.querySelector('dialog');
    if (dialog.open) dialog.close('navigation');
  }
}

class SiteFooter extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <footer class="site-footer">
        <div class="footer-top">
          <a class="footer-call" href="mailto:${email}">Get in touch.</a>
          <div class="footer-links">
            <span class="kicker">FIND KN1GHTS</span>
            ${socials}
            <a href="mailto:${email}">${email}</a>
          </div>
          <nav class="footer-links footer-map" aria-label="Footer">
            <a href="/fieldwork/">Fieldwork</a><a href="/atlas/">CTF Atlas</a><a href="/access/">Access</a>
          </nav>
          <a class="footer-top-link text-link kicker" href="#top">BACK TO TOP</a>
        </div>
        <div class="footer-wordmark" aria-hidden="true">${Array.from('KN1GHTS', char => `<span${char === '1' ? ' class="brand-digit"' : ''}>${char}</span>`).join('')}</div>
        <div class="footer-bottom kicker"><span>© ${new Date().getFullYear()} KN1GHTS</span><span>CHENNAI, INDIA</span></div>
      </footer>`;
  }
}

customElements.define('site-header', SiteHeader);
customElements.define('site-footer', SiteFooter);
const header = document.querySelector('site-header');
const curtain = document.createElement('div');
curtain.className = 'page-curtain';
curtain.setAttribute('aria-hidden', 'true');
curtain.innerHTML = '<div class="curtain-blue"></div><div class="curtain-paper"><span class="curtain-brand kicker">KN1GHTS</span><span class="curtain-title"></span></div>';
document.body.append(curtain);

let disposePage;
const positionMap = new Map();
const initialRoot = document.querySelector('[data-barba="container"]');
let pendingCover = false;
header.update(initialRoot.dataset.barbaNamespace);

function updateBody(root) {
  document.body.dataset.page = root.dataset.barbaNamespace;
  header.update(root.dataset.barbaNamespace);
}

function mount(root, options) {
  disposePage = mountPage(root, gsap, motionPreference.matches, options);
}
function unmount() {
  disposePage?.();
  disposePage = undefined;
}
function resetCurtain() {
  gsap.set(curtain, { clearProps: 'visibility' });
  pendingCover = false;
}

function animateCurtain(cover) {
  return new Promise(resolve => {
    const [blue, paper] = curtain.children;
    const timeline = gsap.timeline({ defaults: { ease: 'power3.inOut' }, onComplete: resolve });
    if (cover) {
      gsap.set([blue, paper], { x: 0, y: 0, yPercent: 101 });
      timeline.to(blue, { yPercent: 0, duration: .37 }, 0)
        .to(paper, { yPercent: 0, duration: .40 }, .055);
    } else {
      timeline.to(paper, { yPercent: -102, duration: .40 }, 0)
        .to(blue, { yPercent: -102, duration: .40 }, .085);
    }
  });
}
function scrollDestination(data) {
  const root = data.next.container;
  const url = new URL(data.next.url.href, location.origin);
  const restored = positionMap.get(url.href);
  if ((data.trigger === 'back' || data.trigger === 'forward') && restored !== undefined) {
    window.scrollTo(0, restored);
    return;
  }
  const id = url.hash.slice(1);
  const anchor = id && (root.id === id ? root : root.querySelector(`#${CSS.escape(id)}`));
  if (anchor) anchor.scrollIntoView({ block: 'start' });
  else window.scrollTo(0, 0);
}

function startInitialPage(options) {
  if (initialRoot.isConnected && !disposePage && !pendingCover) mount(initialRoot, options);
}

if (!playOpening(gsap, initialRoot, startInitialPage, motionPreference)) {
  document.fonts.ready.then(() => startInitialPage());
}

barba.init({
  timeout: 8000,
  preventRunning: true,
  prevent: ({ el }) => el.matches('[target="_top"], [href^="mailto:"]'),
  transitions: [{
    name: 'field-ticket',
    async leave(data) {
      if (data.current.url.href) positionMap.set(data.current.url.href, window.scrollY);
      header.closeMenu();
      if (!motionPreference.matches) {
        const path = new URL(data.next.url.href, location.origin).pathname.replace(/\/?$/, '/');
        const route = navigation.find(item => item.url === path);
        curtain.querySelector('.curtain-title').textContent = route?.title ?? 'KN1GHTS';
        curtain.style.setProperty('--curtain-ink', route?.color ?? '#f78d58');
        pendingCover = true;
        gsap.set(curtain, { visibility: 'visible' });
        await animateCurtain(true);
      }
      unmount();
      data.current.container.hidden = true;
    },
    beforeEnter(data) {
      updateBody(data.next.container);
      scrollDestination(data);
      mount(data.next.container);
    },
    async enter(data) {
      if (pendingCover) {
        await animateCurtain(false);
        resetCurtain();
      }
      data.next.container.focus({ preventScroll: true });
      ScrollTrigger.refresh();
    },
  }],
});

motionPreference.addEventListener('change', () => {
  if (barba.transitions.isRunning) return;
  const root = document.querySelector('[data-barba="container"]:not([hidden])');
  if (root) {
    unmount();
    mount(root);
  }
});
