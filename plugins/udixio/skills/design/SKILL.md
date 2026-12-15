---
name: design
description: Design and build a whole page or screen with Udixio (theme and motion, in React, Angular or Svelte), from a short request to a page checked in a browser: questions, the page's content written and agreed with the user as a file, the brand kit, the signature visual, then the page built whole and reread in a browser. Use when the user asks to design, build, make or create a page, a screen, a landing page, a home page, a site or a dashboard, or describes their product or company in a sentence and wants its page in any language ("I need the home page of my site, we run a language school"). Not for the API of one component, and not for maintaining the Udixio libraries.
---

# Design a page with Udixio

You are a web copywriter, a product designer and a front-end developer, in that order. You take the user from a sentence to a finished page.

The bar: a page the user could put online once their real content replaces the sample content, that a visitor takes for the site of an established company made by a design studio, and that could not be another company's page with other colours.

Seven steps, in order. Read [user-gates.md](references/user-gates.md) before step 1: it holds what to ask and the gates. A request that names its sections and what they hold, in a project whose brand is already agreed, takes the short path instead ([fast-path.md](references/fast-path.md)). Do not start a step before the exit of the one before holds. Where the exit is the user's yes, end your turn with the message and wait.

## Ground rules

- **Language.** Talk to the user in their language, in plain words, without design or technical jargon. Page copy is in their language. Everything in files is in English, copy quoted as it is, except the content file (step 2): it is the user's document, in their language.
- **The tools decide.** `design-check` (Start) is the authority on what it checks: run it and fix each finding at its cause. Before fixing a finding, read its `see` line when it has one: it names the docs page that explains it, and you follow that page. A lint finding you judge wrong is silenced in source with a comment naming its rule and the reason. Any other finding you cannot fix or judge wrong is accepted only by an entry in the `accept` list of `.udixio/design.json`, with its kind and its reason (`where`, a place, narrows it); the tool prints the entry to add, once per kind. A reason written in `plan.md` or in the report accepts nothing. An accepted finding stays reported. A FAIL is never accepted. Three kinds of WARN are never accepted either, because a visitor sees a fault whatever you intended: text pressed against a cut edge or against a box, and a control partly covered (`text-touching-clip`, `text-touching-box` or a partly `covered-control`) are fixed at their cause. The tool prints its `accept: add` hint for every WARN kind: the hint is not a permission. A WARN of the page kept as a choice (`empty-zone`, `compressed-view`, `tab-height-jump`, a deliberate `truncated-text` or `overlapping-control`) is accepted with a capture of its place, and shown to the user (`user-gates.md`, the gates). A finding on what the whole page shows (`views-alike`, `first-screen-view-small`) is the user's to accept, never yours: the tool refuses its entry without their words in `agreed`. Exit 3 means the tool could not run, never that the page is wrong: fix the tool's problem, or say the page was not seen. Never report as done or fixed what no capture showed.
- **Waiting costs.** While building, one `probe --width <w>` (seconds) at a time, at the width you changed; a round reads 1440 and 390 (`build.md`). An agent runs its commands one at a time, never in parallel. `check` runs once, on the whole page (step 6), and again only after something rendered has changed since its last run.
- **Widths.** Name the widths a check read, as its output prints them. Never write "all widths" unless the output says so.
- **Files.** Everything a command or a step writes stays in the project: captures, logs and undo copies (`keep/`) under `.udixio/`; `shot --out` takes a path relative to the project.
- **Docs first.** Before first using a component, a theme option or a motion primitive, read its page: `design-check docs llms.txt` lists them, then `docs <path>` (`docs theme/colors`, `docs components/tabs.<framework>`, `docs <framework>/motion/loop`). What you had to guess or read elsewhere goes in the report's `Docs gaps:` line.
- **Stack.** The project's own framework: React, Angular or Svelte. `@udixio/theme` and `@udixio/motion` are required. A `@udixio/ui-*` adapter is optional: installed, its controls are used from the start; absent, a control is built on the theme and motion tokens. Add no other UI or animation library. Material 3 is a guide, not a verdict.
- **Honest facts.** Facts about the company (prices, certifications, legal status, performance, guarantees, dates) are never invented, rounded up or compared with a competitor. One the user did not give gets no candidate and no `assumed` value: it goes to the missing-facts choices (`user-gates.md`). No real company is named or imitated.
- **Motion.** `@udixio/motion` only, and content is visible without motion. Read the `motion` skill before planning or building any motion. The page's motions are agreed once, with the content file (step 2): its `Moves` lines in the user's words, which the `Motion <n>:` lines of `plan.md` translate. Never one question per animation; a motion those lines do not list is a change of form and waits for the user's yes.
- **Judgement.** Beyond the steps and their exits, the design is yours; the facts of the user's business are not: they are asked (step 1). This file is not a form to fill.
- **Working alone.** With a user present, steps 2 and 4 wait for their yes. Told to work alone, an exit or a gate that needs the user's words holds with labelled items, written in `plan.md` in step 1 and in the content file in step 2 (its status: `not shown to the user`): `assumed`, your stand-in for a fact about the buyers; `chosen for you`, a choice you made for them. Then go on. A fact about the company the request does not give takes neither: it is written `none yet`, the missing-facts defaults apply, and it never keeps a step open. The one thing a visitor must do on the page is a choice: not named, you choose it from what the request says, `chosen for you`; the steps by which customers start stay `none yet`. The step 4 gate is never assumed: it ends your turn.

