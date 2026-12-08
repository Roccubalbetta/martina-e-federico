import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const SHEET = 'https://script.google.com/**';
const EXAMPLE_IBAN = 'IT60X0542811101000000123456';
const PAGES = ['invito', 'luoghi', 'conferma', 'regalo'];

const active = (page, name) => expect(page.locator(`#s-${name}`)).toHaveClass(/\bactive\b/);
const tab = (page, name) => page.locator(`.tabs a[data-go="${name}"]`);

/** Stands in for the Google Sheet and records what the site sends. */
async function sheet(page, replies = [{ ok: true }], delay = 0) {
  const sent = [];
  await page.route(SHEET, async route => {
    sent.push(route.request().postDataJSON());
    const reply = replies[Math.min(sent.length - 1, replies.length - 1)];
    if (delay) await new Promise(r => setTimeout(r, delay));
    if (reply === 'offline') return route.abort('failed');
    await route.fulfill({
      status: reply === 'down' ? 500 : 200,
      headers: { 'access-control-allow-origin': '*' },
      contentType: reply === 'html' ? 'text/html' : 'application/json',
      body: reply === 'html' ? '<html>errore</html>' : JSON.stringify(reply === 'down' ? { ok: false } : reply)
    });
  });
  return sent;
}

/** Scrolls the gift page as a guest would and checks the button is not under the navigation bar. */
async function tapCopy(page) {
  await page.goto('/#regalo');
  await page.waitForTimeout(1800);
  await page.locator('#s-regalo').evaluate(el => el.scrollTo(0, 9999));
  await page.waitForTimeout(300);
  const reachable = await page.locator('#copy').evaluate(button => {
    const r = button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  });
  expect(reachable).toBe(true);
  await page.locator('#copy').click({ force: true });
}

async function openForm(page) {
  await page.goto('/#conferma');
  await active(page, 'conferma');
}

test('opens on the invitation, counting down, with no errors', async ({ page }) => {
  const errors = [];
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await active(page, 'invito');
  await expect(page.getByRole('heading', { name: 'Martina e Federico' })).toBeVisible();
  await expect(page.locator('#cd-d')).toHaveText(/^\d{2,}$/);
  for (const name of PAGES.slice(1)) {
    await tab(page, name).click();
    await active(page, name);
  }
  await page.waitForTimeout(800);
  expect(errors).toEqual([]);
});

test('is not indexed, is locked down and has a link preview', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', /default-src 'none'/);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /^https:\/\/.+\/img\/anteprima-link\.png$/);
  // the site lives in a folder of github.io: no address may start from the root
  await expect(page.locator('[src^="/"], link[href^="/"], a[href^="/"]')).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'Martina e Federico');
  for (const path of ['/img/anteprima-link.png', '/img/icona.png', '/img/favicon.svg']) {
    expect((await request.get(path)).status(), path).toBe(200);
  }
});

test('if the app script fails, the form cannot be sent and says so', async ({ page }) => {
  await page.route('**/js/main.js', route => route.abort());
  await page.goto('/#conferma');
  await expect(page.locator('#send')).toBeDisabled();
  await expect(page.locator('.fallback')).toBeVisible();
  await page.locator('#nome').fill('Anna Verdi');
  await page.locator('#nome').press('Enter');
  await expect(page).not.toHaveURL(/name=/);
});

test('the invitation and the form give the same deadline', async ({ page }) => {
  await page.goto('/');
  for (const section of ['#s-invito', '#s-conferma']) {
    await expect(page.locator(section)).toContainText('entro il 1º maggio 2027');
    await expect(page.locator(section)).not.toContainText('luglio');
  }
});

test('navigation updates address and title, and the back button works', async ({ page }) => {
  await page.goto('/');
  await tab(page, 'luoghi').click();
  await active(page, 'luoghi');
  await expect(page).toHaveURL(/#luoghi$/);
  await expect(page).toHaveTitle(/Dove e quando/);
  await expect(tab(page, 'luoghi')).toHaveAttribute('aria-current', 'page');
  await tab(page, 'regalo').click();
  await active(page, 'regalo');
  await page.goBack();
  await active(page, 'luoghi');
  await page.goBack();
  await active(page, 'invito');
});

test('the invitation buttons lead to places and RSVP', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Come raggiungerci' }).click();
  await active(page, 'luoghi');
  await tab(page, 'invito').click();
  await active(page, 'invito');
  await page.getByRole('link', { name: 'Conferma la presenza' }).click();
  await active(page, 'conferma');
});

