// mathTypeset — typesets an element's "$$…$$" LaTeX once MathJax is ready, one call at a time
//
// MathJax loads lazily (layout.tsx), so an element can mount before it exists: its first pass over the document then
// covers what was in the page at that moment, and anything that arrived a beat later stayed raw for good. Calls made
// together also overlap, which MathJax 3 does not handle; queued one after another, each element is typeset.

type MathJaxInstance = {
  typesetPromise?: (els: HTMLElement[]) => Promise<void>;
  startup?: { promise?: Promise<void> };
};

const READY_POLL_MS = 200;
const READY_GIVE_UP_MS = 20_000;

let queue: Promise<void> = Promise.resolve();

const mathJax = () => (window as Window & { MathJax?: MathJaxInstance }).MathJax;

function enqueue(el: HTMLElement, mjax: MathJaxInstance & { typesetPromise: NonNullable<MathJaxInstance["typesetPromise"]> }) {
  queue = queue
    .then(() => mjax.startup?.promise)
    .then(() => (el.isConnected ? mjax.typesetPromise([el]) : undefined))
    .catch(() => undefined);
}

/** Typesets `el` now if MathJax is ready, or as soon as it is (up to READY_GIVE_UP_MS); returns a cancel for unmount. */
export function typesetMath(el: HTMLElement): () => void {
  const ready = () => {
    const mjax = mathJax();
    if (typeof mjax?.typesetPromise !== "function") return false;
    enqueue(el, { ...mjax, typesetPromise: mjax.typesetPromise.bind(mjax) });
    return true;
  };
  if (ready()) return () => undefined;
  const started = Date.now();
  const timer = window.setInterval(() => {
    if (ready() || Date.now() - started > READY_GIVE_UP_MS) window.clearInterval(timer);
  }, READY_POLL_MS);
  return () => window.clearInterval(timer);
}
