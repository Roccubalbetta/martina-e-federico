export const WEDDING = Date.parse('2027-09-16T10:30:00+02:00');
export const DAY_AFTER = Date.parse('2027-09-17T00:00:00+02:00');

export function remaining(now) {
  const s = Math.max(0, Math.floor((WEDDING - now) / 1000));
  return {
    phase: now < WEDDING ? 'before' : now < DAY_AFTER ? 'today' : 'after',
    d: Math.floor(s / 86400),
    h: Math.floor(s / 3600) % 24,
    m: Math.floor(s / 60) % 60,
    s: s % 60
  };
}

export function startCountdown({ reduce }) {
  const label = document.getElementById('count-label');
  const grid = document.getElementById('countdown');

  function tick() {
    const left = remaining(Date.now());
    if (left.phase !== 'before') {
      label.textContent = left.phase === 'today' ? 'Oggi diciamo sì' : 'Ci siamo detti sì';
      grid.hidden = true;
      return;
    }
    for (const unit of ['d', 'h', 'm', 's']) {
      const el = document.getElementById('cd-' + unit);
      const text = String(left[unit]).padStart(2, '0');
      if (el.textContent === text) continue;
      el.textContent = text;
      if (!reduce) {
        el.animate([{ transform: 'translateY(100%)', opacity: 0 }, { transform: 'none', opacity: 1 }],
          { duration: 500, easing: 'cubic-bezier(.22,1,.36,1)' });
      }
    }
  }

  tick();
  setInterval(tick, 1000);
}
