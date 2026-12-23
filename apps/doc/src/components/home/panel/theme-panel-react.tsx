import { useStore } from '@nanostores/react';
import { iRestartAlt } from '@udixio/icons-rounded-400/restart_alt';
import { iShuffle } from '@udixio/icons-rounded-400/shuffle';
import { Button, Chip, IconButton, Slider, Switch } from '@udixio/ui-react';
import { themeConfigStore } from '@/stores/themeConfigStore';
import { PANEL_ROLES, panelLook, panelWords } from './panelLook';
import {
  nextColor,
  PANEL_VARIANTS,
  panelState,
  type PanelState,
  resetTheme,
  setContrast,
  setDark,
  setVariant,
} from './panelStore';

export type ThemePanelReactProps = {
  /** For a picture of the panel at one step of the page: what it shows in place of the site's own settings. */
  shown?: Partial<PanelState>;
  /** Whether it shows the mode the site is not in. */
  oppositeMode?: boolean;
  title?: string;
  /** The words and the classes of the main button: the page shows it wearing a brand color. */
  action?: { label: string; className: string };
};

/** The theme of the site, set with the components of `@udixio/ui-react`. */
export function ThemePanelReact({
  shown,
  oppositeMode = false,
  title = panelWords.title,
  action = { label: panelWords.color, className: '' },
}: ThemePanelReactProps) {
  // A computed store has no initial value to hydrate with: the panel reads the store it comes from.
  const site = panelState(useStore(themeConfigStore, { ssr: 'initial' }));
  const { source, variant, contrast, isDark } = { ...site, ...shown };

  return (
    <div className={panelLook.root}>
      <div className={panelLook.header}>
        <span className={panelLook.title}>{title}</span>
        <span className={panelLook.mode} aria-hidden="true">
          {panelWords.mode}
        </span>
        <Switch
          aria-label={panelWords.mode}
          checked={isDark !== oppositeMode}
          onCheckedChange={setDark}
        />
      </div>
      <div className={panelLook.palette}>
        <span className={panelLook.source}>{source}</span>
        {PANEL_ROLES.map((role) => (
          <span key={role} className={`${panelLook.role} ${role}`} />
        ))}
      </div>
      <div className={panelLook.variants}>
        {PANEL_VARIANTS.map(({ name }) => (
          <Chip
            key={name}
            label={name}
            selected={variant === name}
            onSelectedChange={() => setVariant(name)}
          />
        ))}
      </div>
      <div className={panelLook.contrast}>
        <div className={panelLook.contrastLabel}>
          <span>{panelWords.contrast}</span>
          <span className={panelLook.contrastValue}>{contrast}</span>
        </div>
        <Slider
          aria-label={panelWords.contrast}
          min={-1}
          max={1}
          step={0.25}
          value={contrast}
          onChange={setContrast}
        />
      </div>
      <div className={panelLook.actions}>
        <Button
          className={`${panelLook.color} ${action.className}`}
          size="medium"
          icon={iShuffle}
          label={action.label}
          onClick={nextColor}
        />
        <IconButton
          variant="tonal"
          size="medium"
          icon={iRestartAlt}
          label={panelWords.reset}
          onClick={resetTheme}
        />
      </div>
    </div>
  );
}
