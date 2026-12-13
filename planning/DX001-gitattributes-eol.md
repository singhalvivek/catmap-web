# DX001 — Force LF line endings with .gitattributes

## Goal
`src/__tests__/crawlers.test.ts` ("lists a subtopic count per topic") passes on Linux CI but fails on Windows checkouts, because `core.autocrlf=true` writes `public/llms.txt` with CRLF and the test's `endsWith` check sees a trailing `\r`. Make a checkout identical on both.

## Change
Add `.gitattributes` with `* text=auto eol=lf`. Text files are LF in the working tree on every platform, independent of `core.autocrlf`. Binary files are untouched (`text=auto` detects them).

## Files affected
- `.gitattributes` (new)
- `planning/00-index.md`

## Acceptance criteria
- [ ] After a fresh checkout on Windows, `public/llms.txt` has LF endings and `npm test` passes in full.
- [ ] `git add --renormalize .` shows no content changes (the repository already stores LF).
- [ ] CI passes unchanged.

## Test plan
`git add --renormalize . && git status`, re-checkout `public/llms.txt`, `npm test`.
