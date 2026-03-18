const { launchBrowser, newContext } = require('./browser');
const { getSecret, putSecret } = require('./secrets');

const HEB_LOGIN_URL = 'https://www.heb.com/my-account/login';

async function triggerLogin(email) {
  const browser = await launchBrowser();
  const context = await newContext(browser, null);
  const page = await context.newPage();

  await page.goto(HEB_LOGIN_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(2000);

  // Fill email (accounts.heb.com OAuth flow)
  const emailInput = page.getByRole('textbox', { name: 'Email' });
  await emailInput.waitFor({ timeout: 10000 });
  await emailInput.fill(email);

  // Continue to auth type selection
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.waitForTimeout(1500);

  // Select OTP option
  await page.getByRole('radio', { name: /Email me a one-time code/i }).click();
  await page.waitForTimeout(500);

  // Send the code
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.waitForTimeout(2000);

  // Save URL (OTP entry page) and cookies
  const otpPageUrl = page.url();
  const cookies = await context.cookies();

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

  // Fill OTP
  const otpInput = page.getByRole('textbox').first();
  await otpInput.waitFor({ timeout: 10000 });
  await otpInput.fill(otp);

  // Submit
  await page.getByRole('button', { name: /Submit|Continue|Verify/i }).click();

  // Wait for redirect back to heb.com
  try {
    await page.waitForURL(/heb\.com\/(?!my-account\/login)/, { timeout: 15000 });
  } catch {
    // might not redirect but still be logged in
  }
  await page.waitForTimeout(2000);

  // Save final session cookies
  const cookies = await context.cookies();
  await putSecret('heb-bot/session', { cookies, savedAt: new Date().toISOString(), email: pending.email });

  await browser.close();
  return { email: pending.email };
}

module.exports = { triggerLogin, completeLogin };
