# DOC002 — MIT licence for the source code

## Goal
The site, the README and the GitHub description call StudyNaksha open source, but the repository had no `LICENSE` file. Without one, the code is all rights reserved by default and nobody else may legally reuse it. This item adds the MIT licence for the code.

## Decisions
1. **MIT, code only.** The licence file covers the source code. The README says so in one sentence and names what it does not cover: past-paper questions and other third-party material the site reproduces or links to. The exam questions are not the author's to license, so no content licence (such as a Creative Commons one) is applied to them.
2. **Holder and year.** `Copyright (c) 2026 Vivek Agarwal`, the name on the repository's commits. The holder line is the owner's to confirm before merge.
3. **Standard text.** The MIT text is used unmodified, so GitHub recognises it and shows the licence in the repository sidebar.
4. **No `license` field in `package.json`.** The package is `private`, and the file is what GitHub and readers use.

## Files affected
- `LICENSE` — **new**.
- `README.md` — a License section.
- `planning/00-index.md`.

## Acceptance criteria
- [ ] `LICENSE` holds the standard MIT text with the holder line above.
- [ ] GitHub shows "MIT License" for the repository after merge.
- [ ] The README License section states that it covers the code only.

## Test plan
- After merge, check the repository sidebar and `gh repo view --json licenseInfo`.

## Out of scope
- A content licence for lessons or explanations.
- Contributor agreements, and relicensing of any contribution made before this file existed.
