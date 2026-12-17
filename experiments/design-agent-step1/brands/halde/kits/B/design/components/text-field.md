# TextField

`import { TextField } from '@udixio/ui-react';`

## Library
Text fields let people enter text. Variants: `filled` (default), `outlined`.
- Controlled (`value` + `onChange(value)`) or uncontrolled (`defaultValue`); `multiline` for a textarea.
- `type="select"` opens a menu of `options`; `type="date"` opens a date picker; other types are native.
- `mask` reformats the input on each keystroke. `supportingText` helps, `errorText` flags (`aria-invalid`).
- `leadingIcon`, `trailingIcon`, `suffix`. `ref` targets the inner input, not the root.

## In Halde
When to use
- Every data entry: the contact request on the landing page and the new-delivery form.
- `type="select"` for the courier and the customer account; `type="tel"` and `type="email"` for contact data, with `autoComplete`.
- Times: a text field with a `mask` that gives "10 h 50". Weight or amounts: a number with a `suffix` ("kg", "€").
- A price is shown, never typed: render it as text, or as a disabled field with its `supportingText` giving the sum ("9,00 € + 4,00 €").
When not to use
- Choosing between 2 or 3 visible options (service, parcel type): use `Chip` filters, not a select.
Variant
- `outlined` everywhere: clear boundaries on a tinted surface and in dark mode. Not `filled`.
How this brand customises it
- Labels in French, short, without a colon. `supportingText` only when it prevents an error ("Entrée des marchandises, étage…").
- `errorText` says what to do ("Indiquez un numéro de téléphone"), not what went wrong.
- Tab order follows the order in which the customer dictates the data, and `autoFocus` goes on the first field of a form that is filled over the phone.
Must keep
- A visible label, `name`, the error link to the input (`aria-describedby`). Never a placeholder as the only label.
