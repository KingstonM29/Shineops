// node tests/pricing.check.mjs
// Checks the instant-quote maths and the pricing -> contact link format.
// Expected values come from the sample rates: $9 outside, $7 inside, $149 minimum, 5 to 100 windows.
import assert from 'node:assert/strict';
import { breakdown, formatMoney, parseQuoteParams, quote, quoteParams, summary } from '../assets/js/pricing.js';

let failures = 0;
function check(name, fn) {
  try {
    fn();
    console.log(`pass  ${name}`);
  } catch (error) {
    failures += 1;
    console.log(`FAIL  ${name}\n      ${error.message.split('\n').join('\n      ')}`);
  }
}

check('20 windows outside = $180', () => {
  assert.deepEqual(quote(20, 'outside'), { windows: 20, sides: 'outside', rate: 9, subtotal: 180, total: 180, minimumApplied: false });
});
check('20 windows both sides = $320', () => {
  const q = quote(20, 'both');
  assert.equal(q.rate, 16);
  assert.equal(q.total, 320);
  assert.equal(q.minimumApplied, false);
});
check('5 windows inside = $149 minimum ($35 of glass)', () => {
  assert.deepEqual(quote(5, 'inside'), { windows: 5, sides: 'inside', rate: 7, subtotal: 35, total: 149, minimumApplied: true });
});
check('100 windows both sides = $1600', () => {
  assert.equal(quote(100, 'both').total, 1600);
});
check('17 windows outside = $153, just over the minimum', () => {
  const q = quote(17, 'outside');
  assert.equal(q.total, 153);
  assert.equal(q.minimumApplied, false);
});
check('16 windows outside = $149, minimum applies to $144', () => {
  const q = quote(16, 'outside');
  assert.equal(q.total, 149);
  assert.equal(q.minimumApplied, true);
});

check('money reads $1,600 in CAD', () => {
  assert.equal(formatMoney(1600), '$1,600');
  assert.equal(formatMoney(149), '$149');
});
check('breakdown names one side', () => {
  assert.equal(breakdown(quote(40, 'outside')), '40 windows × $9 outside');
  assert.equal(breakdown(quote(40, 'inside')), '40 windows × $7 inside');
});
check('breakdown splits both sides', () => {
  assert.equal(breakdown(quote(20, 'both')), '20 windows × $16 (outside $9 + inside $7)');
});
check('summary for the contact page', () => {
  assert.equal(summary(quote(40, 'both')), '40 windows · Both sides · $640');
});

check('quoteParams builds the Book link query', () => {
  assert.equal(quoteParams({ windows: 40, sides: 'both' }), 'windows=40&sides=both');
});
check('quoteParams -> parseQuoteParams round trip', () => {
  for (const sides of ['outside', 'inside', 'both']) {
    for (const windows of [5, 20, 73, 100]) {
      assert.deepEqual(parseQuoteParams(`?${quoteParams({ windows, sides })}`), { windows, sides });
    }
  }
});
check('parse accepts a search string with or without "?"', () => {
  assert.deepEqual(parseQuoteParams('windows=40&sides=both'), { windows: 40, sides: 'both' });
  assert.deepEqual(parseQuoteParams('?sides=inside&windows=040&utm_source=x'), { windows: 40, sides: 'inside' });
});
check('parse clamps whole numbers outside 5..100', () => {
  assert.deepEqual(parseQuoteParams('?windows=0&sides=outside'), { windows: 5, sides: 'outside' });
  assert.deepEqual(parseQuoteParams('?windows=3&sides=outside'), { windows: 5, sides: 'outside' });
  assert.deepEqual(parseQuoteParams('?windows=500&sides=both'), { windows: 100, sides: 'both' });
  assert.deepEqual(parseQuoteParams('?windows=99999999999999999999&sides=both'), { windows: 100, sides: 'both' });
});
check('parse rejects malformed windows', () => {
  for (const windows of ['', 'abc', '4.5', '-3', '1e3', ' 40', '40px', '0x20']) {
    assert.equal(parseQuoteParams(`?windows=${encodeURIComponent(windows)}&sides=both`), null, `windows=${JSON.stringify(windows)}`);
  }
});
check('parse rejects unknown sides', () => {
  for (const sides of ['', 'sideways', 'Both', 'toString', '__proto__', 'constructor']) {
    assert.equal(parseQuoteParams(`?windows=40&sides=${encodeURIComponent(sides)}`), null, `sides=${JSON.stringify(sides)}`);
  }
});
check('parse needs both values', () => {
  assert.equal(parseQuoteParams(''), null);
  assert.equal(parseQuoteParams('?windows=40'), null);
  assert.equal(parseQuoteParams('?sides=both'), null);
});

console.log(failures ? `\n${failures} failed` : '\nall pricing checks passed');
process.exitCode = failures ? 1 : 0;
