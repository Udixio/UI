import { defineConfig } from '@udixio/tailwind';
import { Button, ThemeProvider } from '@udixio/ui-react';

const themeConfig = defineConfig({
  sourceColor: '#6750A4',
  dynamicSelector: '.dynamic',
});

export default function ThemeProviderReactExample() {
  return (
    <>
      <ThemeProvider config={themeConfig} />
      <div className="dynamic">
        <Button label="Themed action" />
      </div>
    </>
  );
}
