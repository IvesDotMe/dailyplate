const assert = require('node:assert/strict');
const C = require('./dist/core.js');
global.Core = C;
const B = require('./dist/barcode.js');
const e = {
  id: '1',
  name: 'Test food',
  date: '2027-01-01',
  meal: 'Lunch',
  grams: 150,
  kcal: 100,
  protein: 10,
  carbs: 20,
  fat: 5,
};
assert.deepEqual(C.scaled(e), { kcal: 150, protein: 15, carbs: 30, fat: 7.5 });
assert.deepEqual(C.totals([e, { ...e, grams: 50 }]), {
  kcal: 200,
  protein: 20,
  carbs: 40,
  fat: 10,
});
assert.equal(C.shiftDate('2027-01-01', -1), '2026-12-31');
assert.equal(C.shiftDate('2028-02-28', 1), '2028-02-29');
assert(
  C.validState(JSON.parse(JSON.stringify({ entries: [e], favorites: [e] }))),
);
assert(!C.validState({ entries: [{ ...e, kcal: '' }], favorites: [] }));
assert.equal(C.put([e], { ...e, grams: 25 }).length, 1);
assert.equal(C.put([e], { ...e, id: '2' }).length, 2);
assert.equal(C.fromProduct({ status: 0 }, '123'), null);
assert.deepEqual(
  C.fromProduct(
    {
      status: 1,
      product: {
        product_name: 'Example',
        brands: 'Brand',
        nutriments: {
          'energy-kcal_100g': 100,
          proteins_100g: 0,
          carbohydrates_100g: 8,
        },
      },
    },
    '0123456789012',
  ),
  {
    name: 'Example · Brand',
    barcode: '0123456789012',
    grams: 100,
    kcal: 100,
    protein: 0,
    carbs: 8,
    fat: '',
    source: 'Open Food Facts',
  },
);
const L = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
];
const G = L.map((x) =>
  x
    .split('')
    .reverse()
    .map((v) => (v === '1' ? '0' : '1'))
    .join(''),
);
const R = L.map((x) =>
  x
    .split('')
    .map((v) => (v === '1' ? '0' : '1'))
    .join(''),
);
const P = [
  'LLLLLL',
  'LLGLGG',
  'LLGGLG',
  'LLGGGL',
  'LGLLGG',
  'LGGLLG',
  'LGGGLL',
  'LGLGLG',
  'LGLGGL',
  'LGGLGL',
];
function ean13(code) {
  return (
    '101' +
    Array.from(
      code.slice(1, 7),
      (x, i) => (P[Number(code[0])][i] === 'L' ? L : G)[Number(x)],
    ).join('') +
    '01010' +
    Array.from(code.slice(7), (x) => R[Number(x)]).join('') +
    '101'
  );
}
function ean8(code) {
  return (
    '101' +
    Array.from(code.slice(0, 4), (x) => L[Number(x)]).join('') +
    '01010' +
    Array.from(code.slice(4), (x) => R[Number(x)]).join('') +
    '101'
  );
}
function line(bits, scale) {
  return ('0000000000' + bits + '0000000000')
    .split('')
    .flatMap((x) => Array(scale).fill(x === '1' ? 20 : 230));
}
for (const [code, bits, result] of [
  ['4006381333931', ean13('4006381333931'), '4006381333931'],
  ['0036000291452', ean13('0036000291452'), '036000291452'],
  ['96385074', ean8('96385074'), '96385074'],
]) {
  assert(C.validBarcode(code));
  assert.equal(B.decodeBits(bits), result);
  assert.equal(B.decodeBits(bits.split('').reverse().join('')), result);
  for (const n of [2, 3, 5]) assert.equal(B.decodeLine(line(bits, n)), result);
}
assert.equal(B.decodeBits(ean13('4006381333932')), null);
assert.equal(B.decodeLine(Array(300).fill(128)), null);
// The guide stays centred in a 4:3 preview for portrait and landscape video.
for (const [vw, vh] of [
  [1080, 1920],
  [1920, 1080],
]) {
  const full = B.frameRegion(vw, vh, 320, 240, 1);
  const crop = B.frameRegion(vw, vh, 320, 240, 2);
  assert.equal(crop.width, full.width / 2);
  assert.equal(crop.height, full.height / 2);
  assert.equal(crop.x + crop.width / 2, vw / 2);
  assert.equal(crop.y + crop.height / 2, vh / 2);
  assert.equal(crop.width, vw < vh ? 540 : 720);
}
// Simulate slightly soft edges and a shadow across a tilted package.
const bars = line(ean13('4006381333931'), 4);
const shaded = Uint8Array.from(bars, (pixel, i) => {
  const soft =
    ((bars[i - 1] ?? pixel) + pixel * 2 + (bars[i + 1] ?? pixel)) / 4;
  return soft * (1 - (0.7 * i) / bars.length);
});
assert.equal(B.decodeLine(shaded), '4006381333931');
assert.equal(B.decodeLine(shaded.reverse()), '4006381333931');
assert.equal(B.decodeLine(line(ean13('4006381333932'), 4)), null);
console.log(
  'Passed: portions, totals, date navigation, data validation/serialization, entry updates, product response mapping, missing nutrition, EAN-13/EAN-8/UPC-A decoding and checksum rejection.',
);

