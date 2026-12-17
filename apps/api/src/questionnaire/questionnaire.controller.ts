import type { EventType, Recommendation } from '@mixbox/contracts';
import { Controller, Get, Query } from '@nestjs/common';
import { CurrentViewer } from '../age/current-viewer.decorator';
import type { Viewer } from '../age/viewer';
import { RecommendationQueryDto } from './questionnaire.dto';
import { QuestionnaireService } from './questionnaire.service';

/** Public, guests included; the age rule comes through the viewer, as on the box page. */
@Controller()
export class QuestionnaireController {
  constructor(private readonly questionnaire: QuestionnaireService) {}

  /** A short fixed list, so a plain array. */
  @Get('event-types')
  eventTypes(): Promise<EventType[]> {
    return this.questionnaire.listEventTypes();
  }

  @Get('recommendation')
  recommendation(
    @CurrentViewer() viewer: Viewer,
    @Query() { eventType, participants }: RecommendationQueryDto,
  ): Promise<Recommendation> {
    return this.questionnaire.recommend(viewer, eventType, participants);
  }
}
