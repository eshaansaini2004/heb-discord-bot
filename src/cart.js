const { launchBrowser, newContext } = require('./browser');
const { getSecret } = require('./secrets');
const { getStore } = require('./store');

async function addItemsToCart(items) {
  const session = await getSecret('heb-bot/session');
  if (!session) throw new Error('No saved session. Use /login first.');

  const { storeUrl } = await getStore();

  const browser = await launchBrowser();
  const context = await newContext(browser, session.cookies);
  const page = await context.newPage();

  // Set store so curbside picks the right location
  await page.goto(storeUrl, {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });
  await page.waitForTimeout(1500);

  // Verify session is still valid — if "Sign in" is visible, cookies are expired
  const signInLink = page.getByRole('link', { name: /Sign in/i });
  if (await signInLink.count() > 0) {
    await browser.close();
    throw new Error('Session expired. Use /login + /otp to re-authenticate.');
  }

  // Click "Make my H-E-B" if present
  try {
    const btn = page.getByRole('button', { name: /Make my (H-E-B|store)|Shop this store/i });
    if (await btn.count() > 0) {
      await btn.first().click();
      await page.waitForTimeout(1000);
    }
  } catch {}

  const results = [];

  for (const item of items) {
    try {
      await page.goto(`https://www.heb.com/search?q=${encodeURIComponent(item)}`, {
        waitUntil: 'domcontentloaded',
        timeout: 30000,
      });
      await page.waitForTimeout(2000);

      // Get the first add-to-cart button (logged-in version)
      const addBtn = page.getByRole('button', { name: 'Add to cart' }).first();

      if (await addBtn.count() === 0) {
        results.push({ item, status: 'not_found' });
        continue;
      }

      // Grab product name scoped to the same tile as the add button
      const productName = await addBtn.evaluate(btn => {
        const tile = btn.closest('li, article, [class*="tile" i], [class*="product" i]');
        if (!tile) return null;
        const listBtn = tile.querySelector('button[aria-label*=" to list"]');
        if (listBtn) {
          return listBtn.getAttribute('aria-label')
            .replace(/^Add /, '').replace(/ to list$/, '').trim();
        }
        const nameEl = tile.querySelector('h2, h3, [class*="name" i], [class*="title" i]');
        return nameEl ? nameEl.textContent.trim() : null;
      }).catch(() => null);

      await addBtn.click();
      await page.waitForTimeout(1500);

      // Handle quantity modal if it appears
      const modalBtn = page.getByRole('button', { name: /^(Done|Add to cart|Add)$/ }).last();
      if (await modalBtn.count() > 0) {
        await modalBtn.click();
        await page.waitForTimeout(1000);
      }

      results.push({ item, product: productName || item, status: 'added' });
    } catch (e) {
      results.push({ item, status: 'error', error: e.message });
    }
  }

  await browser.close();
  return results;
}

module.exports = { addItemsToCart };
