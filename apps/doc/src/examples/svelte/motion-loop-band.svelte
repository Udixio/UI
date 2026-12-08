<script lang="ts">
  import { motion } from '@udixio/ui-svelte';

  const logos = [
    'Atlas',
    'Northwind',
    'Kelp',
    'Orbit',
    'Mistral',
    'Fjord',
    'Lumen',
    'Harbor',
    'Quill',
    'Sable',
  ];

</script>

<div class="flex w-full flex-col items-start gap-6">
  <div
    class="w-full overflow-hidden rounded-2xl
      bg-surface-container-low py-4"
  >
    <!-- The track is as wide as its two strips:
         -50% of it is one strip. -->
    <div
      {@attach motion({ loop: { motion: { keyframes: [{ x: 0 }, { x: '-50%' }], timing: { duration: 20000, easing: 'easing.linear' } } } })}
      class="flex w-max"
    >
      {#each [false, true] as copy (copy)}
        <!-- The copy is decoration: hidden, and
             out of the focus order. -->
        <div
          aria-hidden={copy ? 'true' : undefined}
          inert={copy}
          class="flex shrink-0 items-center gap-12
            pr-12 whitespace-nowrap text-title-medium
            text-on-surface"
        >
          {#each logos as logo (logo)}
            <span>{logo}</span>
          {/each}
        </div>
      {/each}
    </div>
  </div>
</div>
