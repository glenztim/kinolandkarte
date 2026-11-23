import { useCallback, useState } from "react";

/** Tracks an element's content height (px) via ResizeObserver; 0 until measured. */
export function useElementHeight() {
  const [height, setHeight] = useState(0);

  const ref = useCallback((node: HTMLElement | null) => {
    if (!node) return;
    setHeight(node.clientHeight);
    const observer = new ResizeObserver(() => setHeight(node.clientHeight));
    observer.observe(node);
    // React 19 ref callbacks may return a cleanup function.
    return () => observer.disconnect();
  }, []);

  return [ref, height] as const;
}
