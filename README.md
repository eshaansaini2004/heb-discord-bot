# heb-discord-bot

Discord bot that adds items to your H-E-B curbside cart via slash commands. Runs on AWS Lambda with a headless Chromium browser.

## Commands

| Command | Description |
|---------|-------------|
| `/login [email]` | Sends an OTP to your HEB account email |
| `/otp <code>` | Completes login with the OTP. Session is saved to AWS Secrets Manager |
| `/setstore` | Pick your H-E-B pickup location from a dropdown |
| `/shop <items>` | Adds comma-separated items to your curbside cart |

Example: `/shop milk, eggs, turkey bacon`

Your 4 stores are pre-loaded as choices in `/setstore`:
- Texas Avenue H-E-B (College Station)
- Lake Austin H-E-B (Austin)
- 620 and O'Connor H-E-B (Round Rock)
- Tejas Center H-E-B (Bryan)

## How it works

Discord sends a signed HTTP request to a Lambda function URL. The handler verifies the signature, fires an async self-invocation (so Discord gets a response within 3 seconds), then launches a headless Chromium browser to interact with HEB's website. Results are sent back to Discord via the followup webhook.

Session cookies and store preference are stored in AWS Secrets Manager between invocations.

## Stack

- **Runtime**: AWS Lambda (Node.js 20)
- **Browser**: Playwright + `@sparticuz/chromium` (Lambda-compatible Chromium)
- **Session storage**: AWS Secrets Manager
- **Discord**: Slash commands via interactions endpoint

## Setup

### Prerequisites

- AWS account with CLI configured
- Discord app with a bot token ([discord.com/developers](https://discord.com/developers/applications))
- An S3 bucket and IAM role for Lambda (see below)

### AWS IAM role

The Lambda role needs:
- `AWSLambdaBasicExecutionRole` (CloudWatch logs)
- Secrets Manager: `GetSecretValue`, `PutSecretValue`, `CreateSecret` on `arn:aws:secretsmanager:*:*:secret:heb-bot/*`
- Lambda: `lambda:InvokeFunction` on itself (for async self-invoke)

### Environment variables

Create a `.env` file:

```
DISCORD_APP_ID=your_app_id
DISCORD_PUBLIC_KEY=your_public_key
DISCORD_BOT_TOKEN=your_bot_token
DISCORD_GUILD_ID=your_guild_id
HEB_EMAIL=your_heb_email
```

### Deploy

```bash
bash scripts/deploy.sh
```

Prints the function URL at the end. Paste it into your Discord app's **Interactions Endpoint URL**.

### Register slash commands

```bash
node scripts/register-commands.js
```

### Login

In your Discord server:
1. `/login` — sends OTP to your HEB email
2. `/otp <code>` — completes login, saves session
3. `/setstore` — pick your pickup store
4. `/shop milk, eggs` — adds items to cart
