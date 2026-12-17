# The site map: what each page says, in a few lines

A site's pages are known from their map, not from their code. `design/site/<page>.md` holds, for one page, what it
says: its job, then each section in order, in a few lines. Not its wording, not its layout: what a writer needs to
know so as not to repeat it, contradict it, or link to what does not exist.

```
# <Page name> (<path>)
Job: <who the page is for, and what it lets them do>
Source: <the file or files it was read from>, synced <date>

## <n>. <What the section is about, in a few words>
Says: <its main message, in one sentence>
Facts: <every figure, name, price, certification or claim it states, as it states it>
Actions: <each action or link: "label" → target>
```

- **Read it first.** Before the first question, read every page's map. Open a page's code only for what its map
  does not hold, or for the sections the work will change.
- **Write it once.** In a site with pages and no map, write each page's map from its code before step 1's
  questions: read each page once, and write what a visitor reads on it, never its components.
- **Keep it true.** A map is changed in the same step as its page: when a content file is agreed, the map of each
  page it covers is rewritten from that file; when a page is built or changed, its map is checked against the code
  and its `synced` date set. A map that disagrees with its page is a fault of the step that left it so.
- **Facts as stated.** A fact is copied as the page states it, never rounded or reworded: the map is where the
  writer checks that a figure agrees everywhere.
