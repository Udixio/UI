# CodeSnippet (team-built)

A short block of real code the visitor can copy: the one-line install script, a configuration line.

## When to use
- The setup section of the home page, the install guide, the self-hosting block. Always real code the product accepts, never an illustration.
- Not for long listings (link to the documentation) and not for terminal sessions with output.

## Structure
- A `<figure>` holding a `<pre><code>` in the monospace stack (`font-mono`), `text-body-medium`, on `bg-surface-container` with a `border-outline-variant` hairline; a `<figcaption>` or an `aria-label` that says what the code is ("Script à coller dans l'en-tête de votre site").
- A copy IconButton (tonal) in the top corner, labelled "Copier le code". On activation it copies through the Clipboard API, and a visually hidden `aria-live="polite"` region says "Code copié" (or "Copie impossible, sélectionnez le code" on failure); the visible label may change to "Copié" for two seconds.
- Several variants (one per platform) are placed in Tabs, one CodeSnippet per panel.

## Brand customisation
- No syntax highlighter and no third-party script: the code is plain text in `text-on-surface`; the only colour allowed is `text-primary` for the one value the visitor must replace (their site identifier), also marked in words.
- Long lines scroll horizontally inside the block (`overflow-x-auto`, focusable with a visible outline); they never wrap mid-token, and the block never forces the page wider on a phone.
- The snippet is the same text everywhere it appears; it comes from one source.

## Keep
- The code is selectable, and the block is a labelled region reachable by keyboard.
- Copying works without a cookie or a request: it never sends the copied text anywhere.
- Without JavaScript the code stays visible and selectable; only the button is absent.
