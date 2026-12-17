# Pavexa

Pavexa is a French payment platform that lets companies accept online payments, invoice, manage subscriptions, pay out partners and follow every money flow in one place.

## Audience

- Decision-makers (executives, finance directors, e-commerce leads) read first. In five seconds they must retain: it is reliable and it grows my revenue.
- Developers read right after, and often have the last word. They judge the quality of what is shown: real code, a real interface, careful documentation. No page leaves them out.
- Clients range from a start-up taking its first euro to groups processing millions of transactions.

## Temperament

- Crisp, cool precision lit by one saturated, multi-hued energy: assured and exact, with a touch of warmth; proud of its numbers, never boastful.
- The reference is a well-made card receipt or invoice: the total is found in one second, the figures are aligned, one clear mark says it went through, and nothing on it is decoration.
- Large headlines are light and calm; the energy lives in one gradient field and in small, precise responses.

## Rules that hold on every page

- The light theme is the reference; dark mode (the `dark` class) must be as polished. Surfaces are cool and luminous: no flat grey page, no navy, no pink tint.
- Colour comes only from theme tokens (`bg-primary`, `text-on-surface-variant`, ...). No hex, no default Tailwind palette.
- One filled button per view: the main action "Commencer gratuitement". The header repeats that same action and is the only exemption.
- The sales action ("Parler à l'équipe commerciale") is tonal or outlined, never a second filled button; in the header it is a text link with a forward arrow.
- The brand gradient is `bg-linear-to-r from-gradient-start via-gradient-mid to-gradient-end`: azure, indigo, magenta at saturated mid tones. Never use the pale `*-container` colours as a gradient.
- The gradient fills one large field per page, beside or behind the hero, and moves slowly. No text sits on it: text stays on `surface`.
- At most one section per page is dark: the developer band. It carries the `dark` class (the generated CSS re-resolves every token for descendants of `.dark`), so inside it all components use the ordinary roles (`bg-surface`, `text-on-surface`, `text-primary`, ...), never `inverse-*`. It is the only dark band on the light page.
- Headlines use the expressive face at weight 400 to 500 (`text-display-*`, `text-headline-*`); titles and labels use the neutral face at 600; body at 400.
- `text-display-large` is for the hero headline only.
- Every figure, rate and calculator result uses `tabular-nums lining-nums` and sits in the expressive face at headline size or larger, with its unit and its scope ("99,99 % de disponibilité").
- Only figures given in the content plan appear; none is invented, rounded up or compared to a competitor. A figure appears once per page.
- The product is shown, not described: each product claim sits next to a real component, real code, or a dashboard fragment built from the library.
- No stock photography, no people in suits, no abstract 3D blobs, no icon-in-a-circle cards.
- Code is real and runnable: monospace system stack, a copy button, one tab per official library, no truncated statement.
- Copy is French, vouvoiement, short sentences, sentence case, no exclamation mark, no emoji.
- A heading states a result in ten words or fewer.
- Forbidden words: solution, disruptif, 360°, révolutionnaire, best-in-class, and any empty superlative.
- A link or button names its destination or action ("Voir les tarifs"), never "En savoir plus".
- Motion explains (a payment going through, a dashboard filling) or reveals content once; it uses `@udixio/motion` tokens.
- Motion never delays reading or a click, and shows the final state under `prefers-reduced-motion`.
- The only decorative motion is the slow gradient field; it pauses off-screen and when motion is reduced.
- Microinteractions: a link or text button with an end arrow shifts the arrow a few pixels on hover and focus (`spring.fast.spatial`, none under reduced motion); an interactive card lifts by one tonal step (`surface-container-low` to `surface-container`), never a shadow bloom.
- Sections are separated by the same large vertical gap; content sits in one centred column no wider than 72rem.
- A line of text is never wider than 65 characters.
- Trust is shown by figures, client logos and named certifications (ACPR, PCI DSS niveau 1, DSP2) in one quiet row, never by padlock or shield clip-art.
- Accessibility (RGAA): `lang="fr"`, one `h1` per page, headings in order, visible focus, 48px targets, every control named, nothing conveyed by colour alone.
- Speed: no layout shift (images and embeds have dimensions), no third-party script, fonts with `display=swap`, only the weights in use.

## Why the theme is what it is

- Source colour, a vivid orchid-magenta (#CC22B8): bright and energetic, far from bank navy and money green; white text on it passes 4.5:1.
- Variant Udixio, contrast level 0: the variant keeps every on-colour readable on its container and generates the tokens of the custom palette; level 0 already gives 4.5:1 text.
- Secondary, a quiet steel blue 100 degrees from the primary: code, data and tonal controls, so the product reads as engineered.
- Tertiary (violet, 55 degrees cool of the primary) and `sky` (azure, 115 degrees): with the primary they make the gradient. The brand has no warm accent, so no brand colour sits near the error red.
- Neutral takes the secondary's cool hue at chroma 6; `on-surface` is a deep cool ink (tone 10). Warmth comes from the accent alone.
- Error is a red-orange (hue 28): 49 degrees from the primary, over 100 from the violet and azure, and off the gradient path, so a failed payment never reads as brand and a highlight never as a warning.
- Geist (expressive, 400-500): an even neo-grotesque with tabular lining figures; light headlines read calm and exact. Figtree (neutral): open and very legible at 16px.
- Display sizes in the theme are the mobile base; the engine adds 12.5% from the `lg` breakpoint.

## Refused defaults

- Navy and grey "bank" styling; green for money; the default Material purple; warm pink surfaces.
- Pale two-tone wash gradients; heavy 600 headlines; ink-trap quirky display faces.
- The interchangeable start-up page: a centred headline over a gradient blob, three circled icons in a row, an auto-rotating testimonial carousel, a chat bubble.
- Stock photos of people shaking hands; padlock and shield clip-art as proof.
- Blocks of text; links that name nothing; a cookie wall that blocks reading.
- Component defaults left as they come when a brand variant exists: restyle through `className` parts and theme tokens, never raw CSS.

Index: components are described in design/components.md.
