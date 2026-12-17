# FormSection (to build)

`import { FormSection } from './components/FormSection';`

## What it is
A `<fieldset>` with a `<legend>` that groups the fields of one part of a form. Props: `title` (French), `children`, optional `description`.

## In Halde
When to use
- To split a long form into the parts the customer dictates: customer, pick-up, delivery, parcel, service.
- Each part holds three to five fields; a single field does not need a section.
When not to use
- For a one-block form (the contact request on the landing page is one flat group).
Build rules
- `<fieldset>` with `<legend class="text-title-medium">`; fields stacked with `gap-4`; sections separated by a `Divider` and `my-6`.
- Two related fields (address and contact) may share a row from `sm` up; times and phone numbers in `tabular-nums`.
- The form is one column, `max-w-xl`; the computed price and the main `Button` stay visible at the end of the form (sticky on a phone).
- Show the computed result (price, proposed "à livrer avant") as plain text beside the fields it depends on; never as an input.
Must keep
- The `<legend>` as the group's accessible name, the order of sections, and one filled `Button` for the whole form.
