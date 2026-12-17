# Components

Generic components only. Each file says when to use it and when not, its variants and hierarchy, how to customise it for Pavexa (props, `className` parts, motion tokens) and what to keep. Read the file before using the component; page-specific layout is not described here.

## Udixio components (`@udixio/ui-react`)

- [button](components/button.md): one main action per view; hierarchy filled > tonal > outlined > text
- [icon-button](components/icon-button.md): compact icon-only actions
- [card](components/card.md): a container for one subject
- [chip](components/chip.md): filters, choices, quick actions
- [tabs](components/tabs.md): parallel views of one subject
- [text-field](components/text-field.md): text input, forms
- [switch](components/switch.md): instant on-off settings
- [checkbox](components/checkbox.md): independent choices, terms
- [tooltip](components/tooltip.md): short labels for controls
- [snackbar](components/snackbar.md): short status confirmations
- [badge](components/badge.md): status dots and counts
- [divider](components/divider.md): a rule between groups
- [menu](components/menu.md): navigation panels and lists of actions or options
- [side-sheet](components/side-sheet.md): mobile nav, preferences, side forms
- [progress-indicator](components/progress-indicator.md): real waits and step progress

## Components the team builds

- [section](components/section.md): the unit of page rhythm
- [site-header](components/site-header.md): sticky top bar with the two actions
- [hero](components/hero.md): first screen of a page
- [stat-row](components/stat-row.md): key figures with unit and scope
- [logo-row](components/logo-row.md): client names, one quiet row
- [testimonial](components/testimonial.md): customer quote with a measured result
- [code-sample](components/code-sample.md): runnable code, one tab per library
- [product-demo](components/product-demo.md): scripted live view of the product
- [pricing-summary](components/pricing-summary.md): the public rates, plainly
- [feature-row](components/feature-row.md): one capability beside its proof
- [cta-band](components/cta-band.md): closing call to action
- [faq](components/faq.md): native disclosures that remove a doubt
- [site-footer](components/site-footer.md): closing navigation and legal
- [consent-banner](components/consent-banner.md): RGPD consent request

## Common rules

- Style with theme tokens and Tailwind utilities; override a Udixio component only through `className` parts, not raw CSS.
- Motion tokens: springs `spring.fast.spatial`, `spring.default.spatial`, `spring.default.effects`, `spring.slow.spatial`; durations `short1` to `extraLong4`; easings `standard`, `standardDecelerate`, `standardAccelerate`. A component `motion` prop takes `{ timing: '<spring token>' }` or `{ timing: { duration, easing } }`.
- Where Udixio has no component (carousel on mobile, accordion, code block), build the generic one listed above instead.
