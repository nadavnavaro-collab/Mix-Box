import { BoxGroup } from '@mixbox/contracts';
import {
  type Part,
  cheapestMix,
  contentOf,
  packFromStock,
  takeAll,
  takeRegular,
  unitPrice,
} from './packing';
import { requiredAmount } from './quantity';
import { substituteCandidates } from './substitution';
import {
  type EngineProduct,
  type EngineRule,
  type EngineVariant,
  type PackInput,
  type PackNotice,
  type PackOption,
  type PackedBox,
  type PackedItem,
  type PackedLine,
  MAX_OPTIONS,
  PackNoticeKind,
} from './types';

interface Context extends PackInput {
  find: (id: number) => EngineProduct;
  /** Products the box already uses, so a substitute never doubles a line. */
  used: Set<number>;
}

/** Packages of one product. */
interface Fill {
  product: EngineProduct;
  parts: Part[];
  /** For a substitute: 0 = same subcategory, 1 = same category. */
  step?: number;
}

/** One complete way to fill a short line: what it adds after the kept part. */
interface Way {
  added: PackedItem[];
  /** The other product it brings in, if any. */
  substitute?: Fill;
  kind: PackNoticeKind;
}

const isEssential = (product: EngineProduct) =>
  product.group === BoxGroup.ESSENTIALS;

const itemsOf = ({ product, parts }: Fill): PackedItem[] =>
  parts.map(({ variant, packages }) => ({
    product,
    variant,
    packages,
    total: packages * variant.price,
  }));

const totalOf = (items: PackedItem[]) =>
  items.reduce((sum, item) => sum + item.total, 0);

const noticeOf = (
  kind: PackNoticeKind,
  product: EngineProduct,
  replacement?: EngineProduct,
): PackNotice => ({
  kind,
  productName: product.name,
  ...(replacement && { replacementName: replacement.name }),
});

/**
 * Every substitute the stock can cover, in step order (same subcategory,
 * then category) and, within a step, by the selection policy: lowest price
 * per unit, then id.
 */
function substitutesFor(
  product: EngineProduct,
  amount: number,
  context: Context,
): Fill[] {
  return substituteCandidates(product, context.catalog, context).flatMap(
    (step, index) =>
      step
        .flatMap((candidate) => {
          const parts = packFromStock(candidate, amount);
          return parts ? [{ product: candidate, parts, step: index }] : [];
        })
        .sort(
          (x, y) =>
            unitPrice(x.parts) - unitPrice(y.parts) ||
            x.product.id - y.product.id,
        ),
  );
}

/** A short line: its expected size taken as far as stock goes, and the rest. */
interface Shortage {
  product: EngineProduct;
  rest: number;
  otherSizes: EngineVariant[];
  context: Context;
}

const substituteWay = (substitute: Fill, before: PackedItem[] = []): Way => ({
  added: [...before, ...itemsOf(substitute)],
  substitute,
  kind: PackNoticeKind.SUBSTITUTED,
});

/**
 * The ways to make up a short line's rest, one builder each. A new rule is a
 * new builder, not a new branch: `choose` filters them by policy and one
 * comparator picks.
 */
const FILL_STRATEGIES: ((shortage: Shortage) => Way[])[] = [
  // the rest in the product's other sizes
  ({ product, rest, otherSizes }) => {
    const parts = packFromStock({ ...product, variants: otherSizes }, rest);
    return parts
      ? [
          {
            added: itemsOf({ product, parts }),
            kind: PackNoticeKind.SIZE_CHANGED,
          },
        ]
      : [];
  },
  // the rest by a substitute, every one the stock covers (in policy order)
  ({ product, rest, context }) =>
    substitutesFor(product, rest, context).map((substitute) =>
      substituteWay(substitute),
    ),
  // what is left in other sizes, each one that costs no more per unit than
  // the substitute (all of them for alcohol), and a substitute for the
  // remainder; with dearer sizes left out, the all-in way too, to offer
  ({ product, rest, otherSizes, context }) => {
    // only when the other sizes can't cover the rest by themselves
    if (packFromStock({ ...product, variants: otherSizes }, rest)) return [];
    const all = takeAll(otherSizes, rest);
    if (all.parts.length === 0) return [];
    const [measure] = substitutesFor(product, all.rest, context);
    const worthIt = (variant: EngineVariant) =>
      product.isAlcoholic ||
      !measure ||
      unitPrice([{ variant, packages: 1 }]) <= unitPrice(measure.parts);
    const cheap = takeAll(otherSizes.filter(worthIt), rest);
    const takes =
      cheap.parts.length === all.parts.length ? [all] : [cheap, all];
    return takes.flatMap((taken) => {
      if (taken.parts.length === 0) return [];
      const [remainder] = substitutesFor(product, taken.rest, context);
      return remainder
        ? [substituteWay(remainder, itemsOf({ product, parts: taken.parts }))]
        : [];
    });
  },
];

