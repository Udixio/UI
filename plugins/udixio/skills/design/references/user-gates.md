# What to ask the user, and what to assume

## The first questions (step 1)

The user holds the facts of their business, spends none of them unprompted, and expects you to bring the right questions and the advice: they answer a precise question and skip an open one. Two kinds of unknown, never mixed:

- **Facts only the business knows** (who buys and why, what buyers complain about before buying, what they doubt, what proof the company holds, how customers start, the words it never uses) are asked, precisely. What you infer from their market is a candidate to offer, never their fact.
- **Choices they expect advice on** (which result leads the page, the order, the form, how formal, how much moves) are proposed: two or three candidates and the one you recommend. Never an open question, and never settled without being shown to them.

**Each question** names the kind of fact it wants, is answerable in a line, and carries choices or an example drawn from the user's trade. Work those out first: what such buyers usually complain about, doubt and need to see. "I don't know, choose" to an open question is your failure, not an answer: ask again once, as a choice between concrete candidates. A candidate they pick is their fact; a candidate nobody picked is not.

**Rounds.** One message per round, at most 7 short questions each. What their request, their site or a document they pasted already answers is written to `plan.md` and not asked again. A second round is normal: it asks only what the first left thin, and puts the proposals that needed the first round's facts (the claim, the two headlines). No third round before the plan: a precise question skipped twice is written in `plan.md` as `asked, not answered` with the candidate the page will use, and shown at the plan gate.

What step 1 must find:

- **What the user already has comes first.** When they mention a site, an app or a visual of their own, ask for it before anything else: a link, or a capture of the part they like. It is reproduced first (place, scale, colours, shape, movement), then improved; it is never reinterpreted from a description.
- What they sell, in one plain sentence, its name, and to whom: who visits, who decides to buy, who uses it day to day.
- **The buyer's problems**: what a prospect lives with or complains about before buying, for each kind of buyer.
- **What changes for the buyer** with each thing sold, in the buyer's words ("with it I no longer ...").
- **The visitor's first doubts, in order**: who else uses it, does it do what I need, is it safe or reliable, what does it cost, how long before it works. They rank them.
- **The proof the company holds** for each doubt: figures it would say in a sales meeting, customers who agreed to be named and what changed for them, guarantees or certifications, existing material they can paste (a deck, a case study). Ask "what do you hold", never "what do you want on the page".
- **The claim**: why them rather than a competitor, the one claim the page must prove. Offer three candidates drawn from what changes for the buyer, never from the list of what is sold, recommend one and let them pick. Never state a superiority they did not confirm.
- **How customers start**: the steps from the lightest commitment to the heaviest, and which one most take. The one thing a visitor must do on the page is one of them.
- **The voice**: write two headlines for the page in two registers and let them pick; ask for a site whose voice they would sign and one they would refuse, and for the words the company never uses.
- The identity: the main colour, then the one colour that sets them apart; a typeface and a logo if they exist. Never ask for a palette or for any other colour: the theme engine computes them.
- Sober or colourful, and how much the page moves, in the same question and through examples, never through adjectives: a site they like or dislike, and one whose movement they like or that moves too much for them. Skipped for movement: the signature lives, sections arrive quietly, nothing else moves.

An identity element they describe and cannot show: ask where it sits, which colours it holds, how it moves, and its shape. Offer the shape as choices in plain words, or as two or three tiny sketches, and let them point at one. Once they agree to a form, keep their words.

## No identity yet

In the message of step 2, propose two or three really different directions: main colour, differentiating colour, typeface, temperament, why it suits their trade, what risk it carries. Recommend one, and name the safe one. A loud colour or an unusual typeface is the user's decision, taken knowingly: advise, do not surprise.

## Missing facts (step 2)

List, by group, the facts step 1 asked for and did not get (figures, customer names, testimonials, prices, certifications). Per group, they choose:

1. give the real values now;
2. clearly fictional sample values for now, listed for replacement before publishing;
3. leave that part out until the values exist.

Recommend one option per group and say why. With no answer: option 2 for illustrative content (sample customers, the data of a product view), option 3 for facts about the company itself. A section left without its facts shrinks to a line or a link inside another section. A doubt left without proof is said, never filled: when what is left out answers one of the visitor's first doubts, the plan gate says what the page loses, and the report names that doubt as unanswered.

## The gates

- **The plan** (step 2): the user's yes to the section plan, its `Motion` lines, the signature's description and the missing-facts choices. Its message shows each `asked, not answered` item with the candidate the page will use, each candidate you chose for them, marked as yours, and each first doubt left without proof with what the page loses. It is the only gate for motion: no question per animation follows it.
- **The signature** (step 4): the user's yes to the first-screen stills they have been shown (1440, 1280, 1024 and 390 wide), recorded in `plan.md` as `Signature still: <path> (accepted <date>)`, one line per still, for files that exist. Words such as "accepted" do not count. Until the 1440 file exists, no section is built on the signature, even when the request says to work alone.
- **A change of form** (step 5): a section built in another form than `plan.md` gives it (a strip turned into a table, a block dropped or added, several things put behind tabs or brought out of them, a motion its `Motion` line does not list) waits for the user's yes. Until then the plan's form is built, also when working alone; the change you would make is named in the report as a question.
- **An accepted finding** (step 6): a WARN kept as a choice (`empty-zone`, `compressed-view`, `tab-height-jump`, a deliberate `truncated-text` or `overlapping-control`) lets a section close only when each accepted entry has its reason in `.udixio/design.json` and a capture of that place saved under `.udixio/sections/<n>/shots/`. The message that closes the section shows the user each capture with its finding and its reason, and you go on to the next section without waiting for an answer. A no, whenever it comes, reopens that section only: remove the entry and fix the place; later sections stand unless they are built on that place. Working alone, the entries are in the report with their captures. `text-touching-clip`, `text-touching-box` and a partly `covered-control` are never accepted: they are fixed, and the tool's `accept: add` hint is not a permission.

At the plan gate, a yes with corrections is a yes to the corrected plan. At the signature gate it is not: apply the corrections, show the corrected stills, and record the lines only on a yes to them. Told to work alone, write what you assumed in step 1 and at the plan gate in `plan.md`, the `Motion` lines included, and name it in the report, which says that the page's argument rests on assumed facts. The signature gate is never assumed.
