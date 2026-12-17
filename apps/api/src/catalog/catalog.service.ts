import {
  DEFAULT_PAGE_LIMIT,
  type Category as CategoryDto,
  type Paginated,
  type ProductDetail,
  type ProductListQuery,
  type ProductSummary,
} from '@mixbox/contracts';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import type { Viewer } from '../age/viewer';
import { Category } from './entities/category.entity';
import { Product } from './entities/product.entity';
import { toCategory, toDetail, toSummary } from './catalog.mapper';
import {
  applyFilters,
  applySearch,
  inStock,
  productIdsPage,
  similarOrder,
  sortOrder,
  visibleTo,
  withMainImages,
  withSizesForSale,
} from './catalog.scopes';

/** How many similar products the product page shows. */
const SIMILAR_LIMIT = 4;

/** The only code that reads the catalog; every query goes through `catalog.scopes`. */
@Injectable()
export class CatalogService {
  constructor(
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    @InjectRepository(Product) private readonly products: Repository<Product>,
  ) {}

  /** Each category with how many products the viewer can see in it (search and filters aside). */
  async listCategories(viewer: Viewer): Promise<CategoryDto[]> {
    const query = this.categories
      .createQueryBuilder('category')
      .leftJoinAndSelect('category.subcategories', 'subcategory')
      .orderBy('category.id', 'ASC');
    const [rows, counts] = await Promise.all([
      visibleTo(query, { category: 'category' }, viewer).getMany(),
      this.visibleProducts(viewer)
        .select('category.id', 'id')
        .addSelect('COUNT(DISTINCT product.id)', 'count')
        .groupBy('category.id')
        .getRawMany<{ id: number; count: string }>(),
    ]);
    const countOf = new Map(
      counts.map((row) => [Number(row.id), Number(row.count)]),
    );
    return rows.map((row) => toCategory(row, countOf.get(row.id) ?? 0));
  }

  /**
   * One page in two steps, as the database should do it: the ids of the
   * page, filtered, searched and ordered in SQL with OFFSET / LIMIT
   * (`productIdsPage`) and the total; then only those cards, in that order.
   */
  async listProducts(
    viewer: Viewer,
    {
      filters = {},
      search,
      sort,
      pagination: { page = 1, limit = DEFAULT_PAGE_LIMIT } = {},
    }: ProductListQuery = {},
  ): Promise<Paginated<ProductSummary>> {
    const matching = () =>
      applySearch(applyFilters(this.visibleProducts(viewer), filters), search);
    const [rows, total] = await Promise.all([
      productIdsPage(matching(), sortOrder(sort))
        .offset((page - 1) * limit)
        .limit(limit)
        .getRawMany<{ id: number }>(),
      matching()
        .select('COUNT(DISTINCT product.id)', 'count')
        .getRawOne<{ count: string }>(),
    ]);
    const cards = await this.cardsInOrder(
      viewer,
      rows.map((row) => Number(row.id)),
    );
    return {
      data: cards.map(toSummary),
      meta: { page, limit, total: Number(total?.count ?? 0) },
    };
  }

  /** Throws 404 for an unknown or hidden product, without saying which. */
  async getProduct(viewer: Viewer, urlName: string): Promise<ProductDetail> {
    return toDetail(await this.findOne(this.detailQuery(viewer), urlName));
  }

  /**
   * Up to 4 in-stock products from the product's category, ranked by
   * `similarOrder`; 404 like the product itself. The database filters, ranks
   * and limits, so the work stays four rows however big the category is.
   */
  async listSimilar(
    viewer: Viewer,
    urlName: string,
  ): Promise<ProductSummary[]> {
    const product = await this.findOne(this.visibleProducts(viewer), urlName);
    const rows = await productIdsPage(
      inStock(this.visibleProducts(viewer), 'product')
        .andWhere('category.id = :categoryId', {
          categoryId: product.subcategory.category.id,
        })
        .andWhere('product.id != :productId', { productId: product.id }),
      similarOrder(product),
    )
      .limit(SIMILAR_LIMIT)
      .getRawMany<{ id: number }>();
    const cards = await this.cardsInOrder(
      viewer,
      rows.map((row) => row.id),
    );
    return cards.map(toSummary);
  }

  /** The products' cards in the order of `ids`; `IN (...)` returns rows in any order. */
  private async cardsInOrder(viewer: Viewer, ids: number[]) {
    if (ids.length === 0) return [];
    const rows = await this.listQuery(viewer)
      .andWhere('product.id IN (:...ids)', { ids })
      .getMany();
    const byId = new Map(rows.map((row) => [row.id, row]));
    return ids.flatMap((id) => byId.get(id) ?? []);
  }

  private async findOne(
    query: SelectQueryBuilder<Product>,
    urlName: string,
  ): Promise<Product> {
    const product = await query
      .andWhere('product.urlName = :urlName', { urlName })
      .getOne();
    if (!product) throw new NotFoundException(`Product "${urlName}" not found`);
    return product;
  }

  /** What a product card shows: each size with only its first image, and the product's first image. */
  private listQuery(viewer: Viewer): SelectQueryBuilder<Product> {
    return withMainImages(this.visibleProducts(viewer));
  }

  /** What the product page shows: every image of the product and of each size. */
  private detailQuery(viewer: Viewer): SelectQueryBuilder<Product> {
    return this.visibleProducts(viewer)
      .leftJoinAndSelect('product.images', 'image')
      .leftJoinAndSelect('variant.images', 'variantImage');
  }

  /** Products the viewer may see, with at least one size for sale (only those sizes are loaded). */
  private visibleProducts(viewer: Viewer): SelectQueryBuilder<Product> {
    const query = this.products
      .createQueryBuilder('product')
      .innerJoinAndSelect('product.subcategory', 'subcategory')
      .innerJoinAndSelect('subcategory.category', 'category');
    return visibleTo(
      withSizesForSale(query, 'inner'),
      { category: 'category', product: 'product' },
      viewer,
    );
  }
}