// Check the assets used by the installed app, including deployments below a subpath.
const fs = require('node:fs');
const vm = require('node:vm');
const base = new URL('https://example.com/dailyplate/');
const { shell, graphics } = vm.runInNewContext(
  fs.readFileSync('./dist/sw.js', 'utf8') + '\n;({shell,graphics})',
  { URL, self: { location: new URL('sw.js', base), addEventListener() {} } },
);
for (const url of [...shell, ...graphics]) {
  assert(url.startsWith(base.href), url);
  assert(
    fs.existsSync(
      './dist/' + new URL(url).pathname.slice(base.pathname.length),
    ),
    url,
  );
}
const page = fs.readFileSync('./dist/index.html', 'utf8');
for (const [, asset] of page.matchAll(/(?:href|src)="([^"#]+)"/g)) {
  assert(
    shell.has(new URL(asset, base).href),
    'Offline cache missing ' + asset,
  );
}
for (const asset of [
  'breakfast.webp',
  'keto.webp',
  ...C.MEALS.map((m) => m.toLowerCase() + '.svg?v=5'),
]) {
  assert(shell.has(new URL(asset, base).href), asset);
}
console.log('Passed: offline assets and optional graphics.');

assert.deepEqual(C.KETO, { fat: 75, protein: 20, carbs: 5 });
assert.deepEqual(C.goalOrder(C.KETO), ['fat', 'protein', 'carbs']);
assert.deepEqual(C.goalOrder(null), ['protein', 'carbs', 'fat']);
assert.deepEqual(C.goalOrder({ fat: 20, carbs: 30, protein: 50 }), [
  'protein',
  'carbs',
  'fat',
]);
assert.deepEqual(
  C.macroShares({ fat: 100, protein: 60, carbs: 15, kcal: 1199 }),
  C.KETO,
);
assert.equal(C.macroShares(C.totals([])), null);
assert.deepEqual(
  C.macroShares(
    C.totals([
      { ...e, fat: 1, carbs: 0, protein: 0, grams: 400 },
      { ...e, fat: 0, carbs: 9, protein: 0, grams: 100 },
    ]),
  ),
  { fat: 50, protein: 0, carbs: 50 },
);
for (const goal of [null, C.KETO, { fat: 30, protein: 35, carbs: 35 }])
  assert(C.validState({ entries: [e], favorites: [], goal }));
for (const goal of [
  { fat: 75, protein: 20, carbs: 6 },
  { fat: -5, protein: 100, carbs: 5 },
  { fat: 75.5, protein: 20, carbs: 4.5 },
  { fat: '75', protein: 20, carbs: 5 },
  {},
])
  assert(!C.validState({ entries: [e], favorites: [], goal }));
console.log(
  'Passed: energy shares, goal priority, backup validation and empty days.',
);

const Foods = require('./dist/foods.js');
const foods = require('./dist/foods.json');
const index = Foods.index(foods);
for (const [name, kcal, protein, carbs, fat, portions] of foods) {
  assert(C.isValidEntry({ name, kcal, protein, carbs, fat, grams: 100 }), name);
  for (const [label, g] of portions)
    assert(label && Number.isFinite(g) && g > 0, name);
}
const matches = Foods.search(index, [], 'avocado');
assert(matches.length > 1);
const avocado = matches[0].food;
assert.equal(avocado.name, 'Avocado, raw');
assert.equal(Foods.search(index, [], 'avocados')[0].food.fdcId, avocado.fdcId);
assert.equal(Foods.search(index, [], 'egg')[0].food.name, 'Egg, whole, raw');
assert.equal(
  Foods.search(index, [], 'greek yogurt')[0].food.name,
  'Yogurt, Greek, plain, lowfat',
);
assert.equal(
  Foods.search(index, [avocado], 'avoc').filter(
    (x) => x.food.name === avocado.name,
  ).length,
  1,
);
assert.equal(Foods.search(index, [avocado], 'avoc')[0].personal, true);
assert.deepEqual(Foods.search(index, [], 'xyzdoesnotexist'), []);
const units = Foods.units(avocado);
assert.equal(Foods.defaultUnit(units, 'g'), 'g');
assert.equal(Foods.defaultUnit(units, 'household'), 'cup, cubes');
assert.equal(Foods.defaultUnit(Foods.units({}), 'household'), 'g');
assert.equal(units.get('cup, pureed'), 230);
assert.equal(units.get('cup, sliced'), 146);
assert.equal(units.get('tbsp, cubes') * 16, 150);
assert.equal(units.get('tsp, cubes') * 48, 150);
assert.equal(units.get('oz'), 28.349523125);
assert.equal(Foods.units({}).get('cup'), null);
assert.equal(
  Foods.units({
    portions: [
      ['cup', 180],
      ['tbsp', 12],
    ],
  }).get('tbsp'),
  12,
);
const half = { ...avocado, grams: units.get('cup, cubes') * 0.5 };
assert.equal(half.grams, 75);
assert.equal(C.scaled(half).kcal, 120);
assert(shell.has(new URL('foods.json', base).href));
console.log(
  'Passed: catalogue, ranking, personal suggestions, household units and nutrition scaling.',
);

async function testLookup() {
  const scanner = {
    Core: C,
    matchMedia: () => ({ matches: false }),
    window: { addEventListener() {} },
    navigator: { onLine: true },
  };
  vm.runInNewContext(fs.readFileSync('./dist/scanner.js', 'utf8'), scanner);
  const code = scanner.barcodeNumber('0 61400-00058 8');
  assert.equal(code, '061400000588');
  assert.equal(B.decodeLine(line(ean13('0' + code), 4)), code);
  const request = (body, status = 200) => {
    scanner.fetch = async () => ({
      ok: status === 200,
      status,
      json: async () => body,
    });
    return scanner.fetchProduct(code, { aborted: false });
  };
  for (const [status, error] of [
    [404, /no match/],
    [429, /429/],
    [503, /503/],
  ])
    assert.match((await request(null, status)).error, error);
  assert.match((await request({ status: 0 })).error, /no match/);
  assert.match((await request({})).error, /unreadable/);
  scanner.fetch = async () => {
    throw new TypeError('network');
  };
  assert.match(
    (await scanner.fetchProduct(code, { aborted: true })).error,
    /12 seconds/,
  );
  assert.match((await scanner.fetchProduct(code, {})).error, /connection/);
  scanner.navigator.onLine = false;
  assert.match((await scanner.fetchProduct(code, {})).error, /offline/);
  const { food } = await request({
    status: 1,
    product: {
      product_name: 'Bouillon Concentré Poulet',
      product_name_en: 'Chicken Broth',
      brands: 'Knorr',
      serving_quantity_unit: 'ml',
      serving_quantity: 7.5,
      nutrition_data_per: '100ml',
      nutriments: {
        'energy-kcal_100g': 1000 / 7.5,
        proteins_100g: 100 / 7.5,
        carbohydrates_100g: 100 / 7.5,
        fat_100g: 10 / 7.5,
      },
    },
  });
  assert.equal(food.name, 'Chicken Broth · Knorr');
  assert.equal(food.ml, 7.5);
  assert(Math.abs(C.scaled(food).kcal - 10) < 1e-10);
  assert.equal(C.scaled(food).carbs, 1);
  assert.equal(C.baseUnit(food), 'mL');
  assert(C.isValidEntry(food));
  assert(!C.isValidEntry({ ...food, grams: 10 }));
  const measures = Foods.units(food);
  assert.equal(Foods.defaultUnit(measures, 'g'), 'mL');
  assert.equal(Foods.defaultUnit(measures, 'household'), 'serving');
  assert.equal(measures.get('serving'), measures.get('tsp') * 1.5);
  assert(!measures.has('g'));
  console.log(
    'Passed: barcode lookup errors, UPC formatting and liquid serving sizes.',
  );
}
testLookup().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
