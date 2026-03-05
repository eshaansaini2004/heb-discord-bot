const { getSecret, putSecret } = require('./secrets');

const STORES = {
  'texas-ave': {
    storeId: 543,
    storeName: 'Texas Avenue H-E-B',
    storeUrl: 'https://www.heb.com/heb-store/US/tx/college-station/texas-avenue-h-e-b-543',
  },
  'lake-austin': {
    storeId: 768,
    storeName: 'Lake Austin H-E-B',
    storeUrl: 'https://www.heb.com/heb-store/tx/austin/lake-austin-h-e-b-768',
  },
  '620-oconnor': {
    storeId: 373,
    storeName: '620 and O\'Connor H-E-B',
    storeUrl: 'https://www.heb.com/heb-store/tx/round-rock/620-and-o-connor-h-e-b-373',
  },
  'tejas-center': {
    storeId: 544,
    storeName: 'Tejas Center H-E-B',
    storeUrl: 'https://www.heb.com/heb-store/US/tx/bryan/tejas-center-h-e-b-544',
  },
};

async function setStore(key) {
  const store = STORES[key];
  if (!store) throw new Error(`Unknown store key: ${key}`);
  await putSecret('heb-bot/store', { ...store, setAt: new Date().toISOString() });
  return store;
}

async function getStore() {
  const saved = await getSecret('heb-bot/store');
  return saved || STORES['texas-ave'];
}

module.exports = { setStore, getStore, STORES };
