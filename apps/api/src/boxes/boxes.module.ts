import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CATALOG_ENTITIES } from '../catalog/entities';
import { BoxesController } from './boxes.controller';
import { BoxesService } from './boxes.service';
import { BOX_ENTITIES } from './entities';

@Module({
  imports: [TypeOrmModule.forFeature([...BOX_ENTITIES, ...CATALOG_ENTITIES])],
  controllers: [BoxesController],
  providers: [BoxesService],
  // The questionnaire packs its recommendation through the same service
  exports: [BoxesService],
})
export class BoxesModule {}
