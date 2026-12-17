import { routes, HOME_ANCHORS } from '../../../../lib/routes';
import { Button } from '../../../../ui/button';
import { ButtonLink } from '../../../../ui/button-link';
import { HERO_MEDIA } from '../../constants';
import { HOME_COPY } from '../../copy';
import { useHeroVideo } from '../../hooks';
import { ICONS } from '../icons';

/**
 * The opening: a looping muted video behind the promise and the two ways in.
 * Small screens get the poster only (no 5 MB download on a phone).
 */
export function Hero() {
  const video = useHeroVideo();
  const copy = HOME_COPY.hero;

  return (
    <section
      aria-label={copy.label}
      className="relative flex min-h-140 items-center overflow-hidden rounded-hero bg-brand-deep bg-[url(/home/hero-poster.jpg)] bg-cover bg-center sm:min-h-160"
    >
      <video
        ref={video.ref}
        src={HERO_MEDIA.video}
        poster={HERO_MEDIA.poster}
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden="true"
        className="absolute inset-0 size-full object-cover max-sm:hidden"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-linear-to-l from-brand-deep/90 via-brand-deep/70 via-40% to-brand-deep/0 max-sm:to-brand-deep/60"
      />
      <div className="relative flex max-w-150 flex-col gap-7 px-6 py-20 sm:px-12 sm:py-24">
        <span
          dir="ltr"
          className="self-start border-b-3 border-highlight pb-0.5 font-display text-lead font-extrabold text-white italic"
        >
          {copy.tagline}
        </span>
        <h1 className="m-0 text-display leading-tight font-extrabold tracking-tight sm:text-hero">
          <span className="block text-white">{copy.titleTop}</span>
          <span className="block text-line-strong">{copy.titleBottom}</span>
        </h1>
        <p className="m-0 max-w-130 text-lead leading-relaxed text-line">
          {copy.text}
        </p>
        <div className="flex flex-wrap gap-3.5">
          <ButtonLink to={routes.buildYourBox()} size="lg">
            {copy.buildCta}
            {ICONS.arrow}
          </ButtonLink>
          <ButtonLink to={`#${HOME_ANCHORS.popular}`} variant="inverse" size="lg">
            {copy.readyCta}
          </ButtonLink>
        </div>
      </div>
      <Button
        variant="overlay"
        size="icon"
        onClick={video.toggle}
        aria-label={video.paused ? copy.playVideo : copy.pauseVideo}
        className="absolute bottom-6 left-6 flex size-11 items-center justify-center rounded-full max-sm:hidden"
      >
        {video.paused ? ICONS.play : ICONS.pause}
      </Button>
    </section>
  );
}
