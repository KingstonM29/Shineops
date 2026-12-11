// contact.html: quote request form. A field table drives validation and the error copy;
// a transition table drives submission (idle -> submitting -> sent | error).
import { CONTACT } from './site.js';
import { PRICING, SIDE_LABELS, parseQuoteParams, quote, quoteParams, summary } from './pricing.js';

// Where requests go. Empty string = no form service: the form opens a pre-filled email instead.
const FORM_ENDPOINT = 'https://formsubmit.co/ajax/shineopswindows@gmail.com';
const SUBJECT = 'New ShineOps quote request';
const TIMEOUT_MS = 15000;

const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
const isPhone = (value) => {
  const digits = value.replace(/\D/g, '');
  return digits.length === 10 || (digits.length === 11 && digits.startsWith('1'));
};
const isWholeNumber = (value) => /^\d+$/.test(value) && Number(value) > 0;

// One row per field, in page order. `required` is a boolean or a rule over all the values.
const FIELDS = {
  name: { required: true, missing: 'Add your name so we know who to reply to.' },
  business: { required: false },
  email: { required: true, valid: isEmail, missing: 'Add your email address.', invalid: 'That email looks off. Check for a typo?' },
  phone: {
    required: (values) => values.contact !== 'email',
    valid: isPhone,
    missing: 'Add a phone number so we can call or text you.',
    invalid: 'That number looks off. Use 10 digits, like 780 555 0123.',
  },
  property: { required: true, missing: 'Pick the kind of property.' },
  service: { required: true, missing: 'Pick a service, or "Not sure yet".' },
  windows: { required: false, valid: isWholeNumber, invalid: 'Use a whole number, like 24. A rough count is fine.' },
  sides: { required: true, missing: 'Pick outside, inside or both.' },
  contact: { required: true, missing: 'Pick how we should reach you.' },
  message: { required: false },
};

const CONTACT_LABELS = { email: 'Email', phone: 'Phone call', text: 'Text message' };
const REPLY_BY = {
  email: (values) => `We'll reply to ${values.email} within one business day.`,
  phone: (values) => `We'll call ${values.phone} within one business day.`,
  text: (values) => `We'll text ${values.phone} within one business day.`,
};

// Submission. Only these moves exist; anything else (a second submit while sending) is ignored.
const TRANSITIONS = {
  idle: { submit: 'submitting' },
  submitting: { sent: 'sent', failed: 'error', handoff: 'mailto' },
  error: { submit: 'submitting' },
  sent: {},
  mailto: {},
};
const VIEWS = {
  idle: { form: true, busy: false, button: 'Send my request', result: null },
  submitting: { form: true, busy: true, button: 'Sending…', result: null },
  error: { form: true, busy: false, button: 'Try again', result: 'error' },
  sent: { form: false, busy: false, button: 'Send my request', result: 'sent' },
  mailto: { form: false, busy: false, button: 'Send my request', result: 'mailto' },
};

const form = document.querySelector('[data-form]');
const submitButton = form.querySelector('[data-submit]');
const buttonLabel = submitButton.firstChild;
const errorSummary = form.querySelector('[data-error-summary]');
const results = document.querySelectorAll('[data-result]');
const quoteCard = document.querySelector('[data-quote]');
let state = 'idle';
let attempted = false;
let lastValues = null;

// ---------- Prefill from the calculator: contact.html?windows=40&sides=both ----------
const prefill = parseQuoteParams(location.search);
if (prefill) {
  form.elements.windows.value = prefill.windows;
  form.elements.sides.value = prefill.sides;
}
renderQuote();
syncPhoneRequirement();

form.addEventListener('input', (event) => {
  if (event.target.name === 'windows' || event.target.name === 'sides') renderQuote();
  if (attempted) refreshField(event.target.name, { clearOnly: true });
});
form.addEventListener('change', (event) => {
  if (event.target.name === 'contact') syncPhoneRequirement();
  if (!attempted) return;
  refreshField(event.target.name);
  if (event.target.name === 'contact') refreshField('phone');
});
errorSummary.addEventListener('click', (event) => {
  const link = event.target.closest('a[data-field]');
  if (!link) return;
  event.preventDefault();
  controlsOf(link.dataset.field)[0].focus();
});
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!TRANSITIONS[state].submit) return;
  attempted = true;
  const values = readValues();
  const errors = validate(values);
  showErrors(errors);
  const firstInvalid = Object.keys(FIELDS).find((name) => errors[name]);
  if (firstInvalid) {
    controlsOf(firstInvalid)[0].focus();
    return;
  }
  lastValues = values;
  transition('submit');
  if (!FORM_ENDPOINT) {
    location.href = mailtoHref(values);
    transition('handoff');
    return;
  }
  transition((await post(values)) ? 'sent' : 'failed');
});

