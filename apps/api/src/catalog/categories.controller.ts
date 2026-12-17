import type { Category } from '@mixbox/contracts';
import { Controller, Get } from '@nestjs/common';
import { CurrentViewer } from '../age/current-viewer.decorator';
import type { Viewer } from '../age/viewer';
import { CatalogService } from './catalog.service';

/** Categories with their subcategories, in `id` order: a short fixed list, so a plain array. */
@Controller('categories')
export class CategoriesController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  list(@CurrentViewer() viewer: Viewer): Promise<Category[]> {
    return this.catalog.listCategories(viewer);
  }
}
