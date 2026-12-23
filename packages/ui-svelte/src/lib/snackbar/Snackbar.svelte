<script lang="ts">
  import { iClose } from '@udixio/icons-rounded-400/close';
  import { mergeClassNames, resolveSnackbarCloseLabel, snackbarStyle, type SnackbarInterface } from '@udixio/core';
  import { createSnackbarAutoDismissController, createSnackbarTransitionController, type SnackbarTransitionController } from '@udixio/core/dom';
  import { untrack } from 'svelte';
  import IconButton from '../icon-button/IconButton.svelte';
  import { createControllableState } from '../utils/create-controllable-state.svelte';
  import { getLocale } from '../locale/locale-context.svelte';
  import { createStyle } from '../utils/create-style.svelte';
  import type { SvelteSnackbarProps } from './snackbar.types';

  let {
    message,
    open = $bindable(),
    defaultOpen = true,
    onOpenChange,
    duration,
    closeIcon = iClose,
    closeLabel,
    motion,
    class: hostClass = '',
    style: hostStyle,
    classes,
    ...rest
  }: SvelteSnackbarProps = $props();

  const locale = getLocale();
  let panel: HTMLDivElement | undefined = $state();
  let transitionController: SnackbarTransitionController | undefined;
  const openState = createControllableState({
    value: () => open,
    defaultValue: () => defaultOpen,
    onChange: (next) => onOpenChange?.(next),
    assign: (next) => (open = next),
    componentName: 'Snackbar',
    stateName: 'open',
  });
  const isOpen = $derived(openState.current);
  const styles = createStyle(snackbarStyle, () => ({
    message,
    open,
    defaultOpen,
    duration,
    closeIcon,
    closeLabel,
    motion,
    isOpen,
    className: mergeClassNames<SnackbarInterface>('snackbar', classes, hostClass),
  }));

  $effect(() => {
    if (!panel) return;
    const created = createSnackbarTransitionController({ panel, open: untrack(() => isOpen), timing: untrack(() => motion?.timing) });
    transitionController = created;
    return () => {
      created.destroy();
      if (transitionController === created) transitionController = undefined;
    };
  });
  $effect(() => { transitionController?.setOpen(isOpen); });
  $effect(() => {
    if (!isOpen || !duration) return;
    const controller = createSnackbarAutoDismissController({ panel, duration, onDismiss: () => openState.set(false) });
    return () => controller.destroy();
  });
  $effect(() => () => transitionController?.destroy());
</script>

<div role="status" aria-live="polite" class="contents" data-motion-box="child">
  <div
    {...rest}
    bind:this={panel}
    class={styles.current['snackbar']}
    style={hostStyle}
    aria-hidden={!isOpen}
    inert={!isOpen}
  >
    <div class={styles.current['container']}>
      <p class={styles.current['supportingText']}>{message}</p>
      <IconButton label={resolveSnackbarCloseLabel({ closeLabel }, locale.current.messages)} icon={closeIcon} stateColor="inverse-on-surface" class={styles.current['icon']} onclick={() => openState.set(false)} />
    </div>
  </div>
</div>