function transition(event) {
  state = TRANSITIONS[state][event];
  const view = VIEWS[state];
  form.dataset.state = state;
  form.hidden = !view.form;
  form.setAttribute('aria-busy', String(view.busy));
  submitButton.setAttribute('aria-disabled', String(view.busy));
  buttonLabel.textContent = `${view.button} `;
  if (lastValues) {
    const href = mailtoHref(lastValues);
    document.querySelectorAll('[data-mailto]').forEach((link) => { link.href = href; });
    document.querySelector('[data-sent-detail]').textContent = REPLY_BY[lastValues.contact](lastValues);
  }
  results.forEach((panel) => { panel.hidden = panel.dataset.result !== view.result; });
  if (!view.form) {
    quoteCard.hidden = true;
    document.querySelector(`[data-result="${view.result}"]`).focus();
  }
}

async function post(values) {
  try {
    const response = await fetch(FORM_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload(values)),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = await response.json().catch(() => null);
    return response.ok && body !== null && String(body.success) !== 'false';
  } catch {
    return false;
  }
}

// What the business receives, by form service or by email. Empty optional fields are left out.
function details(values) {
  const q = quoteFrom(values);
  return Object.fromEntries(Object.entries({
    Name: values.name,
    Business: values.business,
    Email: values.email,
    Phone: values.phone,
    'Property type': values.property,
    Service: values.service,
    Windows: values.windows,
    Sides: SIDE_LABELS[values.sides],
    'Best way to reach': CONTACT_LABELS[values.contact],
    'Instant quote': q && summary(q),
    Message: values.message,
  }).filter(([, value]) => value));
}

function payload(values) {
  return {
    ...details(values),
    _subject: SUBJECT,
    _template: 'table',
    _replyto: values.email,
    _honey: form.elements._honey.value,
  };
}

function mailtoHref(values) {
  const body = Object.entries(details(values)).map(([key, value]) => `${key}: ${value}`).join('\n');
  return `mailto:${CONTACT.email}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(body)}`;
}

function readValues() {
  const data = new FormData(form);
  return Object.fromEntries(Object.keys(FIELDS).map((name) => [name, String(data.get(name) ?? '').trim()]));
}

function validate(values) {
  const errors = {};
  for (const [name, rule] of Object.entries(FIELDS)) {
    const value = values[name];
    const required = typeof rule.required === 'function' ? rule.required(values) : rule.required;
    if (!value) {
      if (required) errors[name] = rule.missing;
    } else if (rule.valid && !rule.valid(value)) {
      errors[name] = rule.invalid;
    }
  }
  return errors;
}

function controlsOf(name) {
  const control = form.elements.namedItem(name);
  return control instanceof RadioNodeList ? [...control] : [control];
}

function showFieldError(name, message) {
  const slot = form.querySelector(`[data-error-for="${name}"]`);
  if (slot) slot.textContent = message;
  controlsOf(name).forEach((control) => {
    if (message) control.setAttribute('aria-invalid', 'true');
    else control.removeAttribute('aria-invalid');
  });
}

function showErrors(errors) {
  Object.keys(FIELDS).forEach((name) => showFieldError(name, errors[name] ?? ''));
  const names = Object.keys(FIELDS).filter((name) => errors[name]);
  errorSummary.innerHTML = names.length
    ? `<p>${names.length === 1 ? 'One thing to fix' : `${names.length} things to fix`} before we can send this:</p><ul>${
      names.map((name) => `<li><a href="#${controlsOf(name)[0].id}" data-field="${name}">${errors[name]}</a></li>`).join('')}</ul>`
    : '';
}

// After a failed submit, fields re-check as they change. While typing we only clear errors.
function refreshField(name, { clearOnly = false } = {}) {
  if (!Object.hasOwn(FIELDS, name)) return;
  const message = validate(readValues())[name] ?? '';
  if (clearOnly && message) return;
  showFieldError(name, message);
}

function syncPhoneRequirement() {
  const required = FIELDS.phone.required({ contact: form.elements.contact.value });
  form.elements.phone.required = required;
  form.querySelector('[data-phone-optional]').hidden = required;
}

// The quote follows the form: whatever windows and sides say now is what we show and send.
function quoteFrom(values) {
  const windows = Number(values.windows);
  const { min, max } = PRICING.windows;
  if (!isWholeNumber(values.windows) || windows < min || windows > max || !SIDE_LABELS[values.sides]) return null;
  return quote(windows, values.sides);
}

function renderQuote() {
  const q = quoteFrom(readValues());
  quoteCard.hidden = !q;
  if (!q) return;
  // Each segment of "40 windows · Both sides · $640" stays on one line when the card wraps.
  const segments = summary(q).split(' · ').map((part) => Object.assign(document.createElement('span'), { textContent: part }));
  quoteCard.querySelector('[data-quote-summary]').replaceChildren(...segments.flatMap((span, i) => (i ? [' · ', span] : [span])));
  quoteCard.querySelector('[data-quote-change]').href = `pricing.html?${quoteParams(q)}`;
}
