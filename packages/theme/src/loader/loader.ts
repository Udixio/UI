import { bootstrap } from '../bootstrap';
import { ConfigInterface } from '../config';
import { assertVariantOption } from '../config/assert-variant-option';
import { Variants } from '../variant/variants';

export const loader = async (config: ConfigInterface, load = true) => {
  assertVariantOption(config);
  const api = bootstrap();

  const init = () => {
    const {
      sourceColor,
      contrastLevel = 0,
      isDark = false,
      variant = Variants.TonalSpot,
      palettes,
      colors,
      plugins,
    } = config;

    api.context.set({
      contrastLevel: contrastLevel,
      isDark: isDark,
      sourceColor,
      variant: variant,
    });
    if (palettes) {
      api.palettes.add(palettes);
    }
    if (colors) {
      api.colors.addConfiguredColors(colors);
    }
    if (plugins) {
      plugins.forEach((plugin) => {
        api.plugins.addPlugin(plugin);
      });
      api.plugins.initPlugins(api);
    }
  };

  init();

  if (load) {
    await api.load();
  }

  return api;
};
