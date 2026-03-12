const { launchBrowser, newContext } = require('./browser');
const { getSecret } = require('./secrets');

const STORE_ID = 543;

async function addItemsToCart(items) {
  const session = await getSecret('heb-bot/session');
  if (!session) throw new Error('No saved session. Use /login first.');

  const browser = await launchBrowser();
  const context = await newContext(browser, session.cookies);
  const page = await context.newPage();

  // Set store
  await page.goto(`https://www.heb.com/store-locations/tx/college-station/texas-avenue-h-e-b/store-${STORE_ID}`, {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });
  await page.waitForTimeout(1500);

  // Click "Make my H-E-B" if present
  try {
    const btn = page.locator('button:has-text("Make my H-E-B"), button:has-text("Make my store"), button:has-text("Shop this store")');
    if (await btn.count() > 0) {
      await btn.first().click();
      await page.waitForTimeout(1000);
    }
  } catch {}

  const results = [];

  for (const item of items) {
    try {
      const url = `https://www.heb.com/search/?q=${encodeURIComponent(item)}`;
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(2000);

      // Find first add-to-cart button on search results
      const addBtn = page.locator('[data-testid="product-tile"] button:has-text("Add to Cart"), [aria-label*="Add to cart"]').first();
      const productName = await page.locator('[data-testid="product-tile"] h3, [data-testid="product-tile"] [class*="ProductName"]').first().textContent({ timeout: 5000 }).catch(() => item);

      if (await addBtn.count() > 0) {
        await addBtn.click();
        await page.waitForTimeout(1500);

        // Handle quantity modal if it appears
        const modalDone = page.locator('button:has-text("Add to Cart"), button:has-text("Done"), button:has-text("Add")').last();
        if (await modalDone.count() > 0) {
          try { await modalDone.click(); await page.waitForTimeout(1000); } catch {}
        }

        results.push({ item, product: productName?.trim() || item, status: 'added' });
      } else {
        results.push({ item, status: 'not_found' });
      }
    } catch (e) {
      results.push({ item, status: 'error', error: e.message });
    }
  }

  await browser.close();
  return results;
}

module.exports = { addItemsToCart };
