import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ? 'auto'
    : 'smooth';

/**
 * The router changes the URL on a `/#how` link but never scrolls, so the
 * shell does it: on each navigation with a hash, to the element with that id.
 * A section the page renders a moment later gets one more try, on the next
 * frame.
 */
export function useScrollToHash() {
  const { hash, key } = useLocation();

  useEffect(() => {
    if (!hash) return;
    const scroll = () => {
      const target = document.getElementById(hash.slice(1));
      target?.scrollIntoView({ behavior: scrollBehavior() });
      return target !== null;
    };
    if (scroll()) return;
    const frame = requestAnimationFrame(scroll);
    return () => cancelAnimationFrame(frame);
  }, [hash, key]);
}
