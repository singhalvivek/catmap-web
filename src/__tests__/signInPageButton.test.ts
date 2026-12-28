// signInPageButton.test — the header finds the sign-in page's Google button while it is mounted, and none once it has gone (P018)
import { beforeEach, describe, expect, it, vi } from "vitest";
import { focusPageSignIn, registerPageSignIn } from "../app/cat-prep/components/signin/pageSignIn";

function fakeButton() {
  return { focus: vi.fn(), scrollIntoView: vi.fn() } as unknown as HTMLButtonElement & {
    focus: ReturnType<typeof vi.fn>;
    scrollIntoView: ReturnType<typeof vi.fn>;
  };
}

let forget: (() => void) | null = null;

beforeEach(() => {
  forget?.();
  forget = null;
});

describe("page sign-in button", () => {
  it("is not there when no sign-in page is showing", () => {
    expect(focusPageSignIn()).toBe(false);
  });

  it("brings the mounted button into view and focuses it", () => {
    const button = fakeButton();
    forget = registerPageSignIn(button);
    expect(focusPageSignIn()).toBe(true);
    expect(button.scrollIntoView).toHaveBeenCalledOnce();
    expect(button.focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it("is forgotten when the page unmounts", () => {
    registerPageSignIn(fakeButton())();
    expect(focusPageSignIn()).toBe(false);
  });

  it("keeps a newer page's button when an older one unmounts late", () => {
    const older = registerPageSignIn(fakeButton());
    const newer = fakeButton();
    forget = registerPageSignIn(newer);
    older();
    expect(focusPageSignIn()).toBe(true);
    expect(newer.focus).toHaveBeenCalled();
  });
});
