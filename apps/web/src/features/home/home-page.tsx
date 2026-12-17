import { Benefits } from './components/benefits';
import { CategoryChips } from './components/category-chips';
import { Hero } from './components/hero';
import { HowItWorks } from './components/how-it-works';
import { InfoCards } from './components/info-cards';
import { OurStory } from './components/our-story';
import { PopularBoxes } from './components/popular-boxes';
import { BUILD_OPTIONS, CATEGORY_CHIPS } from './constants';
import { usePopularBoxes } from './hooks';
import type { PopularBoxesState } from './popular-boxes-state';

/** Route `/`: the boxes come from the API; the rest is the page's own copy. */
export function HomeRoute() {
  const boxes = usePopularBoxes();
  return <HomePage boxes={boxes.state} onRetryBoxes={boxes.retry} />;
}

export type HomePageProps = {
  boxes: PopularBoxesState;
  onRetryBoxes: () => void;
};

export function HomePage({ boxes, onRetryBoxes }: HomePageProps) {
  return (
    <>
      <Hero />
      <Benefits />
      <PopularBoxes state={boxes} onRetry={onRetryBoxes}>
        <CategoryChips categories={CATEGORY_CHIPS} />
      </PopularBoxes>
      <HowItWorks buildOptions={BUILD_OPTIONS} />
      <InfoCards />
      <OurStory />
    </>
  );
}
