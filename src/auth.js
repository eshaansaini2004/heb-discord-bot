const { launchBrowser, newContext } = require('./browser');
const { getSecret, putSecret } = require('./secrets');

const HEB_LOGIN_URL = 'https://www.heb.com/account/sign-in';

async function triggerLogin(email) {
  const browser = await launchBrowser();
  const context = await newContext(browser, null);
  const page = await context.newPage();

  await page.goto(HEB_LOGIN_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(2000);

  // Fill email field
  const emailInput = page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first();
  await emailInput.waitFor({ timeout: 10000 });
  await emailInput.fill(email);

  // Submit
  const submitBtn = page.locator('button[type="submit"]').first();
  await submitBtn.click();
  await page.waitForTimeout(3000);

  // Save cookies and current URL (OTP input page)
  const cookies = await context.cookies();
  const otpPageUrl = page.url();

  await putSecret('heb-bot/pending-login', { cookies, otpPageUrl, email });
  await browser.close();

  return { otpPageUrl };
}

async function completeLogin(otp) {
  const pending = await getSecret('heb-bot/pending-login');
  if (!pending) throw new Error('No pending login. Use /login first.');

  const browser = await launchBrowser();
  const context = await newContext(browser, pending.cookies);
  const page = await context.newPage();

  await page.goto(pending.otpPageUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(2000);

  // Find OTP input
  const otpInput = page.locator('input[name="code"], input[name="otp"], input[autocomplete="one-time-code"], input[type="text"]').first();
  await otpInput.waitFor({ timeout: 10000 });
  await otpInput.fill(otp);

  // Submit
  const submitBtn = page.locator('button[type="submit"]').first();
  await submitBtn.click();

  // Wait for redirect to account page or home
  try {
    await page.waitForURL(/\/(account|$)/, { timeout: 15000 });
  } catch {
    // might not redirect but still succeed
  }
  await page.waitForTimeout(2000);

  // Save final session cookies
  const cookies = await context.cookies();
  await putSecret('heb-bot/session', { cookies, savedAt: new Date().toISOString(), email: pending.email });

  await browser.close();
  return { email: pending.email };
}

module.exports = { triggerLogin, completeLogin };
