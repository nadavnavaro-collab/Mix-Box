/** Which part of a box a category fills. */
export const BoxGroup = {
  DRINKS: 'DRINKS',
  SNACKS: 'SNACKS',
  GAMES: 'GAMES',
  ESSENTIALS: 'ESSENTIALS',
} as const;
export type BoxGroup = (typeof BoxGroup)[keyof typeof BoxGroup];

/** The base unit of a product's sizes: 1 L is always stored as 1000 ML. */
export const ContentUnit = {
  ML: 'ML',
  G: 'G',
  PIECE: 'PIECE',
} as const;
export type ContentUnit = (typeof ContentUnit)[keyof typeof ContentUnit];

/** Licence of a product photo (shown in the image credits). */
export const ImageLicense = {
  CC_BY_SA_3: 'CC_BY_SA_3',
  CC_BY_SA_4: 'CC_BY_SA_4',
  CC_BY_SA_2_5: 'CC_BY_SA_2_5',
  CC_BY_SA_2: 'CC_BY_SA_2',
  CC_BY_2: 'CC_BY_2',
  CC_BY_3: 'CC_BY_3',
  CC0: 'CC0',
  PUBLIC_DOMAIN: 'PUBLIC_DOMAIN',
} as const;
export type ImageLicense = (typeof ImageLicense)[keyof typeof ImageLicense];

/**
 * A category, subcategory or product in a URL: lowercase letters, digits and
 * single dashes. URL names are permanent, since shared links depend on them.
 */
export const URL_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface Subcategory {
  id: number;
  urlName: string;
  name: string;
}

export interface CategoryRef extends Subcategory {
  boxGroup: BoxGroup;
}

export interface Category extends CategoryRef {
  subcategories: Subcategory[];
  /** Products the viewer can see in this category (not narrowed by search or filters). */
  productCount: number;
}

export interface Image {
  path: string;
  alt: string;
  sourceUrl: string;
  author: string;
  license: ImageLicense;
}

export interface Variant {
  id: number;
  /** Hebrew size label, e.g. "700 מ״ל", "6×330 מ״ל", "יחידה". */
  label: string;
  /** In agorot. */
  price: number;
  inStock: number;
  /** In a list, only the size's first image; on the product page, all of them. */
  images: Image[];
}

export interface ProductSummary {
  id: number;
  urlName: string;
  name: string;
  category: CategoryRef;
  subcategory: Subcategory;
  /** Lowest price among the sizes in stock (all sizes when none is), in agorot ("החל מ־"). */
  fromPrice: number;
  sizeCount: number;
  /** Smallest size in stock, else the smallest size. */
  defaultVariantId: number;
  isInStock: boolean;
  /** 18+ only: alcohol, or an adult-themed product such as the drinking card game (the API's age rule). */
  isAgeRestricted: boolean;
  mainImage: Image | null;
  /** Sizes for sale, smallest first. */
  variants: Variant[];
}

export interface ProductDetail extends ProductSummary {
  description: string;
  /** Images of the product (all sizes); each size's own images are on the variant. */
  images: Image[];
}

/** The filters of the product list. A new filter is one field here and one entry in the API's `applyFilters`. */
export interface ProductFilters {
  category?: string;
  subcategory?: string;
  /** Only products with at least one size in stock. */
  inStock?: boolean;
}

/** The longest search text the API accepts. */
export const SEARCH_MAX_LENGTH = 60;

/**
 * Every way the list can be ordered, the one list the API validates against
 * and the web offers. Without one the list follows the catalog (category,
 * subcategory, product).
 */
export const PRODUCT_SORTS = ['priceAsc', 'priceDesc', 'name'] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export const isProductSort = (value: unknown): value is ProductSort =>
  PRODUCT_SORTS.includes(value as ProductSort);

/**
 * The search as both apps read it: trimmed, and blank means no search. The
 * API applies it to the request, the web to the box and to shared links.
 */
export const normalizeSearch = (text: string | null | undefined) =>
  text?.trim() || undefined;
