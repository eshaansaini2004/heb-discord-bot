const { chromium } = require('playwright-core');

async function launchBrowser() {
  const isLambda = !!process.env.AWS_LAMBDA_FUNCTION_NAME;

  let executablePath;
  let args;

  if (isLambda) {
    const chromiumPkg = require('@sparticuz/chromium');
    executablePath = await chromiumPkg.executablePath();
    args = chromiumPkg.args;
  } else {
    // local dev: use system playwright chromium
    const { execSync } = require('child_process');
    try {
      executablePath = execSync('npx playwright chromium --print-chromium-executable-path 2>/dev/null', { encoding: 'utf8', timeout: 10000 }).trim();
    } catch {
      executablePath = undefined; // playwright auto-detects
    }
    args = ['--no-sandbox', '--disable-blink-features=AutomationControlled'];
  }

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: args || ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
  });

  return browser;
}

async function newContext(browser, cookies) {
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    viewport: { width: 1280, height: 800 },
    locale: 'en-US',
    timezoneId: 'America/Chicago',
  });

  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
  });

  if (cookies && cookies.length > 0) {
    await context.addCookies(cookies);
  }

  return context;
}

module.exports = { launchBrowser, newContext };
