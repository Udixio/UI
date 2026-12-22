<!--
@component
Gives every component under it the language of the application: the texts they write themselves, the locale of the dates and the first
day of the week. What is left out comes from the enclosing provider, or from the English defaults, and a component's own prop always
wins. It renders no element and does not set the reading direction: set `lang` and `dir` on the document.
-->
<script lang="ts">
  import { resolveLocale } from '@udixio/core';
  import { getLocale, setLocaleContext } from './locale-context.svelte';
  import type { SvelteLocaleProviderProps } from './locale-provider.types';

  let { locale, weekStartDay, messages, children }: SvelteLocaleProviderProps = $props();

  const parent = getLocale();
  const resolved = $derived(resolveLocale({ locale, weekStartDay, messages }, parent.current));
  setLocaleContext(() => resolved);
</script>

{@render children?.()}
