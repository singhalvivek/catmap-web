// localStorageKeys — removes every localStorage key that matches, for the stores that clear whole groups of keys
export function removeLocalStorageKeys(matches: (key: string) => boolean): void {
  try {
    Object.keys(localStorage)
      .filter(matches)
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // storage unavailable: nothing is stored to remove
  }
}
