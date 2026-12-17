# @udixio/design-check

Checks the design of a Udixio UI project: what its pages show in a browser, and what its source and its theme say. It is the checker of the Udixio design plugin. The package is private, and its command is `udixio-design`.

Requires Node.js 22.18 or later: the theme configuration is read with Node's type stripping when the project has neither jiti nor tsx, and that needs 22.18.

## Commands

| Command           | What it does                                                                                                                              |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `check`           | The progressive gate: lint, copy, theme, probe at every width, probe dark with motion, then look. It stops at the first stage that fails. |
| `lint`            | The project's source against the design system's rules. No browser.                                                                       |
| `theme`           | What the theme does to the colours it was given.                                                                                          |
| `probe`           | The page's layout, controls, contrast, focus and motion, at each width.                                                                   |
| `look`            | Screenshots at every width, in light and dark, with the page checks of each.                                                              |
| `shot`            | A PNG of the page, of one section, or of each tab panel.                                                                                  |
| `ref`             | A page of the web, captured as a reference (its screens, blocks and motion) beside the project's own captures.                            |
| `beside`          | The project's page put beside a reference that `ref` captured: its first screen and its pages, or a section beside a block, in PNGs.      |
| `content`         | The figures and lines of copy that the content files of `design/content/` repeat, within a page and across pages. No browser.             |
| `copy`            | The repetition, the repeated figures and the meta copy of the rendered page.                                                              |
| `docs`            | A documentation page, printed as markdown.                                                                                                |
| `site-map`        | The site map of `design/site/` against the code: stale or unmapped pages, facts stated in full twice, dead links. No browser.             |
| `doctor`          | What is wired and what is missing: node, browser, project, server, docs.                                                                  |
| `install-browser` | Downloads a Chromium for the checks, only when no browser is installed.                                                                   |

