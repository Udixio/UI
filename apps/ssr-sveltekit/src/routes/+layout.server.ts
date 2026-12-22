import { generateThemeCss } from '@udixio/ui-svelte';
import themeConfig from '../../theme.config';

export const load = async () => ({
  themeCss: await generateThemeCss(themeConfig),
});
