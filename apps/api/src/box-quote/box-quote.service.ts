import type { BoxQuote, BoxQuoteRequest } from '@mixbox/contracts';
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import type { EntityManager } from 'typeorm';
import type { Viewer } from '../age/viewer';
import { quoteVariantsQuery, essentialsUnavailable } from './box-quote.queries';
import { priceLines } from './price-lines';

/** The 400 for a `boxUrlName` that names no active box. */
export const boxNotFound = (boxUrlName: string) =>
  new BadRequestException(`boxUrlName: box "${boxUrlName}" not found`);

async function boxEssentialsUnavailable(
  manager: EntityManager,
  boxUrlName?: string,
): Promise<boolean> {
  if (boxUrlName === undefined) return false;
  const soldOut = await essentialsUnavailable(manager, boxUrlName);
  if (soldOut === null) {
    throw boxNotFound(boxUrlName);
  }
  return soldOut;
}

/**
 * The editor's check and price of a box, with the stock and the age rule:
 * a 400 naming the first bad line or an unknown box. The cart runs exactly
 * this before it stores a box, inside its own transaction (`manager`).
 */
export async function quoteBox(
  manager: EntityManager,
  viewer: Viewer,
  request: BoxQuoteRequest,
): Promise<BoxQuote> {
  const ids = request.lines.map((line) => line.variantId);
  const [variants, essentialsUnavailable] = await Promise.all([
    ids.length > 0
      ? quoteVariantsQuery(manager, ids, viewer).getMany()
      : Promise.resolve([]),
    boxEssentialsUnavailable(manager, request.boxUrlName),
  ]);
  return priceLines(request, variants, { essentialsUnavailable });
}

@Injectable()
export class BoxQuoteService {
  constructor(@InjectEntityManager() private readonly manager: EntityManager) {}

  /** Prices an edited box with the stock and the age rule checked; stores nothing. */
  quote(viewer: Viewer, request: BoxQuoteRequest): Promise<BoxQuote> {
    return quoteBox(this.manager, viewer, request);
  }
}
