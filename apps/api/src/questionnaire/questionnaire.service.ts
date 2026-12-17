import type {
  EventType as EventTypeDto,
  Recommendation,
} from '@mixbox/contracts';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import type { EntityManager } from 'typeorm';
import type { Viewer } from '../age/viewer';
import { BoxesService } from '../boxes/boxes.service';
import { EventType } from './entities/event-type.entity';

@Injectable()
export class QuestionnaireService {
  constructor(
    @InjectEntityManager() private readonly manager: EntityManager,
    private readonly boxes: BoxesService,
  ) {}

  /** The first question's choices, in order, with each one's box and its fixed count. */
  async listEventTypes(): Promise<EventTypeDto[]> {
    const rows = await this.manager.find(EventType, {
      where: { isActive: true, box: { isActive: true } },
      relations: { box: true },
      order: { id: 'ASC' },
    });
    return rows.map(({ urlName, title, reason, box }) => ({
      urlName,
      title,
      reason,
      fixedParticipants: box.fixedParticipants,
      box: { urlName: box.urlName, name: box.name, imagePath: box.imagePath },
    }));
  }

  /**
   * The event's box packed by the boxes service — the same call
   * GET /api/boxes/:urlName makes, so a recommended box and a browsed one
   * never differ — and the alternative box's summary, if it is on sale.
   */
  async recommend(
    viewer: Viewer,
    eventType: string,
    participants?: number,
  ): Promise<Recommendation> {
    const row = await this.manager.findOne(EventType, {
      where: { urlName: eventType, isActive: true },
      relations: { box: true, alternativeBox: true },
    });
    if (!row)
      throw new NotFoundException(`Event type "${eventType}" not found`);
    const [box, alternative] = await Promise.all([
      this.boxes.getBox(viewer, row.box.urlName, participants),
      row.alternativeBox
        ? this.boxes.findSummary(viewer, row.alternativeBox.urlName)
        : null,
    ]);
    return { box, alternative };
  }
}
