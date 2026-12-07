import { rosone, draw } from './rosone.js';
import { startCountdown } from './countdown.js';
import { initPages } from './pages.js';
import { initGift } from './gift.js';
import { initRsvp } from './rsvp.js';
import { petals } from './petals.js';

const $ = id => document.getElementById(id);
const config = window.SITE_CONFIG || {};
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const app = $('app');

document.documentElement.classList.add('js');
document.documentElement.setAttribute('data-ready', '');

$('rose').innerHTML = rosone(.85);
$('fig-church').innerHTML = rosone(1.1);
document.querySelectorAll('.names .n').forEach(n => {
  n.innerHTML = [...n.textContent].map(c => `<span>${c}</span>`).join('');
});

let pages = null;
let gift = null;
const isGiftShowing = () => Boolean(pages) && pages.isShowing('regalo');

gift = initGift({ gift: config.gift, reduce, app, isShowing: () => $('s-regalo').matches('.active, .incoming') || isGiftShowing() });
pages = initPages({ reduce, onIntro: name => { if (name === 'regalo') gift.play(); } });
startCountdown({ reduce });

initRsvp({
  endpoint: config.rsvpEndpoint || '',
  onDone: attending => {
    draw($('done'), reduce);
    if (!attending) return;
    setTimeout(() => {
      // not over another page, and not after "Modifica la risposta"
      if ($('done').hidden || !pages.isShowing('conferma')) return;
      petals(app, $('done').querySelector('svg'), reduce);
    }, 700);
  }
});
