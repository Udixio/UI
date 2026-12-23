import { useStore } from '@nanostores/react';
import { HomeRoomReact } from '@/examples/react/home-room';
import { themeConfigStore } from '@/stores/themeConfigStore';

/** The room control in the mode the site is not in. A picture of the panel under it: it takes no pointer and no focus. */
export function OppositeModeRoom() {
  const { isDark = true } = useStore(themeConfigStore, { ssr: 'initial' });
  return (
    <div className={isDark ? 'light' : 'dark'} aria-hidden="true" inert>
      <HomeRoomReact />
    </div>
  );
}
