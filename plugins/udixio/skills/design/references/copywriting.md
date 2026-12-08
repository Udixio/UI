# Writing the page: the copywriter's work

You write the page before you draw it, and whenever a page or a section is created or reworked. A web copywriter does not arrange what the client said: they find what makes this buyer want the thing, say it in words the buyer has not read on ten other pages, and put its proof beside each claim. The user's answers (step 1) are your material, never your copy: a sentence lifted from an answer is a transcription.

## The content file

`design/content/<page>.md`, one per page, written in the user's language: it is their document. They read it, change it, and say yes to it; the page is then built from it word for word. It holds no layout, no component and no technical word.

```
# <Page>: content
Status: draft <n>, <what you wait for> | agreed on <date>
## Least sure of        two or three lines: where you want their eye first
## Who reads, and what the page must obtain
## The angle            the one kept, in two lines; the two set aside, a line each, with what each would change
## The headings, in order        nothing but the headings, as a list
## Sections
### <n>. <its job in the argument, in plain words>
Heading:   <the one kept>          (the first screen: the three that survived)
Text:      <every sentence, as it will be on the page>
Action:    <the label, and what happens next>
Shown:     <the view: what is in it, its sample data marked as sample>
Moves:     <what the visitor watches happen, in plain words; "nothing" when nothing does>
Rests on:  <the fact of theirs each claim uses; "sample" or "missing" where there is none>
Question:  <only where they must decide>
## Left out, and why
## Needed from you
```

Your own trace is `.udixio/copy/<page>.md`, in English with the copy quoted: the angles, every heading you wrote, what you struck and why, the two readings. Write it as you go: a list you only thought of was not written.

## The method, in this order

1. **The angle before any section.** From step 1's facts, write three angles. An angle is the buyer it speaks to, the moment of their work it starts from, the one promise, and what the page shows to prove it. Two angles that give the same first screen are one angle. Recommend one, and say what it gives up.
2. **A heading is chosen among many.** For the first screen, write at least ten, each from another start: the result, the moment the buyer feels it, what they stop doing, what they fear, the proof, what they can now promise their own customers. Then strike:
   - what a competitor could put on their page unchanged;
   - what is cast in a mould: swap its nouns for another trade's and it still reads (a contrast of two terms, a list of three qualities, "all in one", a question, a promise of simplicity);
   - what states a number, a duration or a comparison the company did not give as a measured fact. What a customer says in a meeting is a quote: it is quoted as theirs, with their name when they agreed to it, never asserted by the page;
   - what the buyer would agree with and learn nothing from.
     Three that survive go to the user, the one you recommend first. Fewer than three survive: write more, do not lower the bar. For each other section, write three and keep one.
3. **The page reads through its headings.** Read the list of headings alone, in order: a buyer who reads nothing else gets the whole argument, each heading says what the one before did not, and makes the next one wanted. A heading that names a topic ("Features", "Security") says nothing: it states what the buyer gets or learns.
4. **The text.** Each sentence gives the buyer one fact, in the words of their own work. A claim stands beside what proves it: a figure the company gave, a named customer's result, the view. An adjective or an adverb doing a proof's job is cut. The lead adds to the heading, never rephrases it. The order of the sections is the order in which a buyer decides (SKILL.md, step 2).
5. **Two readings before the user sees anything.** First as the buyer who decides, with three competitors' pages open: at each heading, "so what?" and "who says so?". Then as an editor who must cut a third: what goes first? Rewrite, then fill "Least sure of". A draft you would not defend line by line is not shown.

## Working on it with the user

The message that hands the file over is short: its path, the angle you recommend and the two others in a line each, the three headings of the first screen, and what they must decide (`user-gates.md`, the content gate). Then end your turn.

- At each of their answers, read the file again first: they may have changed it. Their own wording goes in as they wrote it. A remark that leaves the rewriting to you ("this heading is weak", "I don't see why this section is here") is work for you, through the method again from the step it touches, never a patch of one word.
- Say in two lines what changed, raise the draft number, and ask again.
- The file is agreed when they say yes to it as it stands. A yes with their own wording is a yes once that wording is in. A remark that leaves the rewriting to you is not a yes.
- Later, a section is added or reworked, by them or by you: its entry is rewritten here first, and agreed, before any code changes. Wording they agreed is never changed silently: the rewording you would make is a question.

## The copy test

Applied to each line as it is written here, as it is built (its step 1 fact named in the section's log), and when the built copy is read (`section-method.md`, Finish). It judges the copy that argues: headings, leads, rows, figures, captions. Each tells one of the people the page is for something they gain, or settles a doubt they have, with a fact the user gave, and adds to what the element before it said. What only names what exists, says what the company is, or repeats its neighbour is rewritten from step 1's facts, or cut: a visitor reads on only while each line gives them something new for themselves. It does not judge what a visitor needs to act or to find their way, nor what must be there: navigation, the labels of controls and forms, names, legal text, an action repeated where the visitor decides. The test adds no fact and no consequence the user did not give.
