# TextField (Udixio, beta)

A labelled text input; also a multiline textarea, a select or a date field through `type` and `multiline`.

## When to use
- The quote request for the Enterprise offer, a contact form, an e-mail address.
- Not for the volume or billing choice (Slider and Switch). Registration to the trial happens in the application, not on this site.

## Variants and hierarchy
- `outlined` is the brand's variant: fields read as boxes on both `bg-surface` and `bg-surface-container-low`.
- `filled` only inside a Card that already has a border.
- One field per line; a form has one filled Button, at its end.

## Brand customisation
- Props: `label` (required, visible, French and specific: "Adresse e-mail professionnelle"), `supportingText` for the format or reassurance ("Nous ne vous enverrons rien d'autre"), `errorText` for what to fix.
- `type` for e-mail, tel, url; `suffix` for a unit; `multiline` for a message.
- `className`: a string reaches the root; an object reaches parts (`input`, `label`, `supportingText`, `activeIndicator`, `leadingIcon`, `trailingIcon`). Consumer classes are merged after the defaults, so `bg-*` and `text-*` tokens override cleanly.

## Keep
- `errorText` sets `aria-invalid`; `aria-describedby` links the supporting row. Say what went wrong and how to fix it, in one sentence.
- `ref` targets the input, not the root.
- Controlled use (`value` + `onChange`) when the form validates as the user types; otherwise `defaultValue`.
- No field is required beyond what the answer needs; never ask for data the service does not use.
