import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const PHONE = { width: 360, height: 740 };
const SIZES = [PHONE, { width: 768, height: 1024 }, { width: 1440, height: 900 }];
const pins = (page) => page.locator('.maplibregl-marker button');
const mapReady = (page) => expect(pins(page).first()).toBeVisible({ timeout: 20_000 });
const noSidewaysScroll = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

for (const viewport of SIZES) {
  test.describe(`${viewport.width}px`, () => {
    test.use({ viewport });

    test('every page shows 14 jobs without sideways scrolling or errors', async ({ page }) => {
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto('/');
      await mapReady(page);
      await expect(page.getByText('14 jobs', { exact: true })).toBeVisible();
      await noSidewaysScroll(page);
      await page.goto('/jobs/');
      await expect(page.getByRole('heading', { level: 2 }).filter({ visible: true })).toHaveCount(14);
      await noSidewaysScroll(page);
      await page.goto('/dashboard/');
      await expect(page.locator('dl dd').first()).toHaveText('14');
      await expect(page.locator('tbody tr')).toHaveCount(14);
      await noSidewaysScroll(page);
      expect(errors).toEqual([]);
    });

    test('opens a job, tracks it and keeps it after a reload', async ({ page }) => {
      await page.goto('/?job=jobthai-1974759');
      const detail = page.getByRole('article');
      await expect(detail.getByRole('heading', { name: 'AI Engineer' })).toBeVisible();
      await detail.getByRole('combobox', { name: /Status for/ }).selectOption('applied');
      await detail.getByLabel('Notes').fill('Call HR');
      await expect(detail.getByLabel('Applied on')).not.toHaveValue('');
      await page.reload();
      await expect(page.getByRole('combobox', { name: /Status for/ })).toHaveValue('applied');
      await expect(page.getByLabel('Notes')).toHaveValue('Call HR');
      await page.goto('/dashboard/');
      await expect(page.locator('dl dd').nth(1)).toHaveText('1');
    });
  });
}

