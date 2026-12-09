<script lang="ts">
  import Button from '../button/Button.svelte';
  import TextField from '../text-field/TextField.svelte';
  import { motion, presence } from './motion.attachment.svelte';

  // Its own fixture, so that the server markup of the parity fixture (the hydration spec's) stays as it is.
  let {
    items = [],
    withControls = false,
    buttonHref,
    lyric,
    viewLyric,
  }: {
    items?: { id: number }[];
    withControls?: boolean;
    buttonHref?: string;
    lyric?: string;
    viewLyric?: string;
  } = $props();
</script>

{#if withControls}
  <Button label="Save" href={buttonHref} {@attach motion({ press: 'dip' })} />
  <TextField label="Code" {@attach motion({ change: 'shake' })} />
{/if}

{#if lyric !== undefined}
  <p data-testid="lyric" {@attach motion({ presence: 'fade', split: 'words' })}>{lyric}</p>
{/if}

{#if viewLyric !== undefined}
  <p data-testid="view-lyric" {@attach motion({ presence: 'fade', split: 'words', inView: 'rise' })}>{viewLyric}</p>
{/if}

<ol data-testid="items">
  {#each items as item (item.id)}
    <li data-item={item.id} {@attach motion({ presence: 'fade', stagger: 'normal' })} transition:presence>{item.id}</li>
  {/each}
</ol>
