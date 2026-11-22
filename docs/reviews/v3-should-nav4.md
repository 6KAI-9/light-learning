# Review: v3 SHOULD pass, NAV-4 "How we decide" (row 65)

Reviewer, Sun 22 Nov 2026. Specs written before the app; they pass against app's `5509303` (4 of 4).

`tests/e2e/how-we-decide.spec.ts` proves: the page at `/how-we-decide`, reached from the footer link, has the six headings in the order FEATURES_V3 NAV-4 lists the content (where the rules come from, one rule word for word, two people check every rule, what "Near" and "Need info" mean, what the AI does, what stays on the phone), each with its pack sentence; the example is a real condition of the active pack (`data-condition`), its quote equals the pack's own `source.quote` for that condition, and its link's href equals the pack's `source.url`; the quote is never translated (the Hindi page shows the same quote with no fixture Hindi marker, ENG-5) while the link's label is an ordinary pack item in the page's language; the page opens after a reload with the network off and with the preview server stopped.

Spec fault (mine, fixed, not weakened): the first version compared the Hindi page's link name with the English item; the label is a pack item and follows the page's language, only the quote must stay untranslated. Found by app.

Not proved: which condition is the example (the spec accepts any real pack condition; app picks the first of the first opportunity); that the sentences are accurate for the real pack (content, Kaustav's review); the quote's source link actually opens (needs a network and the official site).
