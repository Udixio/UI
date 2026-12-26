import { assertVariantOption } from './assert-variant-option';
import { ConfigInterface } from './config.interface';

export function defineConfig(configObject: ConfigInterface): ConfigInterface {
  if (!configObject || typeof configObject !== 'object') {
    throw new Error('The configuration is missing or not an object');
  }
  if (!('sourceColor' in configObject)) {
    throw new Error('Invalid configuration');
  }
  assertVariantOption(configObject);
  return configObject as ConfigInterface;
}