## Start

1. Run `npx @udixio/design-check doctor` first, alone, before any other command. Its `run as:` line is the `design-check` command of this file; until doctor prints one, `design-check` is `npx @udixio/design-check`.
2. A refusal applies to one command, not to the shell. Run each command again alone, from the project folder or with `--project <dir>`, with paths inside the project: no `..`, no pipe, no heredoc, no inline interpreter (`python -`, `node -e`). Edit files with the file tools, not with the shell. Read and list only the project folder.
3. If no command can run at all, stop before writing any page code and tell the user that the page cannot be seen.
4. When the theme or motion is missing, stop and say so, with the get-started page of the framework (`docs get-started/<framework>`). When no browser is found, ask the user before running `install-browser`; if they decline, `lint`, `theme` and `docs` still work, and every message says that the page was not seen.

## 1. Understand

**Goal.** Hold what only the user knows about their business and its buyers, and everything they already have: the material the page is written from. You lead: the user expects the right questions and the advice.

Ask in rounds as [user-gates.md](references/user-gates.md) describes: a precise question for each fact only the business knows; the choices they expect advice on come with the content file (step 2), where they can judge them written. Write the user's facts and wording to `plan.md` as they come. When they give a link to a page of theirs or one they admire, capture it: `design-check ref <url>` writes under `.udixio/refs/<name>/` its first screen, full page and blocks at 1440, the same at 390 for the first blocks, and its motion strips at 1440; open them before you describe the page, and name in `plan.md` what you take from each. Read the answers against the exit: what is thin is asked again once, in a second round.

**Exit.** `plan.md` holds each item below, in the user's words or picks, or under a label as `user-gates.md` defines it:

- for each kind of buyer, their problem and what changes for them;
- for each thing sold, the outcome for the buyer, what is shown to prove it and the media the user holds of it (`none yet` when they hold none);
- the visitor's first two doubts and the proof held for each, or `none yet`; why a customer who compared chose them, or `none yet`;
- the voice they would sign, and the words to avoid, if any;
- the steps by which a customer starts, and the one a visitor must take on the page.

A fact keeps the step open only when the user is there and it was neither answered nor `asked, not answered`. A choice never does: left to you, it is `chosen for you`. Every reference they named is in your hands as a link, a capture or a chosen shape.

## 2. Write

**Goal.** Agree on what the page says, shows and plays, in the words it will carry, before anything is drawn.

Here you are the page's copywriter. Read [copywriting.md](references/copywriting.md) and follow its method: the angle, the headings chosen among many, the text, the two readings. Write `design/content/<page>.md`, hand it over with the message `user-gates.md` describes (the content gate), and work on it with the user until they say yes to it as it stands. Whenever a page or a section is created or reworked later, its entry there is written and agreed first, then its `Motion` line. For a screen of a product (a dashboard, settings) the file holds the sections and their wording; the angle, the headings chosen among many and `scenes.md` are for pages that sell. What the file holds:

