import {
  BOX_SEARCH_UNAVAILABLE,
  type BoxSearchResult,
} from '@mixbox/contracts';
import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import type { EntityManager } from 'typeorm';
import { Box } from '../boxes/entities/box.entity';
import { parseIntent, toSearchResult } from './box-intent';
import { BOX_INTENT_MODEL, type BoxIntentModel } from './box-intent.model';
import { stripPersonalDetails } from './personal-details';

/** Why a search answered "unavailable", for the log; never the text or the error message. */
type Failure = 'model' | 'invalid-answer';

@Injectable()
export class BoxSearchService {
  private readonly logger = new Logger(BoxSearchService.name);

  constructor(
    @InjectEntityManager() private readonly manager: EntityManager,
    @Inject(BOX_INTENT_MODEL) private readonly model: BoxIntentModel,
  ) {}

  /**
   * One model call: the shopper's text (contact details removed) and the
   * active boxes; the answer is checked like a request before anything is
   * shown. Every failure is the same 503, so nothing from the provider leaks;
   * that includes Google refusing for its quota, the only site-wide limit.
   */
  async search(text: string): Promise<BoxSearchResult> {
    const boxes = await this.manager.find(Box, {
      where: { isActive: true },
      order: { id: 'ASC' },
      select: {
        urlName: true,
        title: true,
        description: true,
        imagePath: true,
        fixedParticipants: true,
      },
    });

    const started = Date.now();
    let raw: unknown;
    try {
      raw = await this.model.intent(
        stripPersonalDetails(text),
        boxes.map(({ urlName, title, description, fixedParticipants }) => ({
          urlName,
          title,
          description,
          fixedParticipants,
        })),
      );
    } catch (error) {
      this.unavailable('model', Date.now() - started, error);
    }
    try {
      const result = toSearchResult(parseIntent(raw), boxes);
      this.logger.log(
        JSON.stringify({ outcome: result.kind, ms: Date.now() - started }),
      );
      return result;
    } catch (error) {
      this.unavailable('invalid-answer', Date.now() - started, error);
    }
  }

  private unavailable(failure: Failure, ms: number, error?: unknown): never {
    this.logger.warn(
      JSON.stringify({
        outcome: 'unavailable',
        failure,
        ms,
        // the class only: a provider message may echo the prompt or the key
        error: error instanceof Error ? error.constructor.name : undefined,
      }),
    );
    throw new ServiceUnavailableException(BOX_SEARCH_UNAVAILABLE);
  }
}
