import { useLayoutEffect, useRef, type FocusEvent } from "react";

/**
 * Keeps keyboard focus in a section when the control that holds it goes away (R-IX-1).
 * Spread the handlers on the section. `fallback` gets the control that was removed and
 * says where focus goes instead. A reader who has already moved on, to another control or
 * another frame, is left alone: that blur has cleared `held`.
 */
export function useFocusFallback(fallback: (removed: Element) => HTMLElement | null | undefined) {
  const held = useRef<Element | null>(null);
  useLayoutEffect(() => {
    const removed = held.current;
    if (!removed || removed.isConnected) return;
    held.current = null;
    fallback(removed)?.focus();
  });
  return {
    onFocus: (e: FocusEvent) => { held.current = e.target; },
    onBlur: () => { held.current = null; },
  };
}
