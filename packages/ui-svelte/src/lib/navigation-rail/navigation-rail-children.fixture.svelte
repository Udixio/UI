<script lang="ts">
  import NavigationRail from './NavigationRail.svelte';
  import NavigationRailItem from './NavigationRailItem.svelte';
  import type { SvelteNavigationRailProps } from './navigation-rail.types';

  let { onItemSelected }: Pick<SvelteNavigationRailProps, 'onItemSelected'> = $props();
</script>

<NavigationRail {onItemSelected}>
  <NavigationRailItem>Alarm</NavigationRailItem>
  <NavigationRailItem>Clock</NavigationRailItem>
</NavigationRail>
