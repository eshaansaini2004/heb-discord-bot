const { launchBrowser, newContext } = require('./browser');
const { getSecret } = require('./secrets');

const STORE_ID = 543;

async function addItemsToCart(items) {
  const session = await getSecret('heb-bot/session');
  if (!session) throw new Error('No saved session. Use /login first.');

  const browser = await launchBrowser();
  const context = await newContext(browser, session.cookies);
  const page = await context.newPage();

  // Set store so curbside picks the right location
  await page.goto(`https://www.heb.com/store-locations/tx/college-station/texas-avenue-h-e-b/store-${STORE_ID}`, {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });
  await page.waitForTimeout(1500);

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

      // Grab product name from nearby "add to list" button aria-label before clicking
      const productName = await page.evaluate(() => {
        const listBtn = document.querySelector('button[aria-label*=" to list"]');
        if (!listBtn) return null;
        return (listBtn.getAttribute('aria-label') || '')
          .replace(/^Add /, '')
          .replace(/ to list$/, '')
          .trim();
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
