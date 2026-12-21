// Run with node tests/inheritance.mjs. No packages, personal data or network access.
// The fixtures use the limited model in UAE Federal Decree-Law 41 of 2024,
// Articles 211–233 and 240. All fractions below refer to the whole group.
// https://uaelegislation.gov.ae/en/legislations/2770/download#page=79
import assert from 'node:assert/strict';
import { solve, cents, estate, amounts } from '../inheritance/engine.mjs';

const fixtures = [
  // Spouses, parents, the two Umariyyatayn and the effect of excluded siblings.
  [{ father: 1 }, { father: '1/1' }],
  [{ father: 1, mother: 1 }, { father: '2/3', mother: '1/3' }],
  [{ husband: 1, father: 1, mother: 1 },
    { husband: '1/2', father: '1/3', mother: '1/6' }],
  [{ wives: 2, father: 1, mother: 1 },
    { wives: '1/4', father: '1/2', mother: '1/4' }],
  [{ wives: 1, father: 1, mother: 1, sisters: 1 },
    { wives: '1/4', father: '1/2', mother: '1/4', sisters: '0/1' }],
  [{ wives: 1, father: 1, mother: 1, sisters: 1, pBrothers: 1 },
    { wives: '1/4', father: '7/12', mother: '1/6', sisters: '0/1', pBrothers: '0/1' }],
  [{ father: 1, mother: 1, mSisters: 2 },
    { father: '5/6', mother: '1/6', mSisters: '0/1' }],

  // Children, a father's additional residue and proportional reductions.
  [{ sons: 1, daughters: 1 }, { sons: '2/3', daughters: '1/3' }],
  [{ sons: 99, daughters: 99, wives: 4 },
    { sons: '7/12', daughters: '7/24', wives: '1/8' }],
  [{ wives: 2, mother: 1, father: 1, sons: 2, daughters: 1 },
    { wives: '1/8', mother: '1/6', father: '1/6', sons: '13/30', daughters: '13/120' }],
  [{ husband: 1, father: 1, daughters: 1, brothers: 1 },
    { husband: '1/4', father: '1/4', daughters: '1/2', brothers: '0/1' }],
  [{ father: 1, mother: 1, daughters: 2 },
    { father: '1/6', mother: '1/6', daughters: '2/3' }],
  [{ husband: 1, father: 1, mother: 1, daughters: 2 },
    { husband: '1/5', father: '2/15', mother: '2/15', daughters: '8/15' }, 'awl'],
  [{ wives: 3, father: 1, mother: 1, daughters: 2 },
    { wives: '1/9', father: '4/27', mother: '4/27', daughters: '16/27' }, 'awl'],
  [{ husband: 1, father: 1, mother: 1, daughters: 1 },
    { husband: '3/13', father: '2/13', mother: '2/13', daughters: '6/13' }, 'awl'],

  // Proportional return excludes spouses under this model.
  [{ mother: 1, daughters: 1 }, { mother: '1/4', daughters: '3/4' }, 'radd'],
  [{ husband: 1, daughters: 1 }, { husband: '1/4', daughters: '3/4' }, 'radd'],
  [{ wives: 1, mother: 1, daughters: 1 },
    { wives: '1/8', mother: '7/32', daughters: '21/32' }, 'radd'],
  [{ wives: 1, mBrothers: 1, mSisters: 2 },
    { wives: '1/4', mBrothers: '1/4', mSisters: '1/2' }, 'radd'],

  // Full and paternal siblings, including sisters who become residuaries.
  [{ daughters: 1, sisters: 1, pBrothers: 1, mSisters: 1 },
    { daughters: '1/2', sisters: '1/2', pBrothers: '0/1', mSisters: '0/1' }],
  [{ daughters: 2, pSisters: 3 }, { daughters: '2/3', pSisters: '1/3' }],
  [{ sisters: 1, pSisters: 2 }, { sisters: '3/4', pSisters: '1/4' }, 'radd'],
  [{ sisters: 2, pSisters: 1 }, { sisters: '1/1', pSisters: '0/1' }, 'radd'],
  [{ sisters: 2, pBrothers: 1, pSisters: 2 },
    { sisters: '2/3', pBrothers: '1/6', pSisters: '1/6' }],
  [{ husband: 1, sisters: 1, pBrothers: 1 },
    { husband: '1/2', sisters: '1/2', pBrothers: '0/1' }],
  [{ husband: 1, mother: 1, sisters: 2, mBrothers: 2 },
    { husband: '3/10', mother: '1/10', sisters: '2/5', mBrothers: '1/5' }, 'awl'],

  // The shared-third exception and neighboring profiles where it does not apply.
  [{ husband: 1, mother: 1, mBrothers: 2, brothers: 1 },
    { husband: '1/2', mother: '1/6', mBrothers: '2/9', brothers: '1/9' }, 'mushtaraka'],
  [{ husband: 1, mother: 1, mBrothers: 1, mSisters: 1, brothers: 1, sisters: 2, pBrothers: 1 },
    { husband: '1/2', mother: '1/6', mBrothers: '1/15', mSisters: '1/15',
      brothers: '1/15', sisters: '2/15', pBrothers: '0/1' }, 'mushtaraka'],
  [{ husband: 1, mother: 1, mBrothers: 1, brothers: 1, sisters: 1 },
    { husband: '1/2', mother: '1/6', mBrothers: '1/6', brothers: '1/9', sisters: '1/18' }],
  [{ wives: 1, mBrothers: 1, mSisters: 1, brothers: 1, sisters: 1 },
    { wives: '1/4', mBrothers: '1/6', mSisters: '1/6', brothers: '5/18', sisters: '5/36' }],
  [{ husband: 1, mother: 1, mSisters: 2, pBrothers: 1 },
    { husband: '1/2', mother: '1/6', mSisters: '1/3', pBrothers: '0/1' }],
];

