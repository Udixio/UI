<script lang="ts">
  import Menu from '../menu/Menu.svelte';
  import MenuItem from '../menu/MenuItem.svelte';
  import type { SvelteMenuProps } from '../menu/menu.types';
  import Divider from './Divider.svelte';

  let props: SvelteMenuProps = $props();
</script>

<Menu {...props}>
  <MenuItem label="France" />
  <Divider data-testid="divider" />
  <MenuItem label="Japan" />
</Menu>
