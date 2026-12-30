# SEO011 — practice pages a crawler can read

## Why
On 29 Dec 2026 Search Console listed 166 pages not indexed, 66 of them "Crawled - currently not indexed". Every sitemap URL returned 200 with a self canonical and no noindex, so the cause was content. Practice chapter pages sent only question 1 of the set: about 235 words on a quant chapter and 310 on DILR. The other questions render in the browser after load. The daily challenge sent only "Loading…" and was in the sitemap, with "StudyNaksha" twice in its title.

## What
- `PracticeQuestionList` renders every question of the set, with its options, below the player, each row folded. Used on Quant and VARC chapter pages (rows link to `?q=N`, which the player opens) and on DILR set and RC passage pages. Answers and explanations stay behind the player's Check answer, as before.
- The daily challenge leaves the sitemap (Daily Dose links to it) and its title loses the doubled suffix.

## Acceptance
- A quant chapter page's HTML contains all its question texts.
- `sitemap.xml` has no `/cat-prep/daily-dose/challenge`.
