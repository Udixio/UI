<!--
  The Svelte reading of the ten scenarios of the step 5b fixture (spec §8, D2; the parity table §7.2). The figure it shows is its prop. The
  shared module says what the card and the readout are; each readout is written once the card is rendered. Not a documentation example.
-->
<script lang="ts">
  import { attachmentsOf } from '@udixio/motion';
  import { Button, Card, Switch, motion, presence } from '@udixio/ui-svelte';
  import {
    BREATHE,
    CARD_CLASS,
    GLIDE,
    LIFT,
    PULSE,
    READOUT_CLASS,
    RISE,
    bindingText,
    countsText,
    namesText,
    observeReadout,
    sameAttachmentText,
    type AdapterFigure,
  } from '../../components/motion/step5-adapters';

  let { figure }: { figure: AdapterFigure } = $props();

  /** The scenarios whose switch is on when the reader arrives; the others start with it off. */
  const SHOWN_FIRST: readonly AdapterFigure[] = ['A1', 'A3', 'A10'];
  const ITEMS = [0, 1, 2];

  let shown = $state(SHOWN_FIRST.includes(figure));
  let count = $state(0);
  let starts = $state(0);
  let ends = $state(0);
  let observed = $state('');
  let card = $state<HTMLElement>();

  const A1_TRIGGERS = {
    presence: RISE,
    change: PULSE,
    inView: LIFT,
    hover: LIFT,
    focus: LIFT,
    press: LIFT,
    scroll: LIFT,
    pointer: { motion: GLIDE, axis: 'x' as const },
    loop: { motion: BREATHE },
    layout: true,
    states: { open: LIFT },
  };

  /** The readout of each scenario that has one, read from its card; undefined where the card has no readout to observe. */
  function describeOf(scenario: AdapterFigure) {
    switch (scenario) {
      case 'A1':
        return namesText;
      case 'A2':
      case 'A7':
        return sameAttachmentText;
      case 'A9':
        return bindingText;
      default:
        return undefined;
    }
  }

  $effect(() => {
    const element = card;
    const describe = describeOf(figure);
    if (!element || !describe) return;
    return observeReadout(element, describe, (text) => (observed = text));
  });

  /** Replays the change trigger of the card through its attachment. */
  function replay() {
    if (card) attachmentsOf(card)[0]?.play({ trigger: 'change' });
  }
</script>

{#if figure === 'A1'}
  <Switch aria-label="Shown" bind:checked={shown} />
  {#if shown}
    <div
      bind:this={card}
      data-step5-card="A1-svelte"
      class={CARD_CLASS}
      transition:presence
      {@attach motion(A1_TRIGGERS, () => ({ state: 'open' }))}
    >
      Card
    </div>
  {/if}
  <p data-readout class={READOUT_CLASS}>{observed}</p>
{:else if figure === 'A2' || figure === 'A7'}
  <Button label="Change" onclick={() => (count += 1)} />
  <div
    bind:this={card}
    data-step5-card="{figure}-svelte"
    class={CARD_CLASS}
    {@attach motion(
      figure === 'A7'
        ? { hover: LIFT, change: PULSE, loop: { motion: BREATHE } }
        : { hover: LIFT, change: PULSE },
      () =>
        figure === 'A7'
          ? { change: { watch: count }, loop: { paused: count % 2 === 1 } }
          : { change: { watch: count } },
    )}
  >
    Card
  </div>
  <p data-readout class={READOUT_CLASS}>{observed}</p>
{:else if figure === 'A3'}
  <Switch aria-label="Shown" bind:checked={shown} />
  {#each shown ? ITEMS : [] as item (item)}
    <div
      data-step5-card="A3-svelte-{item}"
      class={CARD_CLASS}
      transition:presence
      {@attach motion({ presence: RISE, stagger: 'normal' })}
    >
      Card {item + 1}
    </div>
  {/each}
{:else if figure === 'A4'}
  <Switch aria-label="Shown" bind:checked={shown} />
  <div
    data-step5-card="A4-svelte"
    class={CARD_CLASS}
    hidden={!shown}
    {@attach motion({ presence: RISE }, () => ({ present: shown }))}
  >
    Card
  </div>
{:else if figure === 'A5'}
  <Switch aria-label="Shown" bind:checked={shown} />
  <div
    data-step5-card="A5-svelte-painted"
    class={CARD_CLASS}
    {@attach motion({ presence: RISE })}
  >
    Painted
  </div>
  {#if shown}
    <div
      data-step5-card="A5-svelte-late"
      class={CARD_CLASS}
      transition:presence
      {@attach motion({ presence: RISE })}
    >
      Inserted
    </div>
  {/if}
{:else if figure === 'A6'}
  <Switch aria-label="Shown" bind:checked={shown} />
  {#if shown}
    <div
      data-step5-card="A6-svelte-late"
      class={CARD_CLASS}
      transition:presence
      {@attach motion({ presence: RISE })}
    >
      Inserted
    </div>
  {/if}
{:else if figure === 'A8'}
  <Button label="Change" onclick={() => (count += 1)} />
  <div
    data-step5-card="A8-svelte"
    class={CARD_CLASS}
    {@attach motion({ change: PULSE }, () => ({
      change: { watch: count },
      onStart: () => (starts += 1),
      onEnd: () => (ends += 1),
    }))}
  >
    <span
      data-step5-card="A8-svelte-child"
      {@attach motion({ change: PULSE }, () => ({ change: { watch: count } }))}
    >
      Child
    </span>
  </div>
  <p data-readout class={READOUT_CLASS}>{countsText(starts, ends)}</p>
{:else if figure === 'A9'}
  <Button label="Replay" onclick={replay} />
  <div
    bind:this={card}
    data-step5-card="A9-svelte"
    class={CARD_CLASS}
    {@attach motion({ change: PULSE }, () => ({ change: { watch: 0 } }))}
  >
    Card
  </div>
  <p data-readout class={READOUT_CLASS}>{observed}</p>
{:else if figure === 'A10'}
  <Switch aria-label="Shown" bind:checked={shown} />
  <Card
    data-step5-card="A10-svelte"
    hidden={!shown}
    {@attach motion({ presence: RISE }, () => ({ present: shown }))}
  >
    Body
  </Card>
{/if}
