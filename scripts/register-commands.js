require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const APP_ID = process.env.DISCORD_APP_ID;
const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
const GUILD_ID = process.env.DISCORD_GUILD_ID;

if (!APP_ID || !BOT_TOKEN || !GUILD_ID) {
  console.error('Missing DISCORD_APP_ID, DISCORD_BOT_TOKEN, or DISCORD_GUILD_ID in .env');
  process.exit(1);
}

const commands = [
  {
    name: 'shop',
    description: 'Add items to your HEB curbside cart',
    options: [
      {
        name: 'items',
        description: 'Comma-separated list of items (e.g. "milk, eggs, turkey bacon")',
        type: 3, // STRING
        required: true,
      },
    ],
  },
  {
    name: 'login',
    description: 'Start HEB login — sends OTP to your email',
    options: [
      {
        name: 'email',
        description: 'Your HEB account email (optional if HEB_EMAIL is set)',
        type: 3,
        required: false,
      },
    ],
  },
  {
    name: 'otp',
    description: 'Complete HEB login with OTP from email',
    options: [
      {
        name: 'code',
        description: 'The 6-digit OTP from your email',
        type: 3,
        required: true,
      },
    ],
  },
  {
    name: 'setstore',
    description: 'Set your HEB pickup store',
    options: [
      {
        name: 'store',
        description: 'Pick your H-E-B location',
        type: 3,
        required: true,
        choices: [
          { name: 'Texas Avenue H-E-B (College Station)', value: 'texas-ave' },
          { name: 'Lake Austin H-E-B (Austin)', value: 'lake-austin' },
          { name: '620 and O\'Connor H-E-B (Round Rock)', value: '620-oconnor' },
          { name: 'Tejas Center H-E-B (Bryan)', value: 'tejas-center' },
        ],
      },
    ],
  },
];

async function register() {
  const url = `https://discord.com/api/v10/applications/${APP_ID}/guilds/${GUILD_ID}/commands`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      'Authorization': `Bot ${BOT_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commands),
  });

  if (!res.ok) {
    const text = await res.text();
    console.error('Failed to register commands:', res.status, text);
    process.exit(1);
  }

  const data = await res.json();
  console.log(`Registered ${data.length} commands in guild ${GUILD_ID}:`);
  data.forEach(c => console.log(`  /${c.name} (id: ${c.id})`));
}

register();
