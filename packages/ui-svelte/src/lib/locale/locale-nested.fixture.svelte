<script lang="ts">
  import type { LocaleOptions } from '@udixio/core';
  import SideSheet from '../side-sheet/SideSheet.svelte';
  import Snackbar from '../snackbar/Snackbar.svelte';
  import LocaleProvider from './LocaleProvider.svelte';

  let { options, closeLabel }: { options: LocaleOptions; closeLabel?: string } = $props();
</script>

<LocaleProvider {...options}>
  <LocaleProvider messages={{ search: { placeholder: 'Rechercher' } }}>
    <Snackbar message="One" {closeLabel} />
    <SideSheet title="Filters">Content</SideSheet>
  </LocaleProvider>
</LocaleProvider>
