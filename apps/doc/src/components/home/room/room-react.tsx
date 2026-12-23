import { useStore } from '@nanostores/react';
import { iCheck } from '@udixio/icons-rounded-400/check';
import { iSchedule } from '@udixio/icons-rounded-400/schedule';
import { Button, Chip, IconButton, Slider, Switch } from '@udixio/ui-react';
import { roomPanel, roomStatus } from '@/components/home/roomPanel';
import {
  homeRoomStore,
  ROOM_MAX,
  ROOM_MIN,
  ROOM_SCENES,
  setHeating,
  setTarget,
} from '@/stores/homeRoomStore';

export type HomeRoomReactProps = {
  /** Classes added to the Save button: the page shows it wearing a brand color. */
  saveClass?: string;
};

/** The room control of the home page, rendered by `@udixio/ui-react`. */
export function HomeRoomReact({ saveClass = '' }: HomeRoomReactProps) {
  const { heating, target } = useStore(homeRoomStore, { ssr: 'initial' });

  return (
    <div className={roomPanel.root}>
      <div className={roomPanel.header}>
        <span className={roomPanel.title}>Living room</span>
        <Switch
          aria-label="Heating"
          checked={heating}
          onCheckedChange={setHeating}
        />
      </div>
      <div
        className={`${roomPanel.target} ${heating ? '' : roomPanel.targetOff}`}
      >
        {`${target}°`}
      </div>
      <p className={roomPanel.status}>{roomStatus(heating, target)}</p>
      <Slider
        aria-label="Target temperature"
        min={ROOM_MIN}
        max={ROOM_MAX}
        step={1}
        value={target}
        onChange={setTarget}
      />
      <div className={roomPanel.scenes}>
        {ROOM_SCENES.map((scene) => (
          <Chip
            key={scene.label}
            label={scene.label}
            selected={target === scene.target}
            onSelectedChange={() => setTarget(scene.target)}
          />
        ))}
      </div>
      <div className={roomPanel.actions}>
        <Button
          className={`${roomPanel.save} ${saveClass}`}
          size="medium"
          icon={iCheck}
          label="Save"
        />
        <IconButton
          variant="tonal"
          size="medium"
          icon={iSchedule}
          label="Schedule"
        />
      </div>
    </div>
  );
}
