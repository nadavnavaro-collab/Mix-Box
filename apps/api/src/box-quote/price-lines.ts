import type {
  BoxGroup,
  BoxItem,
  BoxQuote,
  BoxQuoteLineRequest,
  BoxQuoteRequest,
} from '@mixbox/contracts';
import { boxPrice, isFullBox } from '@mixbox/pricing';
import { BadRequestException } from '@nestjs/common';
import { toBoxItem } from '../boxes/box-item.mapper';
import type { ProductVariant } from '../catalog/entities/product-variant.entity';

/** Why a box line can't be priced as asked. */
export type LineIssue = { index: number; variantId: number } & (
  | { kind: 'DUPLICATE' }
  /** Not among the loaded sizes: unknown, or hidden from the viewer. */
  | { kind: 'MISSING' }
  | { kind: 'OFF_SALE' }
  | { kind: 'OVER_STOCK'; available: number }
);

export interface PricedBox {
  /** Over the lines without an issue only. */
  quote: BoxQuote;
  /** In line order. */
  issues: LineIssue[];
}

function issueOf(
  { variantId, packages }: BoxQuoteLineRequest,
  index: number,
  variant: ProductVariant | undefined,
  repeated: boolean,
): LineIssue | null {
  if (repeated) return { index, variantId, kind: 'DUPLICATE' };
  if (!variant) return { index, variantId, kind: 'MISSING' };
  if (!variant.isForSale) return { index, variantId, kind: 'OFF_SALE' };
  if (packages > variant.inStock) {
    return { index, variantId, kind: 'OVER_STOCK', available: variant.inStock };
  }
  return null;
}

/**
 * The one box pricing core, for the editor's quote and the cart alike: the
 * sizes as loaded (with product, category, sizes for sale and first images),
 * each line checked and priced, and the box discount on the clean lines.
 * Never throws on a line: box-quote turns issues into a 400, the cart into
 * flags on a box it keeps.
 */
export function priceBox(
  lines: BoxQuoteLineRequest[],
  variants: ProductVariant[],
  { essentialsUnavailable }: { essentialsUnavailable: boolean },
): PricedBox {
  const byId = new Map(variants.map((variant) => [variant.id, variant]));
  const seen = new Set<number>();
  const issues: LineIssue[] = [];
  const items: BoxItem[] = [];

  lines.forEach((line, index) => {
    const variant = byId.get(line.variantId);
    const issue = issueOf(line, index, variant, seen.has(line.variantId));
    seen.add(line.variantId);
    if (issue) issues.push(issue);
    else if (variant) {
      items.push(toBoxItem(variant.product, variant, line.packages));
    }
  });

  const groups = [...new Set<BoxGroup>(items.map((item) => item.group))];
  const full = isFullBox(groups, { essentialsUnavailable });
  const regularTotal = items.reduce((sum, item) => sum + item.total, 0);
  const { percent, discount, finalPrice, floorApplies, next } = boxPrice(
    regularTotal,
    { full },
  );
  return {
    quote: {
      lines: items,
      groups,
      full,
      regularTotal,
      price: { percent, discount, finalPrice, floorApplies, next },
    },
    issues,
  };
}

/** box-quote's wording; off sale and hidden read the same, so a hidden size isn't revealed. */
function issueMessage(issue: LineIssue): string {
  const at = `lines[${issue.index}]`;
  switch (issue.kind) {
    case 'DUPLICATE':
      return `${at}: size ${issue.variantId} is already in the box`;
    case 'MISSING':
    case 'OFF_SALE':
      return `${at}: size ${issue.variantId} is not available`;
    case 'OVER_STOCK':
      return `${at}: only ${issue.available} of size ${issue.variantId} in stock`;
  }
}

/**
 * Prices an edited box for `POST /box-quote`: the rules that need data — an
 * unknown or hidden size, more than the stock, a size twice — are a 400 that
 * names the first bad line, never a quietly changed box.
 */
export function priceLines(
  request: BoxQuoteRequest,
  variants: ProductVariant[],
  options: { essentialsUnavailable: boolean },
): BoxQuote {
  const { quote, issues } = priceBox(request.lines, variants, options);
  const [first] = issues;
  if (first) {
    throw new BadRequestException(issueMessage(first));
  }
  return quote;
}
