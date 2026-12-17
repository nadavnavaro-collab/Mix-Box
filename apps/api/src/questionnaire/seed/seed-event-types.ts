import 'reflect-metadata';
import { URL_NAME_PATTERN } from '@mixbox/contracts';
import { plainToInstance, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
  validateSync,
} from 'class-validator';
import { type EntityManager, In } from 'typeorm';
import { Box } from '../../boxes/entities/box.entity';
import { EventType } from '../entities/event-type.entity';

class EventTypeSeedDto {
  @Matches(URL_NAME_PATTERN)
  urlName!: string;

  @IsString()
  @MaxLength(80)
  title!: string;

  @IsString()
  @MaxLength(300)
  reason!: string;

  @Matches(URL_NAME_PATTERN)
  box!: string;

  @ValidateIf((row: EventTypeSeedDto) => row.alternative !== null)
  @Matches(URL_NAME_PATTERN)
  alternative!: string | null;
}

class EventTypesSeedDto {
  @ValidateNested({ each: true })
  @ArrayMinSize(1)
  @Type(() => EventTypeSeedDto)
  eventTypes!: EventTypeSeedDto[];
}

/**
 * Loads the event types after the boxes, insert-only like them: once a row
 * exists the database owns it. Every row is checked (shape, known boxes, an
 * alternative that isn't the box itself) before anything is written.
 */
export async function seedEventTypes(
  manager: EntityManager,
  json: unknown,
): Promise<string[]> {
  const seed = plainToInstance(EventTypesSeedDto, json);
  const errors = validateSync(seed, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  if (errors.length > 0) {
    // Name every row and field that failed, as the box seed does
    throw new Error(
      `Invalid event types seed: ${JSON.stringify(errors.map(String))}`,
    );
  }

  const names = seed.eventTypes.flatMap(({ box, alternative }) =>
    alternative ? [box, alternative] : [box],
  );
  const boxes = await manager.find(Box, { where: { urlName: In(names) } });
  const idOf = (urlName: string, eventType: string) => {
    const box = boxes.find((b) => b.urlName === urlName);
    if (!box)
      throw new Error(`Event type ${eventType}: unknown box "${urlName}"`);
    return box.id;
  };

  const rows = seed.eventTypes.map((row) => {
    const boxId = idOf(row.box, row.urlName);
    const alternativeBoxId = row.alternative
      ? idOf(row.alternative, row.urlName)
      : null;
    if (alternativeBoxId === boxId) {
      throw new Error(
        `Event type ${row.urlName}: the alternative is its own box`,
      );
    }
    return {
      urlName: row.urlName,
      title: row.title,
      reason: row.reason,
      boxId,
      alternativeBoxId,
    };
  });

  const created: string[] = [];
  for (const row of rows) {
    if (await manager.findOneBy(EventType, { urlName: row.urlName })) continue;
    await manager.insert(EventType, row);
    created.push(row.urlName);
  }
  return created;
}
