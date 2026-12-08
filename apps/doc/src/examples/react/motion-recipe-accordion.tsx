import { useId, useState, type ReactNode } from 'react';
import { Button, Motion } from '@udixio/ui-react';
import { iKeyboardArrowDown } from '@udixio/icons-rounded-400/keyboard_arrow_down';
import '@udixio/motion/presets';

const QUESTIONS = [
  { question: 'Can I return an order?', answer: 'Yes, within 30 days.' },
  {
    question: 'How long does delivery take?',
    answer: 'Two to four working days.',
  },
  { question: 'Do you ship abroad?', answer: 'Across the European Union.' },
];

// The question is a full-width text button; its chevron turns while the answer is open.
const TRIGGER =
  'w-full justify-between gap-4 rounded-2xl px-4 py-3 text-left text-title-small text-on-surface';
const CHEVRON =
  'transition-[rotate] duration-200 motion-reduce:transition-none';

type AnswerProps = {
  id: string;
  labelledBy: string;
  open: boolean;
  children: ReactNode;
};

// The answer is always rendered, so it is in the server HTML and a search engine reads it.
// `present` plays its entry and its exit, and sets `hidden` once the exit has played, from the server render on.
function Answer({ id, labelledBy, open, children }: AnswerProps) {
  return (
    <Motion
      as="div"
      presence="fade"
      present={open}
      id={id}
      role="region"
      aria-labelledby={labelledBy}
      className="px-4 pb-4 text-body-medium text-on-surface-variant"
    >
      {children}
    </Motion>
  );
}

export function MotionRecipeAccordionReact() {
  // One answer open at a time: opening one closes the other.
  const [expanded, setExpanded] = useState<number | null>(null);
  const id = useId();
  const toggle = (index: number) =>
    setExpanded((current) => (current === index ? null : index));

  return (
    // `layout` on each item: the items below glide to their new place as an answer opens or closes.
    <ul className="flex min-h-70 w-full max-w-96 flex-col gap-2 max-sm:min-h-80">
      {QUESTIONS.map(({ question, answer }, index) => {
        const open = expanded === index;
        return (
          <Motion
            key={question}
            as="li"
            layout
            className="rounded-2xl bg-surface-container"
          >
            <h3>
              <Button
                id={`${id}-q${index}`}
                variant="text"
                size="small"
                label={question}
                icon={iKeyboardArrowDown}
                iconPosition="end"
                aria-expanded={open}
                aria-controls={`${id}-a${index}`}
                onClick={() => toggle(index)}
                className={{
                  button: TRIGGER,
                  icon: open ? `${CHEVRON} rotate-180` : CHEVRON,
                }}
              />
            </h3>
            <Answer
              id={`${id}-a${index}`}
              labelledBy={`${id}-q${index}`}
              open={open}
            >
              {answer}
            </Answer>
          </Motion>
        );
      })}
    </ul>
  );
}