test.describe('desktop', () => {
  test.use({ viewport: SIZES[2] });

  test('map pins cover all jobs and the shared address offers both jobs', async ({ page }) => {
    await page.goto('/?job=jobthai-1974717');
    await mapReady(page);
    const shared = page.getByRole('button', { name: '2 jobs at Chit Lom, Pathum Wan' });
    await shared.click({ timeout: 10_000 });
    await page.locator('.maplibregl-marker').getByRole('button', { name: 'AI Pipeline Engineer' }).click();
    await expect(page).toHaveURL(/jobthai-1974720/);
    await expect(page.getByRole('article')).toContainText('AI Pipeline Engineer');
  });

  test('zooms with buttons, wheel and drag', async ({ page }) => {
    await page.goto('/');
    await mapReady(page);
    const positions = () => pins(page).evaluateAll((list) => list.map((pin) => { const { x, y } = pin.getBoundingClientRect(); return [pin.ariaLabel, Math.round(x), Math.round(y)]; }));
    const start = await positions();
    await page.mouse.move(800, 300);
    await page.mouse.down();
    await page.mouse.move(700, 380, { steps: 8 });
    await page.mouse.up();
    await expect.poll(positions).not.toEqual(start);
    await page.waitForTimeout(800);
    const dragged = await positions();
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await expect.poll(positions).not.toEqual(dragged);
    await page.waitForTimeout(800);
    const zoomed = await positions();
    await page.mouse.move(700, 380);
    await page.mouse.wheel(0, -400);
    await expect.poll(positions).not.toEqual(zoomed);
  });

  test('labels estimates and approximate places, and puts CPF in Nong Chok', async ({ page }) => {
    await page.goto('/?job=jobthai-1974184');
    const detail = page.getByRole('article');
    await expect(detail).toContainText('Nong Chok · Approximate location');
    await expect(detail).toContainText('Estimate');
    await expect(detail).toContainText('Estimated salary per month');
    await page.goto('/jobs/');
    const unlabelled = await page.locator('li.card').evaluateAll((cards) => cards.filter((card) => card.textContent.includes('฿') && !/Posted|Estimate/.test(card.textContent)).length);
    expect(unlabelled).toBe(0);
  });

  test('shows the transit lines, hides one or all of them and remembers the choice', async ({ page }) => {
    const drawn = (count) => expect(page.locator('[data-transit-lines]')).toHaveAttribute('data-transit-lines', String(count), { timeout: 30_000 });
    await page.goto('/');
    await drawn(10);
    await page.getByRole('button', { name: 'Transit lines' }).click();
    const panel = page.getByRole('group', { name: 'Transit lines' });
    await expect(panel.getByRole('checkbox')).toHaveCount(10);
    await panel.getByRole('checkbox', { name: 'MRT Pink Line' }).uncheck();
    await drawn(9);
    await page.reload();
    await drawn(9);
    await page.getByRole('button', { name: 'Transit lines' }).click();
    await page.getByRole('switch', { name: 'Show transit lines' }).click();
    await drawn(0);
    await page.getByRole('switch', { name: 'Show transit lines' }).click();
    await drawn(9);
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
  });

  test('keeps the transit lines after the theme changes', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    const map = page.locator('[data-transit-lines="10"]');
    await expect(map).toBeVisible({ timeout: 30_000 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('[data-transit-lines="0"]')).toBeAttached();
    await expect(map).toBeVisible({ timeout: 30_000 });
  });

  test('shows the nearest station with its logo in the job details', async ({ page }) => {
    await page.goto('/?job=jobthai-1974717');
    const nearest = page.getByRole('article').getByRole('paragraph').filter({ hasText: 'Nearest station' });
    await expect(nearest).toContainText('Chit Lom');
    await expect(nearest).toContainText(/\d m straight line/);
    await expect(nearest.getByRole('img', { name: 'BTS Sukhumvit Line' })).toBeVisible();
  });

  test('resets to the whole city, facing north in 2D', async ({ page }) => {
    await page.goto('/?job=jobthai-1974717');
    await mapReady(page);
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: 'Switch to 3D' }).click();
    await expect(page.getByRole('slider', { name: 'Tilt' })).toHaveValue('50');
    await page.getByRole('slider', { name: 'Turn the map' }).fill('90');
    await expect(page.getByRole('button', { name: /faces east/ })).toBeVisible();
    await page.getByRole('button', { name: 'Show all of Bangkok' }).click();
    await expect(page.getByRole('button', { name: 'Switch to 3D' })).toBeVisible();
    await expect(page.getByRole('slider', { name: 'Turn the map' })).toHaveValue('0');
    // Every pin, from Nong Chok to Rama 3, is between the two panels and on the screen.
    await expect.poll(() => pins(page).evaluateAll((list) => list.every((pin) => { const box = pin.getBoundingClientRect(); return box.left > 0 && box.right < window.innerWidth && box.top > 0 && box.bottom < window.innerHeight; }))).toBe(true);
    expect((await pins(page).count())).toBeGreaterThan(5);
  });

  test('tilts with the slider and keeps pins upright, grouped and clickable', async ({ page }) => {
    await page.goto('/');
    await mapReady(page);
    await page.waitForTimeout(500);
    const names = () => pins(page).evaluateAll((list) => list.map((pin) => pin.ariaLabel).sort());
    const before = await names();
    await page.getByRole('button', { name: 'Switch to 3D' }).click();
    const tilt = page.getByRole('slider', { name: 'Tilt' });
    await expect(tilt).toHaveValue('50');
    await tilt.fill('30');
    await expect(tilt).toHaveValue('30');
    await page.getByRole('slider', { name: 'Turn the map' }).fill('60');
    expect(await names()).toEqual(before);
    const sizes = await pins(page).evaluateAll((list) => list.map((pin) => { const box = pin.getBoundingClientRect(); return [Math.round(box.width), Math.round(box.height)]; }));
    for (const [width, height] of sizes) expect(width).toBe(height);
    // Pins under a side panel cannot be clicked, so pick one that is in the open part of the map.
    const open = await pins(page).evaluateAll((list) => list.findIndex((pin) => {
      const box = pin.getBoundingClientRect();
      return pin.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    }));
    expect(open).toBeGreaterThanOrEqual(0);
    await pins(page).nth(open).click();
    await expect(page.getByRole('article').or(page.getByText(/jobs at/))).toBeVisible();
    await page.getByRole('button', { name: 'Switch to 2D' }).click();
    await expect(tilt).toHaveCount(0);
    await page.getByRole('button', { name: 'Switch to 3D' }).click();
    await expect(tilt).toHaveValue('30');
  });

  test('turns by dragging the map or the compass and settles on north', async ({ page }) => {
    await page.goto('/');
    await mapReady(page);
    await page.waitForTimeout(500);
    const slider = page.getByRole('slider', { name: 'Turn the map' });
    const bearing = async () => Number(await slider.inputValue());
    await page.mouse.move(800, 400);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(950, 400, { steps: 10 });
    await page.mouse.up({ button: 'right' });
    await expect.poll(async () => Math.abs(await bearing())).toBeGreaterThan(20);
    await expect(page.getByRole('button', { name: 'Switch to 3D' })).toBeVisible();
    await page.waitForTimeout(800);

    const compass = page.getByRole('button', { name: /^Face north/ });
    await compass.click();
    await expect.poll(bearing).toBe(0);
    await page.waitForTimeout(600);
    const box = await compass.boundingBox();
    const at = (degrees, radius = 18) => [box.x + box.width / 2 + radius * Math.sin((degrees * Math.PI) / 180), box.y + box.height / 2 - radius * Math.cos((degrees * Math.PI) / 180)];
    await page.mouse.move(...at(0));
    await page.mouse.down();
    for (let angle = 5; angle <= 90; angle += 5) await page.mouse.move(...at(angle));
    await expect.poll(async () => Math.abs((await bearing()) + 90)).toBeLessThanOrEqual(2);
    for (let angle = 85; angle >= 5; angle -= 5) await page.mouse.move(...at(angle));
    await expect.poll(bearing).toBe(0);
    await page.mouse.up();
    await expect.poll(bearing).toBe(0);

    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect.poll(bearing).toBe(2);
  });

  test('turns with a trackpad twist where the browser reports it', async ({ page }) => {
    await page.goto('/');
    await mapReady(page);
    await page.waitForTimeout(500);
    const twist = (steps) => page.locator('.maplibregl-canvas-container').evaluate((element, list) => {
      const send = (type, rotation) => element.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { rotation, scale: 1, clientX: 800, clientY: 400 }));
      send('gesturestart', 0);
      for (const rotation of list) send('gesturechange', rotation);
      send('gestureend', list.at(-1));
    }, steps);
    const slider = page.getByRole('slider', { name: 'Turn the map' });
    await twist([2, 5]);
    await expect(slider).toHaveValue('0');
    await twist([5, 20, 48]);
    await expect(slider).toHaveValue('-40');
    await twist([-10, -30, -45]);
    await expect(slider).toHaveValue('0');
  });

  test('keeps pins under the job details and brings the selected pin back to the middle', async ({ page }) => {
    await page.goto('/?job=jobthai-1974720');
    await mapReady(page);
    const details = page.getByRole('region', { name: 'Job details' });
    await expect(details).toBeVisible();
    const box = await details.boundingBox();
    const covered = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.maplibregl-marker') !== null, { x: box.x + 24, y: box.y + 200 });
    expect(covered).toBe(false);
    // The visible map lies between the job list (left 392 px) and the details (right 424 px), below the header (72 px).
    const middle = { x: 392 + (1440 - 392 - 424) / 2, y: 72 + (900 - 72 - 16) / 2 };
    const pin = page.locator('.maplibregl-marker').filter({ has: page.locator('button.size-12') });
    // The selected pin may not be drawn yet; keep polling until it is.
    const offset = async () => { const b = await pin.boundingBox(); return b ? Math.hypot(b.x + b.width / 2 - middle.x, b.y + b.height / 2 - middle.y) : Infinity; };
    await expect.poll(offset).toBeLessThan(8);
    await page.mouse.move(700, 450);
    await page.mouse.down();
    await page.mouse.move(400, 300, { steps: 8 });
    await page.mouse.up();
    await expect.poll(offset).toBeGreaterThan(100);
    await page.getByRole('button', { name: 'Show the selected job on the map' }).click();
    await expect.poll(offset).toBeLessThan(8);
  });

  test('ignores an unknown job id', async ({ page }) => {
    await page.goto('/?job=does-not-exist');
    await mapReady(page);
    await expect(page.getByRole('article')).toHaveCount(0);
  });

  test('labels posting age and hides expired postings', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-02-15T10:00:00+07:00'));
    await page.goto('/jobs/');
    await expect(page.locator('li.card').getByText('Likely expired')).toHaveCount(8);
    await page.getByRole('button', { name: 'More filters' }).click();
    await page.getByLabel('Posting age').selectOption('current');
    await expect(page.locator('li.card')).toHaveCount(6);
    await page.goto('/?job=jobthai-1974759');
    const detail = page.getByRole('article');
    await expect(detail.getByText('Updated 18 Dec 2026 (59 days ago)')).toBeVisible();
    await expect(detail.getByText('Aging', { exact: true })).toBeVisible();
  });

  test('filters, shows an empty state and clears it', async ({ page }) => {
    await page.goto('/jobs/');
    await page.getByRole('button', { name: /^Open/ }).click();
    await expect(page.locator('li.card')).toHaveCount(6);
    await page.getByRole('searchbox').fill('zzzz');
    await expect(page.getByText('No jobs match these filters.')).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.locator('li.card')).toHaveCount(14);
  });

  test('follows the system theme until the user chooses one', async ({ page }) => {
    const styles = [];
    page.on('request', (request) => { if (request.url().includes('/styles/')) styles.push(request.url().split('/').pop()); });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await mapReady(page);
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).not.toHaveClass(/dark/);
    await expect.poll(() => styles).toEqual(['dark', 'positron']);
    await page.getByRole('button', { name: 'Settings' }).first().click();
    await page.getByText('Dark', { exact: true }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);
  });

  test('moves a backup to another device and rejects a broken file', async ({ page, browser, baseURL }) => {
    await page.goto('/?job=jobthai-1974759');
    await page.getByRole('combobox', { name: /Status for/ }).selectOption('interview');
    await page.getByLabel('Interview').fill('2099-01-12T10:00');
    await page.getByRole('button', { name: 'Settings' }).first().click();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export' }).click();
    const file = await (await download).path();
    expect(JSON.parse(await readFile(file, 'utf8')).applications['jobthai-1974759'].status).toBe('interview');

    const other = await (await browser.newContext({ baseURL, viewport: SIZES[2] })).newPage();
    await other.goto('/dashboard/');
    await other.getByRole('button', { name: 'Settings' }).first().click();
    await other.locator('input[type=file]').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{oops') });
    await expect(other.getByText('Nothing was changed.')).toBeVisible();
    await other.locator('input[type=file]').setInputFiles({ name: 'ok.json', mimeType: 'application/json', buffer: await readFile(file) });
    await expect(other.getByText('Imported 1 record.')).toBeVisible();
    await other.getByRole('button', { name: 'Close settings' }).click();
    await expect(other.locator('dl dd').nth(2)).toHaveText('1');
    await expect(other.getByText('Interview · Ricoh (Thailand)')).toBeVisible();
  });

  test('sets home on the map and shows straight-line distances', async ({ page }) => {
    await page.goto('/');
    await mapReady(page);
    await page.getByRole('button', { name: 'Settings' }).first().click();
    await page.getByRole('button', { name: 'Set on map' }).click();
    await expect(page.getByText('Tap the map to set your home.')).toBeVisible();
    await page.mouse.click(1200, 800);
    await expect(page.getByRole('img', { name: 'Home' })).toBeVisible();
    await expect(page.getByText(/km straight line/).first()).toBeVisible();
  });

  test('shows the train fare from home and the cost per month', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('jobpin:v1', JSON.stringify({ version: 1, home: { lat: 13.8026, lng: 100.5538 }, applications: {} }));
      window.localStorage.setItem('jobpin:work-days', '5');
    });
    await page.goto('/?job=jobthai-1974720');
    const commute = page.getByRole('region', { name: 'Commute by train' });
    await expect(commute.getByText('Cheapest route', { exact: true })).toBeVisible();
    await expect(commute.getByText('Mo Chit → Chit Lom')).toBeVisible();
    await expect(commute.getByText('Per month')).toBeVisible();
    const month = commute.locator('dd').nth(2);
    const five = await month.textContent();
    await commute.getByLabel('Work days per week').selectOption('6');
    await expect(month).not.toHaveText(five);
  });

  test('asks for a home before showing the train fare', async ({ page }) => {
    await page.goto('/?job=jobthai-1974720');
    await expect(page.getByRole('region', { name: 'Commute by train' }).getByRole('link', { name: 'Set home on map' })).toBeVisible();
  });

  test('keeps the list working when the map cannot load', async ({ page }) => {
    await page.route('https://tiles.openfreemap.org/**', (route) => route.abort());
    await page.goto('/');
    await expect(page.getByText('The map could not load.')).toBeVisible();
    await page.getByRole('button', { name: /ETDA/ }).click();
    await expect(page.getByRole('article')).toContainText('ETDA');
    await page.unroute('https://tiles.openfreemap.org/**');
    await page.getByRole('button', { name: 'Try again' }).click();
    await mapReady(page);
  });

  test('says that the map is loading when the map server is slow', async ({ page }) => {
    await page.route('https://tiles.openfreemap.org/**', () => {});
    await page.goto('/');
    await expect(page.getByText('Loading map')).toBeVisible();
    await expect(page.getByText('Still loading the map. You can use the job list now.')).toBeVisible({ timeout: 12_000 });
  });

  test('warns when site storage is blocked', async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }); });
    await page.goto('/jobs/');
    await expect(page.getByText('This browser blocks site storage.')).toBeVisible();
    await expect(page.locator('li.card')).toHaveCount(14);
  });

  test('names icon buttons in a tooltip on hover and keyboard focus', async ({ page }) => {
    const tip = page.locator('[data-tooltip]');
    const inWindow = async () => {
      const box = await tip.boundingBox();
      const size = page.viewportSize();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    };
    await page.goto('/');
    await mapReady(page);

    await page.getByRole('button', { name: 'Zoom in' }).hover();
    await expect(tip).toHaveText('Zoom in');
    await inWindow();
    const zoomIn = await page.getByRole('button', { name: 'Zoom in' }).boundingBox();
    expect((await tip.boundingBox()).x + (await tip.boundingBox()).width).toBeLessThanOrEqual(zoomIn.x);
    await page.mouse.move(700, 450);
    await expect(tip).toHaveCount(0);

    await page.getByRole('button', { name: 'Settings' }).hover();
    await expect(tip).toHaveText('Settings');
    await inWindow();
    await page.keyboard.press('Escape');
    await expect(tip).toHaveCount(0);

    // An open menu hides its button's tip.
    await page.getByRole('button', { name: 'Transit lines' }).click();
    await page.getByRole('button', { name: 'Transit lines' }).hover();
    await page.waitForTimeout(600);
    await expect(tip).toHaveCount(0);
    await page.keyboard.press('Escape');

    await page.getByRole('searchbox', { name: 'Search jobs' }).focus();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'More filters' })).toBeFocused();
    await expect(tip).toHaveText('More filters');
    await page.keyboard.press('Tab');
    await expect(tip).toHaveCount(0);

    await page.getByRole('button', { name: 'Settings' }).click();
    const close = page.getByRole('dialog').getByRole('button', { name: 'Close settings' });
    await close.hover();
    await expect(page.getByRole('dialog').locator('[data-tooltip]')).toHaveText('Close');
  });
});

