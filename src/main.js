import '@fontsource-variable/archivo';
import '@fontsource-variable/archivo/wght-italic.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import './style.css';
import './expansion.css';
import './intro.css';
import './field-pages.css';
import './contact.css';
import './archive.css';
import './theme.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import barba from '@barba/core';
import { mountPage } from './motion.js';
import { playOpening } from './intro.js';
import { inject } from '@vercel/analytics';
import { injectSpeedInsights } from '@vercel/speed-insights';

gsap.registerPlugin(ScrollTrigger, SplitText);
inject();
injectSpeedInsights();
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const navigation = [
  { page: 'home', title: 'Home', url: '/', color: '#f78d58' },
  { page: 'team', title: 'Crew', url: '/team/', color: '#a1d9f7', primary: true },
  { page: 'manual', title: 'Field Manual', url: '/manual/', color: '#ffd285', primary: true },
  { page: 'fieldwork', title: 'Fieldwork', url: '/fieldwork/', color: '#f7956b' },
  { page: 'events', title: 'Events', url: '/events/', color: '#f3a365', primary: true },
  { page: 'weekly', title: 'Weekly Challenge', url: '/weekly-challenge/', color: '#bdcbff', primary: true },
  { page: 'contact', title: 'Contact', url: '/contact/', color: '#f5ca9f', primary: true },
  { page: 'login', title: 'Account', url: '/login/', color: '#f6c198', primary: true },
  { page: 'register', title: 'Register', url: '/register/', color: '#c9d7ff' },
  { page: 'guide', title: 'Web CTF Field Guide', url: '/blog/web-ctf-field-guide/', color: '#c9d7ff' },
  { page: 'security', title: 'Security', url: '/security/', color: '#f6c198' },
];
const wordmark = '<span class="brand-mark" aria-hidden="true"></span><span class="brand-text">KN<span class="brand-digit">1</span>GHTS</span>';
const socials = '<a href="https://github.com/Kn1ghts-Org">GitHub</a><a href="https://www.linkedin.com/company/kn1ghts">LinkedIn</a>';
const email = 'admin@kn1ghts.org';
const currentNav = page => ['access','register'].includes(page) ? 'login' : page;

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
            <button class="theme-switch" type="button" role="switch" aria-label="Dark theme" aria-checked="false">
              <span class="theme-switch-track" aria-hidden="true"><span>☀︎</span><span>☾</span></span>
            </button>
            <button class="menu-toggle kicker" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="site-menu">MENU <i class="menu-icon" aria-hidden="true"></i></button>
          </div>
        </div>
      </header>
      <dialog id="site-menu" class="menu-dialog" aria-label="Site menu">
        <div class="menu-top"><a class="brand" href="/" aria-label="KN1GHTS home">${wordmark}</a><button class="menu-toggle kicker" type="button" data-close autofocus>CLOSE <span aria-hidden="true">×</span></button></div>
        <div class="menu-content">
          <div class="menu-extra"><a href="mailto:${email}">${email}</a>${socials}</div>
          <nav class="menu-links" aria-label="All pages">${navigation.map(item => `<a href="${item.url}" data-nav="${item.page}">${item.title}</a>`).join('')}</nav>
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
      if (link.dataset.nav === page || (link.closest('.top-nav') && link.dataset.nav === currentNav(page))) link.setAttribute('aria-current', 'page');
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
          <a class="footer-call" href="/contact/">Get in touch.</a>
          <div class="footer-links">
            ${socials}
            <a href="mailto:${email}">${email}</a>
            <a href="https://ctftime.org/team/453025">CTFtime roster</a><a href="https://ctftime.org/team/157907">CTFtime results</a>
          </div>
          <nav class="footer-links footer-map" aria-label="Footer">
            <a href="/fieldwork/">Fieldwork</a><a href="/fieldwork/#writeups">Writeups</a><a href="/team/">The team</a><a href="/security/">Security disclosure</a><a href="/login/">Account</a>
            <a href="#top">Back to top</a>
          </nav>
        </div>
        <div class="footer-wordmark" aria-hidden="true">${Array.from('KN1GHTS', char => `<span${char === '1' ? ' class="brand-digit"' : ''}>${char}</span>`).join('')}</div>
        <div class="footer-bottom kicker">© ${new Date().getFullYear()} KN1GHTS</div>
      </footer>`;
  }
}

customElements.define('site-header', SiteHeader);
customElements.define('site-footer', SiteFooter);
const header = document.querySelector('site-header');
const themeSwitch = header.querySelector('.theme-switch');
const themeMeta = document.head.querySelector('meta[name="theme-color"]') ?? document.createElement('meta');
const lightThemeColor = themeMeta.content || '#f7f5ed';
themeMeta.name = 'theme-color';
if (!themeMeta.isConnected) document.head.append(themeMeta);

const curtain = document.createElement('div');
curtain.className = 'page-curtain';
curtain.setAttribute('aria-hidden', 'true');
curtain.innerHTML = '<div class="curtain-blue"></div><div class="curtain-paper"><span class="curtain-title"></span></div>';
document.body.append(curtain);

let disposePage;
const positionMap = new Map();
const initialRoot = document.querySelector('[data-barba="container"]');
let pendingCover = false;
let contactFlight;
let curtainStyle = 'normal';
let slideDirection = 1;
let themeTransition;
header.update(initialRoot.dataset.barbaNamespace);
applyTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

function applyTheme(theme, persist = false) {
  const dark = theme === 'dark';
  document.documentElement.dataset.theme = theme;
  themeSwitch.setAttribute('aria-checked', String(dark));
  themeMeta.content = dark ? '#141821' : lightThemeColor;
  if (persist) {
    try { localStorage.setItem('kn1ghts-theme', theme); } catch {}
  }
}

async function changeTheme(theme) {
  const root = document.documentElement;
  root.classList.add('theme-rippling');
  try {
    const transition = document.startViewTransition(() => applyTheme(theme, true));
    // A skipped capture still runs the update callback.
    transition.ready.catch(() => {});
    await transition.finished;
  } finally {
    root.classList.remove('theme-rippling');
  }
}

themeSwitch.addEventListener('click', async () => {
  if (themeTransition || barba.transitions.isRunning) return;
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  if (motionPreference.matches || !document.startViewTransition) {
    applyTheme(theme, true);
    return;
  }
  themeTransition = changeTheme(theme);
  try {
    await themeTransition;
  } finally {
    themeTransition = undefined;
  }
});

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
  gsap.set(curtain.children, { clearProps: 'transform,clipPath,borderRadius,transformOrigin' });
  delete curtain.dataset.motion;
  pendingCover = false;
}

function animateCurtain(cover) {
  return new Promise(resolve => {
    const [blue, paper] = curtain.children;
    const timeline = gsap.timeline({ defaults: { ease: 'power3.inOut' }, onComplete: resolve });
    if (curtainStyle === 'curl') {
      if (cover) {
        gsap.set(blue, { x: 0, y: 0, yPercent: 0, xPercent: 105 });
        gsap.set(paper, { transformPerspective: 1050, x: 0, y: 0, yPercent: 0, xPercent: 108, rotateY: -53, transformOrigin: 'right center', borderRadius: '48% 0 0 48% / 60% 0 0 60%' });
        timeline.to(blue, { xPercent: 0, duration: .43 }, .05)
          .to(paper, { xPercent: 0, rotateY: 0, borderRadius: 0, duration: .58 }, 0);
      } else {
        timeline.to(paper, { xPercent: -106, rotateY: 52, transformOrigin: 'left center', borderRadius: '0 45% 45% 0 / 0 62% 62% 0', duration: .6 }, 0)
          .to(blue, { xPercent: -103, duration: .48 }, .1);
      }
      return;
    }
    if (curtainStyle === 'slide') {
      if (cover) {
        gsap.set([blue, paper], { x: 0, y: 0, yPercent: 0, xPercent: slideDirection * 104 });
        timeline.to(blue, { xPercent: 0, duration: .33 }, 0)
          .to(paper, { xPercent: 0, duration: .42 }, .045);
      } else {
        timeline.to(paper, { xPercent: slideDirection * -104, duration: .41 }, 0)
          .to(blue, { xPercent: slideDirection * -104, duration: .38 }, .065);
      }
      return;
    }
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
  // Barba replaces the destination with the fetch response URL, which omits the fragment.
  if (url.origin === location.origin && url.pathname === location.pathname && url.search === location.search) url.hash = location.hash;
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
  if (!initialRoot.isConnected || disposePage || pendingCover) return;
  mount(initialRoot, options);
  if (initialRoot.dataset.barbaNamespace === 'team' && location.hash === '#roster') {
    // Let the browser finish its fragment scroll before aligning the styled roster.
    const alignRoster = () => requestAnimationFrame(() => {
      if (initialRoot.isConnected && !initialRoot.hidden && location.hash === '#roster') {
        initialRoot.querySelector('#roster').scrollIntoView({ block: 'start' });
      }
    });
    if (document.readyState === 'complete') alignRoster();
    else window.addEventListener('load', alignRoster, { once: true });
  }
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
      if (themeTransition) await themeTransition;
      if (data.current.url.href) positionMap.set(data.current.url.href, window.scrollY);
      header.closeMenu();
      if (!motionPreference.matches) {
        const path = new URL(data.next.url.href, location.origin).pathname.replace(/\/?$/, '/');
        const route = navigation.find(item => item.url === path);
        if (path === '/contact/') {
          try {
            const { makeContactFlight } = await import('./contact-orbit.js');
            contactFlight = makeContactFlight(gsap, navigation, data.current.container);
            await contactFlight.cover();
          } catch {
            contactFlight = undefined;
          }
        }
        const accountPaths = ['/login/', '/register/', '/access/'];
        curtainStyle = path === '/events/' ? 'curl' : accountPaths.includes(path) ? 'slide' : 'normal';
        slideDirection = path === '/register/' ? 1 : -1;
        if (curtainStyle !== 'normal') curtain.dataset.motion = curtainStyle;
        curtain.querySelector('.curtain-title').textContent = route?.title ?? 'KN1GHTS';
        curtain.style.setProperty('--curtain-ink', route?.color ?? '#f78d58');
        if (!contactFlight) {
          pendingCover = true;
          gsap.set(curtain, { visibility: 'visible' });
          await animateCurtain(true);
        }
      }
      unmount();
      data.current.container.hidden = true;
      if (contactFlight) gsap.set(data.current.container, { clearProps: 'transform,transformOrigin' });
    },
    beforeEnter(data) {
      updateBody(data.next.container);
      scrollDestination(data);
      if (!contactFlight) mount(data.next.container);
    },
    async enter(data) {
      if (contactFlight) {
        const flight = contactFlight;
        contactFlight = undefined;
        await flight.uncover(data.next.container);
        mount(data.next.container, { settled: true });
      }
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
