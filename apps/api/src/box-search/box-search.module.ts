import {
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Box } from '../boxes/entities/box.entity';
import { requireJson } from '../common/require-json.middleware';
import type { Env } from '../config/env.validation';
import { BOX_INTENT_MODEL, NoBoxIntentModel } from './box-intent.model';
import { BoxSearchController } from './box-search.controller';
import { BoxSearchService } from './box-search.service';
import { GeminiBoxIntentModel } from './gemini-box-intent.model';

@Module({
  imports: [TypeOrmModule.forFeature([Box])],
  controllers: [BoxSearchController],
  providers: [
    BoxSearchService,
    {
      provide: BOX_INTENT_MODEL,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const key = config.get('GEMINI_API_KEY', { infer: true });
        return key
          ? GeminiBoxIntentModel.create(
              key,
              config.get('GEMINI_MODEL', { infer: true }),
            )
          : new NoBoxIntentModel();
      },
    },
  ],
})
export class BoxSearchModule implements NestModule {
  /** JSON only, so a form post from another site is a 415 (S25, S33). */
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(requireJson).forRoutes(BoxSearchController);
  }
}
