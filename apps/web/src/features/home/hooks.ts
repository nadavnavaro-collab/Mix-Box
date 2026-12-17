import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { homeApi } from './api';
import { popularBoxesState } from './popular-boxes-state';
import { homeKeys } from './query-keys';

/** The ready-made boxes Home shows, as one state, and a retry. */
export function usePopularBoxes() {
  const boxes = useQuery({
    queryKey: homeKeys.boxes(),
    queryFn: ({ signal }) => homeApi.boxes({ signal }),
  });
  return {
    state: popularBoxesState(boxes),
    retry: () => void boxes.refetch(),
  };
}

const prefersReducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * The hero video: it plays muted on its own unless the visitor prefers
 * reduced motion, and the visitor can pause or resume it. A blocked autoplay
 * leaves it paused, so the button still tells the truth.
 */
export function useHeroVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(prefersReducedMotion);

  const play = useCallback(() => {
    const video = ref.current;
    if (!video) return;
    setPaused(false);
    void Promise.resolve(video.play()).catch(() => setPaused(true));
  }, []);

  // Play once on mount; reduced motion keeps the poster still
  useEffect(() => {
    if (!prefersReducedMotion()) play();
  }, [play]);

  const toggle = () => {
    if (!paused) {
      ref.current?.pause();
      setPaused(true);
      return;
    }
    play();
  };

  return { ref, paused, toggle };
}
