import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { iCheck } from '@udixio/icons-rounded-400/check';
import { iSchedule } from '@udixio/icons-rounded-400/schedule';
import { Button, Chip, IconButton, Slider, Switch } from '@udixio/ui-angular';
import { roomPanel, roomStatus } from '@/components/home/roomPanel';
import {
  homeRoomStore,
  ROOM_MAX,
  ROOM_MIN,
  ROOM_SCENES,
  setHeating,
  setTarget,
} from '@/stores/homeRoomStore';

/** The room control of the home page, rendered by `@udixio/ui-angular`. */
@Component({
  selector: 'docs-home-room-angular',
  standalone: true,
  imports: [Button, Chip, IconButton, Slider, Switch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="panel.root">
      <div [class]="panel.header">
        <span [class]="panel.title">Living room</span>
        <udx-switch
          aria-label="Heating"
          [checked]="room().heating"
          (checkedChange)="setHeating($event)"
        />
      </div>
      <div
        [class]="panel.target + ' ' + (room().heating ? '' : panel.targetOff)"
      >
        {{ room().target }}°
      </div>
      <p [class]="panel.status">{{ status() }}</p>
      <udx-slider
        aria-label="Target temperature"
        [min]="min"
        [max]="max"
        [step]="1"
        [value]="room().target"
        (valueChange)="setTarget($event)"
      />
      <div [class]="panel.scenes">
        @for (scene of scenes; track scene.label) {
          <udx-chip
            [label]="scene.label"
            [selected]="room().target === scene.target"
            (selectedChange)="setTarget(scene.target)"
          />
        }
      </div>
      <div [class]="panel.actions">
        <udx-button
          [class]="panel.save"
          size="medium"
          [icon]="checkIcon"
          label="Save"
        />
        <udx-icon-button
          variant="tonal"
          size="medium"
          [icon]="scheduleIcon"
          label="Schedule"
        />
      </div>
    </div>
  `,
})
export class HomeRoomAngular {
  protected readonly panel = roomPanel;
  protected readonly min = ROOM_MIN;
  protected readonly max = ROOM_MAX;
  protected readonly scenes = ROOM_SCENES;
  protected readonly checkIcon = iCheck;
  protected readonly scheduleIcon = iSchedule;
  protected readonly setHeating = setHeating;
  protected readonly setTarget = setTarget;
  protected readonly room = signal(homeRoomStore.get());

  constructor() {
    inject(DestroyRef).onDestroy(
      homeRoomStore.subscribe((room) => this.room.set(room)),
    );
  }

  protected status() {
    const { heating, target } = this.room();
    return roomStatus(heating, target);
  }
}