/** How much of the way is the recipe's own product: more is closer. */
const ownShare = (way: Way, product: EngineProduct) =>
  totalOf(way.added.filter((item) => item.product.id === product.id));

/** The selection policy among substitutes: earlier step, then per unit, then id. */
const byPolicy = (a: Fill, b: Fill) =>
  (a.step ?? 0) - (b.step ?? 0) ||
  unitPrice(a.parts) - unitPrice(b.parts) ||
  a.product.id - b.product.id;

/**
 * The policy: an essential only by itself; alcohol by the same drink while it
 * can; among plain substitutes only the one the selection policy puts first
 * competes. Then the cheapest; on an equal price, the closer to the recipe.
 * The ones after the first are the options, cheapest first; for alcohol only
 * the same kind of drink (its subcategory).
 */
function choose(ways: Way[], product: EngineProduct): Way[] {
  const allowed = isEssential(product)
    ? ways.filter((way) => !way.substitute)
    : ways;
  const plain = allowed
    .filter((way) => way.substitute && ownShare(way, product) === 0)
    .sort((a, b) => byPolicy(a.substitute as Fill, b.substitute as Fill));
  const contenders = allowed.filter(
    (way) => !plain.includes(way) || way === plain[0],
  );
  const sameDrinkFirst =
    product.isAlcoholic && contenders.some((way) => !way.substitute);
  const rank = (way: Way) => (sameDrinkFirst && way.substitute ? 1 : 0);
  const best = (a: Way, b: Way) =>
    rank(a) - rank(b) ||
    totalOf(a.added) - totalOf(b.added) ||
    ownShare(b, product) - ownShare(a, product);
  const [chosen] = [...contenders].sort(best);
  if (!chosen) return [];
  // Alcohol is offered only as the same kind of drink (a rum for a vodka,
  // never a beer); the rest of the category stays an option for the others
  const sameKind = (way: Way) =>
    !product.isAlcoholic || (way.substitute?.step ?? 0) === 0;
  const rest = allowed
    .filter((way) => way !== chosen && sameKind(way))
    .sort((a, b) => totalOf(a.added) - totalOf(b.added));
  return [chosen, ...rest];
}

/** An option for the rest; it names the product it is mostly about. */
const optionOf = (way: Way, product: EngineProduct): PackOption => ({
  product:
    ownShare(way, product) > 0 ? product : (way.substitute?.product ?? product),
  items: way.added,
  total: totalOf(way.added),
});

interface Packed {
  items: PackedItem[];
  /** How many leading items are the product's own stock; see PackedLine. */
  kept: number;
  notice?: PackNotice;
  options: PackOption[];
}

/**
 * Packs a product for a rule: the cheapest mix the stock gives when it
 * covers the amount; else the expected size as far as it goes and the rest
 * by the ways of FILL_STRATEGIES, chosen by policy, the next ones offered.
 * On a flexible line, the same product in another size or a product of the
 * same subcategory needs no notice. Null when none of it is left and nothing
 * can make it up.
 */
function pack(
  rule: EngineRule,
  product: EngineProduct,
  context: Context,
): Packed | null {
  const amount = requiredAmount(rule, context.participants);
  const { regular, kept, rest } = takeRegular(product, amount);
  if (rest === 0) {
    // Stock covers it: the cheapest mix may beat the expected size alone
    // (9.5 L of water: a six-pack and a bottle, not two six-packs); alcohol
    // keeps its default bottle.
    const best = product.isAlcoholic
      ? kept
      : (cheapestMix(product.variants, amount) ?? kept);
    const items = itemsOf({ product, parts: best });
    return { items, kept: items.length, options: [] };
  }

  const keptItems = itemsOf({ product, parts: kept });
  const shortage: Shortage = {
    product,
    rest,
    otherSizes: product.variants.filter((v) => v !== regular),
    context,
  };
  const [chosen, ...others] = choose(
    FILL_STRATEGIES.flatMap((build) => build(shortage)),
    product,
  );
  if (!chosen) {
    const left = takeAll(shortage.otherSizes, rest);
    const have = [...keptItems, ...itemsOf({ product, parts: left.parts })];
    return have.length > 0
      ? {
          items: have,
          kept: have.length,
          notice: noticeOf(PackNoticeKind.SHORT, product),
          options: [],
        }
      : null;
  }

  // capped after the clash check across lines, in withoutClashes
  const options = others.map((way) => optionOf(way, product));
  if (chosen.substitute) context.used.add(chosen.substitute.product.id);

  const silent =
    rule.isFlexible && (!chosen.substitute || chosen.substitute.step === 0);
  return {
    items: [...keptItems, ...chosen.added],
    // an option stands for chosen.added, so it replaces what follows these
    kept: keptItems.length,
    ...(!silent && {
      notice: noticeOf(chosen.kind, product, chosen.substitute?.product),
    }),
    options,
  };
}

type LineResult = { line: PackedLine } | { notice: PackNotice };

