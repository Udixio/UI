/** What a timing is, for every field of the motion (play.ts: a timing given to a motion applies to all its fields). */
export const TIMING_LEAD =
  'A spring token (spring.*) or a curve, { duration, easing }, each part a token or milliseconds and a CSS easing, for every field of the motion.';

/**
 * One sentence per option of a motion definition, shown by `MotionOptions`. The names are the option names of the
 * manifest (`verbs[verb].options`); the values and defaults come from the manifest itself, so only the meaning lives here.
 */
export const optionDocs: Record<string, string> = {
  timing: `${TIMING_LEAD} Without it, the verb’s default applies.`,
  reduced:
    'What the motion shows under reduced motion: fade (a short fade), instant (the end state at once), static (an emphasis applies its end frame), neutral (a scrub stays where it is) or frozen (a loop does not play).',
  interrupt:
    'What an interrupted motion does: carry keeps its velocity and continues from where it is, restart begins again from the first frame.',
  stagger:
    'The step between the elements that enter together: tight (20 ms), normal (50 ms) or loose (100 ms), capped at 400 ms in all. Without it, the elements that enter together play at once, and the pieces of a split cascade at tight.',
  origin:
    'Where the cascade starts: first (the default), last, or center, which spreads both ways from the middle.',
  exit:
    'How a leaving element moves its neighbours: in-place keeps it where it is until its exit ends; out-of-flow takes it out of the flow at once, so they close the gap while it fades. It needs a positioned parent.',
  split:
    'Cuts the text into words, chars or lines. Its pieces play in a cascade, in reading order, one stagger step apart: tight (20 ms) unless the definition gives a stagger.',
  repeat:
    'once (the default) plays a reveal the first time the element enters the view; always plays it on each entry.',
  axis:
    'The direction the motion follows: block (the vertical view or scroll, the default) or inline (the horizontal one).',
  range:
    'The part of the scroll the keyframes span: enter, cross (the default), exit, or contain.',
  pause:
    'control: the page offers a control that pauses the loop; it stays in the DOM and focusable, and may be faint until hover or keyboard focus. essential: the loop is the content itself, and the page offers none.',
  reason:
    'Why an essential loop cannot be paused, in a sentence. Required with pause essential, and refused on a control loop.',
  shared:
    'The key that makes the elements bearing it one thing for the eye, such as a thumbnail and the detail it opens. A layout option.',
};
