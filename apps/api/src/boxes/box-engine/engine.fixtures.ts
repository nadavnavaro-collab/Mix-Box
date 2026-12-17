import { BoxGroup, BoxQuantityType, ContentUnit } from '@mixbox/contracts';
import type { EngineProduct, EngineRule, EngineVariant } from './types';

let nextId = 1000;

export const size = (
  contentPerItem: number,
  { itemsPerPack = 1, price = 1000, inStock = 50 } = {},
): EngineVariant => ({
  id: nextId++,
  itemsPerPack,
  contentPerItem,
  price,
  inStock,
});

export const product = (
  id: number,
  name: string,
  variants: EngineVariant[],
  overrides: Partial<EngineProduct> = {},
): EngineProduct => ({
  id,
  name,
  subcategoryId: 1,
  categoryId: 1,
  group: BoxGroup.DRINKS,
  isAlcoholic: false,
  isAdultThemed: false,
  contentUnit: ContentUnit.ML,
  variants,
  ...overrides,
});

export const perPerson = (
  productId: number,
  amount: number,
  overrides: Partial<EngineRule> = {},
): EngineRule => ({
  productId,
  quantityType: BoxQuantityType.PER_PERSON,
  amount,
  groupSize: null,
  maxPerPerson: null,
  alternativeProductId: null,
  isFlexible: false,
  ...overrides,
});