for (const [family, expected, mode = 'normal'] of fixtures) {
  const result = solve(family);
  const shares = Object.fromEntries(result.rows.map(r => [r.key, r.n + '/' + r.d]));
  assert.deepEqual(shares, expected, JSON.stringify(family));
  assert.equal(result.mode, mode, JSON.stringify(family));
}

const invalid = [
  null, [], 'invalid', new Map(), { sons: true },
  {}, { husband: 1 }, { wives: 4 }, { husband: 1, wives: 1, sons: 1 },
  { wives: 5, sons: 1 }, { husband: 2, sons: 1 }, { mother: 2 }, { father: 2 },
  { sons: 1, daughters: -1 }, { sons: 1, brothers: 1.5 }, { sisters: 100 },
  { sons: NaN }, { sons: Infinity }, { sons: '1' }, { sons: 1, mother: null },
  { sons: 1, grandsons: 1 },
];
for (const family of invalid) assert.throws(() => solve(family), JSON.stringify(family));

// Currency values are integer hundredths. Missing gross means fractions only.
assert.equal(estate(''), null);
assert.equal(cents('1,234.50'), 123450n);
assert.equal(cents(' ١٬٢٣٤٫٥ '), 123450n);
assert.equal(cents('۱۲۳۴٫۰۱'), 123401n);
assert.equal(cents('999,999,999,999,999.99'), 99999999999999999n);
for (const raw of ['12,34', '1e3', '-1', '1.999', '1.2.3', '1000000000000000', 'NaN']) {
  assert.throws(() => cents(raw), /amount/);
}
assert.equal(estate('1,000', '٢٥', '75', '300'), 60000n);
assert.equal(estate('1.01', '0.01', '0.01', '0.33'), 66n);
assert.throws(() => estate('1,000', '25', '75', '300.01'), /will/);
assert.throws(() => estate('1.01', '0.01', '0.01', '0.34'), /will/);
assert.throws(() => estate('100', '10', '90'), /net/);
assert.throws(() => estate('', '', '0.01'), /net/);
assert.throws(() => estate('100', '1', '105'), /net/);
const thirds = solve({ sons: 3 }).rows;
assert.deepEqual(amounts(100n, thirds), { each: [33n], balance: 1n });
assert.deepEqual(amounts(2n, thirds), { each: [0n], balance: 2n });
assert.deepEqual(amounts(300n, thirds), { each: [100n], balance: 0n });

