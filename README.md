# ShineOps Window Cleaning

Marketing site for ShineOps, Edmonton-run window cleaning by Jaxon Fuller. Static HTML, CSS and vanilla JavaScript with no build step, so it can be hosted anywhere.

## Run it

```sh
python3 -m http.server 5410
```

Then open http://localhost:5410. Pages use ES modules, so open them through a server, not from `file://`.

GSAP 3, ScrollTrigger and Lenis load from jsdelivr; Archivo and JetBrains Mono load from Google Fonts.

## Pages

| Page | Focal point |
|------|-------------|
| `index.html` Home | The wipeable glass hero, then the intro, before/after slider, steps, promises, the cinematic Google reviews and the CTA |
| `about.html` About me | Jaxon's page and the service-area map |
| `services.html` Our services | Service cards, the exploded view of the purification cart, the 3-step wash, pros and limits, FAQ |
| `pricing.html` Pricing | The instant quote calculator |
| `contact.html` Contact | The quote form and the aurora photo panel |

## Where things live

- `docs/brand-guidelines.md`: colours, type, voice and components. The source of truth.
- `assets/design-tokens.css`: generated from the guidelines. `assets/css/site.css` imports it and names the brand colours as custom properties (`--shine-blue`, `--sparkle-green`, `--night-glass`, `--frost` and so on).
- `assets/css/site.css`, `assets/js/site.js`: shared styles and behaviour (header, mobile menu, Lenis, scroll reveals). Each page adds its own `assets/css/<page>.css` and `assets/js/<page>.js`.
- `assets/js/glass.js`: the canvas glass renderer (sky, grime, water beads, brush) shared by the hero and the before/after slider.
- `assets/js/hero.js`: the hero state machine.
- `assets/js/pricing.js`: the price table and the pure quote function.
- `tools/partials/wash-system.html`, `assets/css/wash-system.css`, `assets/js/wash-system.js`: "Inside the Tucker", the pinned exploded view of the water-fed cart on the services page. The six `<li data-stage>` rows are the stage table (parts, TDS reading, water colour, card copy) and drive the whole timeline. The TDS numbers are illustrative and labelled so. The pinned sequence runs about eight screens; `SCROLL_PER_UNIT` in `wash-system.js` shortens it.
- `about.html`: the service-area map is drawn from the town list. Each `<li>` carries `data-x`/`data-y` (km east and north of downtown) and a `data-label` side; add or rename a town there and adjust its label side if it collides.
- `tools/partials/*.html`: shared markup (header, footer, reviews, the wash system). Edit a partial, then run `node tools/sync-partials.mjs` to stamp it into every page that has its markers.
- `tools/make-logo.py`: rebuilds `assets/img/logo.svg`, `logo-reversed.svg` and `favicon.svg` (instructions at the top of the file).

## Checks

```sh
node tests/pricing.check.mjs
```

Asserts the quote maths (20 windows outside, 20 both, 5 inside at the minimum, 100 both) and the pricing-to-contact query string round trip.

## Data shapes

**Pricing** (`assets/js/pricing.js`): one table, `PRICING = { currency: 'CAD', ratePerWindow: { outside: 9, inside: 7 }, minimum: 149, windows: { min: 5, max: 100, step: 1, initial: 20 } }`. Sides are `'outside' | 'inside' | 'both'`. `quote(windows, sides)` returns `max(minimum, windows × sum of the chosen sides' rates)` and says whether the minimum applied.

**Hero** (`assets/js/hero.js`): a transition table, `dirty → autoWipe → handoff → clean`. The auto wipe plays a table of strokes (`scrub`, `rinse`, `travel`) in pane coordinates, cleaning about 70% of the glass; the visitor scrubs the rest with the pointer, and at 95% coverage the final rinse and gleam play. Reduced motion starts in `clean`.

