# What to ask the user, and what to assume

## The first questions (step 1)

One message, at most 7 short questions. Each is answerable in a line, comes with an example or choices, and says what you will assume if it is skipped. Ask only what you cannot infer and will not decide yourself.

- **What the user already has comes first.** When they mention a site, an app or a visual of their own, ask for it before anything else: a link, or a capture of the part they like. It is reproduced first (place, scale, colours, shape, movement), then improved; it is never reinterpreted from a description.
- What they sell, in one plain sentence, its name, and to whom: who visits, who decides to buy, who uses it day to day.
- Why them rather than a competitor: the one claim the page must prove. Offer three candidates drawn from what they sell and let them pick. Never state a superiority they did not confirm.
- The one thing a visitor must do on the page.
- The identity: the main colour, then the one colour that sets them apart; a typeface and a logo if they exist. Never ask for a palette or for any other colour: the theme engine computes them.
- Sober or colourful, and how much the page moves, in the same question and through examples, never through adjectives: a site they like or dislike, and one whose movement they like or that moves too much for them. Skipped for movement: the signature lives, sections arrive quietly, nothing else moves.
- Real content they want on the page: figures, customers, prices, product captures.

An identity element they describe and cannot show: ask where it sits, which colours it holds, how it moves, and its shape. Offer the shape as choices in plain words, or as two or three tiny sketches, and let them point at one. Once they agree to a form, keep their words.

## No identity yet

In the message of step 2, propose two or three really different directions: main colour, differentiating colour, typeface, temperament, why it suits their trade, what risk it carries. Recommend one, and name the safe one. A loud colour or an unusual typeface is the user's decision, taken knowingly: advise, do not surprise.

## Missing facts (step 2)

List, by group, the facts only the user can give (figures, customer names, testimonials, prices, certifications). Per group, they choose:

1. give the real values now;
2. clearly fictional sample values for now, listed for replacement before publishing;
3. leave that part out until the values exist.

Recommend one option per group and say why. With no answer: option 2 for illustrative content (sample customers, the data of a product view), option 3 for facts about the company itself. A section left without its facts shrinks to a line or a link inside another section.

## The gates

- **The plan** (step 2): the user's yes to the section plan, its `Motion` lines, the signature's description and the missing-facts choices. It is the only gate for motion: no question per animation follows it.
- **The signature** (step 4): the user's yes to the first-screen stills they have been shown (1440, 1280, 1024 and 390 wide), recorded in `plan.md` as `Signature still: <path> (accepted <date>)`, one line per still, for files that exist. Words such as "accepted" do not count. Until the 1440 file exists, no section is built on the signature, even when the request says to work alone.
- **A change of form** (step 5): a section built in another form than `plan.md` gives it (a strip turned into a table, a block dropped or added, several things put behind tabs or brought out of them, a motion its `Motion` line does not list) waits for the user's yes. Until then the plan's form is built, also when working alone; the change you would make is named in the report as a question.
- **An accepted finding** (step 6): a WARN kept as a choice (`empty-zone`, `compressed-view`, `tab-height-jump`, a deliberate `truncated-text` or `overlapping-control`) lets a section close only when each accepted entry has its reason in `.udixio/design.json` and a capture of that place saved under `.udixio/sections/<n>/shots/`. The message that closes the section shows the user each capture with its finding and its reason, and you go on to the next section without waiting for an answer. A no, whenever it comes, reopens that section only: remove the entry and fix the place; later sections stand unless they are built on that place. Working alone, the entries are in the report with their captures. `text-touching-clip`, `text-touching-box` and a partly `covered-control` are never accepted: they are fixed, and the tool's `accept: add` hint is not a permission.

At the plan gate, a yes with corrections is a yes to the corrected plan. At the signature gate it is not: apply the corrections, show the corrected stills, and record the lines only on a yes to them. Told to work alone, write what you assumed at the plan gate in `plan.md`, the `Motion` lines included, and name it in the report. The signature gate is never assumed.