`check` runs `lint`, `copy`, `theme` (warnings only), the reference comparison (a warning for each reference that the page was not put beside, see the findings below; no browser), `probe` in light at every width a probe reads by default (390, 1024, 1280 and 1440 pixels, the widths of the first screens, and the breakpoints of the project's source), desktop dark at 1440 with motion and its reduced-motion pass, then `look` (the widths of its captures). The project's server is started once for all of them. Its output comes as the run goes: each stage's banner, as the stage starts, and a line under it when the stage exits 1 with no FAIL finding. Once the stages end, a summary: the FAIL and WARN findings with their `see` and accept lines, one line per accept entry that took a finding, one line counting the lint findings a comment silenced, and the last line, which names the widths the stages read and the log. The whole output of the stages goes to `.udixio/check.log`, written as the run goes, so an interrupted run leaves what it printed there; when the log cannot be written, the last line says why. A command that throws is a stage that could not run (exit 3). The banners and the summary fit in 6000 characters: when the summary does not, the FAIL lines are kept before the WARN lines, and one line counts what was left out.

`probe` without `--width` reads the same widths. At several widths its sections and its focus order print once, each under the widths where it is the same: the boxes and the heading sizes of the sections change with the width, so they are printed at one width (`--width`) and in the `--json` report.

`ref <url>` captures a page on the open web (the client's current site, a product page, a page the user admires) into `.udixio/refs/<name>/`, for the design agent to read beside the project's own captures. The files: the first screen and the full page at 1440 and 390 pixels; `outline-<width>.json`, the top blocks (the sections of `main`, and the footers and sections outside it) with their tag, heading, top and height; one PNG per block (all of them at 1440, the header and two blocks at 390); and the load and the scroll as filmstrips at 1440, in normal and in reduced motion. `capture.json` lists them with the URL, the date and the banner. The project's server is not started, and only http and https URLs are read. A cookie banner is never accepted: the control that refuses the non-essential cookies is clicked when the page has one, and the reload that a consent manager makes after the choice is waited for. A page that reloads while it is captured is captured once more; a second reload during that capture fails the run with exit 3. `capture.json` says `"banner"`: `"refused"` when a control was clicked, `"none"` when no banner was seen (no accepting or refusing control in view, no dialog or banner that speaks of cookies), and `"left"` when a banner stays in view and no control refuses it, with an INFO `cookie-banner` line that says the captures may show it. When widths differ, `left` wins over `refused`, which wins over `none`. A run replaces the folder of its name, and a run that fails leaves the folder of the earlier one as it was. A screenshot that Chromium refuses to take, a full-page capture of a page far too tall, is skipped with an INFO `screenshot` line, and the run goes on.

`beside <name>` puts the project's page beside a reference that `ref` captured: `<name>` is a folder of `.udixio/refs`, and a name that is none of them is a usage error (exit 2) that lists the references there are, or says to run `ref` first. Without a section, the pictures go into `.udixio/beside/<name>/`, each with the project on the left and the reference on the right, labelled `yours` and `reference: <name>`: `first-screen-1440.png` (the first screens, at 1440 by 900), `page-1440.png` (the two full pages at half scale, so that the pair is about 1440 pixels wide) and `page-390.png` (the two full pages at 390 pixels). A full page the reference has no picture of (ref skipped a page too tall for a screenshot) gets no picture, and an INFO `beside-skipped` line names it. With `--section <n> --block <m>`, given together, the picture is `section-<n>-block-<mm>-<width>.png`: the project's section `n`, numbered as `shot` numbers them, beside the reference's block `mm` at the width, 1440 pixels by default or 390. A block the reference has no picture of is a usage error that lists the blocks it has at that width, with their headings. The project's page is read as `look` reads it, in a browser: a page with no visible text, or an error it throws, is a FAIL finding (exit 1), and its pictures are still written. The pictures are composed first, then written through a staging folder beside the reference's, each moved in by one rename: a run that fails leaves the earlier ones as they were, and the pictures of other sections stay. A reference that lacks its first screen is a tool that could not run (exit 3), which says to capture it again with `ref`. A stitched picture is at most 16384 pixels high, the ceiling of the stitcher, a texture side that most GPUs take: a page taller than that is cut at the height of its pair, and an INFO `beside-capped` line names the picture.

`content` reads the content files of `design/content/` (one per page, its sections under `### <n>. <name>` headings; `site.md` is left out) and prints one `repeat` line for each figure with its unit (an amount, a rate, a duration, a count of countries) or quoted line of copy (12 characters or more, in «…», “…” or "…") that two sections give, on one page or across pages, with the file, line and section of each. Left out: the header, navigation and footer sections, the labels of actions (a quoted label followed by `→`), the lines that list sources or ask a question (`S'appuie sur :`, `Rests on:`, `Question :`), and, when a fact is stated in full elsewhere, one recall per page on a line that links there (`→ /path`). Exit 1 when anything repeats.

`site-map` reads `design/site/`: `index.md`, the site's pages with their paths, and one map per page, the design skill's summary of what the page says (`plugins/udixio/skills/design/references/site-map.md`). Each map names on its `Sources:` line the files it was read from, each with a fingerprint (`src/pages/Home.tsx#1a2b3c4d`, the start of the file's sha256). It prints one line per finding and exits 1 when there is any: `stale <page>` (a source changed or is gone since its map was stamped), `unstamped <page>`, `no-sources <page>`, `unmapped <file>` (a file of `src/pages`, `src/routes` or `src/app` that no map reads), `repeat "<fact>"` (the same quoted fact on the `Facts:` lines of two pages), `dead-link <page>` (an action whose path the index does not list) and `no-index`. `site-map --stamp <page>` writes the current fingerprints on that page's `Sources:` line, once its map has been rewritten; a file it names that is not in the project is a usage error (exit 2). No page map at all is a usage error. `site-map --changed` reads only what the project's dev server recorded since the last reading: the maps that read a file it saw change, and the changed page files that no map reads. A file found out of date stays in `.udixio/changes.pending` and is read again until its map matches; with nothing new, nothing is read. A project where no journal was ever kept gets the whole check.

The journal is kept by the package's Vite plugin, `udixioChanges()` from `@udixio/design-check/vite`, in the project's `vite.config`. While the dev server runs, each file it sees change, appear or disappear is appended to `.udixio/changes.log` as a JSON line (`at`, `event`, `file`), except the tool's own files (`.udixio`), the design files (`design`), dependencies and builds; `.udixio/watcher.json` records that it started.

`udixio-design <command> --help` prints the usage of a command on stdout and exits 0.

## Calling it

`npx @udixio/design-check <command>` starts the package manager on every call, about 8 seconds each time. `doctor` prints the faster way to call the same installed CLI, the node call of the file that runs: `INFO doctor-run run as: node '<path>'`. Calling `node '<path>' <command> <options>` starts in about half a second, so agents call the CLI that way, with the path `doctor` prints.

## Options

The commands that read a page (`check`, `look`, `shot`, `probe`, `copy`, `beside`) take:

- `--url <origin>`: a server that already runs, for example `http://localhost:5173`.
- `--project <dir>`: the project folder, the working directory by default.
- `--path /`: the page to read.

Other options:

- `doctor`: `--project`, `--url`, `--write` (records `.udixio/design.json`, with the home page `/` and the `--url` given, when there is no such file yet), `--json` (the report as JSON).
- `probe`: `--width <px>`, `--dark`, `--section <n|selector>`, `--motion`, `--filmstrip`, `--json` (the report as JSON). `--section` reads the contrast of the section's texts, in the scheme asked for; its overflow, first screen and focus order stay page-wide. `--filmstrip` writes `filmstrip.png` in `.udixio/look` (`filmstrip-<width>.png` when several widths are probed): the first viewport over four seconds of the load. With `--motion`, the scroll filmstrip is written beside it (see the scroll pass below).
- `look`: `--interact`, `--sections`, `--tabs`.
- `shot`: `--width 1440`, `--dark`, `--section <n|selector>`, `--tabs`, `--out <file|dir>`, `--scale 1|2|3`. A relative `--out` is in the project (`--project`), not in the working directory, as every file the tool writes. With `--tabs`, `--out` is a directory: an image file name (`.png`, `.jpg`, `.jpeg`, `.webp`) is a usage error (exit 2).
- `ref <url>`: `--name <slug>`, the folder of its captures in `.udixio/refs` (by default the host and the path of the URL, as `adyen-com-fr-fr`), and `--project <dir>`. A name is lowercase letters and digits joined by dashes, at most 80 characters; a URL that is not http or https is a usage error (exit 2).
- `beside <name>`: `--section <n>` and `--block <m>`, given together, and `--width 1440|390` with them (1440 by default); `--url`, `--project` and `--path` as the commands that read a page take them. A name is a folder of `.udixio/refs`.
- `lint`: `--project <dir>` and `[paths...]`, folders or files relative to the project. Without paths, it reads the source folders: those of the `include` of `tsconfig.json`, else `src`.
- `theme`: `--project <dir>`.
- `docs <path>`: `--project <dir>`.
- `install-browser`: no option.

## Exit codes

| Code | Meaning                                                                                                                                                                                                     |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0    | No FAIL finding.                                                                                                                                                                                            |
| 1    | A FAIL finding: the gate breaks. `copy` exits 1 only for a repeated claim; its other remarks are advice.                                                                                                    |
| 2    | A usage error: an unknown command or option, a bad value, a lint path that is missing or outside the project.                                                                                               |
| 3    | The tool could not run: no server, no browser, a page `ref` cannot load (a navigation failure, an error status), the documentation unreachable, an unreadable theme, a reference that `beside` cannot read. |

A tool that could not run is exit 3, never a failing page: a finding is only what the page or the source shows.

## Findings

Each finding is one line: `LEVEL kind where: detail`.

- `FAIL` breaks the gate. `WARN` and `INFO` are reported and do not.
- `kind` is the check's stable id: the name a suppression comment gives for a lint rule.
- `where` is the place: `file:line` in the source, a page path, or a name such as `@udixio/theme`.

The findings print kind by kind, the least severe first (INFO, then WARN, then FAIL), so that the failures end an output. After the findings of a kind that has a documentation page, a command that prints them names that page: `see <base>/<path>.md`. An INFO finding never has one. The pages are in the table of `src/finding-docs-table.ts`. The base is `UDIXIO_DOCS_URL`, else the `docsUrl` of `.udixio/design.json`, else the public site.

The reference kinds, of the reference stage of `check` and of `beside`:

- `reference-not-compared` (WARN, where `.udixio/refs/<name>`): a reference that `ref` captured and that the page was never put beside, or that was captured again after the page was put beside it. Any picture in `.udixio/beside/<name>/` counts as a comparison, a section picture as well as a first screen. It names the command that compares them: `.udixio/refs/adyen-com-fr-fr: the reference was captured and the page was never put beside it: run "beside adyen-com-fr-fr" and read the pictures`. Answer: run `beside <name>` and read `.udixio/beside/<name>/first-screen-1440.png`, then accept the finding in `.udixio/design.json` when the reference is not meant to be compared. An accept entry's `where` is the reference's name, so it takes that reference's finding alone.
- `beside-capped` (INFO, where the picture's file name): a picture that `beside` cut at 16384 pixels, the ceiling of the stitcher: both pictures of the pair are cut at the same height, so the bottom of the taller page is not in the picture.
- `beside-skipped` (INFO, where the picture's file name): a full page the reference has no picture of, because ref skipped it (a page too tall for a screenshot). No picture of that comparison is written; the first screen still is.

The layout kinds of `probe` that a design answers with a change of layout:

- `overlapping-control` (WARN): a control painted over a text, an image or another control it does not belong to, by more than `TOUCH_GAP` (4 px) in both directions. A graphic that holds the whole control is its backdrop (a menu on a signature field), and a control that paints nothing covers nothing. A fixed control floats by design and is not read.
- `wrapped-label` (WARN): a button, or a link or role of button that paints a surface or a border, whose label wraps over more than one line (`MAX_LABEL_LINES`).
- `long-heading` (WARN): a heading that wraps over more than four lines (`MAX_HEADING_LINES`).
- `text-touching-clip` (WARN): a line of text whose gap to the cut edge of a `clip-path: polygon()` is under `TOUCH_GAP` (4 px), where that edge is seen (no surface above the clipped element paints over it). An element with a transform is not read. Answer: move the text away from the cut edge with padding on its side, or leave room for it inside the clip.
- `text-touching-box` (WARN): a line of text whose gap to the edge of a painted or bordered box beside it, on the same row or the same column, is under `TOUCH_GAP` (4 px). A text inside that box, or a box inside the text, is not compared. Answer: give the text room, with padding inside the box or a margin between the two.
- `truncated-text` (WARN): a text cut off by an element that shows it with an ellipsis (`text-overflow`) or a line clamp, past `CLIP_TOLERANCE` (2 px) across, and past the larger of that and `TEXT_CLIP_ALLOWANCE_EM` (0.2) times the font size vertically, since a glyph box may exceed its line box. The same cut without an ellipsis or a line clamp is `clipped-content` (FAIL). Answer: give the text the room for its whole content, or accept the cut when the part shown still says what the text is.

```text
FAIL no-tailwind-classes src/App.tsx:3: `blue-500` is not one of this theme's colours. Use a theme token instead.
```

The composition kinds of `probe`, read on the page with the constants of `src/composition-checks.ts`:

- `empty-zone` (WARN): a zone of a section that holds nothing, at least `EMPTY_ZONE_MIN_HEIGHT` (120 px) tall and more than `EMPTY_ZONE_MIN_SHARE` (0.15) of the content area of the section, read at the desktop widths only (`DESKTOP_MIN_WIDTH`, 1024 px). A framed view and the empty column of a two-column row are read the same way, with their own constants.
- `compressed-view` (WARN): a view (an element with a border or a shadow, a corner radius of at least `VIEW_MIN_RADIUS` (12 px), and at least `VIEW_MIN_TEXTS` (4) texts) whose labels, the texts of at most `LABEL_MAX_WORDS` (3) words, wrap: more than `VIEW_WRAP_SHARE` (0.2) of them, or at least `VIEW_WRAP_MIN_COUNT` (2). A title, a heading of at most `TITLE_MAX_WORDS` (8) words, that wraps is the same finding.
- `views-alike` (WARN): the views of the page are all alike. Read on the page pass at the desktop widths, after the images of the page have loaded or failed (`waitForImages`, for at most `IMAGES_MAX_WAIT_MS`, 10 s), when there are at least `VIEWS_ALIKE_MIN_COUNT` (4) views and at least `VIEWS_ALIKE_MIN_SHARE` (0.75) of them are panels of text, that is views with no picture. A picture is an element of `PICTURE_SELECTOR` (an img, a picture, an svg, a canvas, a video, an iframe, an object or an embed), or an element whose box, or whose `::before` or `::after`, has a `url()` background image: it counts for a view when it is visible, and when its part inside the view is at least `PICTURE_MIN_SIDE` (64 px) on both sides and covers at least `PICTURE_MIN_SHARE` (0.12) of the view's box. A form field, an icon, a picture hidden or placed outside its view, an image that failed to load and a CSS gradient are not pictures. The views are the innermost ones: a view that holds another view is not counted, the one inside it is. The exception is a card that holds a picture beside the view inside it (the picture meets none of the views inside it): that card is counted once, as a picture view, in place of them. A picture behind an inner view does not make it one. The finding is printed once, without a width, from the first desktop width that raises it:

```text
WARN views-alike page: 7 of the 7 views are panels of text (the first: div.card, section 3), none holds a picture, a drawing or a chart
```

- `first-screen-view-small` (WARN): the largest view or picture of the first screen takes less than `FIRST_SCREEN_VIEW_MIN_SHARE` (0.15) of it. Read on the page pass at the desktop widths (`isDesktopWidth`, 1024 px and up) that have a usual height (`USUAL_HEIGHTS` in `src/page-session.ts`), the first screen being that height. A view is an outermost view, whatever it holds: when views are nested, the outer one counts. A picture is an element of `PICTURE_SELECTOR` (an img, a picture, an svg, a canvas, a video, an iframe, an object or an embed), or an element whose box, or whose `::before` or `::after`, has a `url()` background image. Each is read by its part inside the first screen: a view partly below the fold counts for what shows. A gradient, a plain box and a text are neither. A picture that the page declares decorative is no candidate either: one that is, or is inside, an element with `aria-hidden="true"`, one with `role="presentation"` or `role="none"`, and an `img` whose `alt` attribute is present and empty. A view is a candidate whatever its ARIA. A view or a picture that is, or is inside, a `position: fixed` element, a `dialog` or an `[aria-modal="true"]` element is no candidate either: an overlay is not what the page shows. A first screen with no view or picture in it is no finding. The line names the largest one, with its share of the screen rounded down:

```text
WARN first-screen-view-small first screen: the largest view or picture (div.card, section 1) takes 9% of it, under 15%
```

The motion kinds of `probe --motion` compare the plan of the project, its `plan.md`, with the motion the page shows. The plan has one line per section of the page, numbered as probe reports it (1-based, top-level sections):

```text
Motion 1: loop, appear: the ribbon drifts slowly; the title and the actions arrive in turn.
Motion 2: none
Motion 3: reveal, led: each product view rises as it comes into view.
```

The verbs are `appear`, `disappear`, `emphasize`, `reveal`, `scrub`, `loop` and `layout`; `led` is a flag the probe ignores. The probe sees a `loop` (an infinite animation that changes something, was seen running at a sample of the load window or of the scroll pass, and is still on the page when the report is read: a loop paused out of view still counts, a spinner whose animation was cancelled does not), an `appear` (a finite animation that changes something and started during the load, in a section of the first viewport), a `reveal` (a finite animation that changes something and started after the load: in a section of the first viewport it starts on scroll, and in a section below the first viewport it starts when the scroll pass brings the section into view), and a `scrub` (an animation on a scroll or view timeline: a scrub and nothing else, never a loop, an appear or a reveal). An animation that changes nothing is ignored: one with a zero duration, or keyframes that never change. A single keyframe changes something, its other end being the element's own value. Below the first viewport, what starts when a section is scrolled into view also counts as an `appear`, and a planned `appear` there that nothing shows is noted rather than missing. `emphasize`, `layout` and `disappear` need an interaction the probe does not make: they are never missing, and an INFO `motion-plan-not-checked` names them. A `scrub` is seen when its progress moved while the page scrolled. The probe scrolls the page, so it judges a scroll-driven animation that follows the document, and one whose source the visitor cannot scroll (a `scrub-still` FAIL, below). A source the visitor scrolls on its own, which has an overflow of `auto` or `scroll` on the timeline's axis and more content than box there, is not driven by the probe: its scrubs are neither seen nor missing, and a planned `scrub` there is noted as not checked.

The scroll pass comes after the six-second load: the whole page, or the section that `--section` names, is scrolled through one viewport at a time, from its top to its bottom, each position overlapping the last by 120 pixels (`SCROLL_OVERLAP_PX` in `probe-scroll.ts`), and each position waits 800 ms for what it brings into view to start. The page is back at its top afterwards. A long page takes longer: one wait for each position, a little more than one for each viewport of its height.

With `--motion --filmstrip`, the scroll filmstrip frames the passage the scroll pass goes through: the whole page, or the section that `--section` names, from the position where the section's top edge reaches the bottom of the viewport to the one where its bottom edge reaches the top (so the passage is the section's height plus a viewport), clamped to the page. The positions are in equal steps of at most a quarter of the viewport's height, and at most 24 frames are taken: a longer passage takes longer steps, so that its first and last positions are still framed. Each position gets two animation frames and 150 ms to render before its frame is taken, and each frame is labelled with the scroll position the viewport shows, in px. The file is `filmstrip-scroll.png` in `.udixio/look`, or `filmstrip-scroll-<width>.png` when several widths are probed, beside the load filmstrip.

The scroll filmstrip is for motion that follows the scroll, such as a scroll-linked animation or a sticky element. A reveal that plays over time once its element comes into view may be caught mid-way in a frame: judge it on the load filmstrip of its section (`--section`), and in the text of `probe --motion`. A page that cannot scroll, with or without `--section`, writes no scroll filmstrip, and a section that does not scroll writes none either: the report says so in one line, `scroll filmstrip: none, the page does not scroll` or `scroll filmstrip: none, the section does not scroll`. The other reasons are `the section has no box` (its element is `display: none` or has no height) and `no section <n|selector>`. A run that writes no scroll filmstrip removes the file an earlier run left at its path, so that the report and the disk agree. A strip that cannot be written (`filmstrip: none, could not be taken: <reason>`, or the same for the scroll strip) changes neither the findings nor the exit code.

The text of `probe --motion` tells what the scroll pass saw. After the animations of the load, it lists the animations the scroll pass first saw, in the same line format, under the header `animations seen while the page scrolled (n), the earliest first seen at T ms:`, with the time of the first of them. These are the animations first seen after the load window ended, which is when the load's list was read: the scroll starts a moment after that, so an animation that starts in that moment is listed here too, and counts as shown by the scroll. An animation that reads the same is one line, counted, as in the load's list. Nothing is printed when the scroll pass added no animation. A loop of either list that is paused when the report is read, and was seen running with its element in view during the scroll pass, says so on its line, as `paused | ran in view`: the loop rests out of view, and the note tells that it ran there. A loop that never ran in view has no note.

- `scrub-still` (FAIL): a scroll-driven animation that follows a box which clips (`overflow: hidden`) and whose progress never moves, since nothing scrolls that box. It is one line per section and source, as in `FAIL scrub-still section 1: 6 scroll-driven animations (the first: grow auto on div.product-piece) follow div.stage, which does not scroll: they never advance. An ancestor that clips with overflow hidden or auto becomes the timeline's scroller; overflow: clip does not`. That ancestor is the usual cause: the browser takes it for the timeline's scroller, and it does not move with the page. A box that the visitor scrolls (`overflow: auto` or `scroll`) is not judged here: its planned scrub is noted as `scrub-not-checked`. It needs `--motion` and no plan.
- `motion-planned-missing` (WARN): a verb the line plans that the section does not show. For a `scrub`, the count is of the judged scroll-driven animations, none of which advanced, as in `WARN motion-planned-missing section 1: the plan says scrub, none seen: 6 scroll-driven animations, none advanced while the page scrolled`.
- `motion-unplanned` (WARN): an animation of a verb the line does not list. It names the first element, the count, the verb the animation counts as and when it started, as in `fadeUp 600ms on div.card (1 animation) is not in the plan: it counts as a reveal, it started when the page was scrolled (Motion 1: appear)`: the author writes that verb in the line, or removes the animation. Below the first viewport the verb is `an appear or a reveal`, as what starts there on scroll is both. A header that restyles itself as the page scrolls, through a CSS transition, is a reveal: its section's line needs `reveal`.
- `motion-plan-missing` (WARN): a section with no Motion line, when `plan.md` has at least one.
- `motion-plan-unreadable` (WARN): a Motion line that cannot be read, with its line in `plan.md` and the reason.
- `motion-plan-not-checked` (INFO): the verbs that need an interaction, and an appear below the first viewport that nothing shows.
- `motion-planned-seen` (INFO): a section whose line plans a verb that the probe sees. It names the verbs seen, in the plan's order, and for each one the number of elements that show it, with `, with the scroll` when the scroll showed it (an animation first seen after the load window, or a scrub whose progress moved). As in `INFO motion-planned-seen section 4: the plan says reveal: seen on 6 elements, with the scroll`; with several verbs, one clause per verb, as in `INFO motion-planned-seen section 1: the plan says appear, reveal: appear seen on 1 element; reveal seen on 2 elements, with the scroll`. A verb that is missing or not checked is not named: its own finding says so. The text lists two INFO kinds, next to the accepted findings: this one and `scrub-not-checked`. The others are left out of it, and are in `--json`.
- `scrub-not-checked` (INFO): a planned scrub whose source the probe does not scroll: a box that the visitor scrolls (`overflow: auto` or `scroll`), or the document when the page is not larger than the window. It is one line per source, as in `INFO scrub-not-checked section 1: the plan says scrub: 3 scroll-driven animations follow div.rail, which the probe does not scroll: not checked`.

These kinds have no documentation page yet, so their lines have no `see` line. A project without a `plan.md`, or whose `plan.md` has no Motion line, gets none of the plan findings above: `scrub-still` needs no plan. With `--section`, only that section's line is compared; each plan line is read once per command, not once per width.

Three limits, kept as they are. An animation that belongs to no section (a fixed button, a toast, a portal: section null) is listed, but no Motion line judges it. An animation that starts during the load in a section below the first viewport is judged by no line either: a planned `appear` there is only noted. A CSS transition that starts during the load in a section of the first viewport, and changes something, counts as an appear: a section there whose line does not list `appear` gets an unplanned appear for it. A `Motion` line for a section the page does not have is ignored without a word, and a `plan.md` that exists but cannot be read (a directory, or a file without permission) makes the probe throw.

With `--motion`, the elements that change in the first six seconds are listed after the animations, under the header `moving elements in the first 6 s`, one line each, such as `trace div.ball (section 1): 64 ms 100,50 -> 814 ms 150,50`. An element is listed only when one of its animations changes something, and only when its top-left corner travels, or its size or its opacity changes. A line gives the time and the top-left corner of the element's box in page pixels, at most eight points, evenly spaced over the samples (not in time), the first and the last among them. Where the size changes along the line, each point carries its width and height (`40x20`); where the opacity changes, it carries the opacity to two decimals (`opacity 0.5`). A point at which the element has no box (display: none, say) reads `hidden` and is not part of the path. The elements that travel come first, the farthest first; the ones that only resize or fade come after them, by how much they resize, then by how much they fade. `... N more moving elements` counts the others past the twelve listed. The scroll pass is not traced: a fixed element would seem to move while the page scrolls. `--json` has the same data as `traces`.

The loops that `probe --motion` judges (a loop is an infinite animation that changes something and is not driven by a scroll or a view timeline) and the motion of the layout:

- `loop-offscreen` (WARN): a loop that still runs after the page has scrolled while its element is entirely out of view, for more than 200 ms (`LOOP_OFFSCREEN_GRACE_MS`: an IntersectionObserver reports an element that leaves the view within a frame, and pauses in the next). Answer: pause the loop out of view, as an IntersectionObserver does; a `loop` of `@udixio/motion` rests out of view by itself. One finding per group of loops that are siblings or nested, for the loop of the group that ran out of view the longest. A page that never scrolls gives none. A loop whose element has no box (display none) is neither in view nor out of it, so it is not counted.
- `motion-crowded` (WARN): more than two groups of loops (`MAX_LOOPS_IN_VIEW`) running in view at once, at any moment of the load window or of the scroll pass. A group is the loops that are siblings or nested, so the three ribbons of one signature count once. One finding per page, at the first moment it happens: placed in the section of the first group, and naming one loop of each group. The skill's rule is the signature and at most one other loop in a screen, never a third. Answer: stop one of the loops, or let one rest out of view (a loop paused out of view is not counted).
- `motion-layout-shift` (WARN): an animation of a property that takes part in the layout (a size, a minimum or maximum size, a margin, a padding, an offset, a border width, the font size or line height, a gap, the flex basis, grid tracks) pushes an element of its section that follows it in the document, and that is neither animated, nor inside an animated element, nor an ancestor of one, by more than 2 px (`LAYOUT_SHIFT_MIN_PX`, past the sub-pixel rounding and glyph snapping that move a box by about a pixel), from where it was before the animation ran to where it is when the report is read. A shift counts only while the animation is in its active phase (not while it waits out its delay, nor once it has ended) and only for an element in the flow of the layout (not absolute or fixed). One finding per animated element, with how many elements it pushes and by how much at most. Answer: animate a transform instead, as the layout verb of `@udixio/motion` does, or reserve the space the element grows into. Transforms never count, a shift that follows an input is ignored, and a shift that no animation makes (a late font, an image without a size) is not this finding.

`fill-forwards` (WARN) counts the finished animations that are still held on the page with `fill: forwards` or `both`, and names their places. A zero-duration animation that fills forwards is not counted: it is how the library sets a state on purpose (a hold that the hover, press and state layers compose with), not a leftover. The animation list of the report still shows every animation, holds included.

Under `prefers-reduced-motion: reduce`, `probe --motion` reads the page again, after the same window as the normal pass and scrolling through it as the normal pass does, and reports:

- `reduced-motion` (FAIL when the motion moves, resizes or turns; WARN when it only fades): an animation still running when the report is read, or one that played and has finished by then (it changes something, lasts, and was seen running). Answer: under the preference, remove the motion or shorten it.
- `reduced-motion-hidden` (FAIL): an element that an animation changes is visible at the end of the normal pass and hidden at the end of the reduced one: no box, visibility hidden or opacity 0, on it or inherited, so the reduced form left it in its first frame. Both passes read it at the same time, once its finite animations have ended (for at most the window). The element must be the same in both passes (the same tag and start of text, or, with no text, the same tag, image and control at the same path): a path that holds another element, or none, in the reduced pass is not judged. A loop is not judged either (one reading of it says nothing of its end state), nor is an element that holds no content: text, an image (`img`, `picture`, `video`, `svg`, `canvas` or `role="img"`) or a control (a link, a button, a form field, a tabindex or a control role), in it or below it. An element inside an `aria-hidden="true"` subtree is decoration, not judged, unless a control is in it. Answer: under the preference, leave the element in its end state.

## Accepted findings

A WARN that the project keeps as it is, for a reason, goes in `.udixio/design.json`:

```json
{
  "accept": [
    {
      "kind": "overlapping-control",
      "where": "Pause",
      "reason": "the pause sits on the signature field by design"
    },
    { "kind": "long-heading", "reason": "the titles of the catalogue run long" }
  ]
}
```

- `kind` is the kind of the finding. `where`, when given, must be part of the finding's place: the text before the colon of its line, such as `button "Pause" (section 1)`. Without it, the entry accepts every place of the kind.
- `reason` is required. An entry without a reason, with an empty `where` or with a field it does not know (a misspelt `where`, say) is a config error: the command that reads the list stops with it, and doctor reports it as a FAIL, so that nothing is accepted by mistake. The placeholder `<reason>` of the entry a command prints is refused as a reason too.
- `agreed` is what the user said, and when, in their own words. It is required for `views-alike` and `first-screen-view-small`, which only the user accepts, and optional otherwise. The reader refuses a blank one, the placeholder `<what the user said, and when>`, and one that repeats the `reason` (both compared trimmed).
- A WARN that an entry accepts prints as `INFO accepted <kind> <place>: <reason>` (`check` prints one line per entry in its summary instead), is not counted as a warning and changes no exit code. The first entry that matches gives the reason.
- A WARN that is still printed is followed, once per kind, by the entry that accepts it: `accept: add { "kind": "<kind>", "reason": "<reason>" } to the "accept" list of .udixio/design.json`. The project writes the reason. Only this list accepts a finding: a reason written in another file, such as a plan or a report, does not. `views-alike` and `first-screen-view-small` are the exception: only the user accepts them, and their line reads `accept: only the user accepts this one: show them the page, then add ...` with `"agreed"` for what the user said, and when. The reader refuses such an entry without `"agreed"`, and a blank or placeholder `agreed` on any entry. The printed line names the agreement after the reason, as in `accepted views-alike: 5 findings: a list of data cards (agreed: yes, in the review)`.
- A FAIL is never accepted.
- `lint`, `probe`, `look`, `theme`, `copy` and `doctor` apply the list, and `check` applies it through its stages. `copy` has four kinds of its own: the WARN `weak-heading` (a heading that is neither a statement nor an answer), `meta-copy` (a heading or a list item that describes the mock-up), `repeated-figure` (a figure that a heading writes and its section writes again, such as a rate given in a heading and in the text under it) and `repeated-in-section` (a segment of a section that restates one of its headings: the second should add to the heading, not restate it). `copy` compares sentences and headings in two ways: across sections, a repeated claim is a FAIL that breaks the gate; within one section, only a segment that restates one of its headings is compared, and it is the WARN `repeated-in-section`. Two other segments of one section, such as parallel items or the rows of a table, are never compared.

To silence a lint rule on one line of source, comment that line instead (see Lint). An accepted finding is for a finding of the page or of the theme, which has no line to comment.

## Browser

The page checks need a Chromium-based browser. It is looked for in this order:

1. The executable named by `UDIXIO_DESIGN_BROWSER`. A variable that names no executable stops the commands with exit 3; `doctor` reports it as a FAIL.
2. A system Chrome, Chromium or Edge: on Linux, the executables `google-chrome`, `chromium` and the like found in `PATH`, and two fixed paths; on macOS, the applications in `/Applications` and `~/Applications`; on Windows, the program folders named by `PROGRAMFILES`, `PROGRAMFILES(X86)` and `LOCALAPPDATA`.
3. The Chromium that Playwright installed.

When none is found, the command exits 3 and names the ways out. `npx @udixio/design-check install-browser` downloads Playwright's Chromium, about 150 MB, into Playwright's cache. Nothing else downloads: that install runs only when you run it.

## Project configuration

`.udixio/design.json`, in the project, holds how its pages are served. Every field is optional:

- `url`: an origin a server already answers on. Nothing is started.
- `command`: the command that starts the server. `{port}` is replaced by the port the server must listen on. `serve` is read as `command`.
- `port`: the port of the server: the one given to `command`, or the one a running server answers on.
- `paths`: the pages `check` reads, each starting with `/`. The default is `["/"]`.
- `docsUrl`: the base of the documentation `docs` reads. `UDIXIO_DOCS_URL` takes precedence over it.
- `accept`: the WARN findings the project accepts, each with its reason (see Accepted findings).

The server comes from the first of these that applies: `--url`; `url`; `command`, on `port` or on a free port; `port`, a server already running there; the project's Vite dev server, when the project uses Vite. Otherwise the command exits 3 and says so.

```json
{
  "command": "npm run dev -- --port {port}",
  "paths": ["/", "/docs"]
}
```

## Lint

`lint` reads React JSX: `.tsx` and `.jsx` files, and the `.ts`, `.js` and `.mjs` scripts, through the TypeScript compiler. It does not read yet, and reports each as an INFO `lint-unsupported`: the Angular templates (the `.html` files of an Angular project), the Svelte components (`.svelte`), and the Angular components with an inline template. It leaves out `node_modules`, the generated files (`*.generated.*`), `index.html`, and the test and story files (`*.test.*`, `*.stories.*`), which show or assert classes on purpose.

| Rule                                | Level | What it checks                                                                                                                         |
| ----------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `no-tailwind-classes`               | FAIL  | A colour class names one of the theme's colour tokens: no palette colour such as `bg-blue-500`, no arbitrary value, no opacity suffix. |
| `no-text-style-classes`             | FAIL  | The size, weight, line height, letter spacing and family of a text come from a type role.                                              |
| `no-interaction-background-classes` | FAIL  | Hover, focus and active backgrounds come from a StateLayer on the interactive element.                                                 |
| `no-side-stripe`                    | FAIL  | No thick one-side border on a rounded or filled card.                                                                                  |
| `no-important-tailwind-classes`     | WARN  | No `!` modifier.                                                                                                                       |
| `no-native-buttons`                 | WARN  | A native `<button>` gives way to the action components of the Udixio UI adapter the project installs. Off without one.                 |
| `no-repeated-eyebrow`               | WARN  | More than two eyebrow labels (small uppercase, letter-spaced labels above headings) in one file.                                       |
| `prefer-flex`                       | WARN  | A grid of one row or one column is a flex container.                                                                                   |

A comment that names a rule and gives its reason silences that rule for the element right after it:

```tsx
// udixio/no-tailwind-classes -- the brand's own blue, not yet a token
<p className="bg-blue-500" />
```

The ESLint directives work too, with the rule names of this package: `eslint-disable-next-line udixio/<rule>`, `eslint-disable-line udixio/<rule>`, and `eslint-disable` with `eslint-enable` around a block. A directive that names no rule silences nothing. A silenced finding stays in the report, as an INFO `lint-silenced` with its reason.

## Trust

- The `command` of `.udixio/design.json` runs through a shell, in the project folder, whenever a page command has to start the server. A repository that brings a `design.json` brings its command: run these commands only in projects you trust.
- `theme`, and `lint` when the project has a theme, load the project's theme configuration (`theme.config.ts`) in a child process. That file is code, and it runs.

## Dependencies

- `playwright-core` drives Chromium. The package bundles no browser: see Browser.
- `typescript` is a regular dependency, not a peer: the lint reads React files with the TypeScript compiler, its parser and its checker, and its result must not depend on the TypeScript a project happens to use.

## Development

- `vite build` writes `dist/cli.js` (the CLI), `dist/index.js` and `dist/theme-snapshot-worker.js` (the child process that reads the theme).
- `vitest run` runs the tests. The theme tests read `@udixio/theme` from its build: build `packages/theme` first.