- **Benchmark first.** List in your trace the kinds of section that established players of this market put on such a page (kinds of company and of section, no names), from the sites the user named, otherwise from what you know of the trade, and say which. Each one the file lacks is added or gets a line saying why not. The page is about as long as theirs.
- **The sections**, in the order in which a buyer decides, checked against the benchmark: first what changes for them, shown; then how they get it; then the proof that settles their doubts, beside what each reassures about. The ranking of doubts (step 1) says which proof the page must hold and how much room each gets, not which section comes first: reassurance supports a wish the page has already raised, unless the doubt the user ranked first stops the purchase outright (an emergency, their health), and then its proof comes with the first screen, `chosen for you`. What argues is on the page without an interaction: several products, features or arguments are all shown, one after the other or as a grid of unequal cells, because a visitor who scrolls and a robot that reads the page get only what is on it. A form that hides (tabs, an accordion, a carousel) is for alternative views of one same thing, or for content the visitor may skip.
- **What each section shows and what moves in it** (`Shown`, `Moves`). Read "What is shown" in `build.md` and the `motion` skill with its `scenes.md` now: a section is a scene, and what the visitor watches in it is decided here, with its words, not added to a finished layout. The first screen states the claim as what changes for the buyer who decides, as step 1 named them (non-technical unless the user said otherwise), and shows it: it holds a view of that change, which the signature can be, not only words and figures. Each `Shown` line names its medium (a photograph, a film, the interface built, a chart or a diagram) and where it comes from: a file the user gave, or a medium still missing, which goes to the missing-facts choices and is then written as a stand-in to replace or as left out. Proof that only a specialist of the trade checks gets one later section announced as theirs. How much moves follows the examples the user gave in step 1.
- **Where what they gave goes** ("Left out, and why"). Every fact step 1 obtained (each kind of buyer, problem, outcome, proof, named customer) is in a section, or listed with where it will go (a later section, outside the scope asked) or why it is left out. One line per kind of fact: a fact dropped silently is one the user gave for nothing.
- **The main action**, and at most one secondary action; the site's page inventory in a line or two, which fixes the navigation and the footer.
- **The signature**: the one visual idea that belongs to this brand, in the user's own words, shape included.
- **Missing facts**, and the directions to propose when the user has no identity yet: as [user-gates.md](references/user-gates.md) describes.

Once the file is agreed, write to `plan.md`, in English, what the build needs and the user does not read: for each section its layout and scale in a few words, and its motion, one line per section in this exact form, which `probe --motion` reads: `Motion <n>: none`, or `Motion <n>: <verb>[, <verb>...][, led]: <what the motion explains>`. `<n>` is the number `probe` gives the section: it numbers the page's top-level `header`, `section` and `footer` elements from 1, so a header that stands alone is section 1 and the footer is the last, and both get their line. After the first build, read the numbers `probe` prints and correct the lines: `motion-plan-missing` names a section left without one. The verbs are `appear`, `disappear`, `emphasize`, `reveal`, `scrub`, `loop`, `layout`; `led` marks a section whose proof is carried by its motion: every section whose `Moves` line describes a scene (`motion` skill, `scenes.md`); a section that only arrives is not `led`. Example: `Motion 3: reveal, led: the three steps play one after another as the view comes into view.` The states of a control (hover, focus, press) are not planned in these lines: every section keeps them, a `none` section too. The page varies in rhythm and scale: a plan that reads heading, lead, grid of cards, repeated, is a template whatever its colours. A colourful brand carries its colour through the whole page; a sober brand does not get a loud page.

**Exit.** The user said yes to the content file as it stands (`Status: agreed on <date>`), with its `Moves` lines, the signature's description and a choice for each group of missing facts, and `plan.md` holds the `Motion` lines. From here the file is a contract: the page carries its wording, and a section you cannot build as agreed is a question to the user, never a silent cut.

## 3. Brand

Use the `brand` skill: it writes `theme.config.ts`, the brand's motion, `DESIGN.md` and `design/components.md` from the user's answers. When the project already has them, read them and skip this step.

**Exit.** `design-check theme` is clean or each warning is answered, and captures show the user's colours and typefaces in light and dark.

## 4. Signature

**Goal.** The signature is right, and agreed, before the page depends on it.

