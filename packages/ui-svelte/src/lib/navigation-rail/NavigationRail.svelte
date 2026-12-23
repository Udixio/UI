<script lang="ts">
  import {
    getNextNavigationRailExtended,
    mergeClassNames,
    navigationRailStyle,
    type NavigationRailInterface,
    type NavigationRailMenuState,
  } from '@udixio/core';
  import {
    createNavigationRailWidthController,
    getNavigationRailRestStyle,
    type NavigationRailWidthController,
  } from '@udixio/core/dom';
  import { iClose } from '@udixio/icons-rounded-400/close';
  import { iMenu } from '@udixio/icons-rounded-400/menu';
  import IconButton from '../icon-button/IconButton.svelte';
import { createControllableState } from '../utils/create-controllable-state.svelte';
import { getLocale } from '../locale/locale-context.svelte';
import { createStyle } from '../utils/create-style.svelte';
import { untrack } from 'svelte';
  import { setNavigationRailContext, type RailItemRegistration } from './navigation-rail-context.svelte';
  import type { SvelteNavigationRailProps } from './navigation-rail.types';

  let {
    children,
    footer,
    fab,
    variant = 'standard',
    alignment = 'top',
    menu: menuProp,
    extended = $bindable(),
    defaultExtended = false,
    selectedItem = $bindable(),
    defaultSelectedItem = null,
    onExtendedChange,
    motion,
    onSelectedItemChange,
    onItemSelected,
    class: hostClass = '',
    style: hostStyle,
    classes,
    ...rest
  }: SvelteNavigationRailProps = $props();

  const locale = getLocale();
  const menu = $derived.by((): { closed: NavigationRailMenuState; opened: NavigationRailMenuState } => {
    const messages = locale.current.messages.navigationRail;
    return menuProp ?? {
      closed: { icon: iMenu, label: messages.openMenu },
      opened: { icon: iClose, label: messages.closeMenu },
    };
  });

  let registrations = $state<RailItemRegistration[]>([]);
  let hasSection = $state(false);
  let lastEmittedIndex: number | null = null;

  const extendedState = createControllableState({
    value: () => extended,
    defaultValue: () => defaultExtended,
    onChange: (next) => onExtendedChange?.(next),
    assign: (next) => (extended = next),
    componentName: 'NavigationRail',
    stateName: 'extended',
  });
  const selectedState = createControllableState({
    value: () => selectedItem,
    defaultValue: () => defaultSelectedItem,
    onChange: (next) => onSelectedItemChange?.(next),
    assign: (next) => (selectedItem = next),
    componentName: 'NavigationRail',
    stateName: 'selectedItem',
  });
  const selectedIndex = $derived(selectedState.current);
  // The bounds are rendered once, for the first paint: the width controller owns them from the first change.
  const restBounds = untrack(() => getNavigationRailRestStyle(extendedState.current));
  let rail: HTMLElement | undefined = $state();
  let widthController: NavigationRailWidthController | undefined;

  setNavigationRailContext({
    isExtended: () => extendedState.current,
    selectedIndex: () => selectedState.current,
    motion: () => motion,
    indexOf: (registration) => {
      const index = registrations.indexOf(registration);
      return index === -1 ? undefined : index;
    },
    registerItem: (registration) => {
      registration.extendedOnly = untrack(() => hasSection);
      registrations = [...untrack(() => registrations), registration];
      return () => { registrations = untrack(() => registrations).filter((item) => item !== registration); };
    },
    registerSection: () => {
      hasSection = true;
      return () => undefined;
    },
    select: (index) => selectedState.set(index),
    menu: () => menu,
  });

  const styles = createStyle(navigationRailStyle, () => ({
    motion,
    variant,
    alignment,
    menu,
    selectedItem,
    extended,
    defaultExtended,
    onExtendedChange,
    isExtended: extendedState.current,
    selectedIndex,
    className: mergeClassNames<NavigationRailInterface>('navigationRail', classes, hostClass),
  }));

  const toggleExtended = () => extendedState.set(getNextNavigationRailExtended(extendedState.current));

  $effect(() => {
    if (!rail) return;
    const created = createNavigationRailWidthController({
      rail,
      extended: untrack(() => extendedState.current),
      timing: untrack(() => motion?.timing),
    });
    widthController = created;
    return () => {
      created.destroy();
      if (widthController === created) widthController = undefined;
    };
  });
  $effect(() => {
    widthController?.setExtended(extendedState.current);
  });

  $effect(() => {
    const index = selectedState.current;
    if (index == null || index === lastEmittedIndex) return;
    const item = registrations[index];
    if (!item) return;
    lastEmittedIndex = index;
    onItemSelected?.({ index, label: item.label, icon: item.icon });
  });
</script>

<nav {...rest} bind:this={rail} class={styles.current['navigationRail']} style={hostStyle} style:min-width={restBounds.minWidth} style:max-width={restBounds.maxWidth}>
  <div class={styles.current['header']}>
    <IconButton
      label={extendedState.current ? menu.opened.label : menu.closed.label}
      icon={extendedState.current ? menu.opened.icon : menu.closed.icon}
      class={styles.current['menuIcon']}
      aria-expanded={extendedState.current}
      onclick={toggleExtended}
    />
    {#if fab}<div class="mx-5 [&_.fab]:!shadow-none">{@render fab()}</div>{/if}
  </div>
  <div class={styles.current['segments']}>
    {@render children?.()}
  </div>
  <div class={styles.current['footer']}>{#if footer}{@render footer()}{/if}</div>
</nav>
