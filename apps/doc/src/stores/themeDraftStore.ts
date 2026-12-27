import { atom } from 'nanostores';
import { Color } from '@udixio/theme';
import {
  createThemeDraft,
  createThemeHistory,
  decodeThemeDraft,
  DEFAULT_BACKGROUND_LEVEL,
  encodeThemeDraft,
  isSameThemeDraft,
  PALETTE_KEYS,
  type PaletteEdit,
  pushThemeDraft,
  redoThemeDraft,
  type ThemeDraft,
  type ThemeHistory,
  undoThemeDraft,
} from '@/lib/theme-draft.ts';
import {
  createBackgroundChromaPaletteOverride,
  createOwnPalette,
  createPartialPaletteOverride,
  createThemeColors,
  getBackgroundChromaPaletteOverride,
  getOwnPalette,
  getPartialPaletteOverride,
  getThemeColorsEdit,
  resolveSourceColor,
  type SiteThemeConfig,
  siteThemeConfig,
  themeConfigStore,
} from './themeConfigStore.ts';

const STORAGE_KEY = 'udixio:docs:theme-draft';
/** A drag writes the configuration several times a second: it is one change once the theme has rested this long. */
const SETTLE_DELAY = 400;

/** What a configuration of the site holds of the visitor's choices. */
export const themeDraftOf = (config: SiteThemeConfig): ThemeDraft => {
  const palettes: ThemeDraft['palettes'] = {};
  for (const key of PALETTE_KEYS) {
    const edit: PaletteEdit | null = getPartialPaletteOverride(
      config.palettes?.[key],
    );
    if (edit) palettes[key] = edit;
  }
  // An own palette is named by its key: the picker replaces its coordinates only.
  const ownPalettes = Object.entries(config.palettes ?? {}).flatMap(
    ([name, value]) => {
      const own = getOwnPalette(value);
      return own ? [{ ...own, name }] : [];
    },
  );
  const colors = getThemeColorsEdit(config.colors);
  return createThemeDraft({
    sourceColor: resolveSourceColor(config.sourceColor).hex.toLowerCase(),
    contrast: config.contrastLevel ?? 0,
    backgroundLevel: colors?.backgroundLevel ?? DEFAULT_BACKGROUND_LEVEL,
    backgroundTint:
      getBackgroundChromaPaletteOverride(config.palettes?.neutral) ?? 0,
    palettes,
    ownPalettes,
    roles: colors?.roles ?? {},
    fonts: config.fonts,
  });
};

/** The site's configuration with a draft applied: its own palettes, fonts and plugins stay. */
export const configFromDraft = (
  draft: ThemeDraft,
  isDark?: boolean,
): SiteThemeConfig => {
  const edits = Object.entries(draft.palettes).map(([key, edit]) => [
    key,
    createPartialPaletteOverride(edit),
  ]);
  const own = draft.ownPalettes.map((palette) => [
    palette.name,
    createOwnPalette(palette),
  ]);
  return {
    ...siteThemeConfig,
    isDark,
    fonts: draft.fonts,
    sourceColor: Color.fromHex(draft.sourceColor),
    contrastLevel: draft.contrast,
    palettes: {
      ...siteThemeConfig.palettes,
      ...(draft.backgroundTint === 0
        ? {}
        : {
            neutral: createBackgroundChromaPaletteOverride(
              draft.backgroundTint,
            ),
          }),
      ...Object.fromEntries(edits),
      ...Object.fromEntries(own),
    },
    colors: createThemeColors(draft),
  };
};

export const siteThemeDraft = themeDraftOf(siteThemeConfig);

export const themeHistoryStore = atom<ThemeHistory>(
  createThemeHistory(siteThemeDraft),
);

const readStoredDraft = (): ThemeDraft | null => {
  try {
    return decodeThemeDraft(localStorage.getItem(STORAGE_KEY) ?? '');
  } catch {
    // Storage may be unavailable in privacy-restricted contexts: the builder then starts from the site's theme.
    return null;
  }
};

const storeDraft = (draft: ThemeDraft) => {
  try {
    localStorage.setItem(STORAGE_KEY, encodeThemeDraft(draft));
  } catch {
    // Same as above: the theme is then kept for this visit only.
  }
};

const show = (draft: ThemeDraft) =>
  themeConfigStore.set(configFromDraft(draft, themeConfigStore.get().isDark));

const commit = (history: ThemeHistory) => {
  if (history === themeHistoryStore.get()) return;
  themeHistoryStore.set(history);
  storeDraft(history.present);
};

/** Records what the page shows now, without waiting for it to rest. */
const settle = () =>
  commit(
    pushThemeDraft(
      themeHistoryStore.get(),
      themeDraftOf(themeConfigStore.get()),
    ),
  );

/** Shows a theme as one change, which `undoTheme` takes back. */
export const applyThemeDraft = (draft: ThemeDraft) => {
  settle();
  show(draft);
  settle();
};

/** Changes some of the settings, as a control does while it moves: the history takes it once it rests. */
export const editTheme = (change: Partial<ThemeDraft>) => {
  const config = themeConfigStore.get();
  themeConfigStore.set({
    ...configFromDraft({ ...themeDraftOf(config), ...change }, config.isDark),
    // A draft holds the source colour as a hex, which is coarser than the picker's.
    ...(change.sourceColor ? {} : { sourceColor: config.sourceColor }),
  });
};

export const undoTheme = () => {
  settle();
  commit(undoThemeDraft(themeHistoryStore.get()));
  show(themeHistoryStore.get().present);
};

export const redoTheme = () => {
  settle();
  commit(redoThemeDraft(themeHistoryStore.get()));
  show(themeHistoryStore.get().present);
};

/** The address that opens the builder on a theme. The draft is after the `#`: it never reaches the server. */
export const themeShareUrl = (draft: ThemeDraft) =>
  `${location.origin}${location.pathname}#${encodeThemeDraft(draft)}`;

/** Shows the theme the address holds, if any, and takes it out of the address: a reload brings back the visitor's changes. */
const openSharedTheme = () => {
  const shared = decodeThemeDraft(location.hash);
  if (!shared) return;
  history.replaceState(history.state, '', location.pathname + location.search);
  applyThemeDraft(shared);
};

/**
 * Opens the builder on the theme the visitor already changed on another page, else on the one kept from the last visit, then on the
 * one of the link when it holds one (undoing it brings the visitor's back). Keeps every change from there. Returns the function that
 * stops.
 */
export const startThemeDraft = () => {
  const isUntouched = isSameThemeDraft(
    themeDraftOf(themeConfigStore.get()),
    siteThemeDraft,
  );
  const stored = isUntouched ? readStoredDraft() : null;
  if (stored && !isSameThemeDraft(stored, siteThemeDraft)) {
    show(stored);
    themeHistoryStore.set(createThemeHistory(stored));
  }
  openSharedTheme();
  settle();

  let timer: ReturnType<typeof setTimeout> | undefined;
  const unsubscribe = themeConfigStore.listen(() => {
    clearTimeout(timer);
    timer = setTimeout(settle, SETTLE_DELAY);
  });
  window.addEventListener('hashchange', openSharedTheme);
  return () => {
    clearTimeout(timer);
    window.removeEventListener('hashchange', openSharedTheme);
    unsubscribe();
    settle();
  };
};