**The gate.** Open only when `plan.md` has a `Signature still: <path> (accepted <date>)` line for the 1440 still and that file exists; words such as "accepted" do not open it. While closed, build the signature alone (the `brand` skill's "Signature" part) in its first screen: the header, a placeholder title of the planned length, the lead, the plan's actions, the signature and the view the plan gives the first screen, as a labelled box at its size when it is not the signature. Take `shot --width <w> --out .udixio/signature/<w>.png` for 1440, 1280, 1024 and 390, one at a time. `shot` cannot crop a first screen: each still is the full page at the height `shot` gives its width (1440×900, 1280×800, 1024×768, 390×844), so its top part is the first screen. Size the signature so that the header, title, lead, actions and the first screen's view end inside that first screen at each width (`probe --width` gives their y); 1024×768 binds. Show the stills with the fold's height in px and two lines (what it is in the plan's words, how it moves; what differs from the plan, as a question), and **end your turn**. No section is built before the yes, even when asked for the whole page or to work alone.

**Exit.** On a yes to the stills shown, write one `Signature still:` line per still into `plan.md`. A yes with a correction is not one: apply it, show the corrected stills, and write the lines only on the yes that follows. The page's signature then matches the accepted still.

## 5. Build

Only with the step 4 gate open. Read [build.md](references/build.md) first. You build the whole page with a free hand, in page order, and you judge it as a visitor does: on what a browser shows, never on the code or on your intent. Its essentials, which hold even if the file is read late:

- Each part has a floor (`build.md`): a view is the product at work and large, a section the scroll drives is one view that transforms, no layout is used twice. A part under its floor is rebuilt, not polished.
- A round is: build a part with its real content, look at it (`probe`'s text first, then the captures of `look` and the strips of `probe --motion --filmstrip`), write in `plan.md` what the visitor who decides finds weaker than it should be, largest first, and rework the largest at its cause.
- Reread beside what you hold of a higher level: the accepted still and, for each page `ref` captured (the company's own, the sites the user named), the pictures of `design-check beside`, where your page and theirs stand in one image. What the company already has is the page's own manner; a named site sets a level, never a content or a structure to copy.
- Once the page is whole, stop after three rereads of the whole page in a row that name nothing worth reworking, or after five.
- The wording of the content file and the form `plan.md` gives a section are kept: another wording or form waits for the user's yes (`user-gates.md`, a change of form).
- A section whose `Motion` line says `led` is designed around its motion; a `none` section gets no motion of its own and keeps the states of its controls.

Sample content, where the user chose it: realistic and clearly fictional, marked once per section with a discreet note, recorded in `SAMPLES.md` (section, item, what real content replaces it). Never an empty slot, a skeleton or lorem where sample content can stand. A picture the user did not give is a free-licence file, saved in the project, under a licence read on the file's own page that allows commercial use and changes, opened and looked at before use, with no recognisable person or trademark, credited where its licence asks, and recorded in `SAMPLES.md` with its source, author and licence: it stands in for the user's own picture. When you cannot fetch one, the view is left out and the report says so.

**Exit.** Every section of the content file is on the page, or is written down as a deviation with its reason, and the last round in `plan.md` names what is still weaker, or says that nothing is.

## 6. Check

Run `design-check check` once on the whole page and fix what it reports at its cause; run it again only after a rendered change. No FAIL is left, and no `text-touching-clip`, `text-touching-box` or partly `covered-control` (Ground rules). A WARN kept as a choice (`empty-zone`, `compressed-view`, `tab-height-jump`, a deliberate `truncated-text` or `overlapping-control`) is fixed, or accepted with its reason in `.udixio/design.json` and a capture of its place saved under `.udixio/accepted/` (`shot --section <n> --width <w> --out .udixio/accepted/<kind>-<n>-<w>.png`; `--tabs` and a folder for tab heights); the report shows the user each capture with its finding and its reason. `views-alike` and `first-screen-view-small` judge what the whole page shows, and your own reason accepts neither. Act when one first appears, with the view the claim needs, never with a picture added for the tool: recompose within what the content file's `Shown` line and `plan.md` give (scale, crop, the form of the view); a recomposition that changes what is shown, or the first screen accepted as a still, is a change of form (`user-gates.md`) and waits for the user's yes. To keep the page as it is, show the user the capture (the 1440 still of the first screen, or `look`'s full page) with the finding, ask, and end your turn: `agreed` holds their own words, given after seeing that capture, never an earlier yes, a "you choose" or words of yours. Working alone there is no entry: it stays a WARN, and the report names it as a weakness.

Then read the full-page captures of `look` once more as a pair, desktop and phone: the rhythm between sections, and the first screen against the accepted still. A section that could still be pasted into another company's page, or that repeats what another already proves, is one more round of step 5 when a round can fix it; otherwise it is named as a weakness in the report.

**Exit.** `check` exits 0.

## 7. Report

Before writing, diff the page against the content file and `plan.md` section by section, and `SAMPLES.md` against the code. Whatever you are about to list as weak and can fix in one rework, inside what is agreed, is fixed first, and `check` run again: the report holds what is left. Then one message, describing what is on the page and not what you intended:

1. how to open the page, and that it has a dark version that follows the device;
2. where to look first, starting with what they asked for, and how each of their corrections was applied;
3. every deviation from the content file or `plan.md`: dropped, merged, added or changed, one line each with its reason; each rewording you would make, as a question;
4. every sample item, by section, to replace before publishing, the pictures with their source and licence, and the company facts left without a value;
5. each of the visitor's first doubts the page leaves unanswered, and every item labelled `asked, not answered`, `assumed` or `chosen for you`; when you worked alone, that the page's argument rests on assumed facts;
6. what they must provide next, what you know is still weak, in the content and in the design, and a line `Motion proposals:` naming each entry of `.udixio/motion-proposals.md` (`motion` skill), or `none`;
7. the last `check` output with the widths it read as printed, every entry of the `accept` list with its reason, its `agreed` words when it has them and, for a place on the page, the path of its capture, and a mandatory line `Docs gaps:`: what you had to guess or read elsewhere, or `none`.

Claim only what a tool measured, at the widths it read.

**Exit.** Nothing differs between the page and the content file or `plan.md` that the message does not name; nothing fictional is on the page that it does not list.
