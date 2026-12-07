// A burst of petals from the centre of `origin`, positioned inside `app`.
export function petals(app, origin, reduce) {
  if (reduce) return;
  const a = app.getBoundingClientRect();
  const r = origin.getBoundingClientRect();
  const x = r.left + r.width / 2 - a.left;
  const y = r.top + r.height / 2 - a.top;
  for (let i = 0; i < 30; i++) {
    const el = document.createElement('i');
    el.className = 'petal';
    el.setAttribute('aria-hidden', 'true');
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    app.append(el);
    const angle = i / 30 * Math.PI * 2;
    const d = 74 + (i % 5) * 30;
    const at = (k, drop) => `translate(calc(-50% + ${Math.cos(angle) * d * k}px), calc(-50% + ${Math.sin(angle) * d * k * .8 + drop}px))`;
    el.animate([
      { transform: `${at(0, 0)} rotate(${angle}rad) scale(.3)`, opacity: 1 },
      { transform: `${at(1, -42)} rotate(${angle * 2.2}rad) scale(1)`, opacity: 1, offset: .55 },
      { transform: `${at(1.18, 86)} rotate(${angle * 3}rad) scale(.65)`, opacity: 0 }
    ], { duration: 1500 + (i % 4) * 160, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => el.remove();
  }
}
