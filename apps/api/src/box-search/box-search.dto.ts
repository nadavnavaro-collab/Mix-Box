import { type BoxSearchRequest, MAX_SEARCH_TEXT } from '@mixbox/contracts';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class BoxSearchRequestDto implements BoxSearchRequest {
  /** Trimmed first, so spaces alone are empty and the limit counts the words. */
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_SEARCH_TEXT)
  text!: string;
}
