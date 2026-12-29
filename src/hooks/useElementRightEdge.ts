import { useCallback, useState } from "react";

/**
 * Tracks how far an element reaches from its offset parent's left edge (px):
 * the width of the map strip it covers. 0 until measured.
 */
export function useElementRightEdge() {
  const [rightEdge, setRightEdge] = useState(0);

  const ref = useCallback((node: HTMLElement | null) => {
    if (!node) return;
    const measure = () => setRightEdge(node.offsetLeft + node.offsetWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return [ref, rightEdge] as const;
}
