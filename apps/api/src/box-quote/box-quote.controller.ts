import type { BoxQuote } from '@mixbox/contracts';
import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CurrentViewer } from '../age/current-viewer.decorator';
import type { Viewer } from '../age/viewer';
import { BoxQuoteRequestDto } from './box-quote.dto';
import { BoxQuoteService } from './box-quote.service';

/**
 * A POST because the request is a body of lines; it changes nothing, so it
 * is safe to retry. Public, guests included; the age rule comes through the
 * viewer.
 */
@Controller('box-quote')
export class BoxQuoteController {
  constructor(private readonly quotes: BoxQuoteService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  quote(
    @CurrentViewer() viewer: Viewer,
    @Body() request: BoxQuoteRequestDto,
  ): Promise<BoxQuote> {
    return this.quotes.quote(viewer, request);
  }
}
