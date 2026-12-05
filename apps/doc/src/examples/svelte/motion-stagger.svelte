<script lang="ts">
  import '@udixio/motion/presets';
  import { Button, motion } from '@udixio/ui-svelte';

  const TITLES = ['Intro', 'Morning', 'Harbour', 'Afterglow', 'Halfway'];

  let shown = $state(false);
</script>

<div class="flex w-full max-w-80 flex-col items-start gap-4">
  <div class="flex gap-2">
    <Button size="small" label="Show all" onclick={() => (shown = true)} />
    <Button size="small" variant="outlined" label="Hide all" onclick={() => (shown = false)} />
  </div>
  <ul data-motion-scope class="flex w-full flex-col gap-2">
    <!-- The items are present together: stagger: 'normal' cascades them in visual order, in and out. -->
    {#each TITLES as title (title)}
      <li
        data-item
        hidden={!shown}
        {@attach motion({ presence: 'rise', stagger: 'normal' }, () => ({ present: shown }))}
        class="rounded-2xl bg-surface-container-high px-4 py-3 text-body-large text-on-surface"
      >
        {title}
      </li>
    {/each}
  </ul>
</div>
