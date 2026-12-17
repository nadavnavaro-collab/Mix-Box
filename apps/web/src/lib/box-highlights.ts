import { type BoxDetail, BoxGroup, ContentUnit } from '@mixbox/contracts';

/** What the explanation sentence names: the games and the totals by kind. */
export interface BoxHighlights {
  games: string[];
  /** Litres of everything to drink. */
  drinksLitres: number;
  /** Kilograms of snacks. */
  snacksKg: number;
  /** Kilograms of the essentials sold by weight (the ice). */
  iceKg: number;
}

/** Every item of the packed box, the lines' items only (options are not in it). */
const itemsOf = (box: Pick<BoxDetail, 'lines'>) =>
  box.lines.flatMap((line) => line.items);

const sum = (
  box: Pick<BoxDetail, 'lines'>,
  group: BoxGroup,
  unit: ContentUnit,
) =>
  itemsOf(box)
    .filter((item) => item.group === group && item.content.unit === unit)
    .reduce((total, item) => total + item.content.amount, 0);

/** One decimal at most, so 10.5 L and 7 kg read naturally. */
const round = (value: number) => Math.round(value * 10) / 10;

/**
 * Sums the packed box for its explanation, from each line's own content
 * (BoxItem.content): nothing here decides a quantity or a price.
 */
export function boxHighlights(box: Pick<BoxDetail, 'lines'>): BoxHighlights {
  return {
    games: [
      ...new Set(
        itemsOf(box)
          .filter((item) => item.group === BoxGroup.GAMES)
          .map((item) => item.productName),
      ),
    ],
    drinksLitres: round(sum(box, BoxGroup.DRINKS, ContentUnit.ML) / 1000),
    snacksKg: round(sum(box, BoxGroup.SNACKS, ContentUnit.G) / 1000),
    iceKg: round(sum(box, BoxGroup.ESSENTIALS, ContentUnit.G) / 1000),
  };
}
