import { useEffect, useState } from 'react';
import { type API, type ConfigInterface, loader } from '@udixio/theme';
import type { ThemeDraft } from '@/lib/theme-draft.ts';
import { configFromDraft } from '@/stores/themeDraftStore.ts';

/** The engine is asked once the drafts have rested this long: a drag changes them several times a second. */
const READ_DELAY = 120;

/** The colours of a draft, resolved by the engine as an application would get them, without touching the page's own theme. */
const loadDraft = (draft: ThemeDraft, isDark: boolean) => {
  const { plugins: _plugins, ...config }: ConfigInterface = configFromDraft(
    draft,
    isDark,
  );
  return loader(config, false);
};

/**
 * What `read` finds in the theme of each draft, in the same order; empty until the first reading. `key` says when to read again: it
 * holds everything the drafts and `read` depend on.
 */
export const useThemeColors = <T>(
  drafts: ThemeDraft[],
  isDark: boolean,
  read: (api: API) => T,
  key: string,
): T[] => {
  const [colors, setColors] = useState<T[]>([]);

  useEffect(() => {
    let isCurrent = true;
    const timer = setTimeout(async () => {
      const apis = await Promise.all(
        drafts.map((draft) => loadDraft(draft, isDark)),
      );
      if (isCurrent) setColors(apis.map(read));
    }, READ_DELAY);
    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
    // The drafts and `read` are new objects on every render: `key` stands for them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, isDark]);

  return colors;
};
