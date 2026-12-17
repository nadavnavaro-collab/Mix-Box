import {
  type BoxSearchResult,
  DEFAULT_PARTICIPANTS,
  MAX_SEARCH_PARTICIPANTS,
  MAX_SEARCH_PICKS,
  MIN_PARTICIPANTS,
} from '@mixbox/contracts';
import { plainToInstance } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsString,
  MaxLength,
  validateSync,
  ValidateIf,
} from 'class-validator';
import type { Box } from '../boxes/entities/box.entity';

export const INTENT_KINDS = ['picks', 'unclear', 'off-topic'] as const;

/**
 * The only shape a model answer may have: a kind, box names and a count.
 * No free text, so nothing the model writes can reach the shopper.
 */
export class BoxIntentDto {
  @IsIn(INTENT_KINDS)
  kind!: (typeof INTENT_KINDS)[number];

  @IsArray()
  @ArrayMaxSize(MAX_SEARCH_PICKS)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  boxes!: string[];

  @ValidateIf((intent: BoxIntentDto) => intent.participants !== null)
  @IsInt()
  participants!: number | null;
}

/** A model answer that breaks the schema or the rules; shown as "unavailable". */
export class InvalidIntentError extends Error {}

/** Checks a raw model answer like a request DTO: unknown fields and wrong types fail. */
export function parseIntent(raw: unknown): BoxIntentDto {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new InvalidIntentError('not an object');
  }
  const intent = plainToInstance(BoxIntentDto, raw);
  const errors = validateSync(intent, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  if (errors.length > 0) {
    throw new InvalidIntentError(
      errors.map((error) => error.property).join(', '),
    );
  }
  return intent;
}

/** The count the search uses: the model's, kept within what a box takes. */
function countOf(participants: number | null) {
  if (participants === null) {
    return { participants: DEFAULT_PARTICIPANTS, participantsGuessed: true };
  }
  return {
    participants: Math.min(
      Math.max(participants, MIN_PARTICIPANTS),
      MAX_SEARCH_PARTICIPANTS,
    ),
    participantsGuessed: false,
  };
}

/**
 * The checked answer as the shopper will see it: only boxes from the active
 * list, each once, with our own title and description. Never repaired: a
 * box that isn't on the list fails the whole answer.
 */
export function toSearchResult(
  intent: BoxIntentDto,
  boxes: Pick<
    Box,
    'urlName' | 'title' | 'description' | 'imagePath' | 'fixedParticipants'
  >[],
): BoxSearchResult {
  if (intent.kind !== 'picks') return { kind: intent.kind };
  if (intent.boxes.length === 0) throw new InvalidIntentError('no boxes');
  if (new Set(intent.boxes).size !== intent.boxes.length) {
    throw new InvalidIntentError('a box twice');
  }
  const byName = new Map(boxes.map((box) => [box.urlName, box]));
  const { participants, participantsGuessed } = countOf(intent.participants);
  const picks = intent.boxes.map((urlName) => {
    const box = byName.get(urlName);
    if (!box) throw new InvalidIntentError('a box not on the list');
    return {
      urlName: box.urlName,
      title: box.title,
      description: box.description,
      imagePath: box.imagePath,
      participants: box.fixedParticipants ?? participants,
    };
  });
  return { kind: 'picks', participants, participantsGuessed, picks };
}
