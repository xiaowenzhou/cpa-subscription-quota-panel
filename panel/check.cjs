// Exercise the actual release bundle in a fresh browser with a mock v8 connection.
const { readFileSync } = require('node:fs');
const { randomBytes } = require('node:crypto');
const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');

async function check() {
  const origin = 'https://cpa.invalid';
  const html = readFileSync('dist/management.html');
  const id = 'subscription-quota';
  const base = '/v8/management';
  const accounts = '/plugins/' + id + '/accounts';
  const scoped = '/plugin-routes/' + id + accounts;
  const quota = '/plugins/' + id + '/quota';
  const key = randomBytes(16).toString('hex');
  const plugin = {
    id,
    enabled: true,
    registered: true,
    effective_enabled: true,
    supports_quota: true,
    quota_provider: id,
    runtime_generation: 123456789,
    artifact_sha256: 'a'.repeat(64),
    management_routes: [{ method: 'GET', path: '/v0/management' + accounts }],
    menus: [{ menu: 'Subscriptions', path: '/v0/resource/plugins/subscription-quota/dashboard' }],
  };
  const channels = [
    ['Vercel AI Gateway', 'Vercel Token Pass', 'monthly', 0.894061],
    ['OpenCode Go', 'OpenCode Go', 'weekly', 0.75],
    ['Command Code', 'Command Code GOAT', '5h', 0.52],
  ].map(([vendor, plan, window, remainingFraction], i) => ({
    vendor,
    plan,
    window,
    remainingFraction,
    auth_index: String(i + 1).repeat(16),
  }));
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_BIN,
    headless: true,
    args: [
      '--disable-background-networking',
      '--disable-gpu',
      ...(process.env.CHROME_NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
    ],
  });
  try {
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    const errors = [];
    let synced = 0,
      fetched = 0,
      live = channels;
    page.on('pageerror', (error) => errors.push(error.name));
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.protocol === 'data:' || url.protocol === 'blob:') return request.continue();
      if (url.origin !== origin) return request.abort();
      if (url.pathname === '/management.html') {
        return request.respond({
          status: 200,
          contentType: 'text/html; charset=utf-8',
          body: html,
        });
      }
      if (!url.pathname.startsWith(base + '/')) return request.abort();
      const path = url.pathname.slice(base.length);
      const headers = request.headers();
      const reply = (data, status = 200) =>
        request.respond({
          status,
          contentType: 'application/json',
          headers: {
            'x-cpa-support-plugin': 'true',
            'x-cpa-version': '8.1.29',
            'cache-control': 'no-store',
          },
          body: JSON.stringify(data),
        });
      if (headers.authorization !== 'Bearer ' + key || request.url().includes(key)) {
        errors.push('authentication');
        return reply({}, 401);
      }
      if (path === '/config')
        return reply({ management: {}, plugins: { enabled: true }, 'api-keys': {} });
      if (path === '/credentials') return reply({ files: [] });
      if (path === '/plugins') return reply({ plugins_enabled: true, plugins: [plugin] });
      if (path === scoped && request.method() === 'GET') {
        if (
          headers['x-cpa-plugin-generation'] !== String(plugin.runtime_generation) ||
          headers['x-cpa-plugin-sha256'] !== plugin.artifact_sha256
        ) {
          errors.push('route binding');
          return reply({}, 409);
        }
        synced++;
        return reply({ accounts: live.map(({ vendor, auth_index }) => ({ vendor, auth_index })) });
      }
      if (path === quota && request.method() === 'POST') {
        const index = JSON.parse(request.postData()).auth_index;
        const channel = live.find((c) => c.auth_index === index);
        if (!channel) return reply({}, 404);
        const { plan, window, remainingFraction } = channel;
        fetched++;
        return reply({
          subscription: { plan },
          groups: [{ displayName: plan, buckets: [{ window, remainingFraction }] }],
        });
      }
      return reply({}, 404);
    });
    page.setDefaultTimeout(15000);
    await page.goto(origin + '/management.html#/quota');
    await page.waitForSelector('input[type=password]', { visible: true });
    assert.equal(fetched + synced, 0);
    await page.type('input[type=password]', key);
    await page.click('button[type=submit]');
    const ready = () =>
      ['Vercel Token Pass', 'OpenCode Go', 'Command Code GOAT', '89.41%', '75%', '52%'].every(
        (item) => document.body.innerText.includes(item),
      );
    await page.waitForFunction(ready);
    assert.equal(fetched, 3);
    live = channels.slice(1);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => !document.body.innerText.includes('Vercel Token Pass'));
    live = channels;
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(ready);
    assert.equal(fetched, 4);
    await page.evaluate(() => {
      location.hash = '#/plugin-pages/subscription-quota/0';
    });
    await page.waitForFunction(() => location.hash === '#/quota?tab=plugin');
    await page.waitForFunction(ready);
    assert.equal(await page.$('iframe, input[type=password]'), null);
    assert.deepEqual(errors, []);
    console.log('PASS single login, quota cards, index refresh and plugin menu');
  } finally {
    await browser.close();
  }
}
check().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
