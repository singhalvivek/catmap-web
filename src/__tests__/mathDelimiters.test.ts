// mathDelimiters.test — lone $$ formulas become inline \(…\); runs of formulas stay display math
import { describe, expect, it } from "vitest";
import { inlineLoneMath } from "../lib/mathDelimiters";

describe("inlineLoneMath", () => {
  it("leaves text without $$ untouched, including single-dollar math", () => {
    expect(inlineLoneMath("Find $x$ if x > 2")).toBe("Find $x$ if x > 2");
  });

  it("makes a formula inside a sentence inline", () => {
    expect(inlineLoneMath("Let $$x, y,$$ and $$z$$ be real numbers")).toBe("Let \\(x, y,\\) and \\(z\\) be real numbers");
  });

  it("makes a lone formula inline, as in an option", () => {
    expect(inlineLoneMath("$$3$$")).toBe("\\(3\\)");
  });

  it("keeps a run of formulas separated only by spaces as display math", () => {
    const text = "satisfying $$4(x^2+y^2+z^2)=a,$$ $$4(x-y-z)=3+a$$ Then a equals";
    expect(inlineLoneMath(text)).toBe(text);
  });

  it("handles a sentence formula followed by a run of steps", () => {
    expect(inlineLoneMath("We know $$a=2$$, so $$b=3$$ $$c=4$$")).toBe("We know \\(a=2\\), so $$b=3$$ $$c=4$$");
  });
});
