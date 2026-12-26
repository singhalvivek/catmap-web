// mathTypeset.test — typesetting waits for MathJax to load, runs one call at a time and skips elements already gone
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Win = { MathJax?: { typesetPromise?: (els: HTMLElement[]) => Promise<void> }; setInterval: typeof setInterval; clearInterval: typeof clearInterval };

const el = (connected = true) => ({ isConnected: connected }) as HTMLElement;
const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

async function load() {
  vi.resetModules();
  return import("@/app/cat-prep/lib/mathTypeset");
}

describe("typesetMath", () => {
  let win: Win;
  beforeEach(() => {
    vi.useFakeTimers();
    win = { setInterval, clearInterval };
    vi.stubGlobal("window", win);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("waits for MathJax to load, then typesets the element", async () => {
    const { typesetMath } = await load();
    const target = el();
    typesetMath(target);
    const typesetPromise = vi.fn(() => Promise.resolve());
    await vi.advanceTimersByTimeAsync(1000);
    win.MathJax = { typesetPromise };
    await vi.advanceTimersByTimeAsync(250);
    await flush();
    expect(typesetPromise).toHaveBeenCalledWith([target]);
  });

  it("runs calls one after another, never overlapping", async () => {
    const { typesetMath } = await load();
    let release: () => void = () => undefined;
    const typesetPromise = vi.fn(
      (els: HTMLElement[]) => (els[0] === first ? new Promise<void>((r) => (release = r)) : Promise.resolve()),
    );
    win.MathJax = { typesetPromise };
    const first = el();
    const second = el();
    typesetMath(first);
    typesetMath(second);
    await flush();
    expect(typesetPromise).toHaveBeenCalledTimes(1);
    release();
    await flush();
    expect(typesetPromise).toHaveBeenLastCalledWith([second]);
  });

  it("skips an element that left the page while it waited", async () => {
    const { typesetMath } = await load();
    const typesetPromise = vi.fn(() => Promise.resolve());
    win.MathJax = { typesetPromise };
    typesetMath(el(false));
    await flush();
    expect(typesetPromise).not.toHaveBeenCalled();
  });

  it("stops waiting when cancelled on unmount", async () => {
    const { typesetMath } = await load();
    const cancel = typesetMath(el());
    cancel();
    const typesetPromise = vi.fn(() => Promise.resolve());
    win.MathJax = { typesetPromise };
    await vi.advanceTimersByTimeAsync(1000);
    await flush();
    expect(typesetPromise).not.toHaveBeenCalled();
  });
});
