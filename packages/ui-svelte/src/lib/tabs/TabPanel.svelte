<script lang="ts">
import { mergeClassNames, tabPanelStyle, type TabPanelInterface } from '@udixio/core';
import { untrack } from 'svelte';
  import { createStyle } from '../utils/create-style.svelte';
  import { getTabGroupContext } from './tab-group-context.svelte';
  import { getTabPanelsContext, type TabPanelRegistration } from './tab-panels-context.svelte';
  import type { SvelteTabPanelProps } from './tab-panel.types';

  let { children, class: hostClass = '', classes, lazy = false, ...rest }: SvelteTabPanelProps = $props();
  const group = getTabGroupContext();
  const panels = getTabPanelsContext();
  const registration = $state<TabPanelRegistration>({});
  const index = $derived(panels?.indexOf(registration));
  // Displayed and inert while it leaves the selection; hidden once its exit has ended.
  const presence = $derived(panels?.presenceOf(index) ?? 'hidden');
  const tabsId = $derived(group?.tabsId());
  const domId = $derived(tabsId !== undefined && index !== undefined ? `tabpanel-${tabsId}-${index}` : undefined);
  const labelledBy = $derived(tabsId !== undefined && index !== undefined ? `tab-${tabsId}-${index}` : undefined);
  const styles = createStyle(tabPanelStyle, () => ({ index, tabsId, className: mergeClassNames<TabPanelInterface>('tabPanel', classes, hostClass) }));
  let panel: HTMLDivElement | undefined = $state();

  $effect(() => {
    if (!panels) return;
    const unregister = untrack(() => panels.registerPanel(registration));
    return unregister;
  });
  $effect(() => {
    registration.element = panel;
  });
</script>

{#if !lazy || presence !== 'hidden'}
  <div {...rest} bind:this={panel} id={domId} role="tabpanel" aria-labelledby={labelledBy} hidden={presence === 'hidden'} inert={presence === 'leaving'} tabindex="0" class={styles.current['tabPanel']}>
    {@render children?.()}
  </div>
{/if}
