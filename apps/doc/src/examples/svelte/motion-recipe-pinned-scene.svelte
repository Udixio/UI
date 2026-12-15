<script lang="ts">
  import '@udixio/motion/presets';
  import { motion } from '@udixio/ui-svelte';

  // The pieces, in the order they arrive. The pin lasts the frame's height less the stage's (its travel): each piece moves in over a third of it.
  const PIECES = ['Chapter one: the idea', 'Chapter two: the build', 'Chapter three: the launch'];

  type Scene = { top: number; travel: number; root: HTMLElement };

  let frame: HTMLDivElement | undefined = $state();
  let stage: HTMLDivElement | undefined = $state();
  let scene: Scene | null = $state(null);

  // The ranges are px numbers counted from the top of the document, so they are measured again when the frame or the stage
  // changes size, or the document does (a resize, or the text above the frame wrapping differently).
  $effect(() => {
    if (frame === undefined || stage === undefined) return;
    const frameElement = frame;
    const stageElement = stage;
    const measure = () => {
      const box = frameElement.getBoundingClientRect();
      scene = {
        top: box.top + window.scrollY,
        travel: box.height - stageElement.getBoundingClientRect().height,
        root: document.documentElement,
      };
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frameElement);
    observer.observe(stageElement);
    observer.observe(document.documentElement);
    return () => observer.disconnect();
  });
</script>

<!-- A pinned scene: the stage stays on screen while the page scrolls past its tall frame, and each piece moves in on its own range. -->
<div bind:this={frame} class="relative h-full w-full max-w-md">
  <div bind:this={stage} class="sticky top-0 flex h-svh flex-col items-center justify-center gap-4 overflow-clip">
    {#if scene}
      {#each PIECES as text, index (text)}
        {@const step = scene.travel / PIECES.length}
        {@const start = scene.top + index * step}
        <p
          {@attach motion({ scroll: { motion: 'rise', track: 'container', container: scene.root, range: [`${start}px`, `${start + step}px`] } })}
          class="rounded-3xl bg-tertiary-container px-5 py-4 text-title-small text-on-tertiary-container"
        >
          {text}
        </p>
      {/each}
    {/if}
  </div>
</div>
