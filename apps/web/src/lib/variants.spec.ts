import { type Image, isSoldOut } from '@mixbox/contracts';
import { describe, expect, it } from 'vitest';
import { cola, variant } from '../testing/catalog-fixtures';
import {
  hasSeveralSizes,
  imageFor,
  pickVariant,
  variantState,
} from './variants';

const image = (path: string): Image => ({
  path,
  alt: path,
  sourceUrl: '',
  author: '',
  license: 'CC0',
});

describe('isSoldOut (shared with the API)', () => {
  it('is true only with no stock', () => {
    expect(isSoldOut({ inStock: 0 })).toBe(true);
    expect(isSoldOut({ inStock: 1 })).toBe(false);
  });
});

describe('hasSeveralSizes', () => {
  it('is true from two sizes on', () => {
    expect(hasSeveralSizes(cola)).toBe(true);
    expect(hasSeveralSizes({ variants: [variant({ id: 1 })] })).toBe(false);
  });
});

describe('variantState', () => {
  it('is soldOut before anything else', () => {
    expect(variantState({ id: 2, inStock: 0 }, 2)).toBe('soldOut');
  });

  it('tells the selected size from the available ones', () => {
    expect(variantState({ id: 1, inStock: 5 }, 1)).toBe('selected');
    expect(variantState({ id: 3, inStock: 5 }, 1)).toBe('available');
  });
});

describe('pickVariant', () => {
  it('uses the requested size when it is in stock', () => {
    expect(pickVariant(cola.variants, 1, 3).id).toBe(3);
  });

  it('falls back to the default for a sold-out or unknown size', () => {
    expect(pickVariant(cola.variants, 1, 2).id).toBe(1);
    expect(pickVariant(cola.variants, 1, 999).id).toBe(1);
    expect(pickVariant(cola.variants, 1).id).toBe(1);
  });
});

describe('imageFor', () => {
  const product = {
    images: [image('/product.jpg')],
    mainImage: image('/main.jpg'),
  };

  it("prefers the size's own image", () => {
    const own = variant({ id: 1, images: [image('/own.jpg')] });
    expect(imageFor(own, product)?.path).toBe('/own.jpg');
  });

  it("falls back to the product's first image, then its main image", () => {
    expect(imageFor(variant({ id: 1 }), product)?.path).toBe('/product.jpg');
    expect(
      imageFor(variant({ id: 1 }), { mainImage: image('/main.jpg') })?.path,
    ).toBe('/main.jpg');
    expect(imageFor(variant({ id: 1 }), { mainImage: null })).toBeNull();
  });
});
