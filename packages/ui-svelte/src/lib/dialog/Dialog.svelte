<script module lang="ts">
  let nextDialogId = 0;
</script>

<script lang="ts">
  import {
    dialogStyle,
    mergeClassNames,
    resolveDialogCloseLabel,
    type DialogInterface,
  } from '@udixio/core';
  import {
    createDialogTransitionController,
    createModalController,
    type DialogTransitionController,
  } from '@udixio/core/dom';
  import { iClose } from '@udixio/icons-rounded-400/close';
  import { onMount, untrack } from 'svelte';
  import Icon from '../icon/Icon.svelte';
  import IconButton from '../icon-button/IconButton.svelte';
  import { getLocale } from '../locale/locale-context.svelte';
  import { createControllableState } from '../utils/create-controllable-state.svelte';
  import { createStyle } from '../utils/create-style.svelte';
  import type { SvelteDialogProps } from './dialog.types';

  let {
    children,
    actions,
    variant = 'basic',
    title,
    supportingText,
    icon,
    open = $bindable(),
    defaultOpen = false,
    dismissible = true,
    role = 'dialog',
    closeIcon = iClose,
    closeLabel,
    motion,
    container,
    onOpenChange,
    class: hostClass = '',
    classes,
    style: hostStyle,
    'aria-describedby': ariaDescribedBy,
    ...rest
  }: SvelteDialogProps = $props();

  const locale = getLocale();
  const id = `dialog-${nextDialogId++}`;
  const titleId = `${id}-title`;
  const supportingTextId = `${id}-supporting-text`;
  const describedBy = $derived(
    [supportingText && supportingTextId, ariaDescribedBy].filter(Boolean).join(' ') || undefined,
  );
  const isFullScreen = $derived(variant === 'full-screen');
  const hasActions = $derived(actions !== undefined);
  const openState = createControllableState({
    value: () => open,
    defaultValue: () => defaultOpen,
    onChange: (next) => onOpenChange?.(next),
    assign: (next) => (open = next),
    componentName: 'Dialog',
    stateName: 'open',
  });
  const isOpen = $derived(openState.current);

  // The portal needs a DOM: the first render matches the server, which renders nothing.
  let isMounted = $state(false);
  onMount(() => {
    isMounted = true;
  });
  const isShown = $derived(isMounted && isOpen);
  // A closed dialog stays rendered, inert, while its exit plays.
  let isPresent = $state(false);
  const isRendered = $derived(isShown || isPresent);

  let viewport: HTMLDivElement | undefined = $state();
  let overlay: HTMLDivElement | undefined = $state();
  let surface: HTMLDivElement | undefined = $state();
  let transition: DialogTransitionController | undefined;
  let returnFocus: HTMLElement | null = null;

  const styles = createStyle(dialogStyle, () => ({
    variant,
    title,
    supportingText,
    icon,
    open,
    defaultOpen,
    dismissible,
    role,
    closeIcon,
    closeLabel,
    motion,
    isOpen,
    hasActions,
    className: mergeClassNames<DialogInterface>('dialog', classes, hostClass),
  }));

  const close = () => openState.set(false);
  const dismiss = () => {
    if (dismissible) close();
  };

  $effect.pre(() => {
    if (!isShown) return;
    // Read before the dialog is rendered: its content may take the focus as it mounts.
    returnFocus = document.activeElement as HTMLElement | null;
    isPresent = true;
  });

  $effect(() => {
    const element = viewport;
    if (!element) return;
    (container ?? document.body).append(element);
    // Out of its place in the page, the dialog is not removed with it.
    return () => element.remove();
  });

  $effect(() => {
    if (!surface || !overlay) return;
    const elements = { surface, overlay };
    // Read as the dialog opens: a new timing or variant does not play the entrance of an open dialog again.
    const created = untrack(() =>
      createDialogTransitionController({
        ...elements,
        variant,
        timing: motion?.timing,
        onExited: () => (isPresent = false),
      }),
    );
    transition = created;
    return () => {
      created.destroy();
      transition = undefined;
    };
  });

  $effect(() => {
    if (!isShown || !surface) return;
    const modal = createModalController({
      surface,
      overlay,
      container,
      returnFocus,
      onEscape: dismiss,
    });
    return () => modal.destroy();
  });

  // After the modal behaviour: the focus has left a closing dialog before its exit starts.
  $effect(() => {
    const isOpenNow = isOpen;
    transition?.setOpen(isOpenNow);
  });
</script>

{#snippet actionButtons()}
  {#if actions}
    <div class={styles.current['actions']}>{@render actions()}</div>
  {/if}
{/snippet}

{#if isRendered}
  <div bind:this={viewport} class={styles.current['viewport']} inert={!isOpen}>
    <!-- The keyboard dismisses the dialog with Escape. -->
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div bind:this={overlay} aria-hidden="true" class={styles.current['overlay']} onclick={dismiss}></div>
    <div
      {...rest}
      bind:this={surface}
      class={styles.current['dialog']}
      style={hostStyle}
      {role}
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={describedBy}
    >
      <div class={styles.current['header']}>
        {#if isFullScreen}
          <IconButton
            size="small"
            label={resolveDialogCloseLabel({ closeLabel, title }, locale.current.messages)}
            icon={closeIcon}
            class={styles.current['closeButton']}
            onclick={close}
          />
        {:else if icon}
          <Icon {icon} class={styles.current['icon']} />
        {/if}
        <h2 id={titleId} class={styles.current['title']}>{title}</h2>
        {#if isFullScreen}{@render actionButtons()}{/if}
      </div>
      <!-- On one line: the style hides an empty content, and white space would fill it. -->
      <div class={styles.current['content']}>{#if supportingText}<p id={supportingTextId} class={styles.current['supportingText']}>{supportingText}</p>{/if}{@render children?.()}</div>
      {#if !isFullScreen}{@render actionButtons()}{/if}
    </div>
  </div>
{/if}
