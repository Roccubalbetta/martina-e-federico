// Renders the home-screen icon and the link preview image from the site's own rose and font.
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rosone } from '../site/js/rosone.js';

const at = path => fileURLToPath(new URL('../site/' + path, import.meta.url));
const font = name => `data:font/woff2;base64,${readFileSync(at('fonts/' + name)).toString('base64')}`;
const page_ = (width, height, body) => `<!DOCTYPE html><meta charset="utf-8"><style>
@font-face{font-family:B;src:url(${font('bodoni-moda-latin-normal.woff2')})}
@font-face{font-family:B;font-style:italic;src:url(${font('bodoni-moda-latin-italic.woff2')})}
*{margin:0;padding:0}body{width:${width}px;height:${height}px;overflow:hidden;font-family:B;color:#221e17;
background:radial-gradient(90% 80% at 50% 0,rgba(236,196,126,.45),transparent 70%),#f3ede1;
display:flex;flex-direction:column;align-items:center;justify-content:center}
.rose{color:#735628}h1{font-weight:400;font-size:92px;line-height:1.1}h1 em{color:#735628;font-size:.55em}
p{font-style:italic;color:#5f5646;font-size:34px;margin-top:10px}</style>${body}`;

mkdirSync(at('img'), { recursive: true });
const browser = await chromium.launch();
const shot = async (width, height, body, name) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(page_(width, height, body));
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: at('img/' + name) });
  await page.close();
};
await shot(180, 180, `<div class="rose" style="width:156px;height:156px">${rosone(2.2)}</div>`, 'icona.png');
await shot(1200, 630, `<div class="rose" style="width:250px;height:250px;margin-bottom:26px">${rosone(.9)}</div>
<h1>Martina <em>e</em> Federico</h1><p>Giovedì 16 settembre 2027, a Lecce</p>`, 'anteprima-link.png');
await browser.close();
console.log('immagini create in site/img');
