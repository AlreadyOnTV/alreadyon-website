// Run after building _site; serve it only on a temporary loopback port.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../../_site');
async function assertCompactList(page, selector, count) {
  const items = page.locator(selector);
  assert.equal(await items.count(), count);
  const gaps = await items.evaluateAll(elements => elements.slice(1).map((element, index) =>
    element.getBoundingClientRect().top - elements[index].getBoundingClientRect().bottom
  ));
  assert.ok(gaps.every(gap => Math.abs(gap) < 1), `${selector} contains extra spacing: ${gaps}`);
}
const server = http.createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const file = path.resolve(root, pathname === '/' ? 'index.html' : pathname.slice(1));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    response.writeHead(404).end();
    return;
  }
  const type = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml' }[path.extname(file)] || 'application/octet-stream';
  response.writeHead(200, { 'Content-Type': type });
  fs.createReadStream(file).pipe(response);
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base + '/');
    const setup = page.getByRole('button', { name: 'Setup Guides' });
    const howto = page.getByRole('button', { name: 'How To' });
    assert.equal(await page.locator('header a[href="setup.html"], header a[href="how-to.html"]').count(), 0);
    await setup.hover();
    assert.equal(await setup.getAttribute('aria-expanded'), 'true');
    assert.equal(await page.locator('#setup-menu').isVisible(), true);
    await howto.hover();
    assert.equal(await setup.getAttribute('aria-expanded'), 'false');
    assert.equal(await howto.getAttribute('aria-expanded'), 'true');
    assert.equal(await page.locator('#how-to-menu').getByRole('link', { name: 'Install Apps' }).isVisible(), true);
    await page.mouse.move(0, 0);
    await setup.focus();
    await page.keyboard.press('Enter');
    assert.equal(await setup.getAttribute('aria-expanded'), 'true');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Server Install');
    await page.keyboard.press('Escape');
    assert.equal(await setup.getAttribute('aria-expanded'), 'false');
    assert.equal(await setup.evaluate(el => el === document.activeElement), true);
    await page.getByRole('link', { name: 'iPhone and Apple TV apps' }).click();
    await page.waitForURL('**/how-to-apps.html#apple');
    assert.match(await page.locator('#apple').innerText(), /internal TestFlight group/);
    assert.match(await page.locator('#apple').innerText(), /iOS 17.*tvOS 17/s);
    assert.equal(await page.getByRole('link', { name: 'Open a GitHub issue to request a TestFlight invite' }).getAttribute('href'),
      'https://github.com/AlreadyOnTV/AlreadyOn/issues/new?title=TestFlight%20invite%20request');
    await page.goto(base + '/how-to-guide.html');
    for (const id of ['watch', 'tv', 'switch-profile', 'profile', 'settings']) {
      const img = page.locator(`#${id} img`);
      await img.scrollIntoViewIfNeeded();
      await img.evaluate(el => el.decode());
      assert.equal(await img.evaluate(el => el.naturalWidth > 0), true);
    }
    await page.getByRole('button', { name: 'Enlarge the Profile screenshot' }).click();
    assert.equal(await page.getByRole('dialog').isVisible(), true);
    await page.getByRole('button', { name: 'Close screenshot' }).click();
    await page.goto(base + '/guides.html#android');
    await page.waitForURL('**/how-to-apps.html');
    await page.goto(base + '/how-to-guide.html#updates');
    await page.waitForURL('**/how-to-apps.html#updates');
    await page.goto(base + '/technical.html#tls');
    await page.waitForURL('**/how-to-server.html#tls');
    await page.goto(base + '/setup-server.html');
    assert.equal(await page.getByRole('tab', { name: 'Windows', exact: true }).getAttribute('aria-selected'), 'true');
    assert.equal(await page.locator('#windows-install').isVisible(), true);
    assert.equal(await page.locator('#install').isVisible(), false);
    assert.equal(await page.locator('#windows-download').getByRole('link', { name: 'Latest Stable release', exact: true }).getAttribute('href'),
      'https://github.com/AlreadyOnTV/AlreadyOn/releases/latest');
    assert.match(await page.locator('#windows-download').innerText(), /windows-x64\.exe/);
    assert.doesNotMatch(await page.locator('#windows-download').textContent(), /not available yet|upcoming installer/);
    assert.match(await page.locator('#windows-install').innerText(), /installers are currently\s+unsigned/);
    await page.getByRole('tab', { name: 'Windows', exact: true }).focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.getByRole('tab', { name: 'Linux', exact: true }).getAttribute('aria-selected'), 'true');
    assert.match(await page.locator('#download').innerText(), /Linux \.deb Installer.*Linux \.rpm Installer/s);
    assert.equal(await page.locator('#setup h2').textContent(), '3. Setup Alreadyon');
    await assertCompactList(page, '#install ul > li', 4);
    await assertCompactList(page, '#setup ol > li', 8);
    await page.reload();
    assert.equal(await page.locator('#install').isVisible(), true);
    await page.goto(base + '/setup-server.html#install');
    assert.equal(await page.locator('#install').isVisible(), true, 'Existing Linux bookmarks must reveal the Linux tab');
    await page.goto(base + '/setup-server.html#windows-setup');
    assert.equal(await page.locator('#windows-setup').isVisible(), true);
    await page.getByRole('link', { name: 'opt-in native updates' }).click();
    await page.waitForURL('**/how-to-server.html#windows-updates');
    assert.match(await page.locator('#updates').innerText(), /enable-native-updates/);
    assert.equal((await page.request.get(base + '/setup.html')).status(), 404);
    assert.equal((await page.request.get(base + '/how-to.html')).status(), 404);
    assert.deepEqual(errors, []);
    for (const width of [320, 390]) {
      const mobile = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true });
      const tab = await mobile.newPage();
      await tab.goto(base + '/how-to-guide.html');
      const button = tab.getByRole('button', { name: 'How To' });
      await button.tap();
      assert.equal(await button.getAttribute('aria-expanded'), 'true');
      const menu = tab.locator('#how-to-menu');
      const box = await menu.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width, `Dropdown must fit viewport ${width}: ${JSON.stringify(box)}`);
      await menu.getByRole('link', { name: 'Install Apps' }).tap();
      await tab.waitForURL('**/how-to-apps.html');
      assert.equal(await tab.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
      await tab.goto(base + '/setup-server.html');
      assert.equal(await tab.locator('#windows-install').isVisible(), true);
      assert.equal(await tab.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
      await tab.getByRole('tab', { name: 'Linux', exact: true }).tap();
      await assertCompactList(tab, '#install ul > li', 4);
      await assertCompactList(tab, '#setup ol > li', 8);
      await mobile.close();
    }
    const footerLinks = [
      ['Report an Issue', 'https://github.com/AlreadyOnTV/AlreadyOn/issues/new/choose'],
      ['Source on GitHub', 'https://github.com/AlreadyOnTV/AlreadyOn'],
      ['Releases & Downloads', 'https://github.com/AlreadyOnTV/AlreadyOn/releases'],
      ['Ask for Help', 'help.html'],
    ];
    const contentPages = fs.readdirSync(root).filter(name =>
      name.endsWith('.html') && !['guides.html', 'technical.html'].includes(name));
    for (const name of contentPages) {
      await page.goto(`${base}/${name}`);
      const links = await page.locator('footer a').evaluateAll(elements =>
        elements.map(element => [element.textContent.trim(), element.getAttribute('href')]));
      assert.deepEqual(links, footerLinks, `Footer links on ${name}`);
      assert.doesNotMatch(await page.locator('footer').textContent(), /Open source · GPL-3\.0 · Bring your own media\./);
    }
    console.log('PASS: desktop hover, keyboard and ARIA; mobile touch/layout; redirects; screenshots; deleted indexes.');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
