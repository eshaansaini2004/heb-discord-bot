const { SecretsManagerClient, GetSecretValueCommand, PutSecretValueCommand, CreateSecretCommand } = require('@aws-sdk/client-secrets-manager');

const client = new SecretsManagerClient({ region: process.env.AWS_REGION || 'us-east-1' });

async function getSecret(name) {
  try {
    const res = await client.send(new GetSecretValueCommand({ SecretId: name }));
    return JSON.parse(res.SecretString);
  } catch (e) {
    if (e.name === 'ResourceNotFoundException') return null;
    throw e;
  }
}

async function putSecret(name, value) {
  const str = JSON.stringify(value);
  try {
    await client.send(new PutSecretValueCommand({ SecretId: name, SecretString: str }));
  } catch (e) {
    if (e.name === 'ResourceNotFoundException') {
      await client.send(new CreateSecretCommand({ Name: name, SecretString: str }));
    } else {
      throw e;
    }
  }
}

module.exports = { getSecret, putSecret };
