import type { AgeDeclaration } from '@mixbox/contracts';
import { IsBoolean } from 'class-validator';

/** POST /api/age-declaration: a missing or non-boolean answer is a 400. */
export class AgeDeclarationDto implements AgeDeclaration {
  @IsBoolean()
  adult!: boolean;
}
