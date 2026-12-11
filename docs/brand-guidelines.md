# ShineOps Brand Guidelines v1.1

Window cleaning for Edmonton businesses and homes. Edmonton-run, founded by Jaxon Fuller. Pure-water, water-fed-pole cleaning: bold, fast, spot-free.

## Quick Reference

| Element | Value |
|---------|-------|
| Primary Color | #1636A0 |
| Secondary Color | #5DB83A |
| Accent Color | #8FA6FF |
| Primary Font | Archivo (expanded, black) |
| Voice | Bold, Direct, Local, Energetic |

## 1. Color Palette

The palette comes from the owner's logo, the skyline badge: Shine Blue for the badge, Sparkle Green for the four-point sparkle and the one lit window, and near-black ink for the wordmark. Night Glass gives the site its dark, cinematic base.

### Primary Colors

| Name | Hex | RGB | Usage |
|------|-----|-----|-------|
| Shine Blue | #1636A0 | rgb(22,54,160) | Logo badge, big brand panels, fills behind white text |
| Shine Blue Deep | #0F2878 | rgb(15,40,120) | Hover and pressed states on blue |

### Secondary Colors

| Name | Hex | RGB | Usage |
|------|-----|-----|-------|
| Sparkle Green | #5DB83A | rgb(93,184,58) | CTAs, the sparkle, highlights, "lit window" accents |
| Sky Tint | #8FA6FF | rgb(143,166,255) | Blue text and links on dark backgrounds |
| Glint Cyan | #7CE7FF | rgb(124,231,255) | Water only: jets, rinse sheets, purity readouts |

### Neutral Palette

| Name | Hex | RGB | Usage |
|------|-----|-----|-------|
| Night Glass | #0A1428 | rgb(10,20,40) | Main dark background |
| Deep Pane | #111F3B | rgb(17,31,59) | Cards and raised surfaces on dark |
| Ink | #111318 | rgb(17,19,24) | Wordmark "SHINE", text on light |
| Frost | #F4F6FA | rgb(244,246,250) | Light sections, text on dark |
| Steel | #9AA6BF | rgb(154,166,191) | Muted text on dark |
| Mullion | #24324F | rgb(36,50,79) | Borders and dividers on dark |

### Semantic Colors

| State | Hex | Usage |
|-------|-----|-------|
| Success | #5DB83A | Form sent, confirmations |
| Warning | #FFB020 | Cautions |
| Error | #FF5A5F | Form errors |
| Info | #8FA6FF | Notes |

### Accessibility

Measured with the WCAG formula:

- Frost on Night Glass: 17.0:1. Use for body text.
- Night Glass on Sparkle Green: 7.3:1. Use for primary buttons. Never put white text on Sparkle Green (2.5:1).
- Sparkle Green on Night Glass: 7.3:1. Fine for highlights and links.
- White on Shine Blue: 10.2:1. Fine for any text on blue panels.
- Shine Blue on Night Glass: 1.8:1. Never use it for text on dark; use Sky Tint (7.9:1) instead.
- Shine Blue on Frost: 9.4:1. Fine for text on light sections.
- Steel on Night Glass: 7.5:1. Fine for secondary text.

## 2. Typography

### Font Stack

```css
--font-display: 'Archivo', 'Arial Black', sans-serif; /* font-stretch: 125%; weight 800-900 */
--font-sans: 'Archivo', system-ui, -apple-system, sans-serif;
--font-mono: 'JetBrains Mono', ui-monospace, monospace;
```

Archivo is one variable family with a width axis. Headlines run it expanded (125%) and black, which reads loud and wide, like a sheet of water across a pane. Body copy runs it at normal width. JetBrains Mono is for small labels, prices and counters only.

### Type Scale

| Element | Size (Desktop) | Size (Mobile) | Weight | Line Height |
|---------|----------------|---------------|--------|-------------|
| H1 | 104px | 48px | 900 | 0.92 |
| H2 | 64px | 36px | 900 | 1.0 |
| H3 | 28px | 22px | 800 | 1.15 |
| H4 | 20px | 18px | 700 | 1.3 |
| Body | 17px | 16px | 400 | 1.6 |
| Body Large | 20px | 18px | 400 | 1.55 |
| Small | 14px | 14px | 500 | 1.5 |
| Caption | 12px | 12px | 500 | 1.4 |

