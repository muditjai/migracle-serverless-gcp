const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page, baseURL }) => {
  // Keep tests away from real lead storage, notification email, and ad reporting.
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).origin === new URL(baseURL).origin) {
      await route.continue();
    } else {
      await route.abort();
    }
  });
});

for (const path of ['/', '/blog/', '/blog/ai-native-cloud-cost-optimization/']) {
  test(`footer opens the privacy policy from ${path}`, async ({ page }) => {
    await page.goto(path);
    if (path.startsWith('/blog/')) {
      await expect(page.locator('#blogRoot h1')).toBeVisible();
    }
    await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy Policy' }).click();
    await expect(page).toHaveURL(/\/privacy\.html$/);
    await expect(page.getByRole('heading', { name: 'Privacy Policy', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
    await expect(page.getByRole('link', { name: 'mudit@migracle.com' }).first()).toBeVisible();
  });
}

test('homepage omits blog navigation and both form privacy notices but keeps the footer link', async ({ page }) => {
  const requestedScripts = [];
  page.on('request', request => {
    if (request.resourceType() === 'script') requestedScripts.push(request.url());
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Contact Us' })).toBeVisible();
  await expect(page.locator('header a[href="/blog/"]')).toHaveCount(0);
  await expect(page.locator('header a.logo')).toHaveAttribute('href', '#');
  await expect(page.getByRole('region', { name: 'Introduction' }).getByRole('link', { name: 'Privacy Policy' })).toHaveCount(0);
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy.html');
  await page.getByRole('button', { name: 'Contact Us' }).click();
  await expect(page.getByPlaceholder('Your name', { exact: true })).toBeVisible();
  await expect(page.locator('#contactModal a[href="/privacy.html"]')).toHaveCount(0);
  const applicationScripts = requestedScripts.map(url => new URL(url).pathname).filter(path => path.startsWith('/dist/'));
  expect(applicationScripts).toEqual(['/dist/bundle.js']);
});

test('privacy policy remains readable without JavaScript on mobile', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
  const page = await context.newPage();
  await page.goto(`${baseURL}/privacy.html`);
  await expect(page.getByRole('heading', { name: 'Privacy Policy', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your choices and rights' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await context.close();
});

test('pages load GTM without a standalone Analytics tag', async ({ page }) => {
  for (const path of ['/', '/blog/', '/blog/ai-native-cloud-cost-optimization/', '/privacy.html']) {
    await page.goto(path);
    const scripts = await page.locator('script[src]').evaluateAll(elements => elements.map(element => element.src));
    expect(scripts.filter(src => src.includes('GTM-MKDZ94VL'))).toHaveLength(1);
    expect(scripts.some(src => src.includes('/gtag/js'))).toBe(false);
    expect(await page.evaluate(() => typeof window.gtag)).toBe('function');
  }
});

async function fillForm(page, formName) {
  if (formName === 'contact_form') {
    await page.getByRole('button', { name: 'Contact Us' }).click();
    await page.getByPlaceholder('Your name', { exact: true }).fill('Test Visitor');
    await page.getByPlaceholder('Your email', { exact: true }).fill('visitor@example.invalid');
    await page.getByPlaceholder('Your message', { exact: true }).fill('A test enquiry.');
    return page.locator('#contactModal button[type="submit"]');
  }
  await page.getByPlaceholder('Your email...', { exact: true }).fill('visitor@example.invalid');
  return page.locator('#subscriptionForm button[type="submit"]');
}

for (const [formName, endpoint] of [['contact_form', 'contactHandler'], ['estimate_form', 'subscribeHandler']]) {
  test(`${formName} records one lead only after success and omits personal data`, async ({ page }) => {
    let releaseResponse;
    const responseGate = new Promise(resolve => { releaseResponse = resolve; });
    await page.route(`**/${endpoint}`, async route => {
      await responseGate;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ message: 'Success', id: 'test-lead' }) });
    });
    await page.goto('/');
    await page.evaluate(() => window.dataLayer.push({ ecommerce: { value: 20 }, user_data: { email_address: 'old@example.invalid' } }));
    const submit = await fillForm(page, formName);
    await submit.click();
    await expect(submit).toBeDisabled();
    expect(await page.evaluate(() => window.dataLayer.filter(entry => entry.event === 'generate_lead'))).toEqual([]);

    const dialogPromise = page.waitForEvent('dialog');
    releaseResponse();
    const dialog = await dialogPromise;
    expect(dialog.message()).toContain('Thank you');
    await dialog.accept();
    const events = await page.evaluate(() => window.dataLayer);
    const leadEvents = events.filter(entry => entry.event === 'generate_lead');
    expect(leadEvents).toEqual([{ event: 'generate_lead', form_name: formName }]);
    const leadIndex = events.findIndex(entry => entry.event === 'generate_lead');
    expect(events[leadIndex - 1]).toEqual({ ecommerce: null, user_data: null });
  });

  test(`${formName} does not report a lead when submission fails`, async ({ page }) => {
    await page.route(`**/${endpoint}`, route => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Test failure' }) }));
    await page.goto('/');
    const submit = await fillForm(page, formName);
    const dialogPromise = page.waitForEvent('dialog');
    const clickPromise = submit.click();
    const dialog = await dialogPromise;
    expect(dialog.message()).toContain('Test failure');
    await dialog.accept();
    await clickPromise;
    expect(await page.evaluate(() => window.dataLayer.filter(entry => entry.event === 'generate_lead'))).toEqual([]);
  });
}

test('a tracking error does not turn a saved lead into a failed form submission', async ({ page }) => {
  await page.route('**/subscribeHandler', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"message":"Success"}' }));
  await page.goto('/');
  const submit = await fillForm(page, 'estimate_form');
  await page.evaluate(() => { window.dataLayer.push = () => { throw new Error('Tracking unavailable'); }; });
  const dialogPromise = page.waitForEvent('dialog');
  const clickPromise = submit.click();
  const dialog = await dialogPromise;
  expect(dialog.message()).toContain('Thank you');
  await dialog.accept();
  await clickPromise;
  await expect(page.getByPlaceholder('Your email...', { exact: true })).toHaveValue('');
});
