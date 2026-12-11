// Window cleaning prices. Pure: no DOM, so the browser and `node tests/pricing.check.mjs` share it.

// SAMPLE RATES. The owner must confirm every number here before launch.
export const PRICING = {
  currency: 'CAD',
  ratePerWindow: { outside: 9, inside: 7 },
  minimum: 149,
  windows: { min: 5, max: 100, step: 1, initial: 20 },
};

// Which faces of the glass each choice cleans. A sides value is 'outside' | 'inside' | 'both'.
export const SIDES = { outside: ['outside'], inside: ['inside'], both: ['outside', 'inside'] };

export const SIDE_LABELS = { outside: 'Outside only', inside: 'Inside only', both: 'Both sides' };

export function quote(windows, sides, pricing = PRICING) {
  const rate = SIDES[sides].reduce((sum, side) => sum + pricing.ratePerWindow[side], 0);
  const subtotal = windows * rate;
  const total = Math.max(pricing.minimum, subtotal);
  return { windows, sides, rate, subtotal, total, minimumApplied: subtotal < pricing.minimum };
}

const moneyFormats = new Map();
export function formatMoney(amount, pricing = PRICING) {
  if (!moneyFormats.has(pricing.currency)) {
    moneyFormats.set(pricing.currency, new Intl.NumberFormat('en-CA', {
      style: 'currency', currency: pricing.currency, minimumFractionDigits: 0, maximumFractionDigits: 0,
    }));
  }
  return moneyFormats.get(pricing.currency).format(amount);
}

// "40 windows × $9 outside", "20 windows × $16 (outside $9 + inside $7)"
export function breakdown(q, pricing = PRICING) {
  const parts = SIDES[q.sides].map((side) => `${side} ${formatMoney(pricing.ratePerWindow[side], pricing)}`);
  const head = `${q.windows} windows × ${formatMoney(q.rate, pricing)}`;
  return parts.length === 1 ? `${head} ${q.sides}` : `${head} (${parts.join(' + ')})`;
}

// "40 windows · Both sides · $640"
export function summary(q, pricing = PRICING) {
  return `${q.windows} windows · ${SIDE_LABELS[q.sides]} · ${formatMoney(q.total, pricing)}`;
}

export function quoteParams({ windows, sides }) {
  return new URLSearchParams({ windows: String(windows), sides }).toString();
}

// Parses an untrusted query string such as location.search.
// Returns null when either value is missing or malformed: windows that is not a plain
// whole number ("abc", "4.5", "-3", "") or sides that is not outside, inside or both.
// A whole number outside the slider's range is clamped into it (0 -> 5, 500 -> 100).
export function parseQuoteParams(search, pricing = PRICING) {
  const params = new URLSearchParams(search);
  const rawWindows = params.get('windows');
  const sides = params.get('sides');
  if (!rawWindows || !/^\d+$/.test(rawWindows)) return null;
  if (!Object.hasOwn(SIDES, sides)) return null;
  const { min, max } = pricing.windows;
  return { windows: Math.min(max, Math.max(min, Number(rawWindows))), sides };
}
