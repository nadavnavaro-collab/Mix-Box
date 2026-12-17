import type { BoxDetail } from '@mixbox/contracts';
import { groupLines } from '../../lib/box-lines';
import { BOX_COPY } from '../copy';
import { BoxItemRow } from '../box-item-row';
import { BoxNotice } from '../box-notice';
import { BoxSummary } from '../box-summary';
import { boxContentsVariants } from './constants';

export type BoxContentsProps = {
  box: BoxDetail;
  /** A newer count is loading. */
  busy?: boolean;
};

/** The packed box: header, one card per core group, then the price panel. */
export function BoxContents({ box, busy = false }: BoxContentsProps) {
  const copy = BOX_COPY.result;
  return (
    <section
      aria-labelledby="box-result"
      aria-busy={busy}
      className={boxContentsVariants({ busy })}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <div className="flex flex-wrap items-center gap-6 rounded-hero bg-surface p-6">
          <img
            src={box.imagePath}
            alt=""
            className="h-20 w-28 rounded-2xl bg-line object-contain"
          />
          <div className="flex min-w-60 flex-1 flex-col gap-2">
            <span className="text-body font-bold text-brand">{copy.ready}</span>
            <h2 id="box-result" className="m-0 text-heading font-extrabold">
              {copy.heading(box.title, box.participants)}
            </h2>
            <p className="m-0 text-lead leading-relaxed text-ink-body">
              {box.description}
            </p>
          </div>
        </div>

        {groupLines(box).map(({ group, lines }) => (
          <section
            key={group}
            aria-labelledby={`group-${group}`}
            className="flex flex-col gap-3 rounded-card border border-line px-6 py-5"
          >
            <h3 id={`group-${group}`} className="m-0 text-heading font-bold">
              {BOX_COPY.groups[group]}
            </h3>
            {lines.length === 0 && (
              <p className="m-0 text-body text-ink-soft">{copy.emptyGroup}</p>
            )}
            {lines.map((line, index) => (
              <div key={index} className="flex flex-col gap-2">
                <ul className="m-0 list-none p-0">
                  {line.items.map((item) => (
                    <li
                      key={item.variant.id}
                      className="border-t border-line py-3"
                    >
                      <BoxItemRow item={item} group={group} />
                    </li>
                  ))}
                </ul>
                {line.notices.map((notice) => (
                  <BoxNotice key={notice.kind} notice={notice} />
                ))}
              </div>
            ))}
          </section>
        ))}

        {box.notices.length > 0 && (
          <section
            aria-labelledby="box-notices"
            className="flex flex-col gap-2 rounded-card border border-line px-6 py-5"
          >
            <h3 id="box-notices" className="m-0 text-heading font-bold">
              {copy.noticesTitle}
            </h3>
            {box.notices.map((notice) => (
              <BoxNotice
                key={`${notice.kind}-${notice.productName}`}
                notice={notice}
              />
            ))}
          </section>
        )}
      </div>
      <BoxSummary regularTotal={box.regularTotal} price={box.price} />
    </section>
  );
}
