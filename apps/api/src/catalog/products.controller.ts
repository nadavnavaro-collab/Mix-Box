import type {
  Paginated,
  ProductDetail,
  ProductSummary,
} from '@mixbox/contracts';
import { Controller, Get, Param, Query } from '@nestjs/common';
import { CurrentViewer } from '../age/current-viewer.decorator';
import type { Viewer } from '../age/viewer';
import { CatalogService } from './catalog.service';
import {
  ProductListQueryDto,
  ProductParamsDto,
} from './product-list-query.dto';

/** Public, guests included. */
@Controller('products')
export class ProductsController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  list(
    @CurrentViewer() viewer: Viewer,
    @Query() query: ProductListQueryDto,
  ): Promise<Paginated<ProductSummary>> {
    return this.catalog.listProducts(viewer, query);
  }

  /** Up to 4 in-stock products from the same subcategory, then category: a short fixed list, so a plain array. */
  @Get(':urlName/similar')
  similar(
    @CurrentViewer() viewer: Viewer,
    @Param() { urlName }: ProductParamsDto,
  ): Promise<ProductSummary[]> {
    return this.catalog.listSimilar(viewer, urlName);
  }

  @Get(':urlName')
  get(
    @CurrentViewer() viewer: Viewer,
    @Param() { urlName }: ProductParamsDto,
  ): Promise<ProductDetail> {
    return this.catalog.getProduct(viewer, urlName);
  }
}
