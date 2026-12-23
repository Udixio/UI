import { useEffect, useState } from 'react';
import { watchMotionPolicy, watchSystemReducedMotion } from './motionPolicy';

/** Whether reduced motion is on for the page: the site's choice or, with none, the system's setting. */
export function useReducedMotion(): boolean {
  const [policy, setPolicy] = useState(false);
  const [system, setSystem] = useState(false);
  useEffect(() => {
    const stopPolicy = watchMotionPolicy(setPolicy);
    const stopSystem = watchSystemReducedMotion(setSystem);
    return () => {
      stopPolicy();
      stopSystem();
    };
  }, []);
  return policy || system;
}