function gcd(a, b) {
  while (b) [a, b] = [b, a % b];
  return a;
}

function check(family) {
  const { rows, mode } = solve(family);
  const shares = Object.fromEntries(rows.map(r => [r.key, r]));
  const keys = Object.keys(family).filter(k => family[k] > 0);
  assert.deepEqual(Object.keys(shares).sort(), keys.sort());
  assert.equal(rows.length, keys.length);
  assert.ok(['normal', 'radd', 'awl', 'mushtaraka'].includes(mode));
  const net = 98765432109876543n;
  const { each, balance } = amounts(net, rows);
  let total = 0n, scale = 1n, paid = 0n, people = 0n;
  for (const [i, { key, count, n, d, each: unit }] of rows.entries()) {
    assert.equal(count, family[key]);
    assert.ok(Number.isSafeInteger(n) && Number.isSafeInteger(d) && n >= 0 && n <= d && d > 0);
    assert.equal(gcd(n, d), 1);
    assert.equal(gcd(unit.n, unit.d), 1);
    assert.equal(unit.n * count * d, n * unit.d);
    assert.equal(each[i], net * BigInt(n) / BigInt(d * count));
    paid += each[i] * BigInt(count);
    people += BigInt(count);
    total = total * BigInt(d) + scale * BigInt(n);
    scale *= BigInt(d);
  }
  assert.equal(total, scale);
  assert.equal(paid + balance, net);
  assert.ok(balance >= 0n && balance < people);
  const { father, sons, daughters, brothers, sisters } = family;
  const blocked = (...names) => names.forEach(k => assert.equal(shares[k]?.n ?? 0, 0));
  if (father || sons || daughters) blocked('mBrothers', 'mSisters');
  if (father || sons) blocked('brothers', 'sisters', 'pBrothers', 'pSisters');
  if (brothers || (sisters && daughters)) blocked('pBrothers', 'pSisters');
  const ratio = (a, b, weight) => {
    if (!a || !b) return;
    assert.equal(a.n * b.d * b.count, weight * b.n * a.d * a.count);
  };
  ratio(shares.sons, shares.daughters, 2);
  ratio(shares.mBrothers, shares.mSisters, 1);
  ratio(shares.brothers, shares.sisters, mode === 'mushtaraka' ? 1 : 2);
  ratio(shares.pBrothers, shares.pSisters, 2);
  if (mode !== 'awl') {
    const spouse = shares.husband ?? shares.wives;
    if (spouse) {
      assert.equal(spouse.n, 1);
      assert.equal(spouse.d, (family.husband ? 2 : 4) * (sons || daughters ? 2 : 1));
    }
  }
}

// Cover all combinations of presence in the ten non-spouse categories, using
// different counts to exercise both single-person and collective entitlements.
const groups = ['father', 'mother', 'sons', 'daughters', 'brothers', 'sisters',
  'pBrothers', 'pSisters', 'mBrothers', 'mSisters'];
let tested = 0;
for (let spouse = -1; spouse <= 4; spouse++) {
  for (let mask = 1; mask < 2 ** groups.length; mask++) {
    const family = { husband: Number(spouse === -1), wives: Math.max(0, spouse) };
    groups.forEach((name, i) => {
      const count = i < 2 ? 1 : [1, 2, 3, 99][(mask + i + spouse) % 4];
      family[name] = mask & (1 << i) ? count : 0;
    });
    try { check(family); }
    catch (error) { throw new Error(JSON.stringify(family), { cause: error }); }
    tested++;
  }
}
console.log('Inheritance checks passed:', fixtures.length, 'worked examples,',
  invalid.length, 'rejected family inputs, currency checks and', tested, 'family combinations.');
