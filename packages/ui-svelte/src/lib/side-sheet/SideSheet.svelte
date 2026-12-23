<script module lang="ts">
  let nextSideSheetId = 0;
</script>

<script lang="ts">
  import { iClose } from '@udixio/icons-rounded-400/close';
  import { mergeClassNames, resolveSideSheetCloseLabel, sideSheetStyle, type SideSheetInterface } from '@udixio/core';
  import { createSideSheetController, createSideSheetTransitionController, type SideSheetController, type SideSheetTransitionController } from '@udixio/core/dom';
  import { untrack } from 'svelte';
  import Divider from '../divider/Divider.svelte';
  import IconButton from '../icon-button/IconButton.svelte';
  import { createControllableState } from '../utils/create-controllable-state.svelte';
  import { getLocale } from '../locale/locale-context.svelte';
  import { createStyle } from '../utils/create-style.svelte';
  import type { SvelteSideSheetProps } from './side-sheet.types';

  let {
    children,
    variant = 'standard',
    title,
    position = 'end',
    open = $bindable(),
    defaultOpen = true,
    onOpenChange,
    closeIcon = iClose,
    closeLabel,
    divider,
    motion,
    container,
    class: hostClass = '',
    style: hostStyle,
    classes,
    ...rest
  }: SvelteSideSheetProps = $props();

  const locale = getLocale();
  let portalRoot: HTMLDivElement | undefined = $state();
  let panel: HTMLDivElement | undefined = $state();
  let overlay: HTMLDivElement | undefined = $state();
  let transitionController: SideSheetTransitionController | undefined;
  let modalController: SideSheetController | undefined;
  let originalParent: Node | null = null;
  let originalNextSibling: Node | null = null;
  let portaledTo: Element | null = null;
  const titleId = `side-sheet-title-${nextSideSheetId++}`;
  const isModal = $derived(variant === 'modal');
  const showDivider = $derived(isModal ? false : (divider ?? true));
  const resolvedCloseLabel = $derived(resolveSideSheetCloseLabel({ closeLabel, title }, locale.current.messages));
  const openState = createControllableState({
    value: () => open,
    defaultValue: () => defaultOpen,
    onChange: (next) => onOpenChange?.(next),
    assign: (next) => (open = next),
    componentName: 'SideSheet',
    stateName: 'open',
  });
  const isOpen = $derived(openState.current);
  const styles = createStyle(sideSheetStyle, () => ({
    variant,
    title,
    position,
    open,
    defaultOpen,
    closeIcon,
    closeLabel,
    divider,
    motion,
    isOpen,
    className: mergeClassNames<SideSheetInterface>('sideSheet', classes, hostClass),
  }));

  $effect(() => {
    if (!portalRoot) return;
    const target = container ?? document.body;
    if (isModal) {
      if (!originalParent) {
        originalParent = portalRoot.parentNode;
        originalNextSibling = portalRoot.nextSibling;
      }
      if (portalRoot.parentNode !== target) target.appendChild(portalRoot);
      portaledTo = target;
    } else if (portaledTo && originalParent) {
      originalParent.insertBefore(portalRoot, originalNextSibling);
      portaledTo = null;
    }
  });

  $effect(() => {
    if (!panel) return;
    // The panel itself, as in React and Angular: its inline width overrides the width classes the author gives it.
    const created = createSideSheetTransitionController({ container: panel, overlay, timing: untrack(() => motion?.timing) });
    transitionController = created;
    created.setOpen(untrack(() => isOpen), true);
    return () => {
      created.destroy();
      if (transitionController === created) transitionController = undefined;
    };
  });
  $effect(() => {
    transitionController?.setOpen(isOpen);
  });
  $effect(() => {
    if (!isModal || !isOpen || !panel) {
      modalController?.destroy();
      modalController = undefined;
      return;
    }
    const created = createSideSheetController({ panel, overlay, container: container ?? document.body, onDismiss: () => openState.set(false) });
    modalController = created;
    return () => {
      created.destroy();
      if (modalController === created) modalController = undefined;
    };
  });
  $effect(() => () => {
    transitionController?.destroy();
    modalController?.destroy();
    if (portalRoot && portaledTo && originalParent) originalParent.insertBefore(portalRoot, originalNextSibling);
  });
</script>

<div bind:this={portalRoot} style="display: contents">
  {#if isModal}
    <div bind:this={overlay} class={styles.current['overlay']} aria-hidden="true" inert={!isOpen} onclick={() => openState.set(false)}></div>
  {/if}
  <div
    {...rest}
    bind:this={panel}
    class={styles.current['sideSheet']}
    style={hostStyle}
    role={isModal ? 'dialog' : title ? 'region' : undefined}
    aria-modal={isModal ? 'true' : undefined}
    aria-labelledby={title ? titleId : undefined}
    aria-hidden={!isOpen}
    inert={!isOpen}
  >
    <div class={styles.current['container']}>
      <div class={styles.current['header']}>
        {#if title}<p id={titleId} class={styles.current['title']}>{title}</p>{/if}
        <IconButton size="small" label={resolvedCloseLabel} icon={closeIcon} class={styles.current['closeButton']} onclick={() => openState.set(false)} />
      </div>
      <div class={styles.current['content']}>{@render children?.()}</div>
    </div>
    {#if showDivider}<Divider class={styles.current['divider']} orientation="vertical" />{/if}
  </div>
</div>
