<script lang="ts">
  import '../global.css';
  import '@udixio/motion/presets';
  import { ThemeProvider } from '@udixio/ui-svelte';
  import themeConfig from '../../theme.config';

  let { data, children } = $props();
</script>

<svelte:head><title>Udixio UI in SvelteKit</title></svelte:head>

<ThemeProvider config={themeConfig} initialCss={data.themeCss} />
{@render children()}