/** Alcohol rounded up to whole bottles above its maximum: said, not hidden. */
function roundedUp(
  rule: EngineRule,
  product: EngineProduct,
  items: PackedItem[],
  participants: number,
): PackNotice[] {
  if (!product.isAlcoholic || rule.maxPerPerson === null) return [];
  const own = items
    .filter((item) => item.product.id === product.id)
    .map(({ variant, packages }) => ({ variant, packages }));
  return contentOf(own) / 100 > rule.maxPerPerson * participants
    ? [noticeOf(PackNoticeKind.ROUNDED_UP, product)]
    : [];
}

function toLine(
  rule: EngineRule,
  original: EngineProduct,
  packed: Packed,
  notices: PackNotice[],
  participants: number,
): LineResult {
  return {
    line: {
      group: original.group,
      items: packed.items,
      kept: packed.kept,
      lineTotal: totalOf(packed.items),
      notices: [
        ...notices,
        ...(packed.notice ? [packed.notice] : []),
        ...roundedUp(rule, original, packed.items, participants),
      ],
      options: packed.options,
    },
  };
}

/** Alcohol or a drinking game: needs an 18+ declaration in a box. */
const isForAdults = (product: EngineProduct) =>
  product.isAlcoholic || product.isAdultThemed;

/** What a viewer without a declaration may get instead, if anything. */
function alternativeFor(
  rule: EngineRule,
  context: Context,
): EngineProduct | null {
  if (rule.alternativeProductId === null) return null;
  const alternative = context.find(rule.alternativeProductId);
  return isForAdults(alternative) ? null : alternative;
}

/**
 * One recipe line. A viewer without an 18+ declaration gets the alternative of
 * alcohol or a drinking game, packed by the same rules (ALTERNATIVE, then how
 * its stock was made up), or LEFT_OUT when there is none.
 */
function packRule(rule: EngineRule, context: Context): LineResult {
  const original = context.find(rule.productId);
  const { participants } = context;

  if (isForAdults(original) && !context.adult) {
    const alternative = alternativeFor(rule, context);
    const packed = alternative && pack(rule, alternative, context);
    return packed
      ? toLine(
          rule,
          original,
          packed,
          [noticeOf(PackNoticeKind.ALTERNATIVE, original, alternative)],
          participants,
        )
      : { notice: noticeOf(PackNoticeKind.LEFT_OUT, original) };
  }

  const packed = pack(rule, original, context);
  if (packed) return toLine(rule, original, packed, [], participants);
  const kind = isEssential(original)
    ? PackNoticeKind.OUT_OF_STOCK
    : PackNoticeKind.MISSING;
  return { notice: noticeOf(kind, original) };
}

/**
 * After packing: an option never brings in a product another line holds, so
 * one click can't put the same product in the box twice. Done once every
 * line is packed, because a later line may take a product offered earlier.
 */
function withoutClashes(lines: PackedLine[]): PackedLine[] {
  return lines.map((line, index) => {
    const elsewhere = new Set(
      lines.flatMap((other, i) =>
        i === index ? [] : other.items.map((item) => item.product.id),
      ),
    );
    return {
      ...line,
      options: line.options
        .filter((option) =>
          option.items.every((item) => !elsewhere.has(item.product.id)),
        )
        .slice(0, MAX_OPTIONS),
    };
  });
}

/** A size of it is in stock (the engine is given only the sizes for sale). */
const hasStock = (product: EngineProduct) =>
  product.variants.some((variant) => variant.inStock > 0);

/**
 * The recipe calls for essentials and none of them is in stock. An essential
 * is made up only by its own sizes, so this is exactly when every one of them
 * is noted OUT_OF_STOCK; the box discount then excuses the missing essentials.
 */
function essentialsUnavailable(rules: EngineRule[], context: Context): boolean {
  const essentials = rules
    .map((rule) => context.find(rule.productId))
    .filter(isEssential);
  return essentials.length > 0 && !essentials.some(hasStock);
}

/**
 * The box engine: packs a recipe for a participant count from the catalog's
 * sizes, prices and stock. Pure — the same input always gives the same box.
 */
export function packBox(input: PackInput): PackedBox {
  const products = new Map(input.catalog.map((p) => [p.id, p]));
  const context: Context = {
    ...input,
    find: (id) => {
      const product = products.get(id);
      if (!product) {
        throw new Error(`Box rule product ${id} is not in the catalog`);
      }
      return product;
    },
    // An alternative is in the box only for a viewer without a declaration.
    used: new Set(
      input.rules.flatMap(({ productId, alternativeProductId }) =>
        alternativeProductId === null || input.adult
          ? [productId]
          : [productId, alternativeProductId],
      ),
    ),
  };

  const results = input.rules.map((rule) => packRule(rule, context));
  const lines = withoutClashes(
    results.flatMap((r) => ('line' in r ? [r.line] : [])),
  );
  return {
    lines,
    notices: results.flatMap((r) => ('notice' in r ? [r.notice] : [])),
    regularTotal: lines.reduce((sum, line) => sum + line.lineTotal, 0),
    essentialsUnavailable: essentialsUnavailable(input.rules, context),
  };
}
