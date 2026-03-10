const { verifyKey } = require('discord-interactions');

function verifyDiscordRequest(rawBody, signature, timestamp, publicKey) {
  return verifyKey(rawBody, signature, timestamp, publicKey);
}

async function editFollowup(applicationId, token, content) {
  const url = `https://discord.com/api/v10/webhooks/${applicationId}/${token}/messages/@original`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Discord PATCH failed ${res.status}: ${text}`);
  }
}

module.exports = { verifyDiscordRequest, editFollowup };
