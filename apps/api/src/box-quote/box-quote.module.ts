import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BOX_ENTITIES } from '../boxes/entities';
import { CATALOG_ENTITIES } from '../catalog/entities';
import { BoxQuoteController } from './box-quote.controller';
import { BoxQuoteService } from './box-quote.service';

@Module({
  imports: [TypeOrmModule.forFeature([...BOX_ENTITIES, ...CATALOG_ENTITIES])],
  controllers: [BoxQuoteController],
  providers: [BoxQuoteService],
})
export class BoxQuoteModule {}
