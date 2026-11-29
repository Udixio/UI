import { useEffect, useMemo, useState } from 'react';
import {
  springParams,
  type MotionScheme,
  type SpringRef,
} from '@udixio/motion';
import { Tab, Tabs } from '@udixio/ui-react';
import { ProgressTrace } from './ProgressTrace';
import {
  roundUpTo100ms,
  settleSeconds,
  springSamples,
  springSentence,
} from './traceGeometry';

/** The spring tokens the Tabs choose from: the three spatial springs, which overshoot. */
const SPRINGS = [
  {
    label: 'Fast',
    token: 'spring.fast.spatial',
    timing: 'spring.fast.spatial',
  },
  {
    label: 'Default',
    token: 'spring.default.spatial',
    timing: 'spring.default.spatial',
  },
  {
    label: 'Slow',
    token: 'spring.slow.spatial',
    timing: 'spring.slow.spatial',
  },
] as const satisfies readonly {
  label: string;
  token: string;
  timing: SpringRef;
}[];

/** The scheme of the document: `data-motion-scheme` on `<html>`, expressive where it is not set (and on the server). */
function schemeOf(): MotionScheme {
  return document.documentElement.dataset.motionScheme === 'standard'
    ? 'standard'
    : 'expressive';
}

/**
 * The curve of a spring token from 0 to 1, precomputed: a spring's shape is a fact of its token, not something that plays.
 * The three tabs share one window, so that their curves compare on one axis.
 */
export function SpringTrace() {
  const [tab, setTab] = useState(0);
  const [scheme, setScheme] = useState<MotionScheme>('expressive');

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setScheme(schemeOf());
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ['data-motion-scheme'],
    });
    return () => observer.disconnect();
  }, []);

  const view = useMemo(() => {
    const rows = SPRINGS.map((spring) => {
      const params = springParams(spring.timing, scheme);
      return {
        token: spring.token,
        params,
        settle: settleSeconds(params, 0, 1),
      };
    });
    const end = roundUpTo100ms(Math.max(...rows.map((row) => row.settle)));
    return {
      end,
      rows: rows.map((row) => ({
        samples: springSamples(row.params, 0, 1, end),
        caption: springSentence(
          row.token,
          scheme,
          springSamples(row.params, 0, 1, row.settle),
          0,
          1,
          row.settle,
        ),
      })),
    };
  }, [scheme]);

  const current = view.rows[tab] ?? view.rows[0];
  const name = SPRINGS[tab]?.token ?? SPRINGS[0].token;

  return (
    <div className="flex w-full flex-col gap-4">
      <Tabs
        variant="secondary"
        selectedTab={tab}
        onSelectedTabChange={(index) => setTab(index ?? 0)}
      >
        {SPRINGS.map((spring) => (
          <Tab key={spring.token} label={spring.label} />
        ))}
      </Tabs>
      <ProgressTrace
        samples={current.samples}
        window={{ start: 0, end: view.end }}
        from={0}
        to={1}
        fromLabel="0"
        toLabel="Target"
        label={`The position of ${name} over time, from 0 to its target`}
        caption={current.caption}
      />
      <p className="text-body-small text-on-surface-variant">
        The effects springs have no tab: they never pass their target.
      </p>
    </div>
  );
}
