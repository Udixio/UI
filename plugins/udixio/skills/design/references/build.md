# Building the page

You build the whole page with a free hand, inside what is agreed: the content file, `plan.md`, `SAMPLES.md`, `DESIGN.md`, `theme.config.ts`. The bar is SKILL.md's: a visitor takes the page for a design studio's work for an established company, and no section of it could be pasted into another company's page. You reach it by looking, not by following stages: you build, you look at what a browser shows, you write what is weaker than it should be, and you rework that.

## What is shown

Judged when the content file is written and when the page is built. What a section shows is the proof of what it says: the thing itself, its steps, its before and after, with what the user gave. Words and lists beside it are support. A section that claims and shows nothing of its claim fails, the first screen included: a visitor believes what they see before what they are told. A **view** is what is shown to prove a claim: a part of the product, a document, a result, a place. On a page that sells, a view takes the form in which a buyer meets the thing, where the claim is lived and not where it is filed afterwards (the lesson, the counter, the message, not the list that records them): the part of a document, of a message, of a place that proves the claim looks like the document, the message, the place. When a view shows what a camera can show (an object, a place, a person, a gesture), it is a photograph or a film: the user's own, or until they give one a free-licence one of the same kind of thing (SKILL.md, Sample content); a picture that would stand for the company's own product, place, people or result has no stand-in (`user-gates.md`, Missing facts). It is never a drawing of yours, which reads as an illustration, not as a company's page; the signature as agreed and icons are not views. You draw only what no camera shows: a measure as a chart, a flow of steps, a relation between ideas, a map; never an object, a device or a place, and a screen sits in a plain frame at most. An interface is built from the page's own components, with the content the user gave or sample content, never drawn as shapes; a capture the user gave is shown as it is, cropped. A screen of an application is the view only when using that screen is what the buyer pays for (a dashboard, an editor): then large enough to be read, cropped to the part that proves the claim (Views, below). The views of a page differ in form and scale, and what the first screen shows is large in it: `views-alike` and `first-screen-view-small` name a page that fails this, and only the user accepts them (SKILL.md, step 6); on a screen of a product the panels are its views, and the finding is shown to the user once, with the screen.

## Tools, cheapest first

Commands of `design-check` (SKILL.md, Start), each run alone from the project folder or with `--project <dir>`. `<n>` is a section's number among the page's top-level sections, as `probe` reports it. Every file they write is in the project: `shot --out` is relative to it.

- `probe [--section <n>] [--width <px>] [--dark] [--motion] [--filmstrip]`: text about the rendered page (what is where, at what size and colour, what is covered or cut, how it moves, the contrast of its texts). It answers every factual question: **read it before any image**. One width per run while building (seconds).
- `look`: the full page at every width, light and dark, in `.udixio/look/`: what a round reads.
- `shot --section <n> --width <px> [--dark] [--tabs] [--scale 2] --out <file>`: one capture, to look closer or to keep a before and an after.
- `lint`, right after the first build, then `copy` and `theme` when the copy or the theme changed.
- `check`: the whole gate, once on the whole page (SKILL.md, step 6).

## The round

1. **Build** a part: a section or two, phone and desktop together, with the real text and the real amounts of content; never a skeleton to fill later. The first screen stands as accepted (SKILL.md, step 4).
2. **Look.** `probe --width 1440` then `--width 390`: fix what they report before opening an image. Then the captures: `look` for the page, `probe --motion --filmstrip --width 1440` for what moves, with `--section <n>` for a scene that follows the scroll.
3. **Reread** as the visitor who decides, who has seen the best pages of this trade. Put your capture beside what you hold of a higher level: the company's own pages and media, the sites the user named, the accepted still of the first screen. Write in `plan.md`, under `Round <k>`, what that visitor finds weaker in yours, largest first, each with the place: what the page claims and whether it is a reason to choose, what it shows and at what size, whether each view is finished and read at a glance, where the brand's colour and signature stop, what the motion explains and whether one thing leads into the next. A line that could be written without having looked ("could be more polished") is not a finding.
4. **Rework** the largest, at its cause: a view too small is recomposed, not decorated. Then look again at that place, at the same width and scheme as before: keep the rework only if it is clearly better on the point you wrote and no worse elsewhere; otherwise undo it.
5. **Go on** with the next part, and reread the whole page each time: a new section changes how its neighbours read. **Stop** when the page is whole and three rounds in a row change nothing a visitor would see, or nothing weaker is left to name; what you named and could not fix stays in `plan.md` for the report.

## What every part holds

- **Views.** Each is the part that proves the claim beside it, the one `plan.md` holds for this claim, cropped and enlarged to that part, so that a buyer who has never seen it reads it at a glance; never the whole of what it comes from. Its data is concrete and agrees with the samples elsewhere on the page, and the items of a sample set differ as real ones would (names, marks, amounts, portraits). Nothing in a view overflows its frame, is cut by it or runs under another view and hides content. Each picture matches those already on the page (same light, same colours, same kind of crop; the first one sets them), is opened and looked at before use, and is cropped to what proves its claim. New samples go in `SAMPLES.md`.
- **Colour and type.** The field a section sits on and the roles of its text come from the theme's roles and palettes only, at the strength `DESIGN.md` gives the brand, in light and in dark. A recurring category (a product, a kind of customer, a state) keeps one role across the page; status colours mean status only. One type role per level of the hierarchy; a role or a style the theme lacks goes in the theme, never a raw value.
- **States.** Hover, focus and pressed for every control, each named in the page's language. With tabs or panels, capture each with `shot --tabs`.
- **Motion.** Only what the section's `Motion` line plans, built as the `motion` skill says and judged on `probe --motion` and its strips, never from a description or a still. A `led` section is designed around its motion from the start.
- **Widths.** Every fact stays at every width; what collides is placed elsewhere, never removed. Look at the 390 capture of each section before leaving it.
- **The copy.** The wording is the content file's, word for word, and each line that argues is read against the copy test ([copywriting.md](copywriting.md)) once built. A rewording or a cut you would make is a question for the report, never a silent change.

## Until the docs say it

Usage knowledge that moves to the documentation; these two lines are deleted when their pages exist.

- In dark, a card sits on a surface-container role above `surface`, never on pure black.
- Tabs that do not fit their width use the component's `scrollable` option, never wrapping buttons or pills.
