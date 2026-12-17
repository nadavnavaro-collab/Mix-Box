import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { AgeModule } from '../age/age.module';
import { AuthModule } from '../auth/auth.module';
import { BoxQuoteModule } from '../box-quote/box-quote.module';
import { BoxSearchModule } from '../box-search/box-search.module';
import { BoxesModule } from '../boxes/boxes.module';
import { CartModule } from '../cart/cart.module';
import { CatalogModule } from '../catalog/catalog.module';
import { CheckoutModule } from '../checkout/checkout.module';
import { THROTTLERS } from '../common/throttle';
import { validateEnv } from '../config/env.validation';
import { DatabaseModule } from '../database/database.module';
import { OrdersModule } from '../orders/orders.module';
import { QuestionnaireModule } from '../questionnaire/questionnaire.module';
import { HealthModule } from '../health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      validate: validateEnv,
    }),
    ThrottlerModule.forRoot(THROTTLERS),
    ScheduleModule.forRoot(),
    DatabaseModule,
    HealthModule,
    CatalogModule,
    AgeModule,
    AuthModule,
    BoxQuoteModule,
    BoxesModule,
    BoxSearchModule,
    QuestionnaireModule,
    CartModule,
    CheckoutModule,
    OrdersModule,
  ],
})
export class AppModule {}
