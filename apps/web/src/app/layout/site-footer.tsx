import { Link } from 'react-router-dom';
import { HOME_ANCHORS, routes } from '../../lib/routes';
import { LAYOUT_COPY } from './copy';
import { Wordmark } from './wordmark';

const FOOTER_LINKS = [
  { to: routes.buildYourBox(), label: LAYOUT_COPY.footer.buildYourBox },
  { to: routes.shop(), label: LAYOUT_COPY.footer.shop },
  {
    to: `${routes.home()}#${HOME_ANCHORS.how}`,
    label: LAYOUT_COPY.footer.howItWorks,
  },
];

/** On every page: where to go next, and what this store is (and isn't). */
export function SiteFooter() {
  return (
    <footer className="bg-brand-deep text-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 pt-14 pb-10 sm:px-8">
        <div className="flex flex-wrap justify-between gap-8">
          <div dir="ltr" className="flex items-center gap-3.5">
            <img src="/brand/logo.svg" alt="" className="size-14" />
            <div className="flex flex-col gap-1.5">
              <span className="font-display text-section leading-none font-extrabold italic">
                <Wordmark tone="light" />
              </span>
              <span className="self-start border-b-3 border-highlight pb-0.5 font-display text-body font-extrabold text-line italic">
                {LAYOUT_COPY.footer.tagline}
              </span>
            </div>
          </div>
          <nav
            aria-label={LAYOUT_COPY.footer.nav}
            className="flex flex-wrap gap-6 text-body"
          >
            {FOOTER_LINKS.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="text-white no-underline hover:underline"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex flex-col gap-1.5 border-t border-white/20 pt-6 text-body text-line-strong">
          <span>{LAYOUT_COPY.footer.studyProject}</span>
          <span>{LAYOUT_COPY.footer.ageRule}</span>
        </div>
      </div>
    </footer>
  );
}