test.describe('phone', () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });

  test('draws the map and keeps its attribution visible', async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto('/');
    await expect(page.locator('[data-map-state=ready]')).toBeVisible({ timeout: 100_000 });
    const attribution = await page.locator('.maplibregl-ctrl-attrib').boundingBox();
    const sheet = await page.getByRole('region', { name: 'Job list' }).boundingBox();
    expect(attribution.y + attribution.height).toBeLessThanOrEqual(sheet.y);
    const compass = await page.getByRole('button', { name: /^Face north/ }).boundingBox();
    expect(compass.y + compass.height).toBeLessThanOrEqual(attribution.y);
    expect(compass.x + compass.width).toBeGreaterThan(PHONE.width - 20);
  });

  test('the sheet expands, collapses and drags, and Back closes a job', async ({ page }) => {
    await page.goto('/');
    await mapReady(page);
    const sheet = page.getByRole('region', { name: 'Job list' });
    const height = async () => (await sheet.boundingBox()).height;
    const half = await height();
    await page.getByRole('button', { name: 'Expand panel' }).click();
    await expect.poll(height).toBeGreaterThan(half + 100);
    await page.getByRole('button', { name: 'Collapse panel' }).click();
    await expect.poll(height).toBe(148);
    const handle = await page.getByRole('button', { name: 'Expand panel' }).boundingBox();
    await page.mouse.move(180, handle.y + 10);
    await page.mouse.down();
    await page.mouse.move(180, 330, { steps: 6 });
    await page.mouse.up();
    await expect.poll(async () => Math.abs((await height()) - half)).toBeLessThan(3);
    await page.getByRole('button', { name: /Ricoh/ }).last().click();
    await expect(page.getByRole('article')).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('article')).toHaveCount(0);
  });
});
