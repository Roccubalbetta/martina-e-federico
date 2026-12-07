// The four pages: hash navigation with working back button, directional transitions,
// entrance animations and scroll-linked effects.
import { draw } from './rosone.js';

export const ORDER = ['invito', 'luoghi', 'conferma', 'regalo'];
const TITLES = {
  invito: 'Martina e Federico · 16 settembre 2027',
  luoghi: 'Dove e quando · Martina e Federico',
  conferma: 'Conferma la presenza · Martina e Federico',
  regalo: 'Viaggio di nozze · Martina e Federico'
};
const EASE = 'cubic-bezier(.22,1,.36,1)';
const SUN_A = [196, 214, 224];
const SUN_B = [236, 196, 126];
const clamp = v => Math.max(0, Math.min(1, v));

export function pageFromHash(hash) {
  const name = hash.replace('#', '');
  return ORDER.includes(name) ? name : 'invito';
}

export function initPages({ reduce, onIntro }) {
  const $ = id => document.getElementById(id);
  const screens = Object.fromEntries(ORDER.map(n => [n, $('s-' + n)]));
  const rose = $('rose');
  const gate = $('fig-villa');
  let current = 'invito';
  let busy = false;
  let wanted = null;
  let gateDrawn = false;

  function intro(name, wait) {
    if (reduce) return;
    screens[name].querySelectorAll('.in').forEach((el, i) => el.animate(
      [{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }],
      { duration: 900, delay: wait + i * 90, easing: EASE, fill: 'backwards' }));
    if (name === 'invito') {
      screens.invito.querySelectorAll('.names .n span').forEach((el, i) => el.animate(
        [{ transform: 'translateY(115%)' }, { transform: 'none' }],
        { duration: 1000, delay: 500 + i * 45, easing: EASE, fill: 'backwards' }));
      draw(rose, reduce);
    }
    if (name === 'luoghi') {
      gateDrawn = false;
      gate.style.visibility = 'hidden';
      draw($('fig-church'), reduce);
    }
    onIntro(name);
  }

  function onScroll() {
    const screen = screens[current];
    const h = screen.clientHeight;
    const box = screen.getBoundingClientRect();
    screen.querySelectorAll('.reveal').forEach(el => {
      const y = el.getBoundingClientRect().top - box.top - (parseFloat(el.dataset.shift) || 0);
      const p = reduce ? 1 : clamp((h - y) / (h * .3));
      const shift = (1 - p) * 44;
      el.dataset.shift = shift;
      el.style.opacity = .25 + .75 * p;
      el.style.transform = `translateY(${shift}px) scale(${.94 + .06 * p})`;
    });
    if (current !== 'luoghi') return;
    const g = gate.getBoundingClientRect();
    // the gate builds itself once most of it is on screen
    if (!gateDrawn && g.top + g.height * .7 - box.top < h) {
      gateDrawn = true;
      gate.style.visibility = '';
      draw(gate, reduce);
    }
    const p = clamp(screen.scrollTop / Math.max(1, screen.scrollHeight - h));
    const colour = SUN_A.map((v, i) => Math.round(v + (SUN_B[i] - v) * p));
    screen.style.backgroundImage = `radial-gradient(130% 75% at ${8 + 84 * p}% ${6 - Math.sin(p * Math.PI) * 14}%, rgba(${colour},.6), transparent 68%)`;
  }

  function setTab(name) {
    document.querySelectorAll('.tabs a').forEach(a => a.dataset.go === name
      ? a.setAttribute('aria-current', 'page')
      : a.removeAttribute('aria-current'));
    $('pill').style.transform = `translateX(${ORDER.indexOf(name) * 100}%)`;
  }

  function finish(name) {
    ORDER.forEach(n => screens[n].classList.toggle('active', n === name));
    screens[name].classList.remove('incoming');
    current = name;
    document.title = TITLES[name];
    onScroll();
  }

  async function go(name) {
    if (busy) {
      wanted = name;
      setTab(name);
      return;
    }
    if (name === current) return;
    busy = true;
    const from = screens[current];
    const to = screens[name];
    const side = ORDER.indexOf(name) > ORDER.indexOf(current) ? 1 : -1;
    setTab(name);
    to.scrollTop = 0;
    to.classList.add('incoming');
    intro(name, 80);
    const moves = reduce ? [to.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: 'both' })] : [
      to.animate([{ opacity: 0, transform: `translateX(${side * 64}px)` }, { opacity: 1, transform: 'none' }], { duration: 560, easing: EASE, fill: 'both' }),
      from.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${side * -34}px)` }], { duration: 340, easing: 'ease', fill: 'both' })
    ];
    try {
      await Promise.all(moves.map(m => m.finished));
    } catch {
      // a cancelled animation must not leave the visitor between two pages
    }
    finish(name);
    moves.forEach(m => m.cancel());
    busy = false;
    // someone who already tapped a field during the transition keeps it
    if (!to.contains(document.activeElement)) to.focus({ preventScroll: true });
    const next = wanted;
    wanted = null;
    if (next && next !== current) go(next);
  }

  document.querySelectorAll('[data-go]').forEach(link => link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const name = link.dataset.go;
    if (name === current && !busy) {
      screens[name].scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
      return;
    }
    if (pageFromHash(location.hash) !== name) {
      history.pushState(null, '', name === 'invito' ? location.pathname + location.search : '#' + name);
    }
    go(name);
  }));
  addEventListener('popstate', () => go(pageFromHash(location.hash)));
  addEventListener('hashchange', () => go(pageFromHash(location.hash)));
  ORDER.forEach(n => screens[n].addEventListener('scroll', () => requestAnimationFrame(onScroll), { passive: true }));
  addEventListener('resize', onScroll);

  // the home rose turns slowly and follows the scroll
  if (!reduce) {
    (function turn(now = 0) {
      if (current === 'invito') {
        const y = screens.invito.scrollTop;
        rose.style.transform = `rotate(${now / 900 + y * .22}deg) scale(${1 - clamp(y / 600) * .18})`;
      }
      requestAnimationFrame(turn);
    })();
  }

  const first = pageFromHash(location.hash);
  setTab(first);
  if (first !== current) {
    intro(first, 250);
    finish(first);
  } else {
    finish(first);
    intro(first, 250);
  }

  return {
    isShowing: name => current === name || screens[name].classList.contains('incoming')
  };
}
