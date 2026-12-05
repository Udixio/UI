<script lang="ts">
  import { defineMotion } from '@udixio/motion';
  import { motion } from '@udixio/ui-svelte';

  // Any defined motion can take the place of a trigger's own, whatever it does.
  defineMotion('fade-on-view', {
    keyframes: [{ opacity: 0 }, { opacity: 1 }],
  });
</script>

<section class="flex flex-col gap-3">
  <article {@attach motion({ inView: 'rise' })}>Plain</article>
  <article {@attach motion({ inView: 'rise' })} class="md:motion-in-view-[fade-on-view]">Fades from md</article>
  <article {@attach motion({ inView: 'rise' })} class="motion-in-view-none">Off</article>
</section>
