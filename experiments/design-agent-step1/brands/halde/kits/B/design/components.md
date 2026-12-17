# Components

Each entry: import, what it is for in Halde, when to use it. Guidelines for each are in `components/<name>.md`.

- **Button**: `import { Button } from '@udixio/ui-react'`. The actions: call, ask for an account, save a delivery, assign a courier. Use: one filled per view; tonal or outlined for the second choice; text for the lowest emphasis. [`components/button.md`](components/button.md)
- **IconButton**: `import { IconButton } from '@udixio/ui-react'`. A well-known secondary action as an icon (close, back, edit). Use: dense rows and sheet headers, always with a French `label`. [`components/icon-button.md`](components/icon-button.md)
- **TextField**: `import { TextField } from '@udixio/ui-react'`. Every data entry, including select (courier, account) and masked times. Use: forms; outlined variant; never to type a computed price. [`components/text-field.md`](components/text-field.md)
- **Chip**: `import { Chip } from '@udixio/ui-react'`. A choice among a few options (service, parcel) and board filters. Use: up to 5 visible options; not as a status tag. [`components/chip.md`](components/chip.md)
- **Tabs**: `import { Tab, Tabs, TabGroup, TabPanels, TabPanel } from '@udixio/ui-react'`. Two views of the board on a phone. Use: same data, 2 to 4 views; not for page navigation. [`components/tabs.md`](components/tabs.md)
- **Card**: `import { Card } from '@udixio/ui-react'`. A few facts about one thing (a zone and its price, a supplement). Use: outlined by default; never nested, never as a table row. [`components/card.md`](components/card.md)
- **Divider**: `import { Divider } from '@udixio/ui-react'`. The line between rows and between sections. Use: instead of shadows and boxes. [`components/divider.md`](components/divider.md)
- **Snackbar**: `import { Snackbar } from '@udixio/ui-react'`. A short confirmation ("Course H-2294 enregistrée"). Use: after a finished action; not for errors that need a decision. [`components/snackbar.md`](components/snackbar.md)
- **Tooltip**: `import { Tooltip } from '@udixio/ui-react'`. A short explanation of a term ("Express"). Use: secondary information only; never the only place of a fact. [`components/tooltip.md`](components/tooltip.md)
- **SideSheet**: `import { SideSheet } from '@udixio/ui-react'`. Assigning a courier to a delivery from the board. Use: a decision about one item without leaving the page; modal on a phone. [`components/side-sheet.md`](components/side-sheet.md)
- **StatusTag**: `import { StatusTag } from './components/StatusTag'` (to build). The state of a delivery as a word, a colour and an icon. Use: every delivery row or card; one per item. [`components/status-tag.md`](components/status-tag.md)
- **DataTable**: `import { DataTable } from './components/DataTable'` (to build). The deliveries board, the couriers list and the price grid. Use: three or more columns of facts to scan. [`components/data-table.md`](components/data-table.md)
- **PlaceholderBox**: `import { PlaceholderBox } from './components/PlaceholderBox'` (to build). A visible marked box for an asset the client has not supplied. Use: wherever a logo, photo, map or testimonial is missing. [`components/placeholder-box.md`](components/placeholder-box.md)
- **FormSection**: `import { FormSection } from './components/FormSection'` (to build). A titled group of fields in a long form. Use: forms of several parts dictated one after the other. [`components/form-section.md`](components/form-section.md)
