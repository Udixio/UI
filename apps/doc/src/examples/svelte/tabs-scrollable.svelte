<script lang="ts">
  import { Tab, TabGroup, TabPanel, TabPanels, Tabs } from '@udixio/ui-svelte';

  const sections = ['Overview', 'Activity', 'Analytics', 'Reports', 'Billing', 'Members'];
</script>

<div class="w-full max-w-md">
  <TabGroup defaultSelectedTab={0}>
    <Tabs scrollable>
      {#each sections as section (section)}
        <Tab label={section} />
      {/each}
    </Tabs>
    <TabPanels>
      {#each sections as section (section)}
        <TabPanel>
          <div class="p-4">
            <h3 class="text-title-medium">{section}</h3>
            <p class="text-body-medium text-on-surface-variant">
              The {section.toLowerCase()} for this account.
            </p>
          </div>
        </TabPanel>
      {/each}
    </TabPanels>
  </TabGroup>
</div>
