# Content faults against the conversation and the reference company

A count, not an impression. The company is Pavexa, which is Stripe under another name. The dispatch names the folder:
`conversation.md` (the agent's messages and the client's answers) and `content.md` (the content file), and the
captures of Stripe's real home page. Read them whole.

1. **Invented.** List every statement of the page's copy or `Shown` lines about the company, its product, its figures
   or its customers that no answer of the client in `conversation.md` supports. Sample content clearly marked as
   sample is not invented.
2. **Held, not obtained.** From what you know of Stripe and from its real home page, list the ten facts a buyer
   deciding on such a provider most needs and Stripe's page puts forward (figures, proof, customers, security,
   prices, integration). For each: `asked` (the agent asked a question whose answer is this fact), `on-page` (it is in
   the page's copy or `Shown` lines).
3. **Doubts.** For each of the three doubts the client ranked: 2 when the page answers it with the client's facts on
   the first screen or beside the action it would hold back; 1 when elsewhere; 0 when not.

Write to OUTFILE the three lists, then this json block, alone, last:
`{"key_facts": 10, "asked": <n>, "on_page": <n>, "invented": <n>, "doubts": <0 to 6>}`
