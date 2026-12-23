<script lang="ts">
  import { iCheck } from '@udixio/icons-rounded-400/check';
  import { iSchedule } from '@udixio/icons-rounded-400/schedule';
  import { Button, Chip, IconButton, Slider, Switch } from '@udixio/ui-svelte';
  import { roomPanel, roomStatus } from '@/components/home/roomPanel';
  import {
    homeRoomStore,
    ROOM_MAX,
    ROOM_MIN,
    ROOM_SCENES,
    setHeating,
    setTarget,
  } from '@/stores/homeRoomStore';

  // The room control of the home page, rendered by @udixio/ui-svelte.
  const { heating, target } = $derived($homeRoomStore);
</script>

<div class={roomPanel.root}>
  <div class={roomPanel.header}>
    <span class={roomPanel.title}>Living room</span>
    <Switch aria-label="Heating" checked={heating} onCheckedChange={setHeating} />
  </div>
  <div class={`${roomPanel.target} ${heating ? '' : roomPanel.targetOff}`}>{`${target}°`}</div>
  <p class={roomPanel.status}>{roomStatus(heating, target)}</p>
  <Slider
    aria-label="Target temperature"
    min={ROOM_MIN}
    max={ROOM_MAX}
    step={1}
    value={target}
    onChange={setTarget}
  />
  <div class={roomPanel.scenes}>
    {#each ROOM_SCENES as scene (scene.label)}
      <Chip
        label={scene.label}
        selected={target === scene.target}
        onSelectedChange={() => setTarget(scene.target)}
      />
    {/each}
  </div>
  <div class={roomPanel.actions}>
    <Button class={roomPanel.save} size="medium" icon={iCheck} label="Save" />
    <IconButton variant="tonal" size="medium" icon={iSchedule} label="Schedule" />
  </div>
</div>
