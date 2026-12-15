<script lang="ts">
  import NavigationRail from './NavigationRail.svelte';
  import NavigationRailItem from './NavigationRailItem.svelte';
  import { iHome } from '@udixio/icons-rounded-400/home';
</script>

<NavigationRail>
  <NavigationRailItem label="Home" icon={iHome} iconSelected={iHome} />
</NavigationRail>
