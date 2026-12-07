<script lang="ts">
  import '@udixio/motion/presets';
  import { Button, motion } from '@udixio/ui-svelte';

  // The loop holds while no save runs, and the spinner is hidden then.
  let loading = $state(false);

  // The save runs for two seconds: the spinner
  // shows and turns while it does, then is hidden.
  const save = () => {
    loading = true;
    setTimeout(() => (loading = false), 2000);
  };
</script>

<Button aria-label="Save" onclick={save}>
  <!-- The loop holds while no save runs, and the spinner is hidden then. -->
  <span
    {@attach motion(
      { loop: { motion: 'spin', paused: false } },
      () => ({ loop: { paused: !loading } }),
    )}
    class="mr-2 h-4 w-4 rounded-full border-2 border-current border-t-transparent align-middle"
    class:inline-block={loading}
    class:hidden={!loading}
  ></span>
  Save
</Button>
