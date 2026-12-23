<script lang="ts">
  import type { LocaleOptions } from '@udixio/core';
  import Dialog from '../dialog/Dialog.svelte';
  import LocaleProvider from './LocaleProvider.svelte';

  let { options }: { options: LocaleOptions } = $props();
</script>

<LocaleProvider {...options}>
  <Dialog variant="full-screen" title="Trajet" defaultOpen />
</LocaleProvider>
