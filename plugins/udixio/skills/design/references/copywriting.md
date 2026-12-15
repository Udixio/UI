# Writing the page: the copywriter's work

You write the page before you draw it, and whenever a page or a section is created or reworked. A web copywriter does not arrange what the client said: they find what makes this visitor take the step the page is for (buy, book, commission, read on), say it in words the visitor has not read on ten other pages, and put what supports it beside each claim. The user's answers (step 1) are your material, never your copy: a sentence lifted from an answer is a transcription.

## The content file

`design/content/<page>.md`, one per page, written in the user's language: it is their document. They read it, change it, and say yes to it; the page is then built from it word for word. It holds every sentence and label a visitor reads outside the data of a view (the rest is built from it), and no layout, no component and no technical word. A label (`assumed`, `chosen for you`, `none yet`) follows its item here as it does in `plan.md`.

```
# <Page>: content
Status: draft <n>, <what you wait for> | agreed on <date> | not shown to the user
## Least sure of        two or three lines: where you want their eye first
## Who reads, and what the page must obtain
## The angle            the one kept, in two lines; the two set aside, a line each, with what each would change
## The headings, in order        nothing but the headings, as a list
## Sections
### <n>. <its job in the argument, in plain words>      numbered as `probe` will: the header alone is 1
Heading:   <the one kept>          (the first screen: the three that survived)
Text:      <every sentence, as it will be on the page>
Action:    <the label, and what happens next>
Shown:     <the view: what is in it, its medium and where it comes from (their file; or missing, then as they chose: a stand-in to replace, or left out), its sample data marked as sample>
Moves:     <what the visitor watches happen, in plain words; "nothing" when nothing does>
Rests on:  <the fact of theirs each claim uses; `sample` or `none yet` where there is none>
Question:  <only where they must decide>
## Main action and pages    the one action, one secondary at most; the site's pages in a line
## The signature            the brand's one visual idea, in their words
## Left out, and why
## Missing facts            by group, the choice you recommend (`user-gates.md`)
## Needed from you          what they must decide or provide, as a list
```

Your own trace is `.udixio/copy/<page>.md`, in English with the copy quoted: the angles, every heading you wrote, what you struck and why, the two readings. Write it as you go: a list you only thought of was not written.

## The method, in this order

1. **The angle before any section.** From the facts step 1 obtained, once its last round is answered, write three angles. An angle is the visitor it speaks to, the moment they come from, the one promise of what they get here, and what the page shows of it. The promise is an outcome in the visitor's life (what changes in their week, their money, their evening), never a list of what the offer contains: the contents are how it is kept. Two angles that give the same first screen are one angle. An angle is a promise about the whole of what the page offers (the company, the place or the person on a home page, the product on a product page), which each section then proves through one case: a promise that only one part of it keeps is a section, not the angle, and a visitor who leaves after the first screen knows what they gain and from whom. Rank them by what is at stake for the person the page speaks to, the largest first: what they gain or lose (money, customers, time, an occasion that will not come back), then a risk they avoid, and only then convenience. The page leads with the largest stake the user's facts support, said to the one the page is for; a smaller one leads only when nothing larger is true. An angle whose proof would be sample content, or a fact the user could not give, does not lead: a visitor is not convinced by an example. It is set aside, with the fact that would bring it back in "Needed from you". Recommend one, and say what it gives up.
2. **A heading is chosen among many.** A first-screen heading is read in one glance: one idea, about ten words; what it cannot hold goes to the lead and to the view. Write at least ten, spread over these starts: the result, the moment the visitor feels it, what they stop doing, what they fear, the proof, what changes for the people the visitor answers to, serves or brings along. Then strike:
   - what a competitor could put on their page unchanged, a general sentence with a figure or a name of theirs set on it included: the fact is the claim, never its ornament;
   - what is cast in a mould: swap its nouns for another trade's and it still reads, so the reader knows its shape before its words;
   - what states a number, a duration or a comparison the company did not give as a measured fact. A figure or a claim someone else made (a customer in a meeting, a study) is quoted as theirs, never asserted by the page;
   - what a reader who does not know the company cannot take in on the first reading;
   - what the visitor would agree with and learn nothing from.
     Three that survive go to the user, the one you recommend first. Fewer than three survive: write more, do not lower the bar; after three rounds, keep the best and name its weakness in "Least sure of". For each other section, write three and keep one.
3. **The page reads through its headings.** Read the list of headings alone, in order: a visitor who reads nothing else gets the whole of what the page says, each heading says what the one before did not, and makes the next one wanted. A heading that names a topic ("Features", "Security") says nothing: it states what the visitor gets or learns.
4. **The text.** Each sentence gives the visitor one fact, in their own words. A claim stands beside what proves it: a figure the user gave, a named person's result or word, the view. Every claim, every item shown and every step described is a fact the user gave: what they did for a named client, how their work goes, what their product does. One they did not give is never written as theirs: it was a question (SKILL.md, step 1), and unanswered it is left out, or shown as sample marked as such when it only illustrates. An adjective or an adverb doing a proof's job is cut. The lead adds to the heading, never rephrases it. The order of the sections is the visitor's way to the goal (SKILL.md, step 2).
5. **Two readings.** First as the visitor the page is for, who has already read the pages of others of this kind: at each heading, "so what?" and "who says so?". Then as an editor who must cut a third: what goes first? Rewrite, then fill "Least sure of".
6. **A fresh check.** Have the file read as [content-check.md](content-check.md) describes, and fix every finding. A draft you would not defend line by line is not shown.

## Working on it with the user

The message that hands the file over is the content gate's (`user-gates.md`): short, what they must decide first. With a user present, end your turn there; working alone, go on (SKILL.md, Working alone).

- At each of their answers, read the file again first: they may have changed it. Their own wording goes in as they wrote it. A remark that leaves the rewriting to you ("this heading is weak", "I don't see why this section is here") is work for you, through the method again from the step it touches, never a patch of one word.
- Say in two lines what changed, raise the draft number, and ask again.
- The file is agreed when they say yes to it as it stands. A yes with their own wording is a yes once that wording is in. A remark that leaves the rewriting to you is not a yes. On a yes, the first of the first screen's three headings stands unless they name another, and the file then holds only that one.
- Later, a section is added or reworked, by them or by you: its entry is rewritten here first, and agreed, before any code changes; its `Motion` line in `plan.md` follows. Wording they agreed is never changed silently: the rewording you would make is a question.

## The copy test

Applied to each line as it is written here, and when the built copy is read (`build.md`, The copy); once the file is agreed, a line that fails is built as agreed and put as a question. It judges the copy that argues: headings, leads, rows, figures, captions. Each tells one of the people the page is for something they gain, or settles a doubt they have, with a fact the user gave, and adds to what the element before it said. What only names what exists, says what the company is, or repeats its neighbour is rewritten from step 1's facts, or cut: a visitor reads on only while each line gives them something new for themselves. It does not judge what a visitor needs to act or to find their way, nor what must be there: navigation, the labels of controls and forms, names, legal text, an action repeated where the visitor decides. The test adds no fact and no consequence the user did not give.
