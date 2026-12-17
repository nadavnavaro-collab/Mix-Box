export type PageTitleProps = {
  title: string;
  subtitle?: string;
};

/** The page heading: one size and spacing on every page. */
export function PageTitle({ title, subtitle }: PageTitleProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <h1 className="m-0 text-headline font-extrabold sm:text-display">
        {title}
      </h1>
      {subtitle && <p className="m-0 text-lead text-ink-soft">{subtitle}</p>}
    </div>
  );
}
