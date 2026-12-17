import type { BoxDetail, BoxSummary } from '@mixbox/contracts';
import { Controller, Get, Param, Query } from '@nestjs/common';
import { CurrentViewer } from '../age/current-viewer.decorator';
import type { Viewer } from '../age/viewer';
import { BoxParamsDto, BoxQueryDto } from './box-query.dto';
import { BoxesService } from './boxes.service';

/** Public, guests included; the age rule comes through the viewer. */
@Controller('boxes')
export class BoxesController {
  constructor(private readonly boxes: BoxesService) {}

  /** The quick pick: a short fixed list, so a plain array. */
  @Get()
  list(@CurrentViewer() viewer: Viewer): Promise<BoxSummary[]> {
    return this.boxes.listBoxes(viewer);
  }

  @Get(':urlName')
  get(
    @CurrentViewer() viewer: Viewer,
    @Param() { urlName }: BoxParamsDto,
    @Query() { participants }: BoxQueryDto,
  ): Promise<BoxDetail> {
    return this.boxes.getBox(viewer, urlName, participants);
  }
}
