<script lang="ts">
  import { onMount } from 'svelte';
  import { Switch } from '@udixio/ui-svelte';

  let dark = $state(false);

  // On mount: the server does not know the choice.
  onMount(() => {
    dark = document.documentElement.classList.contains('dark');
  });

  function change(next: boolean) {
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('theme', next ? 'dark' : 'light');
    dark = next;
  }
</script>

<Switch aria-label="Dark mode" bind:checked={() => dark, change} />
