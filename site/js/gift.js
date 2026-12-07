// Gift page: the quote comes into focus, the card lands, the IBAN settles like a
// departures board, the card follows the finger and the plane flies its route.
import { rosone, draw } from './rosone.js';
import { petals } from './petals.js';

const EASE = 'cubic-bezier(.22,1,.36,1)';

export function groupIban(iban) {
  return String(iban || '').replace(/\s+/g, '').toUpperCase().match(/.{1,4}/g) || [];
}

export function initGift({ gift, reduce, app, isShowing }) {
  const $ = id => document.getElementById(id);
  const quote = $('quote');
  const wrap = $('pass-wrap');
  const pass = $('pass');
  const value = $('iban-value');
  const groups = groupIban(gift && gift.iban);
  const iban = groups.join('');
  const ready = Boolean(iban && gift.holder);
  let run = 0;

  quote.innerHTML = quote.textContent.trim().split(' ').map(w => `<span>${w}</span>`).join(' ');

  if (ready) {
    $('pass-rose').innerHTML = rosone(.6);
    $('holder').textContent = gift.holder;
    const spoken = document.createElement('span');
    spoken.className = 'sr';
    spoken.textContent = groups.join(' ');
    const board = document.createElement('span');
    board.className = 'flap-row';
    board.setAttribute('aria-hidden', 'true');
    for (const group of groups) {
      const cell = document.createElement('span');
      cell.className = 'flap-group';
      for (const char of group) {
        const letter = document.createElement('b');
        letter.dataset.c = char;
        letter.textContent = char;
        cell.append(letter);
      }
      board.append(cell);
    }
    value.append(spoken, board);
    // selecting the board by hand must still give a clean IBAN
    value.addEventListener('copy', event => {
      event.clipboardData.setData('text/plain', iban);
      event.preventDefault();
    });
    wrap.hidden = false;
  }

  function play() {
    if (reduce) return;
    quote.querySelectorAll('span').forEach((w, i) => w.animate(
      [{ opacity: 0, transform: 'translateY(14px)', filter: 'blur(8px)' }, { opacity: 1, transform: 'none', filter: 'blur(0px)' }],
      { duration: 700, delay: 260 + i * 34, easing: EASE, fill: 'backwards' }));
    if (!ready) return;
    wrap.animate(
      [{ opacity: 0, transform: 'perspective(900px) translateY(90px) rotateX(42deg) scale(.88)' }, { opacity: 1, transform: 'perspective(900px) translateY(0) rotateX(0deg) scale(1)' }],
      { duration: 1200, delay: 420, easing: EASE, fill: 'backwards' });
    const mine = ++run;
    const cells = [...value.querySelectorAll('b')];
    const start = performance.now();
    const settled = new Set();
    (function step(now) {
      if (mine !== run) return;
      cells.forEach((cell, i) => {
        if (now - start < 800 + i * 46) {
          cell.textContent = (i * 7 + Math.floor((now - start) / 60) * 3) % 10;
        } else if (!settled.has(i)) {
          settled.add(i);
          cell.textContent = cell.dataset.c;
          cell.animate([{ transform: 'rotateX(-90deg)', opacity: 0 }, { transform: 'rotateX(0deg)', opacity: 1 }], { duration: 340, easing: EASE });
        }
      });
      if (settled.size < cells.length) requestAnimationFrame(step);
    })(start);
  }

  const tilt = { x: 0, y: 0, tx: 0, ty: 0, held: false };
  const glare = (x, y) => {
    pass.style.setProperty('--mx', x + '%');
    pass.style.setProperty('--my', y + '%');
  };
  pass.addEventListener('pointermove', event => {
    const r = pass.getBoundingClientRect();
    const px = (event.clientX - r.left) / r.width;
    const py = (event.clientY - r.top) / r.height;
    tilt.held = true;
    tilt.tx = (.5 - py) * 12;
    tilt.ty = (px - .5) * 14;
    glare(px * 100, py * 100);
  });
  ['pointerleave', 'pointerup', 'pointercancel'].forEach(type => pass.addEventListener(type, () => {
    tilt.held = false;
    tilt.tx = tilt.ty = 0;
  }));

  const route = $('route');
  const trail = $('trail');
  const plane = $('plane');
  function fly(t) {
    const length = route.getTotalLength();
    const at = length * t;
    const p = route.getPointAtLength(at);
    const q = route.getPointAtLength(Math.min(length, at + 1));
    const b = route.getPointAtLength(Math.max(0, at - 1));
    plane.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${Math.atan2(q.y - b.y, q.x - b.x) * 180 / Math.PI})`);
    trail.style.strokeDasharray = length;
    trail.style.strokeDashoffset = length - at;
  }

  if (reduce) {
    // a still picture of the journey instead of a looping one
    let placed = false;
    const place = () => {
      if (!placed && isShowing()) { fly(.72); placed = true; }
      if (!placed) setTimeout(place, 300);
    };
    place();
  } else {
    (function alive(now = 0) {
      requestAnimationFrame(alive);
      if (!isShowing()) return;
      tilt.x += (tilt.tx - tilt.x) * .12;
      tilt.y += (tilt.ty - tilt.y) * .12;
      const idleX = tilt.held ? 0 : Math.cos(now / 2300) * 2.4;
      const idleY = tilt.held ? 0 : Math.sin(now / 1700) * 3.6;
      pass.style.transform = `perspective(900px) rotateX(${tilt.x + idleX}deg) rotateY(${tilt.y + idleY}deg)`;
      if (!tilt.held) glare(50 + 48 * Math.sin(now / 1500), 35 + 30 * Math.cos(now / 2100));
      $('pass-rose').style.transform = `rotate(${now / 380}deg)`;
      const t = (now / 5200) % 1;
      fly(t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
    })();
  }

  const button = $('copy');
  const message = $('copy-msg');
  let timer;

  // no clipboard access: show the IBAN as plain, pre-selected text
  function offerManualCopy() {
    const plain = document.createElement('strong');
    plain.className = 'plain-iban';
    plain.textContent = iban;
    message.className = 'hint';
    message.textContent = 'Tenete premuto sull’IBAN qui sotto per copiarlo: ';
    message.append(plain);
    const range = document.createRange();
    range.selectNodeContents(plain);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    plain.scrollIntoView({ block: 'nearest' });
  }

  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(iban);
    } catch {
      offerManualCopy();
      return;
    }
    button.classList.add('copied');
    message.className = 'sr';
    message.textContent = 'IBAN copiato.';
    draw($('copy-check'), reduce);
    petals(app, button, reduce);
    clearTimeout(timer);
    timer = setTimeout(() => {
      button.classList.remove('copied');
      message.textContent = '';
    }, 2800);
  });

  return { play };
}
