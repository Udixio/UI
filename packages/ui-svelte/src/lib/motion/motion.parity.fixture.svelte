<script lang="ts" module>
  // The triggers of the transient element when a test gives none: a presence that fades.
  const FADE_PRESENCE = { presence: 'fade' } as const;
</script>

<script lang="ts">
  import type {
    MotionEndEvent,
    MotionSource,
    MotionStartEvent,
    Target,
    Triggers,
  } from '@udixio/motion';
  import Button from '../button/Button.svelte';
  import Card from '../card/Card.svelte';
  import TextField from '../text-field/TextField.svelte';
  import { motion, presence } from './motion.attachment.svelte';

  // The props are read where they are used, never spread: a new triggers object is a new first argument, so the attachment
  // runs again, and the other values are read through the getter, which Svelte follows without a new attachment.
  // The child has a change of its own: its events do not bubble, so the box's listeners never receive them.
  let {
    triggers,
    second,
    present,
    state: appState,
    watch,
    layoutWatch,
    childWatch,
    paused = false,
    onStart,
    onEnd,
    transient = FADE_PRESENCE,
    oldWriting,
    panelOpen = true,
    authorEnter,
    withCard = false,
    cardOpen,
    items = [],
    withControls = false,
    buttonHref,
  }: {
    triggers: Triggers & Target;
    second?: Triggers & Target;
    present?: boolean;
    state?: string | null;
    watch?: unknown;
    layoutWatch?: unknown;
    childWatch?: unknown;
    paused?: boolean;
    onStart?: (event: MotionStartEvent) => void;
    onEnd?: (event: MotionEndEvent) => void;
    transient?: Triggers & Target;
    oldWriting?: MotionSource;
    panelOpen?: boolean;
    authorEnter?: boolean;
    withCard?: boolean;
    cardOpen?: boolean;
    items?: { id: number }[];
    withControls?: boolean;
    buttonHref?: string;
  } = $props();

  // A click shows the transient element; a second click removes it through its exit.
  let shown = $state(false);
</script>

<div
  data-testid="box"
  {@attach motion(triggers, () => ({
    present,
    state: appState,
    change: { watch },
    layout: { watch: layoutWatch },
    loop: { paused },
    onStart,
    onEnd,
  }))}
  {@attach motion(second ?? {}, () => ({}))}
>
  <span
    data-testid="child"
    {@attach motion({ change: 'shake' }, () => ({ change: { watch: childWatch } }))}
  ></span>
</div>

<button type="button" data-testid="toggle" onclick={() => (shown = !shown)}>Toggle</button>
{#if shown}
  <div
    data-testid="transient"
    {@attach motion(transient)}
    {@attach motion(oldWriting ?? [])}
    transition:presence
  ></div>
{/if}

<ul
  data-testid="panel"
  hidden={!panelOpen}
  {@attach motion(
    { presence: { enter: 'fade', enterOnAttach: authorEnter } },
    () => ({ present: panelOpen }),
  )}
>
  <li>Link</li>
</ul>

{#if withCard}
  <Card
    data-testid="card"
    hidden={!cardOpen}
    {@attach motion({ presence: 'fade' }, () => ({ present: cardOpen }))}
  >
    Body
  </Card>
{/if}

{#if withControls}
  <Button label="Save" href={buttonHref} {@attach motion({ press: 'press' })} />
  <TextField label="Code" {@attach motion({ change: 'shake' })} />
{/if}

<ol data-testid="items">
  {#each items as item (item.id)}
    <li data-item={item.id} {@attach motion({ presence: 'fade', stagger: 'normal' })} transition:presence>{item.id}</li>
  {/each}
</ol>
