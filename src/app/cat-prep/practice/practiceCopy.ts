// practiceCopy — titles and h1s for the practice pages, so metadata, JSON-LD and heading say the same thing
//
// These are CAT-level practice questions, not past-paper ones, so no title here may call them previous
// year questions; the real past-paper questions have their own pages.

const TITLE_TAIL = "with Solutions";

export function practiceChapterTitle(chapterName: string): string {
  return `CAT ${chapterName} Practice Questions ${TITLE_TAIL}`;
}

export function practiceChapterHeading(chapterName: string): string {
  return `${chapterName} practice questions`;
}

export function dilrSetTitle(chapterName: string, setNumber: number | string): string {
  return `CAT DILR ${chapterName} Practice Set ${setNumber} ${TITLE_TAIL}`;
}

export function dilrSetHeading(chapterName: string, setNumber: number): string {
  return `${chapterName} practice set ${setNumber}`;
}

export function rcPassageTitle(passageNumber: number | string): string {
  return `CAT Reading Comprehension Practice Passage ${passageNumber} ${TITLE_TAIL}`;
}

export function rcPassageHeading(passageNumber: number): string {
  return `Reading comprehension passage ${passageNumber}`;
}
