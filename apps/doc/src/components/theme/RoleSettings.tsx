import { useState } from 'react';
import { Button, Card } from '@udixio/ui-react';
import type { RoleEdit, ThemeDraft } from '@/lib/theme-draft.ts';
import { paletteOf, roleGroupsOf, readableName } from '@/lib/theme-roles.ts';
import { editTheme } from '@/stores/themeDraftStore.ts';
import { Adjustment } from './Adjustment';
import { GRADIENT_SLIDER_CLASSES, trackGradient } from './gradientSlider';
import { type Mode, MODES, type ThemeReading } from './useThemeReading';

const MODE_LABELS: Record<Mode, string> = {
  light: 'Tone in light mode',
  dark: 'Tone in dark mode',
};

const ROLES_PER_COLUMN = 4;

/** The roles of a draft with one changed, or back to the engine's when `edit` is empty. */
const withRole = (roles: ThemeDraft['roles'], role: string, edit: RoleEdit) => {
  const { [role]: _previous, ...others } = roles;
  return Object.keys(edit).length ? { ...others, [role]: edit } : others;
};

/** Every role of the theme, and the tone of the chosen one in each mode. */
export const RoleSettings = ({
  draft,
  reading,
}: {
  draft: ThemeDraft;
  reading: ThemeReading | null;
}) => {
  const [chosen, setChosen] = useState('primary');
  const groups = roleGroupsOf(draft.ownPalettes);
  // The palette a role belongs to may have been taken out since.
  const group = groups.find(({ roles }) => roles.includes(chosen)) ?? groups[0];
  const role = group.roles.includes(chosen) ? chosen : group.roles[0];
  const edit = draft.roles[role] ?? {};

  return (
    <>
      <div className="grid gap-3 rounded-2xl bg-surface-container-high p-4">
        <div className="flex min-h-10 items-center justify-between gap-2">
          <p aria-live="polite" className="text-title-medium text-on-surface">
            {readableName(role)}
          </p>
          {draft.roles[role] && (
            <Button
              variant="text"
              size="small"
              label="Reset this role"
              onClick={() =>
                editTheme({ roles: withRole(draft.roles, role, {}) })
              }
            />
          )}
        </div>
        {MODES.map((mode) => (
          <Adjustment
            key={mode}
            label={MODE_LABELS[mode]}
            // The engine's tones have decimals, the visitor's are whole.
            value={Math.round(
              edit[mode] ?? reading?.roles[role]?.[mode].tone ?? 0,
            )}
            min={0}
            step={1}
            max={100}
            format={String}
            style={trackGradient(reading?.ramps[paletteOf(role, group)] ?? '')}
            className={GRADIENT_SLIDER_CLASSES}
            onChange={(tone) =>
              editTheme({
                roles: withRole(draft.roles, role, { ...edit, [mode]: tone }),
              })
            }
          />
        ))}
        <p className="text-body-small text-on-surface-variant">
          The roles that depend on this one, such as the text on it, follow
          unless you set them too.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {groups.map(({ label, roles }) => (
          <div
            key={label}
            role="group"
            aria-label={`${label} roles`}
            // The long row of the surfaces takes the two columns.
            className={roles.length > ROLES_PER_COLUMN ? 'col-span-2' : ''}
          >
            <p className="mb-1 text-label-medium text-on-surface-variant">
              {label}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {roles.map((name) => (
                <Card
                  key={name}
                  interactive
                  variant="outlined"
                  aria-label={
                    draft.roles[name]
                      ? `${readableName(name)}, changed`
                      : readableName(name)
                  }
                  aria-pressed={name === role}
                  onClick={() => setChosen(name)}
                  className={`relative grid size-8 grid-cols-2 overflow-hidden rounded-lg ${name === role ? 'outline-2 outline-offset-2 outline-primary' : ''}`}
                >
                  {MODES.map((mode) => (
                    <span
                      key={mode}
                      style={{
                        background: reading?.roles[name]?.[mode].hex,
                      }}
                    />
                  ))}
                  {draft.roles[name] && (
                    <span className="absolute top-1/2 left-1/2 size-2 -translate-1/2 rounded-full bg-on-surface ring-2 ring-surface" />
                  )}
                </Card>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
};
