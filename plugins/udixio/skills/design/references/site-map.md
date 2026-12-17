# The site map: what each page says, in a few lines

A site's pages are known from their map, not from their code. `design/site/` holds what each page says, in a few
lines: not its wording, not its layout, but what a writer needs so as not to repeat a page, contradict it, or link to
what does not exist. `design-check site-map` keeps it honest against the code.

## The files

`design/site/index.md` lists the pages, one line each: its name and path, its one job, and the page it leads to
next.

```
- Home (/): visitors who sell online see what Pavexa does and open an account → /tarifs
- Tarifs (/tarifs): the price and what it includes → /inscription
```

A path the site links to but does not design (a sign-up, an app, a status page) is listed too, with `outside the
site` as its job.

`design/site/<page>.md`, one per page:

```
# <Page name> (<path>)
Job: <who the page is for, and what it lets them do>
Sources: <each file the page is read from>

## <n>. <What the section is about, in a few words>
Status: built | agreed <date>, not built
Says: <its main message, in one sentence>
Facts: <every figure, name, price, certification or claim it states in full, each in quotes, as it states it>
Reminds: <a fact it recalls in a line, each in quotes, and the page that states it in full: "…" → /path>
Actions: <each action or link: "label" → target>
```

- **Facts as stated.** A fact is copied as the page states it, never rounded or reworded: the map is where a figure
  is checked to agree everywhere. A fact is stated in full on one page only; another page that needs it recalls it
  on a `Reminds` line and links there.
- **Sources** name files relative to the project. `design-check site-map --stamp <page>` writes each file's
  fingerprint on that line: never write or edit a fingerprint by hand.

## When

The plugin's hook runs `design-check site-map` when a session starts and before each message of the user, and
passes on the pages the code changed outside this work: when it names some, rewrite their maps first. When a session
starts it compares every page; before a message it reads only the journal the dev server keeps of changed files, so
that nothing is read when nothing changed.

- **Keep the journal.** When the site map is first written, in a project whose dev server is Vite, add the journal's
  plugin to `vite.config`: `import { udixioChanges } from '@udixio/design-check/vite'`, then `udixioChanges()` in its
  `plugins`, and tell the user in a line why. Without Vite, or before the dev server runs, the fingerprints alone
  find the changes, once per session.

- **Before the first question**, in a project with pages: run `design-check site-map`.
  - No map yet: write the index and each page's map from its code, reading each page once, then stamp each page.
    Writing maps is plain reading: when you can hand work to a fresh agent, give it this file and the page files, on
    the cheapest model offered.
  - `stale <page>` or `unmapped <file>`: the code changed outside this work. Read that page's code again, rewrite
    its map, stamp it. A section the code changed after it was agreed is `built` again, with what the code now says:
    the code wins over an older agreed text, and the user is told what changed.
  - Then read the maps, never the code, to learn what the site says. Open a page's code only for the sections the
    work will change.
- **When a content file is agreed**, rewrite the sections it covers in their page's map, `Status: agreed <date>, not
built`, and the index if a page is added. Do not stamp: the code has not changed yet.
- **When a page is built or changed**, set its sections to `built`, check its map against the code, and stamp it.
- **Before handing over** any step that changed the site, run `design-check site-map`: it exits 0 only when every
  page map matches its code, no page file is left unmapped, no fact is stated in full on two pages, and every action
  leads to a page of the index. A `repeat` is fixed in the pages (one states it, the other recalls it), not in the
  map.
