// learnerLessons — which syllabus subtopic pages (with their lesson videos and notes) teach each plan topic
//
// Ids are syllabus node ids in src/app/cat-prep/data.json. The first id is the page the plan opens; the rest are the
// topic's other lesson pages, counted for its video total. A topic missing here has no lesson page of its own.

export const TOPIC_LESSON_NODES: Record<string, number[]> = {
  percentages: [16],
  "profit-and-loss": [18],
  interest: [19],
  averages: [52],
  "ratio-and-proportion": [17],
  "mixtures-and-alligations": [20],
  "time-and-work": [21],
  "time-speed-distance": [22],
  "linear-equations": [10],
  "quadratic-equations": [11],
  "functions-and-graphs": [15, 71, 72],
  logarithms: [13, 12],
  progressions: [35],
  "algebra-other": [14, 70],
  "plane-geometry": [29, 28, 30, 31, 34],
  "coordinate-geometry": [32],
  mensuration: [33],
  "number-system": [73, 23, 27, 26, 24, 25, 74, 75, 76],
  "probability-and-combinatorics": [36, 37],
  "venn-diagrams": [51],

  puzzles: [45],
  arrangements: [41],
  "games-and-tournaments": [43],
  "routes-and-networks": [44],
  tables: [46],
  charts: [47, 48, 49],
  "di-venn-diagrams": [51],
  "di-basics": [39],

  "reading-comprehension": [64, 66, 67, 68, 65],
  "para-summary": [60],
  "para-jumbles": [61],
  "odd-one-out": [63],
  "sentence-placement": [62],
};