**Contact form** (`assets/js/contact.js`): the `FIELDS` table holds each field's required rule, validator and messages, and both validation and error text come from it. Submission is a transition table, `idle → submitting → sent | error` (plus `mailto` when no endpoint is set, and `error → submitting` to retry); a `VIEWS` table drives the button, `aria-busy` and the result panels. "Sent" shows only after FormSubmit answers `success: "true"`; a network failure, a non-OK status or an unreadable reply shows the error panel with a pre-filled email link.

**Pricing to contact**: the Book button links to `contact.html?windows=40&sides=both`. `parseQuoteParams()` in `pricing.js` is the only reader of that query string. It clamps whole numbers into 5..100 and returns `null` for anything malformed, in which case the form is left empty.

## To confirm before launch

- [ ] **Pricing rates are sample rates.** `$9` a window outside, `$7` inside, `$149` minimum, 5 to 100 windows on the slider. Change them in the `PRICING` table at the top of `assets/js/pricing.js`, then run `node tests/pricing.check.mjs` and update the expected values.
- [ ] **Form email activation.** `FORM_ENDPOINT` in `assets/js/contact.js` is `https://formsubmit.co/ajax/shineopswindows@gmail.com`. The first real submission sends a one-time activation email to shineopswindows@gmail.com; click it, or no submissions arrive. If the endpoint is ever emptied, the form falls back to opening a pre-filled email.
- [ ] **Google reviews link.** `GOOGLE_REVIEWS_URL` in `assets/js/reviews.js` is empty, so the "Read all reviews on Google" link stays hidden. Paste the Google Business Profile reviews URL there.
- [ ] **FlowKM link.** The footer credit is plain text. Put FlowKM's URL in `data-href` on the `.powered-by` line in `tools/partials/footer.html`, then run `node tools/sync-partials.mjs`.
- [ ] **About me copy: confirm with Jaxon.** Written in first person from these facts only: built and run by Jaxon Fuller, U of A economics student, played soccer for the U of A, started ShineOps in 2024, serves the Edmonton area.
- [ ] **Photo of Jaxon.** The About me page has a "Photo of Jaxon coming soon" slot.
- [ ] **What counts as one window.** Pricing step 1 asks the owner to confirm whether a window means each pane, each sash or each frame.
- [ ] **Inside method.** The Inside card on pricing asks whether sills are wiped.
- [ ] **GST.** The pricing promise says the number you see is the number you pay; confirm GST is included, or change the copy.
- [ ] **Buildings over 100 windows.** The slider stops at 100 and the copy asks bigger buildings to send their details. Raise `PRICING.windows.max` if the business prices larger jobs online.
- [ ] **Aurora photo.** `assets/img/edmonton-aurora.png` is 310 × 163, shown at no more than 2× in a framed panel. Its name appears once, in the `src` in `contact.html`. For a high-res version, swap the file and raise `max-width: 38.75rem` on `.aurora__photo` in `assets/css/contact.css`.
- [ ] **Services details** (`services.html`, all marked `.tbc`): storefront plans (inside glass included or an add-on, visits before opening); office and low-rise (highest floor reached from the ground, after-hours or weekend visits); residential inside glass; post-construction (scraping and detail work, site visit or photos for pricing); screens taken out and refitted; track cleaning method; eavestroughs (method and access, downspouts flushed, debris bagged and taken away, months booked); FAQ answers on gates, pets and an outside tap, the winter cut-off temperature, rain and wind, the streak-free window in days, and the insurer, coverage amount and WCB account.
- [ ] **About me details** (`about.html`, marked `.tbc`): travel outside the service area, insurer and coverage amount, WCB Alberta account, training and certificates.
- [ ] **Promises written as copy, not placeholders.** On About me: "If it has to change, you hear it from me first", "Gates closed behind us", "You get the price before we start". Read them with Jaxon before launch.
- [ ] **Promises.** "We reply within one business day" and "Streak-free or we come back. Free." appear across the site. Make sure the business keeps them.

Placeholders in the pages are wrapped in `<span class="tbc">` and show a dashed amber underline. Search for `class="tbc"` to find every one.
