# The brief of a part

A part of the page is built from a short brief, by an agent that has read nothing else: the asks that get applied are the ones that arrive alone. Write the brief to `.udixio/parts/<n>.md` from the agreed files, then hand it over (`build.md`, The round). It holds, in this order and in under sixty lines:

1. **The project**: its folder, its framework, the file the part goes in, how the page is served, and the commands to look at it (`design-check probe --section <n> --width 1440`, then `--width 390`, `shot --section <n> --width <w> --out <file>`, and `probe --motion --filmstrip --section <n> --width 1440` when it moves), and where the libraries are explained: `design-check docs llms.txt`, then `docs <path>`, never the sources under `node_modules`.
2. **The brand**, in ten lines at most, copied from `DESIGN.md`: the roles of colour and where the brand's colour goes on, the type roles, the signature and how this part carries it.
3. **The words**, word for word from the content file: the section's heading, text, actions and sample data. They are not rewritten.
4. **What is shown**: the question the section answers for the buyer, which the form starts from (not a layout, not a grid of cards); the layout one would reach for by default, named, to be kept only if the content gives it a reason; the `Shown` line, then the floor it must meet in the terms of `build.md` (The floor of each part), with its numbers: what the view is of, its width at 1440, its states when the scroll drives it, and the sign for it that must not be built instead.
5. **What moves**: the `Motion <n>` line, and the calls it needs as you read them in the documentation: each import and a short example, so that the agent does not search the pages again.
6. **Its neighbours**: one line on the part before and the part after (their layout and field), so that this one differs from both.
7. **Done when**: one build then two rounds of looking and reworking at most, after which both widths were looked at on captures, nothing overflows or overlaps, reduced motion shows every state, and the answer names what is still weaker than the brief asks.

The brief holds no history of the conversation, no other section's content and no rule the part does not need. Other files are not touched by the agent that builds the part: the page's shell, the theme and the other sections stay yours.
