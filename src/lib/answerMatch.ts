// answerMatch — grading one practice answer against its key; pure, shared by the players and the server-side answer log

// Recorded as the correct answer when a question's key is missing from the source data: it
// locks the question as checked without matching any real option, number or sequence.
export const NO_ANSWER_SENTINEL = "—";

function roundTo2dp(n: number): number {
  return Math.round(n * 100) / 100;
}

// An option letter or jumble sequence must match exactly; a typed (TITA) number matches when
// it rounds to the key at 2 decimals, so "12" is right for a key of "12.0".
export function answersMatch(given: string, key: string): boolean {
  if (given === key) return true;
  const g = parseFloat(given);
  const k = parseFloat(key);
  return !Number.isNaN(g) && !Number.isNaN(k) && roundTo2dp(g) === roundTo2dp(k);
}
