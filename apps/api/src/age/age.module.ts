import { Module } from '@nestjs/common';
import { AgeController } from './age.controller';

@Module({ controllers: [AgeController] })
export class AgeModule {}