test('fast taps end on the last page chosen', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    for (const name of ['luoghi', 'conferma', 'regalo']) document.querySelector(`.tabs a[data-go="${name}"]`).click();
  });
  await active(page, 'regalo');
  await expect(page).toHaveURL(/#regalo$/);
  await expect(tab(page, 'regalo')).toHaveAttribute('aria-current', 'page');
});

test('places: directions, and a gate drawn as large as the rose', async ({ page }) => {
  await page.goto('/#luoghi');
  const links = page.getByRole('link', { name: 'Indicazioni stradali' });
  await expect(links.first()).toHaveAttribute('href', /Basilica\+di\+Santa\+Croce/);
  await expect(links.last()).toHaveAttribute('href', /Villa\+Vergine/);
  await page.locator('#fig-villa').evaluate(el => el.closest('.screen').scrollTo(0, 9999));
  await expect(page.locator('#fig-villa')).toBeVisible();
  await page.waitForTimeout(2200);
  const heights = await page.evaluate(() => ['fig-church', 'fig-villa'].map(id => {
    const boxes = [...document.querySelectorAll(`#${id} path, #${id} circle`)].map(e => e.getBoundingClientRect());
    return Math.max(...boxes.map(b => b.bottom)) - Math.min(...boxes.map(b => b.top));
  }));
  expect(Math.abs(heights[0] - heights[1])).toBeLessThanOrEqual(8);
});

test('a yes is sent with people and allergies, then thanked', async ({ page }) => {
  const sent = await sheet(page);
  await openForm(page);
  await page.getByLabel('Nome e cognome').fill('  Anna   Verdi ');
  await page.getByRole('button', { name: 'Una persona in più' }).click();
  await page.getByRole('button', { name: 'Una persona in più' }).click();
  await page.getByLabel(/Allergie/).fill('Glutine');
  await page.getByRole('button', { name: 'Invia la risposta' }).click();
  await expect(page.locator('#done-title')).toHaveText('Grazie di cuore');
  await expect(page.locator('#done-title')).toBeFocused();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ v: 1, name: 'Anna Verdi', attending: true, people: 3, notes: 'Glutine', website: '' });
});

test('a no hides people and allergies and sends neither', async ({ page }) => {
  const sent = await sheet(page);
  await openForm(page);
  await page.getByLabel('Nome e cognome').fill('Luca Neri');
  await page.getByLabel(/Allergie/).fill('Noci');
  await page.getByText('Non potremo').click();
  await expect(page.locator('#note')).toBeHidden();
  await expect(page.locator('#plus')).toBeHidden();
  await page.getByRole('button', { name: 'Invia la risposta' }).click();
  await expect(page.locator('#done-title')).toHaveText('Ci mancherete');
  expect(sent[0]).toMatchObject({ attending: false, people: 0, notes: '' });
});

test('a blank name is refused without sending anything', async ({ page }) => {
  const sent = await sheet(page);
  await openForm(page);
  await page.getByLabel('Nome e cognome').fill('   ');
  await page.getByRole('button', { name: 'Invia la risposta' }).click();
  await expect(page.locator('#err-nome')).toBeVisible();
  await expect(page.locator('#nome')).toBeFocused();
  await expect(page.locator('#nome')).toHaveAttribute('aria-invalid', 'true');
  expect(sent).toHaveLength(0);
});

test('people stay between 1 and 8', async ({ page }) => {
  await openForm(page);
  await expect(page.locator('#minus')).toBeDisabled();
  for (let i = 0; i < 7; i++) await page.locator('#plus').click();
  await expect(page.locator('#count')).toHaveText('8');
  await expect(page.locator('#plus')).toBeDisabled();
});

for (const failure of ['down', 'html', 'offline', { ok: false, error: 'server' }]) {
  test(`failure (${typeof failure === 'string' ? failure : 'refused'}) keeps the answer and allows a retry`, async ({ page }) => {
    const sent = await sheet(page, [failure, { ok: true }]);
    await openForm(page);
    await page.getByLabel('Nome e cognome').fill('Anna Verdi');
    await page.getByRole('button', { name: 'Invia la risposta' }).click();
    await expect(page.locator('#err-send')).toContainText('Non siamo riusciti');
    await expect(page.locator('#nome')).toHaveValue('Anna Verdi');
    await expect(page.locator('#done')).toBeHidden();
    await page.getByRole('button', { name: 'Invia la risposta' }).click();
    await expect(page.locator('#done-title')).toHaveText('Grazie di cuore');
    expect(sent).toHaveLength(2);
  });
}

