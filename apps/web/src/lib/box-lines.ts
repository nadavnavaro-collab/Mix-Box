import {
  type BoxDetail,
  BoxGroup,
  type BoxLine,
  type BoxQuoteLineRequest,
  DEFAULT_PARTICIPANTS,
  MIN_PARTICIPANTS,
} from '@mixbox/contracts';

/** The core groups in the order the box shows them. */
export const GROUP_ORDER: BoxGroup[] = [
  BoxGroup.DRINKS,
  BoxGroup.SNACKS,
  BoxGroup.GAMES,
  BoxGroup.ESSENTIALS,
];

/**
 * The count in the URL, or the default when it is missing or not one the
 * API takes (a whole number from 2 up), so a hand-edited link still opens.
 */
export function parseParticipants(value: string | undefined): number {
  const count = Number(value);
  return Number.isInteger(count) && count >= MIN_PARTICIPANTS
    ? count
    : DEFAULT_PARTICIPANTS;
}

export interface GroupView {
  group: BoxGroup;
  lines: BoxLine[];
}

/** Every core group, in order, with its lines; a group with none stays, so it can say so. */
export const groupLines = (box: Pick<BoxDetail, 'lines'>): GroupView[] =>
  GROUP_ORDER.map((group) => ({
    group,
    lines: box.lines.filter((line) => line.group === group),
  }));

/**
 * A size appears once in a box, since the API refuses the same variant
 * twice; a line that lands on a size already there adds to its packages.
 */
export const mergeSameVariant = (
  lines: BoxQuoteLineRequest[],
): BoxQuoteLineRequest[] =>
  lines.reduce<BoxQuoteLineRequest[]>((merged, { variantId, packages }) => {
    const existing = merged.find((other) => other.variantId === variantId);
    return existing
      ? merged.map((other) =>
          other === existing
            ? { ...other, packages: other.packages + packages }
            : other,
        )
      : [...merged, { variantId, packages }];
  }, []);

/**
 * A packed box as request lines (`POST /box-quote`, `POST /cart/boxes`):
 * every item, as it was packed.
 */
export const linesOf = (box: Pick<BoxDetail, 'lines'>): BoxQuoteLineRequest[] =>
  mergeSameVariant(
    box.lines.flatMap((line) =>
      line.items.map((item) => ({
        variantId: item.variant.id,
        packages: item.packages,
      })),
    ),
  );
