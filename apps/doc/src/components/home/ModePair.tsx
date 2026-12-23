import { useStore } from '@nanostores/react';
import { themeConfigStore } from '@/stores/themeConfigStore';
import { ThemePanelReact } from './panel/theme-panel-react';

/**
 * The same panel in the two modes at once: the site's own, and the other one over it. The page itself keeps its mode, so
 * nothing large changes its brightness. On a dark page the light panel dawns slowly, on a surface softer than white.
 */
export function ModePair() {
  const { isDark = true } = useStore(themeConfigStore, { ssr: 'initial' });
  const other = isDark ? 'light' : 'dark';

  return (
    <div className="relative grid scale-90 lg:max-xl:scale-85">
      <div className="col-start-1 row-start-1 -translate-x-[18%] lg:max-xl:-translate-x-[13%] lg:-translate-y-[14%]">
        <ThemePanelReact shown={{ contrast: 0 }} />
      </div>
      <div
        className={`${other} ${other === 'light' ? '[--color-surface-container-lowest:var(--color-surface-container-high)]' : ''} col-start-1 row-start-1 translate-x-[18%] lg:max-xl:translate-x-[13%] translate-y-[22%] lg:translate-y-[14%]`}
      >
        <div data-motion-in-view="home-dawn" data-motion-in-view-once="false">
          <ThemePanelReact shown={{ contrast: 0 }} oppositeMode />
        </div>
      </div>
    </div>
  );
}
