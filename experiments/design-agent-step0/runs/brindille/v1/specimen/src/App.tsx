import { Button, Card, TextField, ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';
import { BRAND } from './brand';

// Every type role and size the generated CSS provides; each line is written in its own class.
const TYPE_CLASSES = [
  'text-display-large',
  'text-display-medium',
  'text-display-small',
  'text-headline-large',
  'text-headline-medium',
  'text-headline-small',
  'text-title-large',
  'text-title-medium',
  'text-title-small',
  'text-body-large',
  'text-body-medium',
  'text-body-small',
  'text-label-large',
  'text-label-medium',
  'text-label-small',
];

// Each tile is its role's background and writes its name in the role's on-colour. The on-roles
// and the outlines have no on-colour of their own, so their name is written in the colour they
// pair with.
const COLOUR_TILES = [
  { name: 'primary', background: 'bg-primary', text: 'text-on-primary' },
  { name: 'on-primary', background: 'bg-on-primary', text: 'text-primary' },
  {
    name: 'primary-container',
    background: 'bg-primary-container',
    text: 'text-on-primary-container',
  },
  {
    name: 'on-primary-container',
    background: 'bg-on-primary-container',
    text: 'text-primary-container',
  },
  { name: 'secondary', background: 'bg-secondary', text: 'text-on-secondary' },
  {
    name: 'secondary-container',
    background: 'bg-secondary-container',
    text: 'text-on-secondary-container',
  },
  { name: 'tertiary', background: 'bg-tertiary', text: 'text-on-tertiary' },
  {
    name: 'tertiary-container',
    background: 'bg-tertiary-container',
    text: 'text-on-tertiary-container',
  },
  { name: 'error', background: 'bg-error', text: 'text-on-error' },
  {
    name: 'error-container',
    background: 'bg-error-container',
    text: 'text-on-error-container',
  },
  { name: 'surface', background: 'bg-surface', text: 'text-on-surface' },
  {
    name: 'surface-container-low',
    background: 'bg-surface-container-low',
    text: 'text-on-surface',
  },
  {
    name: 'surface-container',
    background: 'bg-surface-container',
    text: 'text-on-surface',
  },
  {
    name: 'surface-container-high',
    background: 'bg-surface-container-high',
    text: 'text-on-surface',
  },
  {
    name: 'surface-container-highest',
    background: 'bg-surface-container-highest',
    text: 'text-on-surface',
  },
  { name: 'on-surface', background: 'bg-on-surface', text: 'text-surface' },
  {
    name: 'on-surface-variant',
    background: 'bg-on-surface-variant',
    text: 'text-surface',
  },
  { name: 'outline', background: 'bg-outline', text: 'text-surface' },
  {
    name: 'outline-variant',
    background: 'bg-outline-variant',
    text: 'text-on-surface',
  },
];

export default function App() {
  return (
    <div className="flex flex-col gap-8 p-8">
      <ThemeProvider config={themeConfig} />
      <h1 className="text-headline-large">{BRAND}</h1>
      <section className="flex flex-col gap-2">
        {TYPE_CLASSES.map((className) => (
          <p key={className} className={className}>
            {className}
          </p>
        ))}
      </section>
      <section className="grid grid-cols-2 gap-2">
        {COLOUR_TILES.map((tile) => (
          <div
            key={tile.name}
            className={`${tile.background} ${tile.text} p-4 text-label-large`}
          >
            {tile.name}
          </div>
        ))}
      </section>
      <div className="flex flex-wrap gap-4">
        <Button variant="filled" label="Filled" />
        <Button variant="tonal" label="Tonal" />
        <Button variant="outlined" label="Outlined" />
        <Button variant="text" label="Text" />
      </div>
      <Card variant="filled" className="flex flex-col gap-4 p-6">
        <h2 className="text-title-large">Card title</h2>
        <p className="text-body-medium">[placeholder] Body text of the card.</p>
        <div>
          <Button variant="filled" label="Action" />
        </div>
      </Card>
      <TextField label="Label" supportingText="Supporting text" />
    </div>
  );
}
