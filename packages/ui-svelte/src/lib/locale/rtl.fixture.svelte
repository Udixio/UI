<script lang="ts">
  import DatePicker from '../date-picker/DatePicker.svelte';
  import Slider from '../slider/Slider.svelte';
  import Tab from '../tabs/Tab.svelte';
  import Tabs from '../tabs/Tabs.svelte';
</script>

<Slider name="volume" defaultValue={30} />
<Tabs>
  <Tab label="One" />
  <Tab label="Two" />
</Tabs>
<DatePicker defaultValue={new Date(2026, 5, 15)} />
