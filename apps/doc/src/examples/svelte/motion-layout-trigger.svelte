<script lang="ts">
  import '@udixio/motion/presets';
  import { Button, motion } from '@udixio/ui-svelte';

  let open = $state(false);
</script>

<div data-motion-scope class="flex w-full max-w-88 flex-col items-start gap-3">
  <!-- The layout trigger: the card moves from its old box to its new one whenever its box changes. -->
  <div
    {@attach motion({ layout: true })}
    data-card="top"
    data-open={open || undefined}
    class="flex h-16 w-full items-center gap-3 rounded-2xl bg-surface-container-high px-4 data-[open]:h-40"
  >
    <span class="size-10 shrink-0 rounded-xl bg-tertiary-container"></span>
    <span class="flex min-w-0 flex-col">
      <span class="text-title-medium text-on-surface">Night drive</span>
      <span class="text-body-small text-on-surface-variant">Low tide</span>
    </span>
  </div>
  <div
    {@attach motion({ layout: true })}
    data-card="bottom"
    class="flex h-16 w-full items-center rounded-2xl bg-surface-container px-4 text-body-large text-on-surface"
  >
    Up next: Harbour
  </div>
  <Button size="small" label={open ? 'Close' : 'Expand'} onclick={() => (open = !open)} />
</div>