test('a double tap sends once, and editing keeps the same id', async ({ page }) => {
  const sent = await sheet(page, [{ ok: true }], 400);
  await openForm(page);
  await page.getByLabel('Nome e cognome').fill('Anna Verdi');
  await page.locator('#send').dblclick();
  await expect(page.locator('#done-title')).toHaveText('Grazie di cuore');
  expect(sent).toHaveLength(1);
  await page.getByRole('button', { name: 'Modifica la risposta' }).click();
  await page.getByText('Non potremo').click();
  await page.locator('#send').click();
  await expect(page.locator('#done-title')).toHaveText('Ci mancherete');
  expect(sent[1].id).toBe(sent[0].id);
});

test('without a sheet address nothing pretends to be saved', async ({ page }) => {
  await page.route('**/config.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: "window.SITE_CONFIG={gift:{holder:'Nome Cognome',iban:'" + EXAMPLE_IBAN + "'},rsvpEndpoint:''};"
  }));
  await openForm(page);
  await page.getByLabel('Nome e cognome').fill('Anna Verdi');
  await page.locator('#send').click();
  await expect(page.locator('#err-send')).toContainText('non sono ancora attive');
  await expect(page.locator('#done')).toBeHidden();
});

test('gift: holder, and the whole IBAN on one line', async ({ page }) => {
  await page.goto('/#regalo');
  await expect(page.locator('#holder')).toHaveText('Nome Cognome');
  await page.waitForTimeout(2600);
  const board = await page.locator('.flap-row').evaluate(row => ({
    text: [...row.querySelectorAll('b')].map(b => b.textContent).join(''),
    overflow: row.scrollWidth - row.clientWidth,
    lines: new Set([...row.querySelectorAll('b')].map(b => Math.round(b.offsetTop))).size
  }));
  expect(board).toEqual({ text: EXAMPLE_IBAN, overflow: 0, lines: 1 });
});

test('copies the IBAN without spaces', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
    configurable: true, value: { writeText: async v => { window.copied = v; } }
  }));
  await tapCopy(page);
  await expect(page.locator('#copy')).toHaveClass(/copied/);
  expect(await page.evaluate(() => window.copied)).toBe(EXAMPLE_IBAN);
});

test('without clipboard access the IBAN is offered selected', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined }));
  await tapCopy(page);
  await expect(page.locator('#copy-msg')).toContainText(EXAMPLE_IBAN);
  expect(await page.evaluate(() => getSelection().toString())).toBe(EXAMPLE_IBAN);
});

test('no page scrolls sideways', async ({ page }) => {
  await page.goto('/');
  for (const name of PAGES) {
    await tab(page, name).click();
    await active(page, name);
    await page.waitForTimeout(300);
    expect(await page.locator(`#s-${name}`).evaluate(el => el.scrollWidth - el.clientWidth), name).toBe(0);
  }
});

test('reduced motion: everything is there and nothing keeps moving', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const name of PAGES.slice(1)) {
    await tab(page, name).click();
    await active(page, name);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length), name).toBe(0);
  }
  await expect(page.locator('#pass')).toBeVisible();
});

test('no serious accessibility violations on any page', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const name of PAGES) {
    await tab(page, name).click();
    await active(page, name);
    await page.waitForTimeout(400);
    const { violations } = await new AxeBuilder({ page }).include(`#s-${name}`).include('.tabs').analyze();
    expect(violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => `${v.id}: ${v.nodes[0].target}`), name).toEqual([]);
  }
});

test('works from the keyboard', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari does not tab to links unless the user enables it');
  await openForm(page);
  await page.locator('#nome').focus();
  await page.keyboard.type('Anna Verdi');
  await page.keyboard.press('Tab');
  await expect(page.locator('#att-si')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#att-no')).toBeChecked();
  await tab(page, 'regalo').focus();
  await page.keyboard.press('Enter');
  await active(page, 'regalo');
});
