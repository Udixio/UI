<script lang="ts">
  import type { LocaleOptions } from '@udixio/core';
  import DatePicker from '../date-picker/DatePicker.svelte';
  import LocaleProvider from './LocaleProvider.svelte';

  let { options }: { options: LocaleOptions } = $props();
</script>

<LocaleProvider {...options}>
  <DatePicker defaultValue={new Date(2026, 5, 15)} />
</LocaleProvider>
