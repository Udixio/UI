import {
  Button,
  Card,
  Chip,
  Fab,
  IconButton,
  type SvelteButtonProps,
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
export { Card, Chip, Fab, IconButton };
