// The rose window of Santa Croce, and the stroke-by-stroke drawing used across the site.
export function rosone(width) {
  const f = n => n.toFixed(2);
  const ring = r => `<circle cx="100" cy="100" r="${r}" pathLength="1"/>`;
  const around = (n, d, off = 0) => Array.from({ length: n }, (_, i) =>
    `<path pathLength="1" transform="rotate(${f(i * 360 / n + off)} 100 100)" d="${d}"/>`).join('');
  let p = ring(97) + ring(92);
  for (let i = 0; i < 48; i++) {
    const a = i * Math.PI / 24;
    p += `<circle cx="${f(100 + 87.5 * Math.cos(a))}" cy="${f(100 + 87.5 * Math.sin(a))}" r="2.5" pathLength="1"/>`;
  }
  p += ring(83);
  p += around(16, 'M100 62C112 50 114 32 100 19C86 32 88 50 100 62Z');
  p += around(16, 'M100 54C106 46 106 36 100 29C94 36 94 46 100 54Z');
  p += around(16, 'M100 34C104 30 104 25 100 21C96 25 96 30 100 34Z', 11.25);
  p += ring(38) + ring(34);
  p += around(12, 'M100 88C108 82 108 72 100 67C92 72 92 82 100 88Z');
  p += ring(12) + ring(5);
  return `<svg viewBox="0 0 200 200" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="${width}" aria-hidden="true" focusable="false">${p}</svg>`;
}

export function draw(box, reduce) {
  if (reduce) return;
  box.querySelectorAll('circle,path').forEach((el, i) => {
    el.style.strokeDasharray = '1';
    el.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
      { duration: 1500, delay: i * 11, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'backwards' })
      .onfinish = () => { el.style.strokeDasharray = ''; };
  });
}
