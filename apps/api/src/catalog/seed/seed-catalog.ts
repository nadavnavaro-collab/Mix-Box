import { EntityManager } from 'typeorm';
import { BoxGroup, ContentUnit, ImageLicense } from '@mixbox/contracts';
import { Category } from '../entities/category.entity';
import { ProductImage } from '../entities/product-image.entity';
import { ProductVariant } from '../entities/product-variant.entity';
import { Product } from '../entities/product.entity';
import { Subcategory } from '../entities/subcategory.entity';
import { upsertId } from '../../database/upsert-id';

/**
 * Loads the catalog from catalog.seed.json (run by `npx nx run api:seed`).
 * Every row is upserted by its natural key (urlName, size, image path) in one
 * transaction, so running it again updates the data and never duplicates it.
 */

interface SeedImage {
  path: string;
  sourceUrl: string;
  author: string;
  license: ImageLicense;
  imageOrder: number;
}

interface SeedVariant {
  itemsPerPack: number;
  contentPerItem: number;
  price: number;
  inStock: number;
  images: SeedImage[];
}

interface SeedProduct {
  urlName: string;
  name: string;
  subcategory: string;
  description: string;
  contentUnit: ContentUnit;
  /** Defaults to false; see Product.isAdultThemed. */
  isAdultThemed?: boolean;
  images: SeedImage[];
  variants: SeedVariant[];
}

interface SeedCategory {
  urlName: string;
  name: string;
  boxGroup: BoxGroup;
  isAlcoholic: boolean;
  subcategories: { urlName: string; name: string }[];
}

export interface CatalogSeed {
  categories: SeedCategory[];
  products: SeedProduct[];
}

async function upsertImages(
  manager: EntityManager,
  images: SeedImage[],
  owner: { productId: number } | { variantId: number },
): Promise<void> {
  for (const image of images) {
    await manager.upsert(
      ProductImage,
      { productId: null, variantId: null, ...owner, ...image },
      { conflictPaths: ['path'] },
    );
  }
}

export async function seedCatalog(manager: EntityManager, seed: CatalogSeed) {
  const subcategoryIds = new Map<string, number>();

  for (const { subcategories, ...category } of seed.categories) {
    const categoryId = await upsertId(manager, Category, category, ['urlName']);
    for (const subcategory of subcategories) {
      const id = await upsertId(
        manager,
        Subcategory,
        { ...subcategory, categoryId },
        ['urlName'],
      );
      subcategoryIds.set(subcategory.urlName, id);
    }
  }

  for (const { subcategory, images, variants, ...product } of seed.products) {
    const subcategoryId = subcategoryIds.get(subcategory);
    if (!subcategoryId) {
      throw new Error(
        `Product ${product.urlName}: unknown subcategory "${subcategory}"`,
      );
    }
    const productId = await upsertId(
      manager,
      Product,
      { ...product, subcategoryId },
      ['urlName'],
    );
    await upsertImages(manager, images, { productId });

    for (const { images: variantImages, ...variant } of variants) {
      const variantId = await upsertId(
        manager,
        ProductVariant,
        { ...variant, productId },
        ['productId', 'itemsPerPack', 'contentPerItem'],
      );
      await upsertImages(manager, variantImages, { variantId });
    }
  }
}
