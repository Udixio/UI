<script lang="ts">
  import { iRestartAlt } from '@udixio/icons-rounded-400/restart_alt';
  import { iShuffle } from '@udixio/icons-rounded-400/shuffle';
  import { Button, Chip, IconButton, Slider, Switch } from '@udixio/ui-svelte';
  import { PANEL_ROLES, panelLook, panelWords } from './panelLook';
  import {
    nextColor,
    PANEL_VARIANTS,
    panelStore,
    resetTheme,
    setContrast,
    setDark,
    setVariant,
  } from './panelStore';

  // The theme of the site, set with the components of @udixio/ui-svelte.
  const { source, variant, contrast, isDark } = $derived($panelStore);
</script>

<div class={panelLook.root}>
  <div class={panelLook.header}>
    <span class={panelLook.title}>{panelWords.title}</span>
    <span class={panelLook.mode} aria-hidden="true">{panelWords.mode}</span>
    <Switch aria-label={panelWords.mode} checked={isDark} onCheckedChange={setDark} />
  </div>
  <div class={panelLook.palette}>
    <span class={panelLook.source}>{source}</span>
    {#each PANEL_ROLES as role (role)}
      <span class={`${panelLook.role} ${role}`}></span>
    {/each}
  </div>
  <div class={panelLook.variants}>
    {#each PANEL_VARIANTS as { name } (name)}
      <Chip label={name} selected={variant === name} onSelectedChange={() => setVariant(name)} />
    {/each}
  </div>
  <div class={panelLook.contrast}>
    <div class={panelLook.contrastLabel}>
      <span>{panelWords.contrast}</span>
      <span class={panelLook.contrastValue}>{contrast}</span>
    </div>
    <Slider
      aria-label={panelWords.contrast}
      min={-1}
      max={1}
      step={0.25}
      value={contrast}
      onChange={setContrast}
    />
  </div>
  <div class={panelLook.actions}>
    <Button class={panelLook.color} size="medium" icon={iShuffle} label={panelWords.color} onclick={nextColor} />
    <IconButton variant="tonal" size="medium" icon={iRestartAlt} label={panelWords.reset} onclick={resetTheme} />
  </div>
</div>
