import { type ReactNode, useState } from 'react';
import { iAdd } from '@udixio/icons-rounded-400/add';
import { iDelete } from '@udixio/icons-rounded-400/delete';
import { Button, Card, TextField } from '@udixio/ui-react';
import type { OwnPalette, PaletteKey, ThemeDraft } from '@/lib/theme-draft.ts';
import { accentRoles, isPaletteName, roleVariable } from '@/lib/theme-roles.ts';
import { editTheme } from '@/stores/themeDraftStore.ts';
import { Collapsible, RotatingChevron } from './Collapsible';
import { ColorPicker } from './ColorPicker';

const PALETTES: { key: PaletteKey; label: string }[] = [
  { key: 'primary', label: 'Primary' },
  { key: 'secondary', label: 'Secondary' },
  { key: 'tertiary', label: 'Tertiary' },
  { key: 'neutral', label: 'Neutral' },
  { key: 'error', label: 'Error' },
];

/** The color that stands for a palette at a glance: the neutral one has no accent. */
export const paletteColor = (key: string) =>
  `var(${roleVariable(key === 'neutral' ? 'outline' : key)})`;

const PaletteCard = ({
  paletteKey,
  label,
  note,
  initiallyOpen = false,
  children,
}: {
  paletteKey: string;
  label: string;
  note?: string;
  initiallyOpen?: boolean;
  children?: ReactNode;
}) => {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <div className="overflow-hidden rounded-2xl bg-surface-container-high">
      <Card
        interactive
        variant="filled"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex items-center gap-3 rounded-2xl bg-transparent p-2"
      >
        <span
          aria-hidden="true"
          className="size-9 shrink-0 rounded-full"
          style={{ background: paletteColor(paletteKey) }}
        />
        <span className="min-w-0 flex-1 truncate text-title-small">
          {label}
        </span>
        {note && (
          <span className="text-label-medium text-on-surface-variant">
            {note}
          </span>
        )}
        <RotatingChevron open={open} />
      </Card>
      <Collapsible open={open}>
        <div className="grid gap-4 px-4 pt-3 pb-4">
          {children}
          <ColorPicker key={paletteKey} paletteKey={paletteKey} />
        </div>
      </Collapsible>
    </div>
  );
};

/** The name of a visitor's palette. The palette takes it once the field is left, or Enter pressed. */
const NameField = ({
  name,
  taken,
  onRename,
}: {
  name: string;
  taken: string[];
  onRename: (name: string) => void;
}) => {
  const [text, setText] = useState(name);
  const error = taken.includes(text)
    ? 'Another palette has this name.'
    : isPaletteName(text)
      ? null
      : 'Letters and digits, starting with a small letter, and no name of the engine.';
  const commit = () => {
    if (!error && text !== name) onRename(text);
  };
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        commit();
      }}
    >
      <TextField
        variant="outlined"
        label="Name"
        name="palette-name"
        autoComplete="off"
        value={text}
        errorText={error}
        supportingText={`In your classes: bg-${name}, text-on-${name}…`}
        onChange={setText}
        onBlur={commit}
      />
    </form>
  );
};

const SUGGESTED_NAMES = ['brand', 'accent', 'info'];
/** How far apart the first hues of the visitor's palettes are, and how colorful they start. */
const HUE_STEP = 137;
const START_CHROMA = 60;

const newPalette = (ownPalettes: OwnPalette[], hue: number): OwnPalette => {
  const isFree = (name: string) =>
    !ownPalettes.some((palette) => palette.name === name);
  let name = SUGGESTED_NAMES.find(isFree);
  for (let index = ownPalettes.length + 1; !name; index++) {
    if (isFree(`color${index}`)) name = `color${index}`;
  }
  return {
    name,
    hue: Math.round(hue + HUE_STEP * (ownPalettes.length + 1)) % 360,
    chroma: START_CHROMA,
  };
};

/** The roles without those of a palette, or with them under its new name. */
const moveRoles = (
  roles: ThemeDraft['roles'],
  from: string,
  to?: string,
): ThemeDraft['roles'] => {
  const previous = accentRoles(from);
  const next = to ? accentRoles(to) : [];
  return Object.fromEntries(
    Object.entries(roles).flatMap(([role, edit]) => {
      const index = previous.indexOf(role);
      if (index === -1) return [[role, edit]];
      return next[index] ? [[next[index], edit]] : [];
    }),
  );
};

/** The five palettes of the engine, and as many as the visitor adds. */
export const PaletteSettings = ({
  draft,
  sourceHue,
}: {
  draft: ThemeDraft;
  sourceHue: number;
}) => {
  const { ownPalettes, palettes, roles } = draft;
  const [added, setAdded] = useState<number | null>(null);

  const rename = (from: string, to: string) =>
    editTheme({
      ownPalettes: ownPalettes.map((palette) =>
        palette.name === from ? { ...palette, name: to } : palette,
      ),
      roles: moveRoles(roles, from, to),
    });
  const remove = (name: string) =>
    editTheme({
      ownPalettes: ownPalettes.filter((palette) => palette.name !== name),
      roles: moveRoles(roles, name),
    });

  return (
    <div className="grid gap-2">
      {PALETTES.map(({ key, label }) => (
        <PaletteCard
          key={key}
          paletteKey={key}
          label={label}
          note={palettes[key] ? 'Changed' : undefined}
        />
      ))}
      {ownPalettes.map(({ name }, index) => (
        <PaletteCard
          key={`own-${index}`}
          paletteKey={name}
          label={name}
          note="Yours"
          initiallyOpen={index === added}
        >
          <NameField
            key={name}
            name={name}
            taken={ownPalettes
              .map((palette) => palette.name)
              .filter((other) => other !== name)}
            onRename={(next) => rename(name, next)}
          />
          <Button
            variant="text"
            size="small"
            icon={iDelete}
            label={`Remove ${name}`}
            className="order-last justify-self-end"
            onClick={() => remove(name)}
          />
        </PaletteCard>
      ))}
      <Button
        variant="tonal"
        size="small"
        icon={iAdd}
        label="Add your own color"
        className="mt-1 justify-self-start"
        onClick={() => {
          setAdded(ownPalettes.length);
          editTheme({
            ownPalettes: [...ownPalettes, newPalette(ownPalettes, sourceHue)],
          });
        }}
      />
      <p className="text-body-small text-on-surface-variant">
        A color you add gets what the others have: a container, texts that read
        on it, and a dark mode.
      </p>
    </div>
  );
};
