# TextField

Udixio `TextField` (beta). Single or multi-line text input with a floating label; also select and date modes.

## When to use

- Capturing text: an e-mail to create the account, the sales contact form, the fee calculator amount.
- Not for choosing among two or three visible options (use Chip or Switch).

## Variants and hierarchy

- `filled` (default): forms on plain surfaces.
- `outlined`: forms on a tinted or gradient-adjacent surface, or when several fields sit side by side.
- `multiline` for a message; `type="select"` with `options` for a closed list.
- Use one variant per form.

## Brand customisation

- Props: `label`, `name`, `type`, `autoComplete`, `supportingText` (help), `errorText` (switches to the error colour and sets `aria-invalid`), `suffix` (a unit such as "€"), `leadingIcon` / `trailingIcon`, `mask` for formatted input.
- `className` as a string for the root, or an object for parts: `textField`, `input`, `label`, `supportingText`, `leadingIcon`, `trailingIcon`, `suffix`, `activeIndicator`, `legend`, `content`, `stateLayer`.
- Inline sign-up: in the hero and the closing band, a `type="email"` field with `autoComplete="email"` sits in one row with the filled Button as its submit; the field is `outlined` there.
- Errors are French, say what to do ("Saisissez une adresse e-mail valide"), and appear after the field is left.

## Keep

- `aria-describedby` linking the supporting or error text to the input.
- The field stays typable in every mode; the `autoComplete` hint is set.
- Never ask for more than the form needs; the sign-up form asks for an e-mail only.
