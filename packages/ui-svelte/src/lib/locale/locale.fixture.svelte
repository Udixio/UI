<script lang="ts">
  import type { LocaleOptions } from '@udixio/core';
  import Carousel from '../carousel/Carousel.svelte';
  import CarouselItem from '../carousel/CarouselItem.svelte';
  import Chips from '../chips/Chips.svelte';
  import FabMenu from '../fab-menu/FabMenu.svelte';
  import NavigationRail from '../navigation-rail/NavigationRail.svelte';
  import Search from '../search/Search.svelte';
  import SideSheet from '../side-sheet/SideSheet.svelte';
  import Snackbar from '../snackbar/Snackbar.svelte';
  import TextField from '../text-field/TextField.svelte';
  import LocaleProvider from './LocaleProvider.svelte';

  let { options }: { options: LocaleOptions } = $props();
  const icon = 'M0 0h24v24H0z';
</script>

<LocaleProvider {...options}>
  <Carousel>
    <CarouselItem>One</CarouselItem>
    <CarouselItem>Two</CarouselItem>
  </Carousel>
  <Chips items={[{ label: 'Bleu' }]} />
  <FabMenu label="Créer" {icon} actions={[{ id: 'note', label: 'Note', icon }]} defaultOpen />
  <NavigationRail />
  <Search label="Recherche" defaultQuery="bleu" />
  <SideSheet title="Filtres">Contenu</SideSheet>
  <Snackbar message="Envoyé" />
  <TextField label="Date" name="date" type="date" />
</LocaleProvider>
