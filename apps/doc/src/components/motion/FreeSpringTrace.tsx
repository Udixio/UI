import { useMemo } from 'react';
import { ProgressTrace } from './ProgressTrace';
import {
  overshootPercent,
  roundUpTo100ms,
  settleSeconds,
  springSamples,
} from './traceGeometry';

/** The spring of the example `motion-spring-own`: a stiffness and a damping ratio, in place of a token. */
const SPRING = { stiffness: 260, dampingRatio: 0.7 };

/**
 * The curve of a spring of the author's own, from 0 to 1, beside the tokens' curves: its figures are the curve's own.
 */
export function FreeSpringTrace() {
  const view = useMemo(() => {
    const settle = settleSeconds(SPRING, 0, 1);
    const end = roundUpTo100ms(settle);
    const percent = Math.round(
      overshootPercent(springSamples(SPRING, 0, 1, settle), 0, 1),
    );
    const passes =
      percent === 0
        ? 'reaches its target without passing it'
        : `passes its target by ${percent}\u{a0}%`;
    return {
      end,
      samples: springSamples(SPRING, 0, 1, end),
      caption: `A spring of stiffness ${SPRING.stiffness} and damping ratio ${SPRING.dampingRatio} ${passes} and settles in ${Math.round(settle * 1000)} ms.`,
    };
  }, []);

  return (
    <ProgressTrace
      samples={view.samples}
      window={{ start: 0, end: view.end }}
      from={0}
      to={1}
      fromLabel="0"
      toLabel="Target"
      label="The position of a spring of your own over time, from 0 to its target"
      caption={view.caption}
    />
  );
}
