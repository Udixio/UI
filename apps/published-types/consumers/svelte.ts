import {
  Button,
  Card,
  Chip,
  Dialog,
  Fab,
  IconButton,
  Radio,
  RadioGroup,
  Select,
  type SvelteButtonProps,
  type SvelteDialogProps,
  type SvelteRadioProps,
  type SvelteSelectProps,
} from '@udixio/ui-svelte';
import type { ComponentProps } from 'svelte';

export const button: ComponentProps<typeof Button> = {
  label: 'Save',
  type: 'submit',
  'data-id': 1,
};
export const link: SvelteButtonProps = {
  label: 'Report',
  href: '/report.pdf',
  download: true,
};
export const unknownVariant: SvelteButtonProps = {
  label: 'Save',
  // @ts-expect-error The variants are a closed list.
  variant: 'loud',
};
// @ts-expect-error `download` belongs to a link.
export const notALink: SvelteButtonProps = { label: 'Save', download: true };
export const dialog: ComponentProps<typeof Dialog> = {
  title: 'Delete the file?',
  role: 'alertdialog',
  onOpenChange: (open: boolean) => open,
};
// @ts-expect-error A dialog has a title.
export const unnamedDialog: SvelteDialogProps = { open: true };
export const radioGroup: ComponentProps<typeof RadioGroup> = {
  defaultValue: 'card',
  'aria-label': 'Payment',
};
export const radio: ComponentProps<typeof Radio> = { value: 'card' };
// @ts-expect-error A radio has a value.
export const emptyRadio: SvelteRadioProps = { id: 'card' };
export const select: ComponentProps<typeof Select> = {
  label: 'Country',
  options: [{ value: 'fr', label: 'France' }],
};
export const unknownOption: SvelteSelectProps = {
  label: 'Country',
  // @ts-expect-error An option has a value.
  options: [{ label: 'France' }],
};
export { Card, Chip, Fab, IconButton };
