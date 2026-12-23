<script lang="ts">
  import {
    navigationRailItemStyle,
    resolveNavigationRailItemSelection,
    mergeClassNames,
    type NavigationRailItemInterface,
  } from '@udixio/core';
  import {
    createNavigationRailItemLabelController,
    getComponentTransition,
    getNavigationRailItemContainerTransition,
    resolveComponentMotion,
    type NavigationRailItemLabelController,
  } from '@udixio/core/dom';
  import { untrack } from 'svelte';
  import Badge from '../badge/Badge.svelte';
  import Icon from '../icon/Icon.svelte';
  import StateLayer from '../state-layer/StateLayer.svelte';
  import { createStyle } from '../utils/create-style.svelte';
  import { getNavigationRailContext, type RailItemRegistration } from './navigation-rail-context.svelte';
  import type { SvelteNavigationRailItemProps } from './navigation-rail-item.types';

  let {
    label,
    children,
    icon,
    iconSelected,
    badge,
    selected = false,
    href,
    form,
    class: hostClass = '',
    style: hostStyle,
    classes,
    onclick,
    onItemSelected,
    motion,
    ...rest
  }: SvelteNavigationRailItemProps = $props();

  const context = getNavigationRailContext();
  const registration = $state<RailItemRegistration>({ label: undefined, icon: undefined, extendedOnly: false });
  const resolvedIndex = $derived(context?.indexOf(registration));
  const resolvedVariant = $derived<'vertical' | 'horizontal'>(context?.isExtended() ? 'horizontal' : 'vertical');
  const selectedIndex = $derived(context?.selectedIndex() ?? null);
  const isSelected = $derived(resolveNavigationRailItemSelection({ selectedItem: selectedIndex, index: resolvedIndex, selected }));
  const hidden = $derived(!!registration.extendedOnly && !(context?.isExtended() ?? true));
  // The resting styles are read once, at mount: they only shape the first paint. A re-applied style would reset the
  // size that the label controllers animate from.
  const resolvedMotion = $derived(context?.motion() ?? motion);
  const stateLayerMotion = $derived(resolveComponentMotion(resolvedMotion));
  const hostTransition = $derived(getComponentTransition(resolvedMotion, 'spring.default.spatial'));
  const mountedVariant = untrack(() => resolvedVariant);
  const initialHorizontalStyle = mountedVariant === 'horizontal' ? 'overflow: hidden' : 'width: 0px; opacity: 0; overflow: hidden';
  const initialVerticalStyle = mountedVariant === 'vertical' ? 'overflow: hidden' : 'height: 0px; opacity: 0; overflow: hidden';
  const styles = createStyle(navigationRailItemStyle, () => ({
    motion: resolvedMotion,
    // The styles only ask whether there is a label, which a snippet is too.
    label: children ? ' ' : label,
    icon,
    iconSelected,
    badge,
    selected,
    variant: resolvedVariant,
    index: resolvedIndex,
    selectedItem: selectedIndex,
    isExtended: context?.isExtended(),
    extendedOnly: registration.extendedOnly,
    isSelected,
    className: mergeClassNames<NavigationRailItemInterface>('navigationRailItem', classes, hostClass),
  }));

  let root: HTMLElement | undefined = $state();
  let horizontalLabel: HTMLSpanElement | undefined = $state();
  let verticalLabel: HTMLSpanElement | undefined = $state();
  let horizontalController: NavigationRailItemLabelController | undefined;
  let verticalController: NavigationRailItemLabelController | undefined;

  /** The label the events give: a snippet has no text of its own, so it is read from the page. */
  const labelText = () => (children ? verticalLabel?.textContent?.trim() : label);

  $effect(() => {
    registration.label = labelText();
    registration.icon = icon;
    registration.element = root;
    if (!context) return;
    const unregister = context.registerItem(registration);
    return unregister;
  });

  // The controllers are created once per label element, as the React adapter does: creating one applies its resting state at
  // once, so a re-created controller would snap the labels. `untrack` keeps the variant that `visible` reads out of this effect;
  // a variant change reaches the controllers through the update effect below.
  $effect(() => {
    // The elements are read here, where the effect tracks them: the narrowing of the guard does not reach into `untrack`.
    const horizontalEl = horizontalLabel;
    const verticalEl = verticalLabel;
    if (!horizontalEl || !verticalEl) return;
    const timing = untrack(() => resolvedMotion?.timing);
    const horizontal = untrack(() => createNavigationRailItemLabelController({ label: horizontalEl, axis: () => 'horizontal', visible: () => resolvedVariant === 'horizontal', timing }));
    const vertical = untrack(() => createNavigationRailItemLabelController({ label: verticalEl, axis: () => 'vertical', visible: () => resolvedVariant === 'vertical', timing }));
    horizontalController = horizontal;
    verticalController = vertical;
    return () => {
      horizontal.destroy();
      vertical.destroy();
      if (horizontalController === horizontal) horizontalController = undefined;
      if (verticalController === vertical) verticalController = undefined;
    };
  });

  $effect(() => {
    void resolvedVariant;
    horizontalController?.update();
    verticalController?.update();
  });

  const handleClick = (event: MouseEvent & { currentTarget: EventTarget & (HTMLButtonElement | HTMLAnchorElement) }) => {
    if (resolvedIndex != null) context?.select(resolvedIndex);
    if (resolvedIndex != null && isSelected) onItemSelected?.({ index: resolvedIndex, label: labelText(), icon });
    onclick?.(event);
  };
</script>

{#if href !== undefined}
  <a
    {...rest}
    bind:this={root}
    {hidden}
    class={styles.current['navigationRailItem']}
    style={`${hostStyle ?? ''}${hostStyle && !hostStyle.endsWith(';') ? ';' : ''}transition: ${hostTransition}`}
    href={href}
    aria-current={isSelected ? 'page' : undefined}
    onclick={handleClick}
  >
    {@render content()}
  </a>
{:else}
  <button
    {...rest}
    bind:this={root}
    type="button"
  {form}
    {hidden}
    class={styles.current['navigationRailItem']}
    style={`${hostStyle ?? ''}${hostStyle && !hostStyle.endsWith(';') ? ';' : ''}transition: ${hostTransition}`}
    aria-current={isSelected ? 'page' : undefined}
    onclick={handleClick}
  >
    {@render content()}
  </button>
{/if}

{#snippet content()}
  <span class={styles.current['container']} style:transition={getNavigationRailItemContainerTransition(resolvedMotion, resolvedVariant)}>
    <StateLayer class={styles.current['stateLayer']} colorName={isSelected ? 'on-secondary-container' : 'on-surface'} stateClassName="state-ripple-group-[navigation-rail-item]" motion={stateLayerMotion} />
    {#if icon}
      {#if badge}
        <Badge {...badge} visible={badge !== undefined}><Icon icon={isSelected ? (iconSelected ?? icon) : icon} class={styles.current['icon']} /></Badge>
      {:else}
        <Icon icon={isSelected ? (iconSelected ?? icon) : icon} class={styles.current['icon']} />
      {/if}
    {/if}
    <span bind:this={horizontalLabel} class={styles.current['label']} aria-hidden={resolvedVariant !== 'horizontal'} style={initialHorizontalStyle}>{@render labelContent()}</span>
  </span>
  <span bind:this={verticalLabel} class={styles.current['label']} aria-hidden={resolvedVariant !== 'vertical'} style={initialVerticalStyle}>{@render labelContent()}</span>
{/snippet}

{#snippet labelContent()}
  {#if children}{@render children()}{:else}{label}{/if}
{/snippet}
