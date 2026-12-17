// class-transformer's @Type reads decorator metadata, also outside Nest (the seed).
import 'reflect-metadata';
import {
  BoxQuantityType,
  MIN_PARTICIPANTS,
  URL_NAME_PATTERN,
} from '@mixbox/contracts';
import { Type, plainToInstance } from 'class-transformer';
import {
  ArrayMinSize,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
  validateSync,
} from 'class-validator';

/** A box description, sent to the box AI search as data, stays this short. */
export const MAX_BOX_DESCRIPTION = 300;

const URL_NAME_MESSAGE =
  '$property must be a url name (lowercase letters, digits and dashes)';

/** One recipe line as written by the seed or an upload: products by url name. */
export class BoxRuleDto {
  @Matches(URL_NAME_PATTERN, { message: URL_NAME_MESSAGE })
  product!: string;

  @IsEnum(BoxQuantityType)
  quantityType!: BoxQuantityType;

  @IsPositive()
  amount!: number;

  @IsOptional()
  @IsInt()
  @Min(2)
  groupSize?: number;

  @IsOptional()
  @IsPositive()
  maxPerPerson?: number;

  @IsOptional()
  @Matches(URL_NAME_PATTERN, { message: URL_NAME_MESSAGE })
  alternative?: string;

  @IsOptional()
  @IsBoolean()
  isFlexible?: boolean;
}

/** A box recipe: the one contract for the seed now and an upload later. */
export class BoxRecipeDto {
  @Matches(URL_NAME_PATTERN, { message: URL_NAME_MESSAGE })
  urlName!: string;

  @IsString()
  @MaxLength(80)
  name!: string;

  @IsString()
  @MaxLength(80)
  title!: string;

  /** What the box is for; the box AI search matches on it, so it stays short. */
  @IsString()
  @MaxLength(MAX_BOX_DESCRIPTION)
  description!: string;

  @Matches(/^\/boxes\/[a-z0-9-]+\.(svg|png|webp)$/)
  imagePath!: string;

  @ValidateIf((recipe) => recipe.fixedParticipants !== null)
  @IsInt()
  @Min(MIN_PARTICIPANTS)
  fixedParticipants!: number | null;

  @ValidateNested({ each: true })
  @Type(() => BoxRuleDto)
  @ArrayMinSize(1)
  rules!: BoxRuleDto[];
}

export class BoxRecipesDto {
  @ValidateNested({ each: true })
  @Type(() => BoxRecipeDto)
  boxes!: BoxRecipeDto[];
}

/** Checks a recipe file's shape at runtime; throws listing every problem. */
export function parseBoxRecipes(json: unknown): BoxRecipesDto {
  const recipes = plainToInstance(BoxRecipesDto, json);
  const errors = validateSync(recipes, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  if (errors.length > 0) {
    throw new Error(
      `Invalid box recipes: ${JSON.stringify(errors.map(flatten))}`,
    );
  }
  return recipes;
}

type ValidationError = ReturnType<typeof validateSync>[number];
const flatten = (error: ValidationError): unknown =>
  error.constraints ?? { [error.property]: error.children?.map(flatten) };
