<script lang="ts">
  import '@udixio/motion/presets';
  import { motion } from '@udixio/ui-svelte';

  // The pieces, in the order they arrive: each moves in over 360 px of scroll, starting 240 px after the one before it.
  const PIECES = ['Chapter one: the idea', 'Chapter two: the build', 'Chapter three: the launch'];
  const STEP = 240;
  const SPAN = 360;

  type Scene = { top: number; root: HTMLElement };

  let frame: HTMLDivElement | undefined = $state();
  let scene: Scene | null = $state(null);

  // The ranges count from the top of the document, so the frame is measured once it is on the page.
  $effect(() => {
    if (frame === undefined) return;
    scene = { top: frame.getBoundingClientRect().top + window.scrollY, root: document.documentElement };
  });
</script>

<!-- A pinned scene: the stage stays on screen while the page scrolls past its tall frame, and each piece moves in on its own range. -->
<div bind:this={frame} data-markdown-ignore class="relative h-full w-full max-w-md">
  <div class="sticky top-0 flex h-svh flex-col items-center justify-center gap-4 overflow-clip">
    {#if scene}
      {#each PIECES as text, index (text)}
        {@const start = scene.top + index * STEP}
        <p
          {@attach motion({ scroll: { motion: 'rise', track: 'container', container: scene.root, range: [`${start}px`, `${start + SPAN}px`] } })}
          class="rounded-3xl bg-tertiary-container px-5 py-4 text-title-small text-on-tertiary-container"
        >
          {text}
        </p>
      {/each}
    {/if}
  </div>
</div>
