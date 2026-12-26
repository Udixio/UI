import { useEffect, useState } from 'react';
import { type EngineSettings, type EngineTheme, runEngine } from './engine';

/** The theme that the engine gives for the settings, as they change. */
export function useTheme(
  settings: EngineSettings,
  initial: EngineTheme,
): EngineTheme {
  const [theme, setTheme] = useState(initial);
  useEffect(() => {
    let current = true;
    void runEngine(settings).then((next) => current && setTheme(next));
    return () => {
      current = false;
    };
  }, [settings]);
  return theme;
}
