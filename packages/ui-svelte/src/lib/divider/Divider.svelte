<script lang="ts">
  import {
    dividerStyle,
    getDividerSemantics,
    mergeClassNames,
    type DividerInterface,
  } from '@udixio/core';
  import { getMenuContext } from '../menu/menu-context.svelte';
  import { createStyle } from '../utils/create-style.svelte';
  import type { SvelteDividerProps } from './divider.types';

  let {
    orientation = 'horizontal',
    class: hostClass = '',
    classes,
    ...rest
  }: SvelteDividerProps = $props();

  const menu = getMenuContext();
  const semantics = $derived(getDividerSemantics({ orientation, menuPurpose: menu?.purpose() }));

  const styles = createStyle(dividerStyle, () => ({
    orientation,
    className: mergeClassNames<DividerInterface>('divider', classes, hostClass),
  }));
</script>

<hr
  class={styles.current['divider']}
  role={semantics.role}
  aria-orientation={semantics.ariaOrientation}
  {...rest}
/>
