import React from 'react';
import { useStore } from '@nanostores/react';
import {
  themeConfigStore,
  themeServiceStore,
  themeServiceVersionStore,
} from '@/stores/themeConfigStore.ts';
import { themeDraftOf } from '@/stores/themeDraftStore.ts';
import PaletteToneRow from './PaletteToneRow';

const FAMILIES = [
  { key: 'primary', label: 'Primary' },
  { key: 'secondary', label: 'Secondary' },
  { key: 'tertiary', label: 'Tertiary' },
  { key: 'neutral', label: 'Neutral' },
  { key: 'error', label: 'Error' },
] as const;

export const ThemePalette: React.FC = () => {
  const $api = useStore(themeServiceStore, { ssr: 'initial' });
  const config = useStore(themeConfigStore, { ssr: 'initial' });
  useStore(themeServiceVersionStore, { ssr: 'initial' });

  return (
    <div className="space-y-5">
      {[
        ...FAMILIES,
        ...themeDraftOf(config).ownPalettes.map(({ name }) => ({
          key: name,
          label: name,
        })),
      ].map(({ key, label }) => (
        <div key={key}>
          <p className="text-label-medium text-on-surface mb-2">{label}</p>
          <PaletteToneRow api={$api} group={key} />
        </div>
      ))}
    </div>
  );
};
