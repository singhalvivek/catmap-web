// sectionedTest — the localStorage key prefix of each timed sectioned test's saved results and drafts

export const SECTIONED_TEST_PREFIX = {
  dailyChallenge: "dc",
  pyqMock: "pyq_mock",
} as const;

export type SectionedTestPrefix = (typeof SECTIONED_TEST_PREFIX)[keyof typeof SECTIONED_TEST_PREFIX];
