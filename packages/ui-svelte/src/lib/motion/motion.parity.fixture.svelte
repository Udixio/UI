<script lang="ts">
  import type { MotionEndEvent, MotionStartEvent, Target, Triggers } from '@udixio/motion';
  import { motion } from './motion.attachment.svelte';

  // The props are read where they are used, never spread: a new triggers object is a new first argument, so the attachment
  // runs again, and the other values are read through the getter, which Svelte follows without a new attachment.
  let {
    triggers,
    second,
    present,
    state,
    watch,
    layoutWatch,
    paused = false,
    onStart,
    onEnd,
  }: {
    triggers: Triggers & Target;
    second?: Triggers & Target;
    present?: boolean;
    state?: string | null;
    watch?: unknown;
    layoutWatch?: unknown;
    paused?: boolean;
    onStart?: (event: MotionStartEvent) => void;
    onEnd?: (event: MotionEndEvent) => void;
  } = $props();
</script>

<div
  data-testid="box"
  {@attach motion(triggers, () => ({
    present,
    state,
    change: { watch },
    layout: { watch: layoutWatch },
    loop: { paused },
    onStart,
    onEnd,
  }))}
  {@attach motion(second ?? {}, () => ({}))}
></div>
