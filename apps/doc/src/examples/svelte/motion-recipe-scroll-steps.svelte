<script lang="ts">
  import { defineMotion } from '@udixio/motion';
  import { motion } from '@udixio/ui-svelte';

  // A lane waits on the left, hidden by its classes. Its state brings it into the mix, and gives it back when the state ends.
  defineMotion('lane-in', { keyframes: { opacity: 1, x: 0 } });

  const STEPS = [
    { lane: 'Drums', text: 'Start with the drums: they set the pace.' },
    { lane: 'Bass', text: 'Add the bass, and the groove holds together.' },
    { lane: 'Voice', text: 'Then the voice, on top of a mix that is ready for it.' },
  ];

  let box: HTMLElement;
  let sections: HTMLElement[] = $state([]);
  let step = $state(-1);

  // The scroll only chooses the step. The margin has no limit above, so that a step the reader has passed stays reached.
  $effect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          const index = sections.indexOf(target as HTMLElement);
          step = isIntersecting ? Math.max(step, index) : Math.min(step, index - 1);
        }
      },
      { root: box, rootMargin: '99999px 0px -25% 0px' },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  });
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
  bind:this={box}
  role="region"
  aria-label="Build a mix"
  tabindex="0"
  class="relative h-96 w-full max-w-88 snap-y snap-mandatory overflow-y-auto rounded-3xl bg-surface-container"
>
  <div
    aria-hidden="true"
    class="sticky top-0 z-10 flex h-48 flex-col justify-center gap-2 overflow-clip bg-surface-container-high px-5"
  >
    {#each STEPS as { lane }, index (lane)}
      <div
        {@attach motion({ states: { in: 'lane-in' } }, () => ({ state: [index <= step && 'in'] }))}
        class="-translate-x-24 rounded-2xl bg-tertiary-container px-4 py-3 text-title-small text-on-tertiary-container opacity-0"
      >
        {lane}
      </div>
    {/each}
  </div>
  {#each STEPS as { lane, text }, index (lane)}
    <section bind:this={sections[index]} class="flex h-48 snap-end flex-col justify-center gap-1 px-5">
      <p class="text-title-medium text-on-surface">{lane}</p>
      <p class="text-body-medium text-on-surface-variant">{text}</p>
    </section>
  {/each}
</div>