### Font Loading

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet">
```

## 3. Logo Usage

The owner's logo is the **skyline badge**: a Shine Blue circle holding three white buildings with window grids, one window lit Sparkle Green, a white ground line, and a Sparkle Green four-point sparkle at the top right. Beside or below it, the wordmark reads SHINE OPS in a wide, heavy grotesk (Archivo expanded black matches it), with WINDOW CLEANING in widely tracked capitals underneath. The site header adds "by Jaxon Fuller".

Reference board (local only, not committed): `.reference/logo-board.png`.

### Variants

| Variant | File | Use Case |
|---------|------|----------|
| Primary lockup, on light | assets/img/logo.svg | Badge + "SHINE" in Ink + "OPS" in Shine Blue |
| Reversed lockup, on dark or blue | assets/img/logo-reversed.svg | White badge with blue buildings, wordmark all white |
| Badge only | assets/img/favicon.svg | Favicon, profile photo, small spaces |

### Clear Space

Keep space equal to the sparkle's height on every side of the logo.

### Minimum Size

| Context | Minimum Width |
|---------|---------------|
| Full lockup, screen | 140px |
| Badge, screen | 24px (below 32px drop the window grid to plain buildings, as on the board) |

### Don'ts

- Don't recolour the sparkle or the lit window. Both are always Sparkle Green.
- Don't put "OPS" in Shine Blue on a dark background (1.8:1). Use the reversed lockup.
- Don't stretch, skew or outline the wordmark.

## 4. Voice & Tone

### Personality

| Trait | Description | Example |
|-------|-------------|---------|
| Bold | Short, confident claims we can back up | "Streak-free or we come back. Free." |
| Direct | Say the price, the time and the next step | "40 windows, outside only: $360." |
| Local | Edmonton is home: the weather, the dust, the winters | "Spring melt left a film on everything. We'll take it off." |
| Energetic | Verbs first, fast rhythm | "Book it. We'll handle the ladders." |

### Tone by Context

| Context | Tone | Example |
|---------|------|---------|
| Hero | Loud and short | "Glass you forget is there." |
| Services | Plain and specific | "Storefronts every two weeks, before you open." |
| Pricing | Upfront, no fine print | "No hidden fees. The number you see is the number you pay." |
| Forms | Friendly and quick | "Tell us about the windows. We reply within one business day." |
| Errors | Calm, says the fix | "That email looks off. Check for a typo?" |

### Prohibited Terms

| Avoid | Reason | Use Instead |
|-------|--------|-------------|
| Synergy, solutions, leverage | Corporate filler | Say what we do |
| Best-in-class, world-class | Unprovable | A specific promise |
| Cheap | Undercuts trust | Upfront, fair |

## 5. Imagery Guidelines

### Photography Style

- Real Edmonton: the skyline, the river valley, prairie light, winter sun on glass.
- Real crews and real buildings. No stock-model smiles.
- High contrast, deep shadows, crisp highlights.

### Graphics

- Glass, water, light: panes, beads of water, a brush head scrubbing, pure water sheeting off and drying spot-free.
- Motion has a reason. A wipe reveals, a glint draws the eye to the call to action.
- Respect reduced-motion settings: show the clean end state, skip the animation.

## 6. Design Components

### Buttons

| Type | Background | Text | Border | Radius |
|------|------------|------|--------|--------|
| Primary | #5DB83A | #0A1428 | none | 999px |
| Secondary | transparent | #F4F6FA | 1.5px #F4F6FA | 999px |
| On blue | #FFFFFF | #1636A0 | none | 999px |

### Cards

- Background: #111F3B
- Border: 1px #24324F
- Radius: 20px
- Hover: border turns #5DB83A and a light glint sweeps across

### Form Elements

- Input background: #0A1428
- Border: 1.5px #24324F; focus #8FA6FF with a 3px glow
- Radius: 12px
- Labels: 14px, weight 600, Frost

## Changelog

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2026-12-11 | First version |
| 1.1 | 2026-12-11 | Palette and logo rebuilt from the owner's skyline-badge logo; Hi-Vis Yellow dropped; method is water-fed pole, not squeegee |
