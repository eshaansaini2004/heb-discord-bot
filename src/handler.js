const { LambdaClient, InvokeCommand } = require('@aws-sdk/client-lambda');
const { verifyDiscordRequest, editFollowup } = require('./discord');
const { addItemsToCart } = require('./cart');
const { triggerLogin, completeLogin } = require('./auth');
const { setStore } = require('./store');

const lambda = new LambdaClient({ region: process.env.AWS_REGION || 'us-east-1' });

// HTTP request from Discord
async function handleDiscordRequest(event) {
  const signature = event.headers['x-signature-ed25519'];
  const timestamp = event.headers['x-signature-timestamp'];
  const rawBody = event.isBase64Encoded
    ? Buffer.from(event.body, 'base64').toString('utf8')
    : event.body;

  if (!verifyDiscordRequest(rawBody, signature, timestamp, process.env.DISCORD_PUBLIC_KEY)) {
    return { statusCode: 401, body: 'Bad signature' };
  }

  let body;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return { statusCode: 400, body: 'Invalid JSON' };
  }

  // Discord PING
  if (body.type === 1) {
    return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 1 }) };
  }

  // Slash command
  if (body.type === 2) {
    const cmd = body.data.name;
    const token = body.token;
    const appId = body.application_id;

    // Async self-invoke
    await lambda.send(new InvokeCommand({
      FunctionName: process.env.AWS_LAMBDA_FUNCTION_NAME,
      InvocationType: 'Event',
      Payload: Buffer.from(JSON.stringify({ cmd, token, appId, options: body.data.options || [] })),
    }));

    // Deferred response — Discord shows "Thinking..."
    return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 5 }) };
  }

  return { statusCode: 400, body: 'Unknown interaction type' };
}

// Async self-invocation
async function handleAsync(event) {
  const { cmd, token, appId, options } = event;

  try {
    if (cmd === 'shop') {
      const itemsOpt = options.find(o => o.name === 'items');
      if (!itemsOpt) throw new Error('No items provided.');

      const items = itemsOpt.value.split(',').map(s => s.trim()).filter(Boolean);
      const results = await addItemsToCart(items);

      const added = results.filter(r => r.status === 'added');
      const notFound = results.filter(r => r.status === 'not_found');
      const errors = results.filter(r => r.status === 'error');

      let msg = `**Cart updated!**\n`;
      if (added.length) msg += `\nAdded (${added.length}):\n` + added.map(r => `✓ ${r.item} — *${r.product}*`).join('\n');
      if (notFound.length) msg += `\n\nNot found (${notFound.length}):\n` + notFound.map(r => `✗ ${r.item}`).join('\n');
      if (errors.length) msg += `\n\nErrors:\n` + errors.map(r => `⚠ ${r.item}: ${r.error}`).join('\n');
      msg += `\n\nhttps://www.heb.com/cart`;

      await editFollowup(appId, token, msg);
    }

    else if (cmd === 'login') {
      const emailOpt = options.find(o => o.name === 'email');
      const email = emailOpt?.value || process.env.HEB_EMAIL;
      if (!email) throw new Error('No email. Set HEB_EMAIL env var or pass email option.');

      await triggerLogin(email);
      await editFollowup(appId, token, `OTP sent to **${email}**. Use \`/otp <code>\` to complete login.`);
    }

    else if (cmd === 'otp') {
      const codeOpt = options.find(o => o.name === 'code');
      if (!codeOpt) throw new Error('No OTP code provided.');

      const { email } = await completeLogin(codeOpt.value);
      await editFollowup(appId, token, `Logged in as **${email}**. Session saved. Try \`/shop milk, eggs\`.`);
    }

    else if (cmd === 'setstore') {
      const storeOpt = options.find(o => o.name === 'store');
      if (!storeOpt) throw new Error('No store selected.');

      const { storeName } = await setStore(storeOpt.value);
      await editFollowup(appId, token, `Store set to **${storeName}**. Future /shop orders will go here.`);
    }

  } catch (e) {
    console.error('Async handler error:', e);
    await editFollowup(appId, token, `Error: ${e.message}`).catch(() => {});
  }
}

exports.handler = async (event) => {
  // Detect if this is an HTTP request from Discord or an async self-invocation
  if (event.headers) {
    return handleDiscordRequest(event);
  }
  await handleAsync(event);
};
