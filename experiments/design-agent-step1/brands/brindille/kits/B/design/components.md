# Components

Generic components this product uses across its screens. One line each: import, what it is for here, when to use it. Guidelines per component are in `components/<name>.md`.

- **Button**: `import { Button } from '@udixio/ui-react'`. The action of a screen or a form. Use it for every labelled action: filled for the one main action, tonal or outlined for a secondary, text for the lowest emphasis. See `components/button.md`.
- **Fab**: `import { Fab } from '@udixio/ui-react'`. The single main action of the app's home, "Ajouter une plante". Use it only when the screen is a list and has no filled Button.
- **Card**: `import { Card } from '@udixio/ui-react'`. One subject on a calm surface: a task, a plant, a step. Use it to group what belongs together; never to decorate.
- **Checkbox**: `import { Checkbox } from '@udixio/ui-react'`. Ticking a task as done. Use it with a visible label, one per task.
- **TextField**: `import { TextField } from '@udixio/ui-react'`. Typing a short text (a nickname, a place) or picking one plant in a long list (`type="select"`). Use it for any form input.
- **Chip**: `import { Chip } from '@udixio/ui-react'`. Choosing one answer among two to four short options (light, pot size, last watering). Use it one chip per option, not the Chips collection.
- **Snackbar**: `import { Snackbar } from '@udixio/ui-react'`. A short confirmation after an action ("C'est noté"). Use it instead of any pop-up.
- **Divider**: `import { Divider } from '@udixio/ui-react'`. A thin line between two groups of the same list. Use it rarely; spacing separates better.
- **StatusTag** (to build, `components/StatusTag.tsx`): a small text label giving the state of a task or plant ("Aujourd'hui", "Prévu hier", "À venir", "Fait"). Use it next to a task title, always with words.
- **Disclosure** (to build, `components/Disclosure.tsx`): a question that opens its answer, on a native `<details>`. Use it for FAQs and any short optional explanation.
- **Placeholder** (to build, `components/Placeholder.tsx`): the visible box marked `[placeholder]` for anything we do not have yet (logo, photo, drawing, contact, legal link). Use it wherever an asset is missing; never fake it.
