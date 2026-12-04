<script lang="ts">
import { mergeClassNames, tabPanelsStyle, type TabPanelsInterface } from '@udixio/core';
import { createTabPanelsController } from '@udixio/core/dom';
import { untrack } from 'svelte';
  import { createStyle } from '../utils/create-style.svelte';
  import { getTabGroupContext } from './tab-group-context.svelte';
  import { setTabPanelsContext, type TabPanelRegistration } from './tab-panels-context.svelte';
  import type { SvelteTabPanelsProps } from './tab-panels.types';

  let { children, class: hostClass = '', classes, ...rest }: SvelteTabPanelsProps = $props();
  const group = getTabGroupContext();
  let panels = $state<TabPanelRegistration[]>([]);
  // Bumped when the presence of a panel changes: the panels read it, so they render again and the flush effect runs.
  let revision = $state(0);
  const controller = createTabPanelsController({
    selectedIndex: untrack(() => group?.selectedIndex() ?? null),
    onChange: () => {
      revision += 1;
    },
  });
  const styles = createStyle(tabPanelsStyle, () => ({ className: mergeClassNames<TabPanelsInterface>('tabPanels', classes, hostClass) }));
  setTabPanelsContext({
    indexOf: (panel) => {
      const index = panels.indexOf(panel);
      return index === -1 ? undefined : index;
    },
    registerPanel: (panel) => {
      panels = [...untrack(() => panels), panel];
      return () => { panels = untrack(() => panels).filter((item) => item !== panel); };
    },
    presenceOf: (index) => {
      void revision;
      return index === undefined ? 'hidden' : controller.presence(index);
    },
  });
  let warned = false;
  $effect(() => {
    if (group || warned) return;
    warned = true;
    console.warn('TabPanels must be used within a TabGroup');
  });
  // The selection moves the panels. Runs once the template has rendered the new selection; the presence it sets renders
  // again before the next paint.
  $effect(() => {
    const selected = group?.selectedIndex() ?? null;
    untrack(() => controller.select(selected));
  });
  // After each change: connects the panel elements, releases a finished exit and starts a pending enter.
  $effect(() => {
    void revision;
    panels.forEach((registration, index) => controller.attach(index, registration.element ?? null));
    controller.flush();
  });
  $effect(() => () => controller.destroy());
</script>

<div {...rest} class={styles.current['tabPanels']}>
  {@render children?.()}
</div>
