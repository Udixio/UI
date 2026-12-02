// The two traces of "Two motions, two axes": the x and the y of the card, side by side in one block as wide as the code card. Under
// reduced motion the block is one left-aligned sentence in place of both traces, as on the step 4/8 figures. Not a documentation example.
import { ElementTrace, REDUCED_SENTENCE } from './ElementTrace';
import { useReducedMotion } from './useReducedMotion';

export function AxesTraces() {
  const reduced = useReducedMotion();
  if (reduced) {
    return (
      <p className="not-prose text-body-medium text-on-surface-variant">
        {REDUCED_SENTENCE}
      </p>
    );
  }
  return (
    <div className="not-prose grid gap-6 md:grid-cols-2">
      <ElementTrace
        size="compact"
        target="article"
        property="x"
        from={-48}
        to={0}
        fromLabel="Entry"
        toLabel="Rest"
        label="The card's x, frame by frame"
        invitation="Show the card, then hover it: x stays where it is while the card lifts."
      />
      <ElementTrace
        size="compact"
        target="article"
        property="y"
        from={0}
        to={-6}
        fromLabel="Rest"
        toLabel="Hover"
        label="The card's y, frame by frame"
        invitation="Hover the card, then leave it before it settles."
      />
    </div>
  );
}
