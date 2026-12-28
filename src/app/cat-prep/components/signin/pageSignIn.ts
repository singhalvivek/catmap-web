// pageSignIn — the Google button of the sign-in page on screen, if any, so the header's Sign in goes to it instead of opening a second sign-in over it (P018)

let pageButton: HTMLButtonElement | null = null;

/** A ref callback for the page's Google button: kept while it is mounted, forgotten after. */
export function registerPageSignIn(button: HTMLButtonElement | null): () => void {
  pageButton = button;
  return () => {
    if (pageButton === button) pageButton = null;
  };
}

/** Brings the page's Google button into view and focuses it; false when no sign-in page is showing. */
export function focusPageSignIn(): boolean {
  if (!pageButton) return false;
  pageButton.scrollIntoView({ block: "center" });
  pageButton.focus({ preventScroll: true });
  return true;
}
