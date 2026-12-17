import type {
  BoxDetail,
  BoxItem,
  BoxQuoteLineRequest,
} from '@mixbox/contracts';
import { linesOf, mergeSameVariant } from '../../lib/box-lines';

/**
 * The editor keeps only what the shopper chose: each size and how many
 * packages, the quote's own request lines. Everything else (group, name,
 * price) is read from the latest quote.
 */
export type EditedLines = BoxQuoteLineRequest[];

/** Each size's stock (`Variant.inStock`) as far as the editor knows it. */
export type Stock = ReadonlyMap<number, number>;

/**
 * The shopper's lines and the stock they must stay within. "A line never
 * exceeds its size's stock" is enforced once, on every state the reducer
 * returns (`withinStock`), so no action has to remember it (AC2).
 */
export type EditorState = { lines: EditedLines; stock: Stock };

/**
 * A line coming into the box with its size's stock (`Variant.inStock`, from
 * the quote or the product the shopper picked).
 */
export type IncomingLine = BoxQuoteLineRequest & { inStock: number };

/**
 * Actions that bring a size in carry its stock, which joins the stock the
 * editor knows; an action that brings in a sold-out size changes nothing.
 */
export type BoxEditorAction =
  | { type: 'setPackages'; variantId: number; packages: number }
  /** Another size of the same product, with the same packages. */
  | { type: 'changeSize'; variantId: number; to: number; inStock: number }
  /** Another product in place of this line, one package. */
  | { type: 'replace'; variantId: number; to: number; inStock: number }
  /**
   * The general move: take these sizes out and put these lines in (an
   * offered option makes up a short line's rest, sometimes with several items).
   */
  | { type: 'swap'; remove: number[]; add: IncomingLine[] }
  | { type: 'remove'; variantId: number }
  /** One package of a size; one more when it is already in the box. */
  | { type: 'add'; variantId: number; inStock: number }
  | { type: 'reset'; lines: EditedLines };

/**
 * The stock the packed box knows: each item's size and its other sizes, and
 * the same for the items of its offered options.
 */
export const stockOf = (box: BoxDetail): Stock =>
  new Map(
    box.lines
      .flatMap((line) => [
        ...line.items,
        ...line.options.flatMap((option) => option.items),
      ])
      .flatMap((item) => [item.variant, ...item.sizes])
      .map((size) => [size.id, size.inStock] as const),
  );

/**
 * The lines within the stock the editor knows: a line above it comes down to
 * it, a sold-out size leaves. The one rule for edits, the starting box and a
 * saved edit restored from the session. Sizes it knows nothing about stay as
 * they are; the quote still checks them.
 */
export function withinStock(lines: EditedLines, stock: Stock): EditedLines {
  const max = (line: BoxQuoteLineRequest) =>
    stock.get(line.variantId) ?? Infinity;
  if (lines.every((line) => line.packages <= max(line))) return lines;
  return lines.flatMap((line) => {
    const packages = Math.min(line.packages, max(line));
    return packages >= 1 ? [{ ...line, packages }] : [];
  });
}

/** The editor at the packed box (or at given lines), within its stock. */
export const editorStateOf = (
  box: BoxDetail,
  lines: EditedLines = linesOf(box),
): EditorState => {
  const stock = stockOf(box);
  return { stock, lines: withinStock(lines, stock) };
};

/** Fewer than one package is a removal, which asks first (`lastOfGroup`). */
const isPackageCount = (packages: number) =>
  Number.isInteger(packages) && packages >= 1;

/** Takes `remove` out and puts `add` in where the first removed line was. */
function swap(
  lines: EditedLines,
  remove: number[],
  add: BoxQuoteLineRequest[],
): EditedLines {
  if (!add.every((line) => isPackageCount(line.packages))) return lines;
  const at = lines.findIndex((line) => remove.includes(line.variantId));
  const kept = lines.filter((line) => !remove.includes(line.variantId));
  // Keep the order the shopper sees: the new lines take the old one's place
  const index = at === -1 ? kept.length : at;
  return mergeSameVariant([
    ...kept.slice(0, index),
    ...add,
    ...kept.slice(index),
  ]);
}

const packagesOf = (lines: EditedLines, variantId: number) =>
  lines.find((line) => line.variantId === variantId)?.packages;

/** The plain edit, before the stock: merging sums without capping. */
function applyEdit(lines: EditedLines, action: BoxEditorAction): EditedLines {
  switch (action.type) {
    case 'setPackages':
      if (!isPackageCount(action.packages)) return lines;
      return lines.map((line) =>
        line.variantId === action.variantId
          ? { ...line, packages: action.packages }
          : line,
      );
    case 'changeSize': {
      const packages = packagesOf(lines, action.variantId);
      return packages === undefined
        ? lines
        : swap(lines, [action.variantId], [{ variantId: action.to, packages }]);
    }
    case 'replace':
      return packagesOf(lines, action.variantId) === undefined
        ? lines
        : swap(
            lines,
            [action.variantId],
            [{ variantId: action.to, packages: 1 }],
          );
    case 'swap':
      return swap(lines, action.remove, action.add);
    case 'remove':
      return lines.filter((line) => line.variantId !== action.variantId);
    case 'add':
      return mergeSameVariant([
        ...lines,
        { variantId: action.variantId, packages: 1 },
      ]);
    case 'reset':
      return action.lines;
  }
}

/** The sizes an action brings in, with the stock it carries for each. */
const incomingStock = (action: BoxEditorAction): [number, number][] => {
  switch (action.type) {
    case 'changeSize':
    case 'replace':
      return [[action.to, action.inStock]];
    case 'add':
      return [[action.variantId, action.inStock]];
    case 'swap':
      return action.add.map((line) => [line.variantId, line.inStock]);
    case 'setPackages':
    case 'remove':
    case 'reset':
      return [];
  }
};

/** The known stock with what the action brings in (its stock is the latest). */
const withIncomingStock = (stock: Stock, incoming: [number, number][]) =>
  incoming.every(([id, inStock]) => stock.get(id) === inStock)
    ? stock
    : new Map([...stock, ...incoming]);

const sameLines = (a: EditedLines, b: EditedLines) =>
  a.length === b.length &&
  a.every(
    (line, i) =>
      line.variantId === b[i].variantId && line.packages === b[i].packages,
  );

/**
 * The box after one edit, always within the stock it knows. An action that
 * brings in a sold-out size changes nothing (rather than dropping the line).
 */
export function boxEditorReducer(
  state: EditorState,
  action: BoxEditorAction,
): EditorState {
  const incoming = incomingStock(action);
  if (incoming.some(([, inStock]) => inStock < 1)) return state;
  const stock = withIncomingStock(state.stock, incoming);
  const edited = withinStock(applyEdit(state.lines, action), stock);
  const lines = sameLines(edited, state.lines) ? state.lines : edited;
  if (stock === state.stock && lines === state.lines) return state;
  return { stock, lines };
}

/**
 * Whether removing this item would leave its core group empty in the priced
 * box (the quote's items, which are what the shopper sees).
 */
export const lastOfGroup = (items: BoxItem[], variantId: number): boolean => {
  const item = items.find((other) => other.variant.id === variantId);
  return (
    item !== undefined &&
    !items.some(
      (other) => other.variant.id !== variantId && other.group === item.group,
    )
  );
};
